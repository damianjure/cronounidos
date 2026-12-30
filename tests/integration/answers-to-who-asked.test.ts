import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { P, U, e18World, id, meeting, org } from "../helpers/e18-world";

// «Quien pidió algo recibe la respuesta en Bandeja › Leer» (owner, 29/12/2026,
// ficha 3). One notice per answer, only for who asked, never for who answered
// themselves, and no mail. Fictitious data only.
let x: Awaited<ReturnType<typeof e18World>>;
type Told = {
  user_id: string;
  kind: string;
  meeting_id: string | null;
  payload_json: Record<string, unknown>;
};
/** Every notice written since the last `clear`. */
const told = async () =>
  (
    await x.w.db.query<Told>(
      `select user_id, kind::text, meeting_id, payload_json from public.assignment_notifications order by created_at, user_id`,
    )
  ).rows;
const clear = () => x.w.db.exec(`delete from public.assignment_notifications`);
const mails = async () =>
  (
    await x.w.db.query<{ n: number }>(
      `select (select count(*) from private.mail_outbox)::int + (select count(*) from private.assignment_email_outbox)::int n`,
    )
  ).rows[0].n;
const value = async (who: number, sql: string) =>
  (await x.w.as<{ v: string }>(who, `select ${sql} v`)).rows[0].v;
const run = (who: number | null, sql: string) =>
  x.outcome(who, `select ${sql}`);
const day = (n: number) =>
  new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
let sent = 0;

beforeAll(async () => {
  x = await e18World();
});
afterAll(async () => await x.w.db.close());
beforeEach(async () => {
  await clear();
  sent = await mails();
});

describe("a team invited to a rehearsal", () => {
  let rehearsal: string;
  const invite = async (by: number = U.musicResp) => {
    const inv = await value(
      by,
      `public.invite_team_to_rehearsal('${rehearsal}','${x.teams.sound}')`,
    );
    await clear();
    return inv;
  };
  const answer = (inv: string, yes: boolean, who: number = U.soundResp) =>
    run(who, `public.respond_rehearsal_invitation('${inv}',${yes})`);
  beforeEach(async () => {
    rehearsal = await value(
      U.musicResp,
      `(public.create_team_rehearsal('${x.teams.music}','{"title":"Ensayo del jueves","date":"${day(8)}","startLocalTime":"20:00","timezone":"America/Argentina/Buenos_Aires"}'::jsonb)->>'id')`,
    );
  });

  it.each([
    [false, "rehearsal_declined"],
    [true, "rehearsal_accepted"],
  ])("answers %s: only who invited is told", async (yes, kind) => {
    const inv = await invite();
    expect(await answer(inv, yes)).toBe("ALLOWED");
    const rows = await told();
    expect(rows).toEqual([
      {
        user_id: id(U.musicResp),
        kind,
        meeting_id: rehearsal,
        payload_json: {
          title: "Ensayo del jueves",
          date: day(8),
          time: "20:00",
          team: expect.any(String),
        },
      },
    ]);
    expect(await mails()).toBe(sent);
  });
  it("tells the one who invited, not every Responsable of the team", async () => {
    const inv = await invite(U.admin);
    expect(await answer(inv, false)).toBe("ALLOWED");
    expect((await told()).map((r) => r.user_id)).toEqual([id(U.admin)]);
  });
  it("tells nobody when the answer is refused or repeated", async () => {
    const inv = await invite();
    expect(await answer(inv, false, U.soundCollab)).toMatch(/Forbidden/);
    expect(await answer(inv, false, U.musicResp)).toMatch(/Forbidden/);
    expect(await told()).toEqual([]);
    await answer(inv, true);
    await clear();
    expect(await answer(inv, true)).toMatch(/Not pending/);
    expect(await told()).toEqual([]);
  });
  it.each([true, false])(
    "answers %s: who invited and can no longer open the rehearsal is not told",
    async (yes) => {
      const inv = await invite();
      const db = x.w.db;
      await db.exec(`begin;
        delete from public.area_roles where user_id='${id(U.musicResp)}';
        delete from public.team_memberships where person_id=(select person_id from public.profiles where user_id='${id(U.musicResp)}');
        delete from public.assignment_notifications;
        select set_config('request.jwt.claim.sub','${id(U.soundResp)}',true);`);
      try {
        await db.exec(
          `select public.respond_rehearsal_invitation('${inv}',${yes})`,
        );
        const { rows } = await db.query<{ status: string }>(
          `select status::text from public.rehearsal_invitations where id='${inv}'`,
        );
        expect(rows[0].status).toBe(yes ? "accepted" : "rejected");
        expect(
          (await told()).filter((r) => r.user_id === id(U.musicResp)),
        ).toEqual([]);
      } finally {
        await db.exec("rollback");
      }
    },
  );
  it("a new day: yes tells who invited; no tells each person once and opens the invitations", async () => {
    const inv = await invite();
    await answer(inv, true);
    const move = (n: number) =>
      x.w.db.exec(
        `update public.meetings set date='${day(n)}' where id='${rehearsal}'`,
      );
    await move(10);
    await clear();
    await answer(inv, true);
    expect((await told()).map((r) => [r.user_id, r.kind])).toEqual([
      [id(U.musicResp), "rehearsal_accepted"],
    ]);
    await move(11);
    await clear();
    expect(await answer(inv, false)).toBe("ALLOWED");
    const mine = (await told()).filter((r) => r.user_id === id(U.musicResp));
    expect(mine).toHaveLength(1);
    expect(mine[0].kind).toBe("rehearsal_team_withdrawn");
    expect(mine[0].payload_json).toMatchObject({
      declined: true,
      reinvite: true,
    });
  });
  it("a new day, no: Admin who invited is told too", async () => {
    const inv = await invite(U.admin);
    await answer(inv, true);
    await x.w.db.exec(
      `update public.meetings set date='${day(12)}' where id='${rehearsal}'`,
    );
    await clear();
    await answer(inv, false);
    expect(
      (await told()).filter((r) => r.user_id === id(U.admin)),
    ).toHaveLength(1);
  });
});

describe("a person asked for another team", () => {
  const ask = async (by: number = U.musicResp) => {
    await x.w.db.exec(
      `delete from public.invitation_team_offers; delete from public.team_join_requests`,
    );
    const req = await value(
      by,
      `public.request_team_for_person('${org}','${P.musicCollab}','${x.teams.sound}','Nota privada')`,
    );
    await clear();
    return req;
  };
  it.each([
    [false, "join_request_declined"],
    [true, "join_request_accepted"],
  ])(
    "answered %s: only who asked is told, without the note",
    async (yes, kind) => {
      const req = await ask();
      expect(
        await run(U.soundResp, `public.resolve_team_request('${req}',${yes})`),
      ).toBe("ALLOWED");
      const rows = (await told()).filter((r) => r.kind === kind);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        user_id: id(U.musicResp),
        meeting_id: null,
        payload_json: { person: "Sofía Demo", teamId: x.teams.music },
      });
      expect(JSON.stringify(rows)).not.toContain("Nota privada");
      expect(await told()).toHaveLength(1);
    },
  );
  it("a refused answer tells nobody", async () => {
    const req = await ask();
    for (const who of [U.musicResp, U.soundCollab, null])
      expect(
        await run(who, `public.resolve_team_request('${req}',false)`),
      ).not.toBe("ALLOWED");
    expect(await told()).toEqual([]);
  });
});

describe("a replacement proposed during the meeting", () => {
  const role = id(950);
  let n = 0;
  async function proposed(by: number) {
    n += 1;
    const pos = id(960 + n),
      asg = id(980 + n);
    await x.w.db.exec(`
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index)
        values('${pos}','${org}','${meeting}','${x.teams.music}','${role}','critical',${n});
      insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,role_id,status,responded_at)
        values('${asg}','${org}','${meeting}','${pos}','${P.musicCollab}','${x.teams.music}','${role}','confirmed',now())`);
    const rq = await value(
      U.musicCollab,
      `public.request_live_replacement('${asg}','Me siento mal')`,
    );
    expect(
      await run(by, `public.propose_live_replacement('${rq}','${P.plain}')`),
    ).toBe("ALLOWED");
    await clear();
    sent = await mails();
    return rq;
  }
  beforeAll(async () => {
    await x.w.db.exec(`
      insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${x.teams.music}','Guitarra');
      insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${x.teams.music}','${P.plain}');
      insert into public.meeting_live_state(meeting_id,org_id,revision_id,status,started_at,version) values('${meeting}','${org}','${id(701)}','running',now(),1)`);
  });
  afterAll(async () => {
    await x.w.db.exec(
      `delete from public.meeting_live_state where meeting_id='${meeting}'`,
    );
  });
  it("no: only who proposed is told, once", async () => {
    const rq = await proposed(U.musicResp);
    expect(
      await run(U.plain, `public.respond_live_replacement('${rq}',false)`),
    ).toBe("ALLOWED");
    expect(await told()).toEqual([
      {
        user_id: id(U.musicResp),
        kind: "live_replacement_declined",
        meeting_id: meeting,
        payload_json: expect.objectContaining({
          person: "Ana Demo",
          role: "Guitarra",
        }),
      },
    ]);
    // Why the first person stepped down is not part of this answer.
    expect(JSON.stringify(await told())).not.toContain("Me siento mal");
    expect(await mails()).toBe(sent);
  });
  it("yes: who proposed is told even without leading the team, and once", async () => {
    let rq = await proposed(U.admin);
    await run(U.plain, `public.respond_live_replacement('${rq}',true)`);
    const accepted = async () =>
      (await told())
        .filter((r) => r.kind === "live_replacement_accepted")
        .map((r) => r.user_id)
        .sort();
    expect(await accepted()).toEqual([id(U.admin), id(U.musicResp)].sort());
    rq = await proposed(U.musicResp);
    await run(U.plain, `public.respond_live_replacement('${rq}',true)`);
    expect(await accepted()).toEqual([id(U.musicResp)]);
  });
});

describe("a task proposed to a person", () => {
  async function offered(
    title: string,
    person: string,
    by: number = U.musicResp,
  ) {
    const t = await x.task(x.teams.music, title, []);
    await x.w.db.exec(
      `update public.area_tasks set needs_responsible=true where id='${t}'`,
    );
    const offer = await value(
      by,
      `public.propose_task_responsible('${t}','${person}')`,
    );
    await clear();
    sent = await mails();
    return offer;
  }
  const respond = (who: number, offer: string, yes: boolean) =>
    run(who, `public.respond_task_responsible('${offer}',${yes})`);

  it("yes: only who proposed is told, once even if answered twice", async () => {
    const offer = await offered("Subir el video", P.musicCollab);
    expect(await respond(U.musicCollab, offer, true)).toBe("ALLOWED");
    expect(await respond(U.musicCollab, offer, true)).toBe("ALLOWED");
    expect(await told()).toEqual([
      {
        user_id: id(U.musicResp),
        kind: "task_responsible_accepted",
        meeting_id: meeting,
        payload_json: expect.objectContaining({
          person: "Sofía Demo",
          activity: "Subir el video",
          teamId: x.teams.music,
        }),
      },
    ]);
    expect(await mails()).toBe(sent);
  });
  it("no: who proposed is told even without leading the team, and once", async () => {
    let offer = await offered("Fotos", P.musicCollab, U.admin);
    await respond(U.musicCollab, offer, false);
    expect((await told()).map((r) => r.user_id).sort()).toEqual(
      [id(U.admin), id(U.musicResp)].sort(),
    );
    offer = await offered("Textos", P.musicCollab);
    await respond(U.musicCollab, offer, false);
    expect((await told()).map((r) => r.user_id)).toEqual([id(U.musicResp)]);
  });
  it("who proposed it to themselves is not told", async () => {
    let offer = await offered("Afinar", P.musicResp);
    await respond(U.musicResp, offer, true);
    expect(await told()).toEqual([]);
    offer = await offered("Cables", P.musicResp);
    await respond(U.musicResp, offer, false);
    expect(await told()).toEqual([]);
  });
  it("withdrawn: the person who had it to answer is told, once", async () => {
    const offer = await offered("Carteles", P.musicCollab);
    const cancel = () =>
      run(U.musicResp, `public.cancel_task_responsible_proposal('${offer}')`);
    expect(await cancel()).toBe("ALLOWED");
    expect(await cancel()).toBe("ALLOWED");
    expect((await told()).map((r) => [r.user_id, r.kind])).toEqual([
      [id(U.musicCollab), "task_responsible_withdrawn"],
    ]);
    expect(await mails()).toBe(sent);
  });
});

describe("a task Coordinación proposes to a team", () => {
  const propose = async (title: string) => {
    const t = await value(
      U.programResp,
      `public.propose_area_task('${meeting}','${x.teams.music}','${title}',null,true)`,
    );
    await clear();
    return t;
  };
  it("accepted or not, only who proposed it is told, once", async () => {
    let t = await propose("Lista de canciones");
    const accept = () =>
      run(U.musicResp, `public.accept_area_task_proposal('${t}')`);
    expect(await accept()).toBe("ALLOWED");
    expect(await accept()).toBe("ALLOWED");
    expect(await told()).toEqual([
      {
        user_id: id(U.programResp),
        kind: "task_proposal_accepted",
        meeting_id: meeting,
        payload_json: expect.objectContaining({
          person: "Marta Demo",
          activity: "Lista de canciones",
          teamId: x.teams.music,
        }),
      },
    ]);
    t = await propose("Vestuario");
    expect(
      await run(U.musicResp, `public.reject_area_task_proposal('${t}')`),
    ).toBe("ALLOWED");
    expect((await told()).map((r) => [r.user_id, r.kind])).toEqual([
      [id(U.programResp), "task_proposal_declined"],
    ]);
  });
  it("a refused answer tells nobody", async () => {
    const t = await propose("Otra");
    expect(
      await run(U.musicCollab, `public.reject_area_task_proposal('${t}')`),
    ).toMatch(/Forbidden/);
    expect(await told()).toEqual([]);
  });
});

describe("the notice itself", () => {
  it("is not written for an account that is no longer active", async () => {
    const t = await value(
      U.programResp,
      `public.propose_area_task('${meeting}','${x.teams.music}','Sin cuenta',null,true)`,
    );
    await clear();
    await x.w.db.exec(
      `update public.memberships set status='suspended' where user_id='${id(U.programResp)}'`,
    );
    await run(U.musicResp, `public.accept_area_task_proposal('${t}')`);
    // Suspending writes its own notices; only the answer is looked at.
    expect(
      (await told()).filter((r) => r.kind === "task_proposal_accepted"),
    ).toEqual([]);
    await x.w.db.exec(
      `update public.memberships set status='approved' where user_id='${id(U.programResp)}'`,
    );
  });
  it("nobody can write one through the helper", async () => {
    for (const who of [U.admin, U.musicResp, null])
      expect(
        await run(
          who,
          `private.notify_answer('${org}','${id(U.musicResp)}',null,null,'rehearsal_declined','{}'::jsonb)`,
        ),
      ).toMatch(/permission denied/);
  });
  it("the ones about a task or a live replacement expire with the meeting", async () => {
    await x.w.db.exec(`
      insert into public.assignment_notifications(org_id,user_id,meeting_id,kind,payload_json)
      select '${org}','${id(U.musicResp)}','${meeting}',k::public.assignment_notice_kind,'{"title":"Domingo 1","date":"2026-12-01"}'
        from unnest(array['live_replacement_declined','task_responsible_accepted','task_responsible_withdrawn','task_proposal_accepted','task_proposal_declined','team_published','team_pending','team_cancelled','swap_approved','planner_unsure_pending','review_published','rehearsal_declined']) k;
      update public.meetings set status='cancelled' where id='${meeting}';`);
    await x.w.db.query(
      `select private.expire_operational_notices(now()+interval '3 days')`,
    );
    expect(
      (await told())
        .filter((r) => r.user_id === id(U.musicResp))
        .map((r) => r.kind)
        .filter((k) => k !== "meeting_cancelled"),
    ).toEqual(["rehearsal_declined"]);
  });
});
