import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { e18World, U, P, org, id, meeting } from "../helpers/e18-world";

// Owner, 29/12/2026: «Pedir {puesto}» goes to the Responsable of the team, and is
// open exactly while that post is empty. Fictitious data only.
const MIGRATION = "20270218132600";
type X = Awaited<ReturnType<typeof e18World>>;
type Row = {
  id: string;
  body: string;
  state: string;
  outcome: string;
  aboutPost: boolean;
  answer: string | null;
  canAnswer: boolean;
  alone: boolean;
  mine: boolean;
};
const guitar = id(850),
  camera = id(851),
  coord = id(2330);
let x: X;
const setup = async (stopBefore?: string) => {
  x = await e18World(stopBefore);
  await x.w.db.exec(`
    insert into public.roles(id,org_id,team_id,name) values
      ('${guitar}','${org}','${x.teams.music}','Guitarra'),('${camera}','${org}','${x.teams.stream}','Cámara');
    insert into public.people(id,org_id,first_name,last_name) values('${coord}','${org}','Carla','Coordina');
    update public.profiles set person_id='${coord}',org_id='${org}' where user_id='${id(U.programResp)}'`);
};
const version = async (table: "meetings", m = meeting) =>
  (
    await x.w.db.query<{ version: number }>(
      `select version from public.${table} where id='${m}'`,
    )
  ).rows[0].version;
const ask = async (
  who: number | null = U.programResp,
  team = x.teams.music,
  role = guitar,
) =>
  (
    await x.w.as<{ r: string }>(
      who,
      `select public.request_position('${meeting}',${await version("meetings")},'${team}','${role}') as r`,
    )
  ).rows[0].r;
const list = async (who: number) =>
  (await x.w.as<{ r: Row[] }>(who, `select public.list_requests() as r`))
    .rows[0].r;
const one = async (who: number = U.programResp) => (await list(who))[0];
const post = async () =>
  (
    await x.w.db.query<{ id: string }>(
      `select id from public.meeting_required_positions order by quantity_index desc limit 1`,
    )
  ).rows[0].id;
const current = async (position: string) =>
  (
    await x.w.db.query<{ id: string; status: string; at: string | null }>(
      `select id,status::text,responded_at::text at from public.assignments where position_id='${position}' and replaced_by_id is null`,
    )
  ).rows[0];
const args = async (position: string) => {
  const a = await current(position);
  return a
    ? `'${a.id}','${a.status}',${a.at ? `'${a.at}'` : "null"}`
    : "null,null,null";
};
const staff = async (position: string, person: string, by = U.musicResp) =>
  x.w.as(
    by,
    `select public.staff_meeting_position('${position}',${await version("meetings")},'${person}',${await args(position)})`,
  );
const release = async (position: string) =>
  x.w.as(
    U.musicResp,
    `select public.release_meeting_position('${position}',${await version("meetings")},${await args(position)})`,
  );
const respond = async (position: string, status: string) => {
  const a = await current(position);
  await x.w.as(
    U.musicCollab,
    `select public.respond_assignments('${meeting}','${P.musicCollab}','${status}','${JSON.stringify([{ id: a.id, status: a.status, respondedAt: a.at }])}'::jsonb,null)`,
  );
};
const text = async (who: number, kind: string) =>
  (await x.notices(who, kind)).map((n) => n.payload_json.message);
const wipe = () =>
  x.w.db.exec(
    `delete from public.meeting_requests; delete from public.swap_requests; delete from public.assignment_events; delete from private.auto_loaded; delete from public.assignment_notifications; delete from public.assignments; delete from public.meeting_required_positions; delete from private.availability_requests`,
  );

describe("who gets it", () => {
  beforeAll(() => setup());
  afterAll(async () => await x.w.db.close());
  beforeEach(wipe);

  it("the Responsable of the team, and nobody else of the team", async () => {
    expect(await ask()).toBe("lead");
    expect(await text(U.musicResp, "request_received")).toEqual([
      "Hay 1 puesto nuevo de Guitarra en Música. Falta elegir quién.",
    ]);
    expect(await one(U.musicResp)).toMatchObject({
      state: "pending",
      canAnswer: true,
    });
    for (const who of [
      U.musicCollab,
      U.soundResp,
      U.soundCollab,
      U.plain,
      U.foreignAdmin,
      U.foreignResp,
    ]) {
      expect(await text(who, "request_received"), `user ${who}`).toEqual([]);
      expect(await list(who), `user ${who}`).toEqual([]);
    }
    expect(await x.outcome(null, "select public.list_requests()")).toMatch(
      /permission denied/,
    );
  });

  it("every Responsable of the team", async () => {
    await x.w.save(U.musicCollab, null, [
      { team: x.teams.music, level: "responsible" },
    ]);
    await ask();
    expect(await text(U.musicResp, "request_received")).toHaveLength(1);
    expect(await text(U.musicCollab, "request_received")).toHaveLength(1);
    await x.w.save(U.musicCollab, null, [
      { team: x.teams.music, level: "collaborator" },
    ]);
    // Back to member: the request and its notice are gone.
    expect(await text(U.musicCollab, "request_received")).toEqual([]);
    expect(await list(U.musicCollab)).toEqual([]);
  });

  it("a team with no Responsable: Coordinación, said to whoever asks", async () => {
    expect(await ask(U.admin, x.teams.stream, camera)).toBe("coordination");
    expect(await text(U.programResp, "request_received")).toHaveLength(1);
    expect(await text(U.musicResp, "request_received")).toEqual([]);
    await wipe();
    // Coordinación asking itself: nobody else to tell, it waits for them.
    expect(await ask(U.programResp, x.teams.stream, camera)).toBe("self");
    expect(await text(U.programResp, "request_received")).toEqual([]);
    expect(await one()).toMatchObject({ alone: true, canAnswer: true });
  });

  it("only whoever may add posts, and without leaving half of it", async () => {
    for (const who of [
      U.musicCollab,
      U.soundResp,
      U.plain,
      U.foreignAdmin,
      null,
    ])
      await expect(ask(who), `user ${who}`).rejects.toThrow();
    const v = await version("meetings");
    expect(
      await x.outcome(
        U.programResp,
        `select public.request_position('${meeting}',${v + 5},'${x.teams.music}','${guitar}')`,
      ),
    ).toMatch(/Staffing conflict/);
    const left = await x.w.db.query(
      `select (select count(*) from public.meeting_required_positions)::int p,(select count(*) from public.meeting_requests)::int r`,
    );
    expect(left.rows).toEqual([{ p: 0, r: 0 }]);
  });

  it("members, other teams and Admin do not answer it; the Responsable does", async () => {
    await ask();
    const { id: request } = await one();
    const answer = (who: number | null) =>
      x.outcome(who, `select public.answer_request('${request}','Lo busco')`);
    for (const who of [
      U.musicCollab,
      U.soundResp,
      U.admin,
      U.foreignAdmin,
      null,
    ])
      expect(await answer(who), `user ${who}`).not.toBe("ALLOWED");
    expect(await answer(U.musicResp)).toBe("ALLOWED");
    expect(await answer(U.musicResp)).toMatch(/Already answered/);
    // The notice carries the answer, not the question again.
    const [notice] = await x.notices(U.programResp, "request_answered");
    expect(notice.payload_json).toMatchObject({
      message: "Lo busco",
      requestId: request,
    });
  });

  it("an ordinary request still goes to the whole team", async () => {
    await x.w.as(
      U.programResp,
      `select public.create_request('${meeting}','${x.teams.music}',null,'¿Traen el atril?')`,
    );
    for (const who of [U.musicResp, U.musicCollab])
      expect(await text(who, "request_received")).toEqual(["¿Traen el atril?"]);
  });
});

describe("open while the post is empty", () => {
  beforeAll(() => setup());
  afterAll(async () => await x.w.db.close());
  beforeEach(async () => {
    await wipe();
    await ask();
  });
  const closed = { state: "answered", outcome: "covered", canAnswer: false };
  const open = { state: "pending", outcome: "pending" };

  it("by hand: closes, tells who asked once, and opens again if they step down", async () => {
    const p = await post();
    await staff(p, P.musicCollab);
    expect(await one()).toMatchObject({
      ...closed,
      answer: "Puesto cubierto.",
    });
    expect(await text(U.programResp, "request_answered")).toEqual([
      "Puesto cubierto: Guitarra en Música.",
    ]);
    await respond(p, "confirmed");
    expect(await text(U.programResp, "request_answered")).toHaveLength(1);
    await respond(p, "unavailable");
    expect(await one(U.musicResp)).toMatchObject({
      ...open,
      aboutPost: true,
      canAnswer: true,
    });
    // Somebody else takes it: closed, and said again.
    await staff(p, P.musicResp);
    expect(await one()).toMatchObject(closed);
    expect(await text(U.programResp, "request_answered")).toHaveLength(2);
  });

  it("the notice that asked for it is read once it is covered", async () => {
    await staff(await post(), P.musicCollab);
    const r = await x.w.db.query<{ read: boolean }>(
      `select read_at is not null as read from public.assignment_notifications where kind='request_received'`,
    );
    expect(r.rows).toEqual([{ read: true }]);
  });

  it("taken off by hand opens it again", async () => {
    const p = await post();
    await staff(p, P.musicCollab);
    await release(p);
    expect(await one()).toMatchObject(open);
  });

  it("a replacement while somebody is there keeps it closed and quiet", async () => {
    const p = await post();
    await staff(p, P.musicCollab);
    await staff(p, P.musicResp);
    expect(await one()).toMatchObject(closed);
    expect(await text(U.programResp, "request_answered")).toHaveLength(1);
  });

  it("a swap keeps it closed, and the one who came in can open it again", async () => {
    const p = await post();
    await staff(p, P.musicResp);
    await x.w.as(
      U.musicResp,
      `select public.request_swap('${(await current(p)).id}','${P.musicCollab}',null)`,
    );
    await x.w.as(
      U.admin,
      `select public.decide_swap((select id from public.swap_requests limit 1),true)`,
    );
    expect(await one()).toMatchObject(closed);
    expect(await text(U.programResp, "request_answered")).toHaveLength(1);
    await respond(p, "unavailable");
    expect(await one()).toMatchObject(open);
  });

  it("«Puedo» that assigns closes it", async () => {
    const day = (
      await x.w.db.query<{ d: string }>(`select (current_date+14)::text d`)
    ).rows[0].d;
    await x.w.db.exec(
      `insert into public.team_member_roles(org_id,team_id,person_id,role_id) values('${org}','${x.teams.music}','${P.musicCollab}','${guitar}')`,
    );
    await x.w.as(
      U.musicCollab,
      `select public.set_primary_function('${x.teams.music}','${P.musicCollab}','${guitar}')`,
    );
    await x.w.as(
      U.programResp,
      `select public.request_availability('${x.teams.music}',array['${day}']::date[])`,
    );
    await x.w.as(
      U.musicCollab,
      `select public.respond_availability('${x.teams.music}','${day}','can')`,
    );
    expect((await current(await post()))?.status).toBeTruthy();
    expect(await one()).toMatchObject(closed);
    expect(await text(U.programResp, "request_answered")).toHaveLength(1);
    // The next post for somebody who already said «Puedo»: nobody to ask.
    await wipe();
    await x.w.as(
      U.programResp,
      `select public.request_availability('${x.teams.music}',array['${day}']::date[])`,
    );
    await x.w.as(
      U.musicCollab,
      `select public.respond_availability('${x.teams.music}','${day}','can')`,
    );
    expect(await ask()).toBe("covered");
    expect(await text(U.musicResp, "request_received")).toEqual([]);
  });

  it("covering another post of the same function does not close this one", async () => {
    const first = await post();
    await ask();
    await staff(first, P.musicCollab);
    expect((await list(U.programResp)).map((r) => r.outcome).sort()).toEqual([
      "covered",
      "pending",
    ]);
  });

  it("a written answer closes it until somebody leaves the post after it", async () => {
    const p = await post();
    const { id: request } = await one();
    await x.w.as(
      U.musicResp,
      `select public.answer_request('${request}','Va Sofía')`,
    );
    expect(await one()).toMatchObject({
      state: "answered",
      outcome: "answered",
      answer: "Va Sofía",
    });
    await staff(p, P.musicCollab);
    expect(await one()).toMatchObject({ answer: "Va Sofía" });
    await release(p);
    expect(await one()).toMatchObject({ ...open, answer: null });
  });

  it("a cancelled or past meeting closes it", async () => {
    const status = async (s: string) => {
      await x.w.db.exec(
        `alter table public.meetings disable trigger user; update public.meetings set status='${s}' where id='${meeting}'; alter table public.meetings enable trigger user`,
      );
      return one();
    };
    expect(await status("cancelled")).toMatchObject({
      state: "answered",
      answer: "La reunión se canceló.",
    });
    expect(await status("finished")).toMatchObject({
      state: "answered",
      answer: "La reunión ya pasó.",
    });
    await status("published");
  });

  const remove = async () =>
    x.w.as(
      U.programResp,
      `select public.adjust_meeting_position('${await post()}',${await version("meetings")},null,true)`,
    );
  it("removing the post takes the open request and its notice", async () => {
    await remove();
    expect(await list(U.programResp)).toEqual([]);
    expect(await text(U.musicResp, "request_received")).toEqual([]);
  });

  it("removing the post keeps an answer already written, read by the same people", async () => {
    await x.w.as(
      U.musicResp,
      `select public.answer_request('${(await one()).id}','No hace falta otro')`,
    );
    await remove();
    expect(await one()).toMatchObject({
      state: "answered",
      answer: "No hace falta otro",
    });
    expect(await text(U.musicResp, "request_received")).toEqual([]);
    expect(await text(U.programResp, "request_answered")).toEqual([
      "No hace falta otro",
    ]);
    expect(await list(U.musicCollab)).toEqual([]);
  });

  it("a written answer is still read once the post is covered, after a «No puedo» too", async () => {
    const p = await post();
    await staff(p, P.musicCollab);
    await respond(p, "unavailable");
    await x.w.as(
      U.musicResp,
      `select public.answer_request('${(await one()).id}','Hablé con Marta, va ella')`,
    );
    const written = { state: "answered", answer: "Hablé con Marta, va ella" };
    expect(await one()).toMatchObject(written);
    await staff(p, P.musicResp);
    expect(await one()).toMatchObject({ ...written, outcome: "covered" });
    await release(p);
    expect(await one()).toMatchObject({ ...open, answer: null });
  });

  it("whoever leaves the team stops reading its old requests", async () => {
    await x.w.as(
      U.programResp,
      `select public.create_request('${meeting}','${x.teams.music}',null,'Pedido privado de Música')`,
    );
    expect(await text(U.musicCollab, "request_received")).toHaveLength(1);
    await x.w.save(U.musicCollab, null, [
      { team: x.teams.sound, level: "collaborator" },
    ]);
    expect(await text(U.musicCollab, "request_received")).toEqual([]);
    expect(await list(U.musicCollab)).toEqual([]);
    // The others of the team keep theirs; saving the same access changes nothing.
    await x.w.save(U.musicResp, null, [
      { team: x.teams.music, level: "responsible" },
    ]);
    expect(await text(U.musicResp, "request_received")).toHaveLength(2);
    await x.w.save(U.musicCollab, null, [
      { team: x.teams.music, level: "collaborator" },
    ]);
  });
});

describe("a meeting not everybody may open", () => {
  beforeAll(async () => {
    await setup();
    await x.w.db.exec(
      `update public.meetings set owner_team_id='${x.teams.stream}',title='Ensayo privado' where id='${meeting}'`,
    );
  });
  afterAll(async () => await x.w.db.close());
  beforeEach(wipe);

  it("with no Responsable it goes to Admin, not to Coordinación who cannot open it", async () => {
    await x.w.db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(U.other)}','administer',null) on conflict do nothing`,
    );
    expect(await ask(U.admin, x.teams.stream, camera)).toBe("admin");
    expect(await x.notices(U.programResp)).toEqual([]);
    expect(await list(U.programResp)).toEqual([]);
    expect(await text(U.other, "request_received")).toHaveLength(1);
    expect(await one(U.other)).toMatchObject({ canAnswer: true });
    const { id: request } = await one(U.admin);
    const answer = (who: number) =>
      x.outcome(who, `select public.answer_request('${request}','Voy')`);
    expect(await answer(U.programResp)).toMatch(/Forbidden/);
    expect(await answer(U.other)).toBe("ALLOWED");
  });

  it("its own Responsable still gets it, and a request of another meeting is apart", async () => {
    await x.w.save(U.soundCollab, null, [
      { team: x.teams.stream, level: "responsible" },
    ]);
    expect(await ask(U.admin, x.teams.stream, camera)).toBe("lead");
    expect(await text(U.soundCollab, "request_received")).toHaveLength(1);
    await x.w.save(U.soundCollab, null, []);
    // The same team, now without Responsable, in a meeting open to everybody.
    await x.w.db.exec(`
      insert into public.meetings(id,org_id,title,date,start_local_time) values('${id(792)}','${org}','Domingo abierto',current_date+20,'10:00') on conflict do nothing`);
    const sent = await x.w.as<{ r: string }>(
      U.admin,
      `select public.request_position('${id(792)}',${await version("meetings", id(792))},'${x.teams.stream}','${camera}') as r`,
    );
    expect(sent.rows[0].r).toBe("coordination");
    expect(
      (await x.notices(U.programResp)).map((n) => n.payload_json.title),
    ).toEqual(["Domingo abierto"]);
    expect(await list(U.programResp)).toHaveLength(1);
  });

  it("an ordinary request of a rehearsal is not answered by who cannot open it", async () => {
    await x.w.db.exec(
      `insert into public.meeting_requests(id,org_id,meeting_id,sender_user,sender_kind,to_team,body) values('${id(870)}','${org}','${meeting}','${id(U.admin)}','production','${x.teams.program}','Pedido')`,
    );
    expect(await list(U.programResp)).toEqual([]);
    expect(
      await x.outcome(
        U.programResp,
        `select public.answer_request('${id(870)}','Hola')`,
      ),
    ).toMatch(/Forbidden/);
  });
});

describe("who stops being addressed loses the notice", () => {
  beforeAll(() => setup());
  afterAll(async () => await x.w.db.close());
  beforeEach(wipe);
  const received = (who: number) => text(who, "request_received");
  const member = (who: number, status: string) =>
    x.w.db.exec(
      `update public.memberships set status='${status}' where user_id='${id(who)}' and org_id='${org}'`,
    );

  it("losing administer", async () => {
    await x.w.save(U.programResp, null, []);
    await x.w.db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(U.other)}','administer',null)`,
    );
    expect(await ask(U.admin, x.teams.stream, camera)).toBe("admin");
    expect(await received(U.other)).toHaveLength(1);
    await x.w.db.exec(
      `delete from public.permission_grants where subject_user_id='${id(U.other)}'`,
    );
    expect(await received(U.other)).toEqual([]);
    await x.w.save(U.programResp, null, [
      { team: x.teams.program, level: "responsible" },
    ]);
  });

  it("losing only plan, when that is what made them stand in", async () => {
    await x.w.save(U.programResp, null, []);
    await x.w.db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(U.other)}','publish',null),('${org}','${id(U.other)}','plan',null)`,
    );
    await ask(U.admin, x.teams.stream, camera);
    expect(await received(U.other)).toHaveLength(1);
    await x.w.db.exec(
      `delete from public.permission_grants where subject_user_id='${id(U.other)}' and permission='plan'`,
    );
    expect(await received(U.other)).toEqual([]);
    await x.w.db.exec(
      `delete from public.permission_grants where subject_user_id='${id(U.other)}'`,
    );
    await x.w.save(U.programResp, null, [
      { team: x.teams.program, level: "responsible" },
    ]);
  });

  it("their team is turned off", async () => {
    await ask();
    const active = (on: boolean) =>
      x.w.db.exec(
        `update public.teams set active=${on} where id='${x.teams.music}'`,
      );
    await active(false);
    expect(await received(U.musicResp)).toEqual([]);
    await active(true);
  });

  it("a suspension deletes nothing; what changed meanwhile is applied on return", async () => {
    await ask();
    await member(U.musicResp, "suspended");
    // Nothing that looks at the notices again takes it: another person's change…
    await x.w.db.exec(`select private.prune_request_notices('${org}',null)`);
    expect(await received(U.musicResp)).toHaveLength(1);
    // …and it cannot be read meanwhile.
    expect(
      await x.rows(
        U.musicResp,
        "select id from public.assignment_notifications",
      ),
    ).toEqual([]);
    await member(U.musicResp, "approved");
    expect(await received(U.musicResp)).toHaveLength(1);
    expect(await one(U.musicResp)).toMatchObject({ canAnswer: true });
    await member(U.musicResp, "suspended");
    await x.w.db.exec(
      `delete from public.area_roles where user_id='${id(U.musicResp)}'`,
    );
    expect(await received(U.musicResp)).toHaveLength(1);
    await member(U.musicResp, "approved");
    expect(await received(U.musicResp)).toEqual([]);
  });
});

describe("the migration itself", () => {
  const body = "Hay 1 puesto nuevo de Guitarra en Música. Falta elegir quién.";
  const file = readFileSync(
    `supabase/migrations/${MIGRATION}_pedido_de_puesto_al_responsable.sql`,
    "utf8",
  );

  it("does not touch the rows that exist: an old request stays an ordinary one", async () => {
    await setup(MIGRATION);
    await x.w.as(
      U.programResp,
      `select public.create_request('${meeting}','${x.teams.music}',null,'${body}')`,
    );
    const rows = async () =>
      (
        await x.w.db.query(
          `select (select jsonb_agg(to_jsonb(r)-'position_id'-'about_post') from public.meeting_requests r) r,(select jsonb_agg(to_jsonb(n) order by n.id) from public.assignment_notifications n) n`,
        )
      ).rows;
    const before = await rows();
    await x.w.applyFrom(MIGRATION);
    expect(await rows()).toEqual(before);
    expect(await one(U.musicCollab)).toMatchObject({
      state: "pending",
      canAnswer: true,
    });
    await x.w.db.close();
  }, 120_000);

  it("going back does not turn covered requests into pending ones", async () => {
    await setup();
    await ask();
    await staff(await post(), P.musicCollab);
    await ask();
    const step = file
      .split("\n")
      .filter((l) => l.startsWith("-- reverse> "))
      .map((l) => l.slice("-- reverse> ".length))
      .join("\n");
    await x.w.db.exec(step);
    const kept = await x.w.db.query(
      `select state,answer from public.meeting_requests order by state`,
    );
    expect(kept.rows).toEqual([
      { state: "answered", answer: "Puesto cubierto." },
      { state: "pending", answer: null },
    ]);
    await x.w.db.close();
  });

  it("both say to save the definitions in force before replacing them", () => {
    const notes = readFileSync(
      "supabase/migrations/20270218132500_responsable_lee_notas_y_mensajes.sql",
      "utf8",
    );
    for (const [sql, replaced] of [
      [
        file,
        [
          "list_requests",
          "answer_request",
          "list_my_open_posts",
          "request_notice",
        ],
      ],
      [
        notes,
        [
          "send_live_message",
          "live_message_teams",
          "note_readers",
          "note_access_on_confirmation",
        ],
      ],
    ] as const) {
      const header = sql.slice(0, sql.indexOf("\nalter table"));
      expect(header).toContain("pg_get_functiondef");
      for (const name of replaced)
        expect(header).toMatch(new RegExp(`${name}\\([^']*\\)'::regprocedure`));
    }
  });
});
