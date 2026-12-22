import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { e18World, P, U } from "../helpers/e18-world";
import { id, org, otherOrg } from "../helpers/access-world";
import { setMailQuiet } from "../helpers/mail-quiet";

// Avisos tanda 3 (S1-S7 of odd/tasks/avisos-tanda-3.md): nobody is left
// without hearing. Who stands in for a team, the «no puedo» mail, the notice
// two days before («Faltan responder») and the notice of a cancelled meeting.
// Always through the public functions, the real job function with a fixed
// clock, or the real triggers. Fictitious data only.
const KINDS = "supabase/migrations/20270218123400_team_notice_kinds.sql";
const MIGRATION = "supabase/migrations/20270218123500_team_notices.sql";
// Adds who can read a rehearsal to the functions of MIGRATION: goes after it.
const REHEARSALS =
  "supabase/migrations/20270218123700_team_notice_rehearsals.sql";
const sender = "crono@example.invalid",
  origin = "https://crono.example.invalid";
const guitar = id(910),
  bass = id(911),
  console_ = id(912),
  template = id(913);
const BA = "America/Argentina/Buenos_Aires";

let x: Awaited<ReturnType<typeof e18World>>;
const db = () => x.w.db;
const music = () => x.teams.music;
const sound = () => x.teams.sound;
const program = () => x.teams.program;

// Buenos Aires today plus an offset, as text: the job counts days there.
const day = async (offset: number) =>
  (
    await db().query<{ d: string }>(
      `select ((now() at time zone '${BA}')::date+${offset})::text d`,
    )
  ).rows[0].d;
// A fixed clock: that day at that Buenos Aires time (always UTC-3).
const at = (date: string, time: string) => `'${date} ${time}-03'::timestamptz`;

type Snap = { meetingId: string; version: number };
const meta = (date: string, time = "10:00", title = "Domingo del equipo") =>
  JSON.stringify({
    title,
    date,
    startLocalTime: time,
    timezone: BA,
    meetingTypeId: null,
    seriesId: null,
  });
// A draft meeting made from the template: 2 Guitarra (music), 1 Bajo (music,
// critical) and 1 Consola (sound). Nobody is placed yet.
const draft = async (date: string, time = "10:00") =>
  (
    await x.w.as<{ s: Snap }>(
      U.admin,
      `select public.create_editor_meeting('${org}','${meta(date, time)}'::jsonb,'${template}') s`,
    )
  ).rows[0].s.meetingId;
const positions = async (meetingId: string, role: string) =>
  (
    await db().query<{ id: string }>(
      `select p.id from public.meeting_required_positions p join public.roles r on r.id=p.role_id
        where p.meeting_id='${meetingId}' and r.name='${role}' order by p.quantity_index`,
    )
  ).rows.map((r) => r.id);
let seq = 0;
const place = async (
  meetingId: string,
  person: string,
  role: string,
  index = 0,
  status = "pending",
) => {
  const pos = (await positions(meetingId, role))[index];
  const aid = id(5000 + seq++);
  await db().exec(
    `insert into public.assignments(id,org_id,meeting_id,position_id,person_id,status)
     values('${aid}','${org}','${meetingId}','${pos}','${person}','${status}')`,
  );
  return aid;
};
const publish = async (
  meetingId: string,
  date: string,
  time = "10:00",
  by: number = U.admin,
) => {
  const { version, blocks } = (
    await db().query<{ version: number; blocks: unknown }>(
      `select m.version, coalesce((select jsonb_agg(b) from jsonb_array_elements(private.editor_snapshot(m.id)->'blocks') b),'[]') as blocks
         from public.meetings m where m.id='${meetingId}'`,
    )
  ).rows[0];
  await x.w.as(
    by,
    `select public.publish_editor_snapshot('${meetingId}',${version},'${meta(date, time)}'::jsonb,'${JSON.stringify(blocks)}'::jsonb)`,
  );
};
// A published meeting two days ahead (the job's window) with a few people.
const ahead = async (time = "10:00", offset = 2) => {
  const date = await day(offset);
  const m = await draft(date, time);
  return { m, date };
};
// More Guitarra places (quantity 3 and up) of the music team.
const morePositions = (meetingId: string, last: number) =>
  db().exec(
    `insert into public.meeting_required_positions(org_id,meeting_id,team_id,role_id,priority,quantity_index)
     select '${org}','${meetingId}','${music()}','${guitar}','required',g from generate_series(3,${last}) g`,
  );
const cancel = async (meetingId: string, by?: number) => {
  try {
    await db().exec(
      `begin;
     ${by === undefined ? "" : `select set_config('request.jwt.claim.sub','${id(by)}',true);`}
     update public.meetings set status='cancelled' where id='${meetingId}';
     commit;`,
    );
  } catch (e) {
    // A refused cancellation must not leave the transaction open for the next test.
    await db().exec("rollback");
    throw e;
  }
};
// A running meeting cannot be cancelled through the table (the live guard
// refuses it): cancel it silently and ask the notice function directly.
const cancelWhileLive = async (meetingId: string) => {
  await db().exec(
    `set session_replication_role=replica;
     update public.meetings set status='cancelled' where id='${meetingId}';
     set session_replication_role=origin`,
  );
  await db().exec(`select private.notify_team_cancelled('${meetingId}')`);
};
// A silent move of the meeting to the past (a published revision is immutable).
const toThePast = (meetingId: string) =>
  db().exec(
    `set session_replication_role=replica;
     update public.meetings set date=current_date-2 where id='${meetingId}';
     update public.meeting_revisions set local_date=current_date-2,scheduled_start=now()-interval '2 days' where id=(select published_revision_id from public.meetings where id='${meetingId}');
     set session_replication_role=origin;`,
  );
const started = (meetingId: string) =>
  db().exec(
    `insert into public.meeting_live_state(meeting_id,org_id,revision_id,status,started_at,version)
     select id,org_id,published_revision_id,'running',now(),1 from public.meetings where id='${meetingId}'`,
  );
const run = async (now?: string) =>
  (
    await db().query<{ n: number }>(
      `select private.send_team_pending_notices(${now ?? "clock_timestamp()"}) n`,
    )
  ).rows[0].n;

type Notice = {
  user_id: string;
  meeting_id: string;
  payload_json: Record<string, unknown>;
};
const notices = async (kind: string, meetingId?: string) =>
  (
    await db().query<Notice>(
      `select user_id,meeting_id,payload_json from public.assignment_notifications
        where kind::text='${kind}' ${meetingId ? `and meeting_id='${meetingId}'` : ""}
        order by created_at,id`,
    )
  ).rows;
const heard = async (kind: string, meetingId: string) =>
  (await notices(kind, meetingId)).map((n) => n.user_id).sort();
const users = (...n: number[]) => n.map((u) => id(u)).sort();
type Mail = {
  user_id: string;
  kind: string;
  class: string;
  fact: string;
  status: string;
  last_error: string | null;
  payload: Record<string, unknown>;
};
const mails = async (kind?: string) =>
  (
    await db().query<Mail>(
      `select user_id,kind,class,fact,status,last_error,payload from private.mail_outbox
        where kind in ('team_pending','team_cancelled') ${kind ? `and kind='${kind}'` : ""} order by created_at,id`,
    )
  ).rows;
const claim = async () => {
  await db().exec("set role service_role");
  try {
    return (
      await db().query<{ jobs: { kind: string; payload: unknown }[] }>(
        "select public.claim_mail_emails($1,$2,5) jobs",
        [sender, origin],
      )
    ).rows[0].jobs;
  } finally {
    await db().exec("reset role");
  }
};
const people = async (team: string, except: string | null, orgId = org) =>
  (
    await db().query<{ user_id: string }>(
      `select user_id from private.team_notice_people('${orgId}','${team}',${except ? `'${except}'` : "null"})`,
    )
  ).rows
    .map((r) => r.user_id)
    .sort();
// A person with an account who can answer: user, person, profile and member.
let extra = 0;
const addPerson = async (first: string) => {
  const n = 2000 + extra++;
  await db().exec(
    `insert into auth.users(id,email,email_confirmed_at) values('${id(n)}','e${n}@example.invalid',now());
     update public.profiles set approved_at=now(),profile_completed_at=now() where user_id='${id(n)}';
     insert into public.people(id,org_id,first_name,last_name) values('${id(n + 500)}','${org}','${first}','Demo');
     update public.profiles set person_id='${id(n + 500)}',org_id='${org}' where user_id='${id(n)}';
     insert into public.memberships(org_id,user_id,status) values('${org}','${id(n)}','approved')`,
  );
  return id(n + 500);
};
const withoutGrants = (user: number) =>
  db().exec(
    `create temp table saved_grants as select * from public.permission_grants
      where org_id='${org}' and subject_user_id='${id(user)}' and permission::text in ('read_agenda','plan');
     delete from public.permission_grants
      where org_id='${org}' and subject_user_id='${id(user)}' and permission::text in ('read_agenda','plan')`,
  );
const withGrants = () =>
  db().exec(
    "insert into public.permission_grants select * from saved_grants; drop table saved_grants",
  );
// The meeting becomes a private rehearsal of that team.
const rehearsalOf = (meetingId: string, team: string) =>
  db().exec(
    `update public.meetings set owner_team_id='${team}' where id='${meetingId}'`,
  );
const setLevel = (user: number, team: string, level: string) =>
  db().exec(
    `update public.area_roles set level='${level}' where org_id='${org}' and user_id='${id(user)}' and team_id='${team}'`,
  );
const noProgram = () =>
  db().exec(
    `delete from public.area_roles where org_id='${org}' and team_id='${program()}'`,
  );
// Who the mail of a «no puedo» goes to: the real outbox, then the worker's read.
const declineMail = async (assignment: string, by: number) => {
  await db().exec(
    `delete from private.assignment_email_outbox;
     begin;
     select set_config('request.jwt.claim.sub','${id(by)}',true);
     update public.assignments set status='unavailable',responded_at=now() where id='${assignment}';
     commit;`,
  );
  const jobs = (
    await db().query<{
      jobs: { recipient: string; message: { kind: string } }[];
    }>("select public.claim_assignment_emails($1,$2,5) jobs", [sender, origin])
  ).rows[0].jobs;
  return jobs
    .filter((j) => j.message.kind === "planner_unavailable_response")
    .map((j) => j.recipient)
    .sort();
};
const email = (user: number) =>
  `u${String(id(user)).slice(-3)}@example.invalid`;

let savedRoles = false;
beforeAll(async () => {
  x = await e18World();
  await db().exec(`
    update auth.users set email='u'||right(id::text,3)||'@example.invalid',email_confirmed_at=now();
    insert into public.roles(id,org_id,team_id,name) values
      ('${guitar}','${org}','${x.teams.music}','Guitarra'),('${bass}','${org}','${x.teams.music}','Bajo'),
      ('${console_}','${org}','${x.teams.sound}','Consola');
    insert into public.meeting_templates(id,org_id,name,definition_json) values
     ('${template}','${org}','Domingo','{"blocks":[],"requiredPositions":[
       {"teamId":"${x.teams.music}","roleId":"${guitar}","priority":"required","quantity":2},
       {"teamId":"${x.teams.music}","roleId":"${bass}","priority":"critical","quantity":1},
       {"teamId":"${x.teams.sound}","roleId":"${console_}","priority":"required","quantity":1}]}');
    create table pg_temp_saved_roles as select * from public.area_roles where org_id='${org}';
    create table pg_temp_saved_grants as select * from public.permission_grants where org_id='${org}';
    create table pg_temp_saved_members as select * from public.memberships;`);
  savedRoles = true;
  await setMailQuiet(db());
}, 120_000);
afterAll(async () => await db().close());
beforeEach(async () => {
  if (!savedRoles) return;
  await db().exec(
    `set session_replication_role=replica;
     delete from private.mail_outbox; delete from private.mail_preferences;
     delete from public.assignment_notifications; delete from private.assignment_email_outbox;
     delete from public.area_roles where org_id='${org}';
     insert into public.area_roles select * from pg_temp_saved_roles;
     delete from public.permission_grants where org_id='${org}';
     insert into public.permission_grants select * from pg_temp_saved_grants;
     update public.memberships m set status=s.status from pg_temp_saved_members s where s.id=m.id;
     update public.teams set active=true where org_id='${org}';
     update public.meetings set status='cancelled' where status='published' and org_id='${org}';
     delete from public.meeting_live_state;
     set session_replication_role=origin;`,
  );
  await setMailQuiet(db());
});

describe("registration", () => {
  it("both kinds are notice mail, through their own switches", async () => {
    expect(
      (
        await db().query(
          "select kind,class from private.mail_kinds where kind in ('team_pending','team_cancelled') order by 1",
        )
      ).rows,
    ).toEqual([
      { kind: "team_cancelled", class: "notice" },
      { kind: "team_pending", class: "notice" },
    ]);
    expect(
      (
        await db().query<{ k: string; t: string }>(
          "select k,private.mail_topic(k) t from unnest(array['team_pending','team_cancelled']) k order by 1",
        )
      ).rows,
    ).toEqual([
      { k: "team_cancelled", t: "topic_mine" },
      { k: "team_pending", t: "topic_asks" },
    ]);
  });

  it("the in-app kinds exist", async () => {
    expect(
      (
        await db().query<{ e: string }>(
          "select enumlabel e from pg_enum where enumtypid='public.assignment_notice_kind'::regtype and enumlabel in ('team_pending','team_cancelled') order by 1",
        )
      ).rows.map((r) => r.e),
    ).toEqual(["team_cancelled", "team_pending"]);
  });

  it("anon and a signed-in user cannot call any new private function", async () => {
    const fake = id(1);
    for (const who of [null, U.admin])
      for (const sql of [
        `select private.team_responsibles('${org}','${fake}',null)`,
        `select private.team_notice_people('${org}','${fake}',null)`,
        `select private.team_pending_people('${fake}','${fake}',null)`,
        `select private.send_team_pending_notices()`,
        `select private.meeting_notice_teams('${fake}')`,
        `select private.notify_team_cancelled('${fake}')`,
        `select private.queue_team_cancelled_notices()`,
        `select private.queue_team_notice_mail()`,
        `select private.team_pending_mail_open('${id(U.musicResp)}','${fake}:${fake}:2026-12-27')`,
        `select private.team_cancelled_mail_open('${id(U.musicResp)}','${fake}:${fake}')`,
      ])
        expect(await x.outcome(who, sql), sql).toMatch(
          /permission denied|does not exist/i,
        );
  });
});

describe("S1 · who stands in for a team", () => {
  it("is the team's Responsables, and nobody else while there is one", async () => {
    expect(await people(music(), null)).toEqual(users(U.musicResp));
    expect(await people(sound(), null)).toEqual(users(U.soundResp));
    expect(await people(program(), null)).toEqual(users(U.programResp));
  });

  it("leaves out the person excluded, and goes up a level when none is left", async () => {
    expect(await people(music(), id(U.musicResp))).toEqual(
      users(U.programResp),
    );
    // Two Responsables: the other one still hears it, no stand-in.
    await db().exec(
      `insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(U.pastor)}','${music()}','responsible')`,
    );
    expect(await people(music(), id(U.musicResp))).toEqual(users(U.pastor));
    expect(await people(music(), null)).toEqual(users(U.musicResp, U.pastor));
  });

  it("goes to the Responsables of Programa, then to who reviews", async () => {
    await setLevel(U.soundResp, sound(), "collaborator");
    expect(await people(sound(), null)).toEqual(users(U.programResp));
    await noProgram();
    // review_recipients: administration, or who plans and publishes.
    expect(await people(sound(), null)).toEqual(users(U.admin));
    const same = (
      await db().query<{ user_id: string }>(
        `select user_id from private.review_recipients('${org}',null)`,
      )
    ).rows
      .map((r) => r.user_id)
      .sort();
    expect(await people(sound(), null)).toEqual(same);
    expect(await people(sound(), id(U.admin))).toEqual([]);
  });

  it("does not count a Responsable that is suspended or whose team is off", async () => {
    await db().exec(
      `update public.memberships set status='suspended' where org_id='${org}' and user_id='${id(U.musicResp)}'`,
    );
    expect(await people(music(), null)).toEqual(users(U.programResp));
    await db().exec(
      `update public.memberships set status='approved' where org_id='${org}' and user_id='${id(U.musicResp)}';
       update public.profiles set approved_at=null where user_id='${id(U.musicResp)}'`,
    );
    expect(await people(music(), null)).toEqual(users(U.programResp));
    await db().exec(
      `update public.profiles set approved_at=now() where user_id='${id(U.musicResp)}';
       update public.teams set active=false where id='${music()}'`,
    );
    expect(await people(music(), null)).toEqual([]);
  });

  it("never reaches outside the organization", async () => {
    // A team of another organization has nobody here, and the other way round.
    expect(await people(music(), null, otherOrg)).toEqual([]);
    expect(await people(x.w.foreignTeam, null)).toEqual([]);
    // Inside its own organization the foreign team goes up as well: to who reviews.
    expect(await people(x.w.foreignTeam, null, otherOrg)).toEqual(
      users(U.foreignAdmin),
    );
    await db().exec(
      `insert into public.area_roles(org_id,user_id,team_id,level) values('${otherOrg}','${id(U.foreignResp)}','${x.w.foreignTeam}','responsible')`,
    );
    expect(await people(x.w.foreignTeam, null, otherOrg)).toEqual(
      users(U.foreignResp),
    );
    // Every stand-in of this organization belongs to it.
    await setLevel(U.musicResp, music(), "collaborator");
    await noProgram();
    for (const who of [
      await people(music(), null),
      await people(sound(), null),
    ])
      for (const u of [U.foreignAdmin, U.foreignResp])
        expect(who).not.toContain(id(u));
  });
});

describe("S2 · the «no puedo» mail", () => {
  const setup = async () => {
    const { m, date } = await ahead("10:00", 20);
    const sofia = await place(m, P.musicCollab, "Guitarra");
    const marta = await place(m, P.musicResp, "Guitarra", 1);
    const luis = await place(m, P.soundCollab, "Consola");
    await publish(m, date);
    return { m, sofia, marta, luis };
  };

  it("keeps going to the team's Responsable when there is one", async () => {
    const { sofia } = await setup();
    expect(await declineMail(sofia, U.musicCollab)).toEqual([
      email(U.musicResp),
    ]);
  });

  it("goes to Programa when the team has no Responsable", async () => {
    const { luis } = await setup();
    await setLevel(U.soundResp, sound(), "collaborator");
    expect(await declineMail(luis, U.soundCollab)).toEqual([
      email(U.programResp),
    ]);
  });

  it("goes to whoever reviews when Programa has none either", async () => {
    const { luis } = await setup();
    await setLevel(U.soundResp, sound(), "collaborator");
    await noProgram();
    expect(await declineMail(luis, U.soundCollab)).toEqual([email(U.admin)]);
  });

  it("goes to Programa when the only Responsable is who said «no puedo»", async () => {
    const { marta, m } = await setup();
    expect(await declineMail(marta, U.musicResp)).toEqual([
      email(U.programResp),
    ]);
    // The in-app notice keeps its audience: everyone who could replace, not the one who said it.
    expect((await heard("planner_unavailable_response", m)).sort()).toEqual(
      users(U.admin, U.programResp),
    );
  });

  it("goes to the other Responsable, not to a stand-in, when one says no about their own place", async () => {
    const { marta } = await setup();
    await x.w.save(U.pastor, null, [{ team: music(), level: "responsible" }]);
    expect(await declineMail(marta, U.musicResp)).toEqual([email(U.pastor)]);
  });

  it("in a rehearsal Programa cannot read, goes to whoever reviews", async () => {
    const { luis, m } = await setup();
    await rehearsalOf(m, sound());
    await setLevel(U.soundResp, sound(), "collaborator");
    expect(await declineMail(luis, U.soundCollab)).toEqual([email(U.admin)]);
  });

  it("does not use a Responsable who is suspended", async () => {
    const { sofia } = await setup();
    await db().exec(
      `update public.memberships set status='suspended' where org_id='${org}' and user_id='${id(U.musicResp)}'`,
    );
    expect(await declineMail(sofia, U.musicCollab)).toEqual([
      email(U.programResp),
    ]);
  });

  it("a stand-in who gets no in-app notice gets no mail (the audience is not widened)", async () => {
    const { luis, m } = await setup();
    await setLevel(U.soundResp, sound(), "collaborator");
    await declineMail(luis, U.soundCollab);
    // The stand-in is a planner recipient, so the notice exists for them.
    expect(await heard("planner_unavailable_response", m)).toContain(
      id(U.programResp),
    );
  });
});

describe("S3 · two days before", () => {
  const now0 = async () => at(await day(0), "09:00");
  // Sofía and Ana have not answered (Ana said «no sé»), Pedro has no account,
  // Marta (the Responsable) has not answered either, Luis confirmed.
  const setup = async (time = "10:00", offset = 2) => {
    const { m, date } = await ahead(time, offset);
    await place(m, P.musicCollab, "Guitarra");
    await place(m, P.plain, "Guitarra", 1, "unsure");
    await place(m, P.noAccount, "Bajo");
    await place(m, P.soundCollab, "Consola", 0, "confirmed");
    await publish(m, date, time);
    return { m, date };
  };

  it("gives each Responsable one notice per team with who has not answered", async () => {
    const { m, date } = await setup();
    expect(await run(await now0())).toBe(1);
    const got = await notices("team_pending", m);
    expect(got).toHaveLength(1);
    expect(got[0].user_id).toBe(id(U.musicResp));
    expect(got[0].payload_json).toEqual({
      title: "Domingo del equipo",
      date,
      time: "10:00",
      team: "Música",
      teamId: music(),
      people: ["Ana", "Sofía"],
      peopleTotal: 2,
      daysLeft: 2,
    });
  });

  it("counts «no sé» as not answered, and a confirmed or declined place as answered", async () => {
    const { m } = await setup();
    await db().exec(
      `update public.assignments set status='unavailable' where meeting_id='${m}' and person_id='${P.plain}'`,
    );
    await run(await now0());
    expect((await notices("team_pending", m))[0].payload_json.people).toEqual([
      "Sofía",
    ]);
  });

  it("does not list a person without an account, an inactive person or one whose account is suspended", async () => {
    const { m } = await setup();
    // Pedro (no account) is placed and pending already: he is never listed.
    await db().exec(
      `update public.people set active=false where id='${P.plain}'`,
    );
    await run(await now0());
    expect((await notices("team_pending", m))[0].payload_json.people).toEqual([
      "Sofía",
    ]);
    await db().exec(
      `update public.people set active=true where id='${P.plain}';
       delete from public.assignment_notifications;
       update public.memberships set status='suspended' where org_id='${org}' and user_id='${id(U.musicCollab)}'`,
    );
    await run(await now0());
    expect((await notices("team_pending", m))[0].payload_json.people).toEqual([
      "Ana",
    ]);
  });

  it("is once per meeting, date, team and person: the second run adds nothing", async () => {
    const { m } = await setup();
    expect(await run(await now0())).toBe(1);
    expect(await run(await now0())).toBe(0);
    expect(await notices("team_pending", m)).toHaveLength(1);
    expect(await mails("team_pending")).toHaveLength(1);
  });

  it("is told again when the meeting moves to another date", async () => {
    const { m, date } = await setup();
    await run(await now0());
    const next = await day(1);
    await publish(m, next, "18:00");
    await run(await now0());
    const got = (await notices("team_pending", m)).filter(
      (n) => n.user_id === id(U.musicResp),
    );
    expect(got.map((n) => n.payload_json.date)).toEqual([date, next]);
    expect(got[1].payload_json.daysLeft).toBe(1);
    expect(
      (await mails("team_pending")).filter(
        (r) => r.user_id === id(U.musicResp),
      ),
    ).toHaveLength(2);
  });

  it("is sent only for a published meeting from today to two days ahead", async () => {
    const out = await setup("10:00", 3);
    expect(await run(await now0())).toBe(0);
    const near = await ahead("10:00", 2);
    await place(near.m, P.musicCollab, "Guitarra");
    // A draft says nothing.
    expect(await run(await now0())).toBe(0);
    await publish(near.m, near.date);
    await cancel(near.m);
    expect(await run(await now0())).toBe(0);
    expect(await notices("team_pending", out.m)).toEqual([]);
  });

  it("is sent only to a meeting that starts in 24 hours or more", async () => {
    const date = await day(1);
    const m = await draft(date);
    await place(m, P.musicCollab, "Guitarra");
    await publish(m, date, "10:00");
    expect(await run(at(await day(0), "10:01"))).toBe(0);
    expect(await run(at(await day(0), "09:59"))).toBe(1);
  });

  it("a meeting that started or is past gets nothing", async () => {
    const { m } = await setup();
    await started(m);
    expect(await run(await now0())).toBe(0);
    await toThePast(m);
    expect(await run(await now0())).toBe(0);
  });

  it("follows the rehearsal rule: a team that withdrew or is not invited hears nothing", async () => {
    const { m } = await setup();
    await db().exec(
      `update public.assignments set status='pending' where meeting_id='${m}' and person_id='${P.soundCollab}';
       update public.meetings set owner_team_id='${music()}' where id='${m}';
       insert into public.rehearsal_invitations(org_id,meeting_id,team_id,status,invited_by)
       values('${org}','${m}','${sound()}','withdrawn','${id(U.admin)}')`,
    );
    await run(await now0());
    expect(await heard("team_pending", m)).toEqual(users(U.musicResp));
    await db().exec(
      `update public.rehearsal_invitations set status='pending' where meeting_id='${m}'`,
    );
    await db().exec("delete from public.assignment_notifications");
    await run(await now0());
    expect(await heard("team_pending", m)).toEqual(users(U.musicResp));
    await db().exec(
      `update public.rehearsal_invitations set status='accepted' where meeting_id='${m}'`,
    );
    await run(await now0());
    expect(await heard("team_pending", m)).toEqual(
      users(U.musicResp, U.soundResp),
    );
  });

  it("a rehearsal of a team without Responsable tells whoever reviews, not Programa, who cannot read it", async () => {
    const { m } = await setup();
    await rehearsalOf(m, music());
    await setLevel(U.musicResp, music(), "collaborator");
    await run(await now0());
    expect(await heard("team_pending", m)).toEqual(users(U.admin));
    expect(await mails("team_pending")).toHaveLength(1);
    // Still true when the mail goes out.
    expect(
      (await claim()).filter((j) => j.kind === "team_pending"),
    ).toHaveLength(1);
  });

  it("a team that answered, or has nobody, gets nothing", async () => {
    const { m } = await setup();
    await run(await now0());
    expect(await heard("team_pending", m)).toEqual(users(U.musicResp));
  });

  it("goes to Programa when the team has no Responsable, marked as a stand-in", async () => {
    const { m } = await setup();
    await setLevel(U.musicResp, music(), "collaborator");
    await run(await now0());
    const got = await notices("team_pending", m);
    expect(got.map((n) => n.user_id)).toEqual([id(U.programResp)]);
    expect(got[0].payload_json.standIn).toBe(true);
    expect((await mails("team_pending"))[0].payload.standIn).toBe(true);
  });

  it("goes to whoever reviews when Programa has none, and never outside the organization", async () => {
    const { m } = await setup();
    await setLevel(U.musicResp, music(), "collaborator");
    await noProgram();
    await run(await now0());
    expect(await heard("team_pending", m)).toEqual(users(U.admin));
  });

  it("a Responsable is not marked as a stand-in", async () => {
    const { m } = await setup();
    await run(await now0());
    expect(
      (await notices("team_pending", m))[0].payload_json,
    ).not.toHaveProperty("standIn");
  });

  it("does not go to a Responsable who is suspended or cannot read the meeting", async () => {
    const { m } = await setup();
    await db().exec(
      `update public.memberships set status='suspended' where org_id='${org}' and user_id='${id(U.musicResp)}'`,
    );
    await run(await now0());
    expect(await heard("team_pending", m)).toEqual(users(U.programResp));
    await db().exec(
      `update public.memberships set status='approved' where org_id='${org}' and user_id='${id(U.musicResp)}';
       delete from public.assignment_notifications`,
    );
    await withoutGrants(U.musicResp);
    try {
      await run(await now0());
      expect(await heard("team_pending", m)).toEqual([]);
    } finally {
      await withGrants();
    }
  });

  it("does not tell a Responsable about their own pending answer", async () => {
    const { m, date } = await ahead();
    await place(m, P.musicResp, "Guitarra");
    await publish(m, date);
    expect(await run(await now0())).toBe(0);
    await place(m, P.musicCollab, "Guitarra", 1);
    await run(await now0());
    expect((await notices("team_pending", m))[0].payload_json).toMatchObject({
      people: ["Sofía"],
      peopleTotal: 1,
    });
  });

  it("two teams and one person: one notice for each team", async () => {
    const { m } = await setup();
    await db().exec(
      `insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(U.musicResp)}','${sound()}','responsible')`,
    );
    await db().exec(
      `update public.assignments set status='pending' where meeting_id='${m}' and person_id='${P.soundCollab}'`,
    );
    await run(await now0());
    const got = (await notices("team_pending", m)).filter(
      (n) => n.user_id === id(U.musicResp),
    );
    expect(got.map((n) => n.payload_json.team).sort()).toEqual([
      "Música",
      "Sonido",
    ]);
    expect(await mails("team_pending")).toHaveLength(3);
  });

  it("caps the names at five and keeps the real total", async () => {
    const { m, date } = await ahead();
    await morePositions(m, 10);
    for (let i = 0; i < 7; i++)
      await place(m, await addPerson(`Persona${i}`), "Guitarra", i + 2);
    await publish(m, date);
    await run(await now0());
    expect((await notices("team_pending", m))[0].payload_json).toMatchObject({
      people: ["Persona0", "Persona1", "Persona2", "Persona3", "Persona4"],
      peopleTotal: 7,
    });
  });

  it("another organization never hears it", async () => {
    const { m } = await setup();
    await run(await now0());
    const all = await heard("team_pending", m);
    for (const u of [U.foreignAdmin, U.foreignResp])
      expect(all).not.toContain(id(u));
    expect((await mails("team_pending")).map((r) => r.user_id)).not.toContain(
      id(U.foreignAdmin),
    );
  });

  it("carries no notes, reasons, emails or phones", async () => {
    const { m } = await setup();
    await db().exec(
      `update public.assignments set manager_note='llamar a 1155550000 o a@ejemplo.org' where meeting_id='${m}'`,
    );
    await run(await now0());
    const text = JSON.stringify([
      ...(await notices("team_pending", m)).map((n) => n.payload_json),
      ...(await mails("team_pending")).map((r) => r.payload),
    ]);
    expect(text).not.toMatch(/@|1155|llamar|note|reason|phone|email/i);
  });

  it("queues one mail with the fact «meeting:team:date»", async () => {
    const { m, date } = await setup();
    await run(await now0());
    const rows = await mails("team_pending");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      user_id: id(U.musicResp),
      class: "notice",
      status: "pending",
      fact: `${m}:${music()}:${date}`,
    });
    expect(rows[0].payload).toEqual({
      meetingId: m,
      title: "Domingo del equipo",
      date,
      time: "10:00",
      team: "Música",
      teamId: music(),
      people: ["Ana", "Sofía"],
      peopleTotal: 2,
    });
  });

  it("is part of the daily job, before the notice to planning", async () => {
    const { m } = await setup();
    expect(
      await db().query("select private.send_assignment_reminders(now())"),
    ).toBeTruthy();
    expect(await heard("team_pending", m)).toEqual(users(U.musicResp));
  });
});

describe("S4 · no doubles", () => {
  const unsure = async () => {
    const { m, date } = await ahead();
    const a = await place(m, P.musicCollab, "Guitarra", 0, "unsure");
    await publish(m, date);
    return { m, a };
  };
  const planning = async (m: string) =>
    (await heard("planner_unsure_pending", m)).sort();

  it("who gets the team notice does not also get «aún no lo sé» for that team", async () => {
    const { m } = await unsure();
    await db().query("select private.send_assignment_reminders(now())");
    expect(await heard("team_pending", m)).toEqual(users(U.musicResp));
    const got = await planning(m);
    expect(got).not.toContain(id(U.musicResp));
    // The others who get it today keep getting it.
    expect(got).toEqual(users(U.admin, U.programResp));
  });

  it("without the team notice, planning still hears it as before", async () => {
    const { m } = await unsure();
    await db().exec(
      "delete from public.assignment_notifications where kind::text='team_pending'",
    );
    await db().query("select private.send_planner_unsure_notices()");
    expect(await planning(m)).toEqual(
      users(U.admin, U.musicResp, U.programResp),
    );
  });

  it("a Responsable whose own «no sé» is the only one still gets it", async () => {
    const { m, date } = await ahead();
    await place(m, P.musicResp, "Guitarra", 0, "unsure");
    await publish(m, date);
    await db().query("select private.send_assignment_reminders(now())");
    expect(await heard("team_pending", m)).toEqual([]);
    expect(await planning(m)).toContain(id(U.musicResp));
  });

  it("the team notice of another date does not hide it", async () => {
    const { m } = await unsure();
    await db().exec(
      `insert into public.assignment_notifications(org_id,user_id,meeting_id,kind,payload_json)
       values('${org}','${id(U.musicResp)}','${m}','team_pending','{"title":"x","date":"2020-01-01","teamId":"${music()}"}')`,
    );
    await db().query("select private.send_planner_unsure_notices()");
    expect(await planning(m)).toContain(id(U.musicResp));
  });
});

describe("S5 · a cancelled meeting", () => {
  const setup = async () => {
    const { m, date } = await ahead("10:00", 20);
    await place(m, P.musicCollab, "Guitarra");
    await place(m, P.soundCollab, "Consola");
    await publish(m, date);
    return { m, date };
  };

  it("tells each Responsable of a team with people or places, once", async () => {
    const { m, date } = await setup();
    await cancel(m);
    const got = await notices("team_cancelled", m);
    expect(got.map((n) => n.user_id).sort()).toEqual(
      users(U.musicResp, U.soundResp),
    );
    expect(
      got.find((n) => n.user_id === id(U.musicResp))!.payload_json,
    ).toEqual({
      title: "Domingo del equipo",
      date,
      time: "10:00",
      teams: ["Música"],
      teamIds: [music()],
    });
    const mail = await mails("team_cancelled");
    expect(mail).toHaveLength(2);
    expect(mail.find((r) => r.user_id === id(U.musicResp))).toMatchObject({
      class: "notice",
      status: "pending",
      fact: `${m}:${music()}`,
      payload: {
        meetingId: m,
        title: "Domingo del equipo",
        date,
        time: "10:00",
        teams: ["Música"],
      },
    });
    expect(mail[0].payload).not.toHaveProperty("teamIds");
  });

  it("a team with a required place and nobody placed counts, one with none does not", async () => {
    const { m, date } = await ahead("10:00", 20);
    await publish(m, date);
    await db().exec(
      `update public.meeting_required_positions set priority='optional' where meeting_id='${m}' and team_id='${sound()}'`,
    );
    await cancel(m);
    expect(await heard("team_cancelled", m)).toEqual(users(U.musicResp));
  });

  it("a «no puedo» and a replaced place do not count", async () => {
    const { m, date } = await ahead("10:00", 20);
    await place(m, P.soundCollab, "Consola", 0, "unavailable");
    await publish(m, date);
    await db().exec(
      `update public.meeting_required_positions set priority='optional' where meeting_id='${m}' and team_id='${sound()}'`,
    );
    await cancel(m);
    expect(await heard("team_cancelled", m)).toEqual(users(U.musicResp));
  });

  it("one per person even with several teams", async () => {
    const { m } = await setup();
    await db().exec(
      `insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(U.musicResp)}','${sound()}','responsible')`,
    );
    await cancel(m);
    const mine = (await notices("team_cancelled", m)).filter(
      (n) => n.user_id === id(U.musicResp),
    );
    expect(mine).toHaveLength(1);
    expect(mine[0].payload_json.teams).toEqual(["Música", "Sonido"]);
    expect(
      (await mails("team_cancelled")).filter(
        (r) => r.user_id === id(U.musicResp),
      ),
    ).toHaveLength(1);
  });

  it("not to whoever cancels", async () => {
    const { m } = await setup();
    await cancel(m, U.musicResp);
    expect(await heard("team_cancelled", m)).toEqual(users(U.soundResp));
  });

  it("not to someone who already hears «meeting_cancelled» for a place of their own", async () => {
    const { m, date } = await ahead("10:00", 20);
    await place(m, P.musicResp, "Guitarra");
    await place(m, P.soundCollab, "Consola");
    await publish(m, date);
    await cancel(m);
    expect(await heard("team_cancelled", m)).toEqual(users(U.soundResp));
    expect(await heard("meeting_cancelled", m)).toEqual(
      users(U.musicResp, U.soundCollab),
    );
  });

  it("a team without a Responsable notifies nobody else", async () => {
    const { m } = await setup();
    await setLevel(U.soundResp, sound(), "collaborator");
    await cancel(m);
    expect(await heard("team_cancelled", m)).toEqual(users(U.musicResp));
  });

  it("does not depend on the order of the two reconciliations", async () => {
    const { m, date } = await ahead("10:00", 20);
    await place(m, P.musicResp, "Guitarra");
    await place(m, P.soundCollab, "Consola");
    await publish(m, date);
    // Cancel without any trigger, then run mine BEFORE the own notices exist.
    await db().exec(
      `set session_replication_role=replica;
       update public.meetings set status='cancelled' where id='${m}';
       set session_replication_role=origin`,
    );
    await db().exec(`select private.notify_team_cancelled('${m}')`);
    expect(await heard("meeting_cancelled", m)).toEqual([]);
    expect(await heard("team_cancelled", m)).toEqual(users(U.soundResp));
    // Now the own notices are written, and mine runs again: nothing changes.
    await db().exec(`select private.reconcile_assignment_notices('${m}')`);
    await db().exec(`select private.notify_team_cancelled('${m}')`);
    expect(await heard("meeting_cancelled", m)).toEqual(
      users(U.musicResp, U.soundCollab),
    );
    expect(await heard("team_cancelled", m)).toEqual(users(U.soundResp));
  });

  it("is silent for a draft, a past meeting and a meeting that started", async () => {
    const draftMeeting = await draft(await day(20));
    await db().exec(
      `update public.meetings set status='cancelled' where id='${draftMeeting}'`,
    );
    const past = await setup();
    await toThePast(past.m);
    await cancel(past.m);
    const live = await setup();
    await started(live.m);
    await cancelWhileLive(live.m);
    expect(await notices("team_cancelled")).toEqual([]);
    expect(await mails("team_cancelled")).toEqual([]);
  });

  it("a rehearsal follows team_takes_part", async () => {
    const { m } = await setup();
    await db().exec(
      `update public.meetings set owner_team_id='${music()}' where id='${m}';
       insert into public.rehearsal_invitations(org_id,meeting_id,team_id,status,invited_by)
       values('${org}','${m}','${sound()}','withdrawn','${id(U.admin)}')`,
    );
    await cancel(m);
    expect(await heard("team_cancelled", m)).toEqual(users(U.musicResp));
  });

  it("a Responsable who cannot read the meeting hears nothing; another organization never", async () => {
    const { m } = await setup();
    await withoutGrants(U.soundResp);
    try {
      await cancel(m);
    } finally {
      await withGrants();
    }
    expect(await heard("team_cancelled", m)).toEqual(users(U.musicResp));
    expect((await mails("team_cancelled")).map((r) => r.user_id)).not.toContain(
      id(U.foreignResp),
    );
  });

  it("leaves the own «meeting_cancelled» notice and mail as they were", async () => {
    const snapshot = async (m: string) => ({
      notices: (
        await db().query(
          `select user_id,payload_json from public.assignment_notifications
            where meeting_id='${m}' and kind::text='meeting_cancelled' order by user_id`,
        )
      ).rows,
      mails: (
        await db().query(
          `select user_id,kind,items->0->>'role' role from private.assignment_email_outbox
            where meeting_id='${m}' and kind='meeting_cancelled' order by user_id`,
        )
      ).rows,
    });
    await db().exec(
      "alter table public.meetings disable trigger notify_team_cancelled",
    );
    const without = await setup();
    await cancel(without.m);
    const before = await snapshot(without.m);
    await db().exec(
      "alter table public.meetings enable trigger notify_team_cancelled",
    );
    const withIt = await setup();
    await cancel(withIt.m);
    const after = await snapshot(withIt.m);
    expect(before.notices).toHaveLength(2);
    expect(before.mails).toHaveLength(2);
    expect(after).toEqual(before);
  });

  it("carries no notes, reasons, emails or phones", async () => {
    const { m } = await setup();
    await db().exec(
      `update public.assignments set manager_note='llamar a 1155550000 o a@ejemplo.org' where meeting_id='${m}'`,
    );
    await cancel(m);
    const text = JSON.stringify([
      ...(await notices("team_cancelled", m)).map((n) => n.payload_json),
      ...(await mails("team_cancelled")).map((r) => r.payload),
    ]);
    expect(text).not.toMatch(/@|1155|llamar|note|reason|phone|email/i);
  });
});

describe("S6 · at send time", () => {
  const pendingMail = async () => {
    const { m, date } = await ahead();
    await place(m, P.musicCollab, "Guitarra");
    await publish(m, date);
    await run(at(await day(0), "09:00"));
    return { m, date };
  };
  const cancelledMail = async () => {
    const { m, date } = await ahead("10:00", 20);
    await place(m, P.musicCollab, "Guitarra");
    await place(m, P.soundCollab, "Consola");
    await publish(m, date);
    await cancel(m);
    return { m, date };
  };
  const only = async (kind: string, user: number) =>
    (await mails(kind)).find((r) => r.user_id === id(user))!;

  // Publishing also queues the mail of a published team: look at ours only.
  const claimPending = async () =>
    (await claim()).filter((j) => j.kind === "team_pending");

  describe("team_pending", () => {
    it("is sent while it is still true", async () => {
      await pendingMail();
      const kinds = (await claim()).map((j) => j.kind);
      expect(kinds.filter((k) => k === "team_pending")).toHaveLength(1);
      // Publishing also queued its own mail: nothing else is in the batch.
      expect(new Set(kinds)).toEqual(
        new Set(["team_pending", "team_published"]),
      );
    });

    for (const [name, change] of [
      ["the meeting is cancelled", (m: string) => cancel(m)],
      [
        "the meeting is back to a draft",
        (m: string) =>
          db().exec(
            `set session_replication_role=replica;update public.meetings set status='draft' where id='${m}';set session_replication_role=origin`,
          ),
      ],
      ["the meeting started", (m: string) => started(m)],
      ["the meeting is past", (m: string) => toThePast(m)],
      [
        "the meeting moved to another date",
        async (m: string) => publish(m, await day(1), "18:00"),
      ],
      [
        "nobody is left to answer",
        (m: string) =>
          db().exec(
            `update public.assignments set status='confirmed' where meeting_id='${m}'`,
          ),
      ],
    ] as [string, (m: string) => Promise<unknown>][])
      it(`is cancelled when ${name}`, async () => {
        const { m } = await pendingMail();
        await change(m);
        const jobs = (await claim()).filter((j) => j.kind === "team_pending");
        expect(jobs).toEqual([]);
        expect(await only("team_pending", U.musicResp)).toMatchObject({
          status: "cancelled",
          last_error: "no_longer_valid",
        });
      });

    it("is cancelled when the person no longer hears about the team", async () => {
      await pendingMail();
      await setLevel(U.musicResp, music(), "collaborator");
      expect((await claim()).filter((j) => j.kind === "team_pending")).toEqual(
        [],
      );
      expect(await only("team_pending", U.musicResp)).toMatchObject({
        status: "cancelled",
        last_error: "no_longer_valid",
      });
    });

    it("is cancelled when the person cannot read the meeting", async () => {
      await pendingMail();
      await withoutGrants(U.musicResp);
      try {
        expect(
          (await claim()).filter((j) => j.kind === "team_pending"),
        ).toEqual([]);
      } finally {
        await withGrants();
      }
      expect((await only("team_pending", U.musicResp)).status).toBe(
        "cancelled",
      );
    });

    it("is cancelled when the team no longer takes part", async () => {
      const { m } = await pendingMail();
      await db().exec(
        `update public.meetings set owner_team_id='${sound()}' where id='${m}';
         insert into public.rehearsal_invitations(org_id,meeting_id,team_id,status,invited_by)
         values('${org}','${m}','${music()}','withdrawn','${id(U.admin)}')`,
      );
      expect((await claim()).filter((j) => j.kind === "team_pending")).toEqual(
        [],
      );
      expect((await only("team_pending", U.musicResp)).status).toBe(
        "cancelled",
      );
    });

    it("obeys the switch «Pedidos y respuestas», and no other", async () => {
      await pendingMail();
      await x.w.as(
        U.musicResp,
        "select public.set_my_mail_muted(array['topic_mine','topic_summary'])",
      );
      expect(await claimPending()).toHaveLength(1);
      await db().exec(
        "update private.mail_outbox set status='pending',attempts=0,lease_until=null,lease_token=null where kind='team_pending'",
      );
      await x.w.as(
        U.musicResp,
        "select public.set_my_mail_muted(array['topic_asks'])",
      );
      expect(await claim()).toEqual([]);
      expect(await only("team_pending", U.musicResp)).toMatchObject({
        status: "cancelled",
        last_error: "muted_by_user",
      });
    });

    it("obeys quiet hours", async () => {
      await pendingMail();
      await setMailQuiet(db(), true);
      try {
        expect(await claim()).toEqual([]);
        expect((await only("team_pending", U.musicResp)).status).toBe(
          "pending",
        );
      } finally {
        await setMailQuiet(db());
      }
      expect(await claimPending()).toHaveLength(1);
    });

    it("a send that already began goes to review", async () => {
      const { m } = await pendingMail();
      expect(await claimPending()).toHaveLength(1);
      await cancel(m);
      await db().exec(
        "update private.mail_outbox set lease_until=clock_timestamp()-interval '1 minute' where kind='team_pending'",
      );
      expect((await claim()).filter((j) => j.kind === "team_pending")).toEqual(
        [],
      );
      expect((await only("team_pending", U.musicResp)).status).toBe("review");
    });
  });

  describe("team_cancelled", () => {
    it("is sent while it is still true", async () => {
      await cancelledMail();
      expect(
        (await claim()).filter((j) => j.kind === "team_cancelled"),
      ).toHaveLength(2);
    });

    it("is cancelled when the meeting is no longer cancelled", async () => {
      const { m } = await cancelledMail();
      await db().exec(
        `set session_replication_role=replica;update public.meetings set status='published' where id='${m}';set session_replication_role=origin`,
      );
      expect(
        (await claim()).filter((j) => j.kind === "team_cancelled"),
      ).toEqual([]);
      expect((await mails("team_cancelled")).map((r) => r.last_error)).toEqual([
        "no_longer_valid",
        "no_longer_valid",
      ]);
    });

    it("is cancelled when its date is past", async () => {
      const { m } = await cancelledMail();
      await toThePast(m);
      expect(
        (await claim()).filter((j) => j.kind === "team_cancelled"),
      ).toEqual([]);
    });

    it("is cancelled when the person is no longer Responsable of any of those teams", async () => {
      await cancelledMail();
      await setLevel(U.soundResp, sound(), "collaborator");
      const jobs = (await claim()).filter((j) => j.kind === "team_cancelled");
      expect(jobs).toHaveLength(1);
      expect(await only("team_cancelled", U.soundResp)).toMatchObject({
        status: "cancelled",
        last_error: "no_longer_valid",
      });
    });

    it("is still sent while the person is Responsable of one of two teams", async () => {
      const r = await ahead("10:00", 20);
      await place(r.m, P.musicCollab, "Guitarra");
      await place(r.m, P.soundCollab, "Consola");
      await db().exec(
        `insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(U.musicResp)}','${sound()}','responsible')`,
      );
      await publish(r.m, r.date);
      await cancel(r.m);
      await setLevel(U.musicResp, sound(), "collaborator");
      const jobs = (await claim()).filter((j) => j.kind === "team_cancelled");
      expect(jobs).toHaveLength(2);
      expect((await only("team_cancelled", U.musicResp)).status).toBe(
        "processing",
      );
    });

    it("is cancelled when the person cannot read the meeting", async () => {
      await cancelledMail();
      await withoutGrants(U.soundResp);
      try {
        await claim();
      } finally {
        await withGrants();
      }
      expect(await only("team_cancelled", U.soundResp)).toMatchObject({
        status: "cancelled",
        last_error: "no_longer_valid",
      });
    });

    it("obeys the switch «Lo que me toca», and no other", async () => {
      await cancelledMail();
      await x.w.as(
        U.musicResp,
        "select public.set_my_mail_muted(array['topic_asks','topic_summary'])",
      );
      await claim();
      expect((await only("team_cancelled", U.musicResp)).status).toBe(
        "processing",
      );
      await db().exec(
        "update private.mail_outbox set status='pending',attempts=0,lease_until=null,lease_token=null where kind='team_cancelled'",
      );
      await x.w.as(
        U.musicResp,
        "select public.set_my_mail_muted(array['topic_mine'])",
      );
      await claim();
      expect(await only("team_cancelled", U.musicResp)).toMatchObject({
        status: "cancelled",
        last_error: "muted_by_user",
      });
    });

    it("obeys quiet hours", async () => {
      await cancelledMail();
      await setMailQuiet(db(), true);
      try {
        expect(await claim()).toEqual([]);
      } finally {
        await setMailQuiet(db());
      }
    });
  });
});

describe("S7 · safety", () => {
  const broken = (name: string, args: string, returns: string) =>
    db().exec(
      `create or replace function private.${name}(${args}) returns ${returns}
       language plpgsql as $f$ begin raise exception 'boom'; end $f$`,
    );
  const restore = () =>
    db().exec(
      readFileSync(MIGRATION, "utf8") + readFileSync(REHEARSALS, "utf8"),
    );

  it("an error in the team notices does not stop the rest of the daily job", async () => {
    const { m, date } = await ahead();
    await place(m, P.musicCollab, "Guitarra", 0, "unsure");
    await publish(m, date);
    await broken(
      "team_pending_people",
      "p_meeting uuid,p_team uuid,p_except uuid",
      "table(person_id uuid,first_name text)",
    );
    try {
      await db().query("select private.send_assignment_reminders(now())");
    } finally {
      await restore();
    }
    expect(await heard("team_pending", m)).toEqual([]);
    expect(await heard("planner_unsure_pending", m)).toEqual(
      users(U.admin, U.musicResp, U.programResp),
    );
  });

  it("an error in one team does not hide the others", async () => {
    const { m, date } = await ahead();
    await place(m, P.musicCollab, "Guitarra");
    await place(m, P.soundCollab, "Consola");
    await publish(m, date);
    await db().exec(
      `create or replace function private.team_pending_people(p_meeting uuid,p_team uuid,p_except uuid) returns table(person_id uuid,first_name text)
       language plpgsql stable as $f$ begin
        if p_team='${music()}' then raise exception 'boom'; end if;
        return query select pe.id,pe.first_name::text from public.people pe where pe.id='${P.soundCollab}'; end $f$`,
    );
    try {
      await run(at(await day(0), "09:00"));
    } finally {
      await restore();
    }
    expect(await heard("team_pending", m)).toEqual(users(U.soundResp));
  });

  it("an error does not block a cancellation, and the own notices stay", async () => {
    const { m, date } = await ahead("10:00", 20);
    await place(m, P.soundCollab, "Consola");
    await publish(m, date);
    await broken(
      "meeting_notice_teams",
      "p_meeting uuid",
      "table(team_id uuid)",
    );
    try {
      await cancel(m);
    } finally {
      await restore();
    }
    expect(
      (
        await db().query<{ s: string }>(
          `select status s from public.meetings where id='${m}'`,
        )
      ).rows[0].s,
    ).toBe("cancelled");
    expect(await heard("team_cancelled", m)).toEqual([]);
    expect(await heard("meeting_cancelled", m)).toEqual(users(U.soundCollab));
  });

  it("an error in the mail does not block the notice", async () => {
    await db().exec(
      "delete from private.mail_kinds where kind in ('team_pending','team_cancelled')",
    );
    try {
      const { m, date } = await ahead();
      await place(m, P.musicCollab, "Guitarra");
      await publish(m, date);
      await run(at(await day(0), "09:00"));
      await cancel(m);
      expect(await heard("team_pending", m)).toEqual(users(U.musicResp));
      // Sound has a required place in the template, so its Responsable hears too.
      expect(await heard("team_cancelled", m)).toEqual(
        users(U.musicResp, U.soundResp),
      );
      expect(await mails()).toEqual([]);
    } finally {
      await db().exec(
        "insert into private.mail_kinds(kind,class) values('team_pending','notice'),('team_cancelled','notice') on conflict do nothing",
      );
    }
  });

  it("an error in the stand-ins does not block answering «no puedo»", async () => {
    const { m, date } = await ahead("10:00", 20);
    const a = await place(m, P.musicCollab, "Guitarra");
    await publish(m, date);
    await broken(
      "team_notice_people",
      "p_org uuid,p_team uuid,p_except uuid",
      "table(user_id uuid)",
    );
    try {
      await db().exec(
        `begin;select set_config('request.jwt.claim.sub','${id(U.musicCollab)}',true);
         update public.assignments set status='unavailable' where id='${a}';commit;`,
      );
    } finally {
      await restore();
    }
    expect(
      (
        await db().query<{ s: string }>(
          `select status::text s from public.assignments where id='${a}'`,
        )
      ).rows[0].s,
    ).toBe("unavailable");
    expect(
      (await heard("planner_unavailable_response", m)).length,
    ).toBeGreaterThan(0);
  });

  it("both in-app kinds expire 48 hours after the meeting is cancelled, not before", async () => {
    const { m, date } = await ahead();
    await place(m, P.musicCollab, "Guitarra");
    await publish(m, date);
    await run(at(await day(0), "09:00"));
    await cancel(m);
    expect(await notices("team_pending", m)).toHaveLength(1);
    expect(await notices("team_cancelled", m)).toHaveLength(2);
    await db().exec(
      "select private.expire_operational_notices(clock_timestamp()+interval '47 hours')",
    );
    expect(await notices("team_pending", m)).toHaveLength(1);
    expect(await notices("team_cancelled", m)).toHaveLength(2);
    await db().exec(
      "select private.expire_operational_notices(clock_timestamp()+interval '49 hours')",
    );
    expect(await notices("team_pending", m)).toEqual([]);
    expect(await notices("team_cancelled", m)).toEqual([]);
  });

  it("the caller's identity is put back after the checks", async () => {
    const sub = async () =>
      (
        await db().query<{ s: string }>(
          "select coalesce(current_setting('request.jwt.claim.sub',true),'') s",
        )
      ).rows[0].s;
    const { m, date } = await ahead();
    await place(m, P.musicCollab, "Guitarra");
    await publish(m, date);
    const mine = id(U.admin);
    await db().exec(
      `select set_config('request.jwt.claim.sub','${mine}',false)`,
    );
    try {
      await run(at(await day(0), "09:00"));
      expect(await sub()).toBe(mine);
      await claim();
      expect(await sub()).toBe(mine);
      await db().exec(
        `select private.team_pending_mail_open('${id(U.musicResp)}','${m}:${music()}:${date}')`,
      );
      expect(await sub()).toBe(mine);
      await db().exec(
        `select private.team_cancelled_mail_open('${id(U.musicResp)}','${m}:${music()}')`,
      );
      expect(await sub()).toBe(mine);
      await cancel(m);
      expect(await sub()).toBe(mine);
    } finally {
      await db().exec("select set_config('request.jwt.claim.sub','',false)");
    }
  });
});

describe("the migrations", () => {
  it("can be applied twice without changing anything", async () => {
    const snapshot = async () =>
      (
        await db().query<{ s: string }>(
          `select md5(coalesce((select string_agg(pg_get_functiondef(p.oid),'|' order by p.oid::regprocedure::text) from pg_proc p
             join pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','private') and p.prokind='f'),'')
            ||(select string_agg(kind||class,',' order by kind) from private.mail_kinds)
            ||(select string_agg(tgname||tgrelid::regclass::text,',' order by tgname) from pg_trigger where not tgisinternal)
            ||(select string_agg(enumlabel,',' order by enumsortorder) from pg_enum where enumtypid='public.assignment_notice_kind'::regtype)) s`,
        )
      ).rows[0].s;
    const before = await snapshot();
    await db().exec(readFileSync(KINDS, "utf8"));
    for (const file of [
      MIGRATION,
      REHEARSALS,
      MIGRATION,
      REHEARSALS,
      REHEARSALS,
    ])
      await db().exec(readFileSync(file, "utf8"));
    expect(await snapshot()).toBe(before);
  });

  it("only adds: the kinds file holds nothing but the two enum values", () => {
    const sql = readFileSync(KINDS, "utf8")
      .split("\n")
      .filter((l) => l.trim() && !l.trim().startsWith("--"))
      .join("\n");
    expect(sql).toBe(
      `alter type public.assignment_notice_kind add value if not exists 'team_pending';\nalter type public.assignment_notice_kind add value if not exists 'team_cancelled';`,
    );
  });
});
