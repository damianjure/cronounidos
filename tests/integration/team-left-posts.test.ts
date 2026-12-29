import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MAIL_KINDS } from "../../src/lib/mail/kinds";
import {
  leftPostsRead,
  type LeftPost,
  noticeText,
  parseNoticeList,
  withLeftPosts,
} from "../../src/lib/notifications/model";
import { id, org, otherOrg } from "../helpers/access-world";
import { e18World, P, U } from "../helpers/e18-world";
import { setMailQuiet } from "../helpers/mail-quiet";

// Plan antes de los testers, 5: taking someone out of a team is one notice per
// person who hears it and one mail to the Responsable, with every post left.
// The first removal runs on the database without the migration, to compare the
// same case before and after. Fictitious data only.
const KIND = "20270218135000_dejo_el_equipo_tipo.sql";
const MIGRATION =
  "supabase/migrations/20270218135100_dejo_el_equipo_un_aviso.sql";
const ADJUST = "supabase/migrations/20270218135200_dejo_el_equipo_ajustes.sql";
const sender = "crono@example.invalid",
  origin = "https://crono.example.invalid";
const boss = U.other; // A second Admin: takes people out, so hears nothing.
const guitar = id(910),
  bass = id(911),
  console_ = id(912);
type Post = { assignmentId: string; meetingId: string; role?: string };
type Row = {
  user_id: string;
  kind: string;
  payload_json: Record<string, unknown>;
};
type Job = { recipient: string; kind: string; payload: unknown };

let x: Awaited<ReturnType<typeof e18World>>;
const db = () => x.w.db;
let n = 3000;
const next = () => id(n++);

async function meeting(title: string, days: number, status = "published") {
  const m = next(),
    rev = next();
  await db().exec(`
    insert into public.meetings(id,org_id,title,date,start_local_time) values('${m}','${org}','${title}',current_date+${days},'10:00');
    insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at)
      values('${rev}','${org}','${m}',1,'${id(U.admin)}',now()+interval '${days} days','${title}',current_date+${days},'10:00',${status === "draft" ? "null" : "now()"});
    update public.meetings set ${status === "draft" ? `draft_revision_id='${rev}'` : `published_revision_id='${rev}',draft_revision_id=null,status='published'`} where id='${m}';`);
  return m;
}
let index = 1;
async function place(
  m: string,
  person: string,
  role = guitar,
  team = x.teams.music,
) {
  const pos = next(),
    a = next();
  await db().exec(`
    insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index)
      values('${pos}','${org}','${m}','${team}','${role}','required',${index++});
    insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,status)
      values('${a}','${org}','${m}','${pos}','${person}','${team}','confirmed');`);
  return a;
}
const join = (person: string, team = x.teams.music) =>
  db().exec(
    `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${person}') on conflict do nothing`,
  );
const clean = () =>
  db().exec(
    `delete from public.assignment_notifications; delete from private.assignment_email_outbox;
     delete from private.mail_outbox; delete from private.mail_preferences`,
  );
const remove = (person: string, by: number = boss, team = x.teams.music) =>
  x.w.as(
    by,
    `select public.remove_team_member('${org}','${team}','${person}')`,
  );
const told = async () =>
  (
    await db().query<Row>(
      `select user_id,kind::text,payload_json from public.assignment_notifications
        where kind::text in('planner_unavailable_response','replacement_needed','team_left_posts','member_removed') order by created_at,id`,
    )
  ).rows;
/** «admin: 3 planner_unavailable_response» for everybody who heard. */
const tally = (rows: Row[]) => {
  const out: Record<string, Record<string, number>> = {};
  for (const r of rows) {
    const who =
      Object.entries(U).find(([, v]) => id(v) === r.user_id)?.[0] ?? r.user_id;
    out[who] ??= {};
    out[who][r.kind] = (out[who][r.kind] ?? 0) + 1;
  }
  return out;
};
const claim = async (fn: string) =>
  (
    await db().query<{ jobs: Job[] }>(`select public.${fn}($1,$2,5) jobs`, [
      sender,
      origin,
    ])
  ).rows[0].jobs;
/** The posts the app shows that person, read as them, of every such notice. */
const seen = async (user: number) =>
  (
    await x.w.as<{ list: { noticeId: string; posts: LeftPost[] }[] }>(
      user,
      "select public.list_left_posts() as list",
    )
  ).rows[0].list.flatMap((r) => r.posts);
const seenIds = async (user: number) =>
  (await seen(user)).map((p) => p.assignmentId);
const countOf = (rows: Row[], user: number) =>
  rows.find((r) => r.user_id === id(user) && r.kind === "team_left_posts")
    ?.payload_json.count;
const mail = (user: number) => `u${user}@example.invalid`;

let meetings: string[];
let old: Row[];
let oldIds: unknown[];
beforeAll(async () => {
  x = await e18World(KIND);
  await db().exec(`
    update auth.users set email='u'||right(id::text,12)::int||'@example.invalid',email_confirmed_at=now();
    insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(boss)}','administer',null);
    insert into public.roles(id,org_id,team_id,name) values
      ('${guitar}','${org}','${x.teams.music}','Guitarra'),('${bass}','${org}','${x.teams.music}','Bajo'),
      ('${console_}','${org}','${x.teams.sound}','Consola');`);
  await setMailQuiet(db());
  meetings = [
    await meeting("Culto A", 5),
    await meeting("Culto B", 12),
    await meeting("Culto C", 19),
  ];
}, 120_000);
afterAll(async () => await db()?.close());

describe("before the migration, a person with 3 posts", () => {
  it("was 3 notices per person, 4 to each Responsable, and 3 mails", async () => {
    for (const m of meetings) await place(m, P.musicCollab);
    await clean();
    await remove(P.musicCollab);
    old = await told();
    expect(tally(old)).toEqual({
      admin: { planner_unavailable_response: 3 },
      programResp: { planner_unavailable_response: 3, replacement_needed: 1 },
      musicResp: { planner_unavailable_response: 3, replacement_needed: 1 },
      musicCollab: { member_removed: 1 },
    });
    const jobs = await claim("claim_assignment_emails");
    expect(jobs.map((j) => j.recipient)).toEqual(
      Array(3).fill(mail(U.musicResp)),
    );
    oldIds = (
      await db().query(
        "select * from public.assignment_notifications order by id",
      )
    ).rows;
  });
});

describe("after it, the same case", () => {
  let asg: string[];
  let rows: Row[];
  it("the migration keeps every notice that was there, and runs twice", async () => {
    await x.w.applyFrom(KIND);
    for (const file of [MIGRATION, ADJUST, ADJUST])
      await db().exec(readFileSync(file, "utf8"));
    expect(
      (
        await db().query(
          "select * from public.assignment_notifications order by id",
        )
      ).rows,
    ).toEqual(oldIds);
  });

  it("is one notice for each of the same people", async () => {
    await join(P.plain);
    asg = [];
    for (const [i, m] of meetings.entries())
      asg.push(await place(m, P.plain, i === 1 ? bass : guitar));
    await clean();
    await remove(P.plain);
    rows = await told();
    expect(tally(rows)).toEqual({
      admin: { team_left_posts: 1 },
      programResp: { team_left_posts: 1 },
      musicResp: { team_left_posts: 1 },
      plain: { member_removed: 1 },
    });
    // Who hears did not change: same people as with the per-post notices.
    const heard = (list: Row[], gone: number) =>
      [...new Set(list.map((r) => r.user_id))]
        .filter((u) => u !== id(gone))
        .sort();
    expect(heard(rows, U.plain)).toEqual(heard(old, U.musicCollab));
  });

  it("the app reads it: who left, how many posts, and each post in date order", async () => {
    const [notice] = withLeftPosts(
      parseNoticeList(
        (
          await x.w.as(
            U.musicResp,
            `select id,kind::text,assignment_id,meeting_id,payload_json,created_at::text,read_at::text from public.assignment_notifications`,
          )
        ).rows,
      ),
      leftPostsRead.parse(
        (
          await x.w.as<{ list: unknown }>(
            U.musicResp,
            "select public.list_left_posts() as list",
          )
        ).rows[0].list,
      ),
    );
    expect(notice.payload_json.posts?.map((p) => p.assignmentId)).toEqual(asg);
    expect(rows.flatMap((r) => Object.keys(r.payload_json))).not.toContain(
      "posts",
    );
    expect(noticeText(notice)).toEqual({
      title: "Ana Demo dejó el equipo Música",
      detail: "Quedaron 3 puestos sin cubrir",
    });
    expect(notice.payload_json.posts?.map((p) => p.role)).toEqual([
      "Guitarra",
      "Bajo",
      "Guitarra",
    ]);
  });

  it("is one mail, to the Responsable of the team only, and the app words it", async () => {
    expect(await claim("claim_assignment_emails")).toEqual([]);
    const jobs = await claim("claim_mail_emails");
    expect(jobs.map((j) => [j.recipient, j.kind])).toEqual([
      [mail(U.musicResp), "team_left_posts"],
    ]);
    const { subject, text } = MAIL_KINDS.team_left_posts.render(
      jobs[0].payload,
      origin,
    );
    expect(subject).toBe("Ana Demo dejó Música: 3 puestos sin cubrir");
    for (const [i, a] of asg.entries())
      expect(text).toContain(
        `${origin}/cronograma/${meetings[i]}/personas?asignar=${a}`,
      );
    expect(text).toContain("Bajo: ");
    expect(text).not.toContain("Música · ");
  });
});

// Puts a fresh person of the music team in the given meetings and cleans what
// placing them said.
let extra = 0;
async function person(list: [meeting: string, role?: string][]) {
  const p = id(8000 + extra++);
  await db().exec(
    `insert into public.people(id,org_id,first_name,last_name) values('${p}','${org}','Beto','Demo')`,
  );
  await join(p);
  const asg: string[] = [];
  for (const [m, role] of list) asg.push(await place(m, p, role));
  await clean();
  return { p, asg };
}

const person2 = async (m: string) => {
  const p = id(8000 + extra++);
  await db().exec(
    `insert into public.people(id,org_id,first_name,last_name) values('${p}','${org}','Caro','Demo')`,
  );
  await join(p);
  return { p, a: await place(m, p) };
};

describe("the notice says only what each one may read", () => {
  it("a private rehearsal is told inside its audience only", async () => {
    const rehearsal = await meeting("Ensayo privado", 8);
    await db().exec(
      `update public.meetings set owner_team_id='${x.teams.music}' where id='${rehearsal}'`,
    );
    const { p, asg } = await person([[meetings[0]], [rehearsal]]);
    await remove(p);
    const rows = await told();
    expect(await seenIds(U.musicResp)).toEqual(asg);
    expect(await seenIds(U.programResp)).toEqual([asg[0]]);
    expect(countOf(rows, U.programResp)).toBe(2);
    expect(JSON.stringify(rows)).not.toContain("Ensayo privado");
  });

  it("with only a post they may not read, a Responsable of Coordinación hears only how many", async () => {
    const rehearsal = await meeting("Ensayo privado", 9);
    await db().exec(
      `update public.meetings set owner_team_id='${x.teams.music}' where id='${rehearsal}'`,
    );
    const { p } = await person([[rehearsal]]);
    await remove(p);
    const rows = await told();
    expect(countOf(rows, U.programResp)).toBe(1);
    expect(await seen(U.programResp)).toEqual([]);
    expect(JSON.stringify(rows)).not.toContain("Ensayo");
    expect((await claim("claim_mail_emails")).map((j) => j.recipient)).toEqual([
      mail(U.musicResp),
    ]);
  });

  it("whoever only plans never hears of a rehearsal private to them, not even in the number", async () => {
    const rehearsal = await meeting("Ensayo privado", 9);
    await db().exec(
      `update public.meetings set owner_team_id='${x.teams.music}' where id='${rehearsal}';
       insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(U.soundResp)}','plan',null)`,
    );
    const both = await person([[meetings[0]], [rehearsal]]);
    await remove(both.p);
    expect(countOf(await told(), U.soundResp)).toBe(1);
    expect(await seenIds(U.soundResp)).toEqual([both.asg[0]]);
    const only = await person([[rehearsal]]);
    await remove(only.p);
    expect(tally(await told())).not.toHaveProperty("soundResp");
    await db().exec(
      `delete from public.permission_grants where subject_user_id='${id(U.soundResp)}' and permission='plan' and team_id is null`,
    );
  });

  it("the posts of another team stay, and that team hears nothing", async () => {
    const { p, asg } = await person([[meetings[0]]]);
    await join(p, x.teams.sound);
    const sound = await place(meetings[1], p, console_, x.teams.sound);
    await clean();
    await remove(p);
    const rows = await told();
    expect(tally(rows)).not.toHaveProperty("soundResp");
    expect(await seenIds(U.musicResp)).toEqual(asg);
    expect(JSON.stringify(rows)).not.toContain(sound);
    expect(JSON.stringify(rows)).not.toContain("Consola");
  });

  it("an old «No puedo» reason never travels", async () => {
    const { p, asg } = await person([[meetings[0]]]);
    await db().exec(
      `insert into private.assignment_decline_reasons(assignment_id,reason,at) values('${asg[0]}','Motivo privado',now())`,
    );
    await remove(p);
    expect(JSON.stringify(await told())).not.toContain("Motivo privado");
    const jobs = await claim("claim_mail_emails");
    expect(jobs).toHaveLength(1);
    expect(JSON.stringify(jobs)).not.toContain("Motivo privado");
  });

  it("nobody else reads it, in the organization or out of it", async () => {
    const { p } = await person([[meetings[0]]]);
    await remove(p);
    for (const who of [U.soundResp, U.plain, U.foreignAdmin, U.foreignResp]) {
      expect(await seen(who)).toEqual([]);
      expect(
        (
          await x.w.as(
            who,
            "select 1 from public.assignment_notifications where kind='team_left_posts'",
          )
        ).rows,
      ).toEqual([]);
    }
    await expect(
      x.w.as(null, "select public.list_left_posts()"),
    ).rejects.toThrow(/permission denied/);
    await expect(
      x.w.as(null, "select 1 from public.assignment_notifications"),
    ).rejects.toThrow(/permission denied/);
    expect(
      (
        await db().query(
          `select 1 from public.assignment_notifications n join public.memberships m on m.user_id=n.user_id where m.org_id='${otherOrg}'`,
        )
      ).rows,
    ).toEqual([]);
  });

  it("nobody calls the inner functions, nor takes someone out from another church or team", async () => {
    for (const who of [null, U.plain, U.admin])
      for (const call of [
        `private.notify_team_left('${org}','${x.teams.music}','${P.plain}')`,
        `private.team_left_mail('${id(U.musicResp)}','{}')`,
        "private.expire_team_left_notices(now())",
      ])
        await expect(x.w.as(who, `select ${call}`)).rejects.toThrow(
          /permission denied/,
        );
    const { p } = await person([[meetings[0]]]);
    for (const who of [U.foreignAdmin, U.soundResp, U.plain])
      await expect(remove(p, who)).rejects.toThrow(/Forbidden/);
    expect(await told()).toEqual([]);
  });
});

describe("who does it, who left and the other ways out", () => {
  it("the Responsable who takes someone out hears nothing and gets no mail", async () => {
    const { p } = await person([[meetings[0]], [meetings[1]]]);
    await remove(p, U.musicResp);
    expect(tally(await told())).toEqual({
      admin: { team_left_posts: 1 },
      other: { team_left_posts: 1 },
      programResp: { team_left_posts: 1 },
    });
    expect(await claim("claim_mail_emails")).toEqual([]);
  });

  it("without posts ahead, only the person hears", async () => {
    await join(P.plain);
    await clean();
    await remove(P.plain);
    expect(tally(await told())).toEqual({ plain: { member_removed: 1 } });
    expect(await claim("claim_mail_emails")).toEqual([]);
  });

  it("taking away the access to the team goes the same way", async () => {
    await x.w.save(U.plain, null, [
      { team: x.teams.music, level: "collaborator" },
    ]);
    await join(P.plain);
    for (const m of meetings) await place(m, P.plain);
    await clean();
    await x.w.as(
      boss,
      `select public.remove_area_member('${x.teams.music}','${id(U.plain)}')`,
    );
    const rows = await told();
    expect(tally(rows)).toEqual({
      admin: { team_left_posts: 1 },
      programResp: { team_left_posts: 1 },
      musicResp: { team_left_posts: 1 },
      plain: { member_removed: 1 },
    });
    expect(await seen(U.musicResp)).toHaveLength(3);
    expect(await claim("claim_mail_emails")).toHaveLength(1);
  });

  it("a Responsable taken out has only the notice of leaving; the mail goes to the stand-in", async () => {
    for (const m of meetings) await place(m, P.musicResp);
    await clean();
    await remove(P.musicResp);
    const rows = (await told()).filter((r) => r.user_id === id(U.musicResp));
    expect(rows.map((r) => r.kind)).toEqual(["member_removed"]);
    const jobs = await claim("claim_mail_emails");
    expect(jobs.map((j) => j.recipient)).toEqual([mail(U.programResp)]);
    expect(jobs[0].payload).toMatchObject({ standIn: true });
    await x.w.save(U.musicResp, null, [
      { team: x.teams.music, level: "responsible" },
    ]);
    await join(P.musicResp);
  });

  it("whoever leaves and can still cover the posts has them too; whoever cannot, no", async () => {
    // An Admin, and the Responsable of Coordinación, taken out of Música.
    for (const user of [U.admin, U.programResp]) {
      const { p, asg } = await person([[meetings[0]]]);
      const { rows } = await db().query<{ person_id: string }>(
        `select person_id from public.profiles where user_id='${id(user)}'`,
      );
      await db().exec(
        `update public.profiles set person_id='${p}',org_id='${org}' where user_id='${id(user)}'`,
      );
      await remove(p);
      expect(Object.values(tally(await told()))).toContainEqual({
        member_removed: 1,
        team_left_posts: 1,
      });
      expect(await seenIds(user)).toEqual(asg);
      await db().exec(
        `update public.profiles set person_id=${rows[0].person_id ? `'${rows[0].person_id}'` : "null"} where user_id='${id(user)}'`,
      );
    }
  });

  it("a «No puedo» of the person themself is told as before", async () => {
    const { asg } = await person([[meetings[0]]]);
    await db().exec(
      `update public.assignments set status='unavailable',responded_at=now() where id='${asg[0]}'`,
    );
    const rows = await told();
    expect(tally(rows).musicResp).toEqual({ planner_unavailable_response: 1 });
    expect(
      (await claim("claim_assignment_emails")).map((j) => j.recipient),
    ).toEqual([mail(U.musicResp)]);
  });
});

describe("the mail is worked out when it leaves", () => {
  const outbox = async () =>
    (
      await db().query<{ status: string; last_error: string | null }>(
        "select status,last_error from private.mail_outbox where kind='team_left_posts'",
      )
    ).rows;

  it("a post covered meanwhile drops out; with none left it is cancelled", async () => {
    const { p, asg } = await person([[meetings[0]], [meetings[1]]]);
    await remove(p);
    const cover = (a: string) =>
      db().exec(
        `with c as (insert into public.assignments(org_id,meeting_id,position_id,person_id,team_id,status)
           select org_id,meeting_id,position_id,'${P.noAccount}',team_id,'confirmed' from public.assignments where id='${a}' returning id)
         update public.assignments set replaced_by_id=(select id from c) where id='${a}'`,
      );
    await cover(asg[0]);
    const [job] = await claim("claim_mail_emails");
    expect(
      (job.payload as { posts: Post[] }).posts.map((r) => r.assignmentId),
    ).toEqual([asg[1]]);
    await db().exec(
      "update private.mail_outbox set status='pending',attempts=0,lease_token=null,lease_until=null",
    );
    await cover(asg[1]);
    expect(await claim("claim_mail_emails")).toEqual([]);
    expect(await outbox()).toEqual([
      { status: "cancelled", last_error: "no_longer_valid" },
    ]);
  });

  it("a draft is not mailed, as before; the notice still says it", async () => {
    const draft = await meeting("Borrador", 20, "draft");
    const { p } = await person([[draft]]);
    await remove(p);
    expect(await outbox()).toEqual([]);
    expect(countOf(await told(), U.musicResp)).toBe(1);
  });

  it("obeys the switch «Pedidos y respuestas» and the old one per kind", async () => {
    for (const muted of ["topic_asks", "planner_unavailable_response"]) {
      const { p } = await person([[meetings[0]]]);
      await db().exec(
        `insert into private.mail_preferences(user_id,muted) values('${id(U.musicResp)}','{${muted}}')`,
      );
      await remove(p);
      expect(await claim("claim_mail_emails")).toEqual([]);
      expect(await outbox()).toEqual([
        { status: "cancelled", last_error: "muted_by_user" },
      ]);
    }
  });

  it("out, in and out again before it leaves is one mail with every open post", async () => {
    const { p, asg } = await person([[meetings[0]]]);
    await remove(p);
    await join(p);
    const again = await place(meetings[1], p);
    const other = await person2(meetings[2]);
    await remove(p);
    await remove(other.p);
    const jobs = await claim("claim_mail_emails");
    expect(
      jobs
        .map((j) =>
          (j.payload as { posts: LeftPost[] }).posts.map((q) => q.assignmentId),
        )
        .sort((a, b) => b.length - a.length),
    ).toEqual([[asg[0], again], [other.a]]);
    expect(await outbox()).toContainEqual({
      status: "cancelled",
      last_error: "superseded",
    });
  });

  it("out, in and out again by the Responsable leaves the mail that was waiting for them", async () => {
    const { p, asg } = await person([[meetings[0]]]);
    await remove(p);
    await join(p);
    await place(meetings[1], p);
    await remove(p, U.musicResp);
    const jobs = await claim("claim_mail_emails");
    expect(
      jobs.map((j) => [
        j.recipient,
        (j.payload as { posts: LeftPost[] }).posts.map((q) => q.assignmentId),
      ]),
    ).toEqual([[mail(U.musicResp), asg]]);
    expect(await outbox()).toEqual([
      { status: "processing", last_error: null },
    ]);
  });

  describe("a post whose text fails", () => {
    const signature =
      "private.assignment_email_content(private.assignment_email_outbox)";
    const failFor = (ids: string[]) =>
      db().exec(`alter function ${signature} rename to email_content_real;
        create function private.assignment_email_content(q private.assignment_email_outbox) returns jsonb language plpgsql as $f$
        begin
          if q.items->0->>'assignmentId' = any('{${ids.join(",")}}') then raise exception 'Falla de prueba'; end if;
          return private.email_content_real(q);
        end $f$`);
    const restore = () =>
      db().exec(`drop function ${signature};
        alter function private.email_content_real(private.assignment_email_outbox) rename to assignment_email_content`);

    it("does not take the other posts with it", async () => {
      const { p, asg } = await person([[meetings[0]], [meetings[1]]]);
      await failFor([asg[0]]);
      try {
        await remove(p);
        const [job] = await claim("claim_mail_emails");
        expect(
          (job.payload as { posts: LeftPost[] }).posts.map(
            (q) => q.assignmentId,
          ),
        ).toEqual([asg[1]]);
      } finally {
        await restore();
      }
    });

    it("if it is the only one, the mail stays to be looked at and the queue goes on", async () => {
      const { p, asg } = await person([[meetings[0]]]);
      await failFor(asg);
      try {
        await remove(p);
        await db().exec(
          `insert into private.mail_kinds(kind,class) values('test_notice','notice') on conflict do nothing;
           insert into private.mail_outbox(user_id,kind,class,fact) values('${id(U.soundResp)}','test_notice','notice','sigue')`,
        );
        expect((await claim("claim_mail_emails")).map((j) => j.kind)).toEqual([
          "test_notice",
        ]);
        expect(await outbox()).toContainEqual({
          status: "review",
          last_error: "content_error",
        });
      } finally {
        await restore();
      }
    });
  });

  it("the queue holds no name, title or date", async () => {
    const { p } = await person([[meetings[0]]]);
    await remove(p);
    const { rows } = await db().query<{ payload: object }>(
      "select payload from private.mail_outbox where kind='team_left_posts'",
    );
    expect(rows.map((r) => Object.keys(r.payload).sort())).toEqual([
      ["assignmentIds", "orgId", "personId", "teamId"],
    ]);
  });
});

describe("what is read is worked out each time", () => {
  const draftOf = (m: string, title: string) =>
    db()
      .exec(`with r as (insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
        values('${next()}','${org}','${m}',2,'${id(U.admin)}',now()+interval '30 days','${title}',current_date+30,'18:00') returning id)
      update public.meetings set draft_revision_id=(select id from r) where id='${m}'`);

  it("a draft is only a number for who does not plan", async () => {
    const draft = await meeting("Borrador secreto", 21, "draft");
    const { p, asg } = await person([[meetings[0]], [draft]]);
    await remove(p);
    const rows = await told();
    expect(countOf(rows, U.musicResp)).toBe(2);
    expect(await seenIds(U.musicResp)).toEqual([asg[0]]);
    expect(await seenIds(U.programResp)).toEqual(asg);
    expect(JSON.stringify(rows)).not.toContain("Borrador secreto");
    // Published, everybody who hears may read it.
    await db().exec(
      `update public.meeting_revisions set published_at=now() where meeting_id='${draft}';
       update public.meetings set published_revision_id=draft_revision_id,draft_revision_id=null,status='published' where id='${draft}'`,
    );
    expect(await seenIds(U.musicResp)).toEqual(asg);
  });

  it("a change not yet published is only for who plans", async () => {
    const m = await meeting("Culto publicado", 22);
    await draftOf(m, "Título sin publicar");
    const { p } = await person([[m]]);
    await remove(p);
    const [lead] = await seen(U.musicResp);
    expect(lead).toMatchObject({ title: "Culto publicado", time: "10:00" });
    const [planner] = await seen(U.programResp);
    expect(planner).toMatchObject({
      title: "Título sin publicar",
      time: "18:00",
    });
  });

  it("a post of an activity that only the draft has is a number for who does not plan", async () => {
    const m = await meeting("Culto con actividad nueva", 24);
    await draftOf(m, "Culto con actividad nueva");
    const { p } = await person([]);
    const [block, a] = [next(), next()];
    await db().exec(`
      insert into public.meeting_blocks(id,org_id,revision_id,name,sort_order,duration_seconds,team_id)
        select '${block}','${org}',draft_revision_id,'Actividad en borrador',1,600,'${x.teams.music}' from public.meetings where id='${m}';
      insert into public.assignments(id,org_id,meeting_id,block_id,person_id,team_id,status) values('${a}','${org}','${m}','${block}','${p}','${x.teams.music}','confirmed')`);
    await clean();
    await remove(p);
    expect(countOf(await told(), U.musicResp)).toBe(1);
    expect(await seenIds(U.musicResp)).toEqual([]);
    expect(await seenIds(U.programResp)).toEqual([a]);
  });

  it("a private rehearsal goes with the access to it", async () => {
    const rehearsal = await meeting("Ensayo que se pierde", 8);
    await db().exec(
      `update public.meetings set owner_team_id='${x.teams.music}' where id='${rehearsal}'`,
    );
    const { p, asg } = await person([[meetings[0]], [rehearsal]]);
    await remove(p);
    expect(await seenIds(U.musicResp)).toEqual(asg);
    await remove(P.musicResp);
    expect(await seenIds(U.musicResp)).not.toContain(asg[1]);
    expect(
      (
        await x.w.as(
          U.musicResp,
          "select 1 from public.assignment_notifications where payload_json::text like '%Ensayo que se pierde%'",
        )
      ).rows,
    ).toEqual([]);
    await x.w.save(U.musicResp, null, [
      { team: x.teams.music, level: "responsible" },
    ]);
    await join(P.musicResp);
  });

  it("a suspended Responsable has a number, and later only what they may read", async () => {
    const draft = await meeting("Borrador de la suspendida", 23, "draft");
    const { p, asg } = await person([[meetings[0]], [draft]]);
    const status = (to: string) =>
      db().exec(
        `update public.memberships set status='${to}' where user_id='${id(U.musicResp)}'`,
      );
    await status("suspended");
    await remove(p);
    const row = (await told()).find((r) => r.user_id === id(U.musicResp))!;
    expect(row.payload_json.count).toBe(2);
    expect(JSON.stringify(row)).not.toMatch(/Culto|Borrador|Guitarra/);
    expect(await seen(U.musicResp)).toEqual([]);
    expect(
      (await claim("claim_mail_emails")).map((j) => j.recipient),
    ).not.toContain(mail(U.musicResp));
    await status("approved");
    expect(await seenIds(U.musicResp)).toEqual([asg[0]]);
  });
});

it("the notice leaves 48 hours after the last of its meetings closes", async () => {
  const [a, b] = [await meeting("Uno", 3), await meeting("Dos", 4)];
  const { p } = await person([[a], [b]]);
  await remove(p);
  const expire = async (at = "now()+interval '49 hours'") => {
    await db().exec(`select private.expire_operational_notices(${at})`);
    return (await told()).filter((r) => r.kind === "team_left_posts").length;
  };
  const cancel = (m: string) =>
    db().exec(`update public.meetings set status='cancelled' where id='${m}'`);
  await cancel(a);
  expect(await expire()).toBe(3);
  await cancel(b);
  expect(await expire("now()")).toBe(3);
  expect(await expire()).toBe(0);
});

it("a notice whose posts were all deleted goes; with one left it stays", async () => {
  const { p, asg } = await person([
    [await meeting("Uno", 3)],
    [await meeting("Dos", 4)],
  ]);
  await remove(p);
  const after = async (deleted: string) => {
    await db()
      .exec(`delete from public.assignment_events where assignment_id='${deleted}';
      delete from public.assignments where id='${deleted}';
      select private.expire_operational_notices(now())`);
    return (await told()).filter((r) => r.kind === "team_left_posts").length;
  };
  expect(await after(asg[0])).toBe(3);
  expect(await after(asg[1])).toBe(0);
});

describe("the commented reverse", () => {
  const sql = readFileSync(MIGRATION, "utf8");
  const adjust = readFileSync(ADJUST, "utf8");
  const linesOf = (file: string) =>
    file
      .split("\n")
      .filter((l) => l.startsWith("-- reverse>"))
      .map((l) => l.slice("-- reverse> ".length))
      .join("\n");
  const reverse = linesOf(sql);
  const patched = `'remove_team_member','notify_unavailable_response','claim_mail_emails','mail_topic','expire_operational_notices'`;
  const defs = async (d: PGliteLike) =>
    (
      await d.query(
        `select p.oid::regprocedure::text f,pg_get_functiondef(p.oid) def,p.proacl::text acl from pg_proc p where p.proname in(${patched}) order by 1`,
      )
    ).rows;
  type PGliteLike = { query: (q: string) => Promise<{ rows: unknown[] }> };

  it("puts the five functions back, and the queue and the expiry keep working", async () => {
    const other = await e18World(KIND);
    const o = other.w.db;
    try {
      const before = await defs(o);
      // Up to solo_admin_nombra_responsables, which rewrites one of the five.
      await other.w.applyFrom(KIND, "20270218140100");
      await setMailQuiet(o);
      await o.exec(
        "update auth.users set email='u'||right(id::text,12)::int||'@example.invalid',email_confirmed_at=now()",
      );
      const after = await defs(o);
      expect(after).not.toEqual(before);
      for (const [status, lease] of [
        ["pending", "null"],
        ["retry", "null"],
        ["processing", "now()-interval '1 minute'"],
      ])
        await o.exec(
          `insert into private.mail_outbox(user_id,kind,class,fact,payload,status,attempts,lease_until,first_attempt_at)
           values('${id(U.musicResp)}','team_left_posts','notice','${status}','{}','${status}',${status === "pending" ? 0 : 1},${lease},now()-interval '3 minutes')`,
        );
      await o.exec(
        `insert into public.assignment_notifications(org_id,user_id,kind,payload_json) values
          ('${org}','${id(U.musicResp)}','team_left_posts','{"count":1}'),('${org}','${id(U.musicResp)}','replacement_needed','{}')`,
      );
      await o.exec(reverse);
      await o.exec(linesOf(adjust));
      expect(await defs(o)).toEqual(before);
      // The app could not read them any more; the others stay.
      expect(
        (
          await o.query(
            "select kind::text from public.assignment_notifications where kind in('team_left_posts','replacement_needed')",
          )
        ).rows,
      ).toEqual([{ kind: "replacement_needed" }]);
      await o.exec("select private.expire_operational_notices()");
      expect(
        (
          await o.query<{ jobs: unknown[] }>(
            `select public.claim_mail_emails('${sender}','${origin}',5) jobs`,
          )
        ).rows[0].jobs,
      ).toEqual([]);
      expect(
        (
          await o.query(
            "select distinct status from private.mail_outbox where kind='team_left_posts'",
          )
        ).rows,
      ).toEqual([{ status: "cancelled" }]);
      // Nothing left to take out: it says so instead of going on.
      await expect(o.exec(reverse)).rejects.toThrow(/expected the text once/);
      await o.exec("rollback").catch(() => {});
      await o.exec(sql);
      await o.exec(adjust);
      expect(await defs(o)).toEqual(after);
    } finally {
      await o.close();
    }
  }, 60_000);
});
