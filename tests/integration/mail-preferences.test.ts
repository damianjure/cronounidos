import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";

let db: PGlite;
const id = (n: number) =>
  `91000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  team = id(200),
  role = id(210),
  meeting = id(300),
  position = id(330),
  ana = id(400);
// Users: 3 planner, 4 Ana, 6 Beto.
const sender = "crono@example.invalid",
  origin = "https://crono.example.invalid";

type Job = { id: string; message: { kind: string } };
const asService = async <T>(run: () => Promise<T>) => {
  await db.exec("set role service_role");
  try {
    return await run();
  } finally {
    await db.exec("reset role");
  }
};
const claim = () =>
  asService(
    async () =>
      (
        await db.query<{ jobs: Job[] }>(
          "select public.claim_assignment_emails($1,$2,5) jobs",
          [sender, origin],
        )
      ).rows[0].jobs,
  );
const claimFeedback = () =>
  asService(
    async () =>
      (
        await db.query<{ jobs: { requestId: string }[] }>(
          "select public.claim_feedback_emails($1,$2,5) jobs",
          [sender, origin],
        )
      ).rows[0].jobs,
  );
// Runs one statement as a signed-in person (or as anon).
async function as<T>(user: number | null, run: () => Promise<T>) {
  await db.exec(
    `set role ${user ? "authenticated" : "anon"};select set_config('request.jwt.claim.sub','${user ? id(user) : ""}',false)`,
  );
  try {
    return await run();
  } finally {
    await db.exec(
      "reset role;select set_config('request.jwt.claim.sub','',false)",
    );
  }
}
const setMuted = (user: number | null, kinds: string[] | null) =>
  as(user, () => db.query("select public.set_my_mail_muted($1)", [kinds]));
const myMuted = (user: number | null) =>
  as(
    user,
    async () =>
      (
        await db.query<{ muted: string[] | null }>(
          "select public.my_mail_muted() muted",
        )
      ).rows[0].muted,
  );
let revision = 1;
async function publish(date: string, time = "10:00") {
  const rev = id(310 + revision++);
  await db.exec(`insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at)
    values('${rev}','${org}','${meeting}',${revision},'${id(3)}','${date}T13:00:00Z','Reunión pública','${date}','${time}',now());
    update public.meetings set published_revision_id='${rev}',date='${date}',status='published' where id='${meeting}';`);
}
const outbox = async () =>
  (
    await db.query<{ kind: string; status: string; last_error: string | null }>(
      "select kind,status,last_error from private.assignment_email_outbox order by created_at,kind",
    )
  ).rows;

beforeAll(async () => {
  db = await migratedDb(
    `create role anon nologin;create role authenticated nologin;create role service_role nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Avisos','avisos-m');
insert into auth.users(id,email,email_confirmed_at) values ${[1, 3, 4, 6].map((n) => `('${id(n)}','u${n}@example.invalid',now())`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${[1, 3, 4, 6].map((n) => `('${org}','${id(n)}','approved')`).join(",")};
insert into public.teams(id,org_id,name) values('${team}','${org}','Media');
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${team}','Operador de stream');
insert into public.people(id,org_id,first_name,last_name) values('${ana}','${org}','Ana','Ficticia');
update public.profiles set person_id='${ana}',org_id='${org}' where user_id='${id(4)}';
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(3)}','plan',null),('${org}','${id(3)}','assign','${team}');
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Reunión pública','2099-01-04','10:00');
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${position}','${org}','${meeting}','${team}','${role}','critical',1);
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
 values('${id(309)}','${org}','${meeting}',1,'${id(3)}','2099-01-04T13:00:00Z','Reunión pública','2099-01-04','10:00');
insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${id(500)}','${org}','${meeting}','${position}','${ana}');`);
});
afterAll(async () => await db.close());
beforeEach(async () => {
  await db.exec(
    "delete from private.assignment_email_outbox;delete from private.mail_preferences",
  );
});

it("a person reads and changes only their own muted kinds; anon gets nothing", async () => {
  expect(await myMuted(4)).toEqual([]);
  await setMuted(4, ["removed", "assigned", "assigned"]);
  expect(await myMuted(4)).toEqual(["assigned", "removed"]);
  // Beto sees his own (everything on), and changing his never touches Ana's.
  expect(await myMuted(6)).toEqual([]);
  await setMuted(6, ["feedback_requested"]);
  expect(await myMuted(4)).toEqual(["assigned", "removed"]);
  expect(await myMuted(6)).toEqual(["feedback_requested"]);
  // Saving an empty list turns everything back on.
  await setMuted(4, []);
  expect(await myMuted(4)).toEqual([]);
  // Only known kinds, and the table is not reachable directly.
  await expect(setMuted(4, ["newsletter"])).rejects.toThrow(
    /Invalid mail kind/,
  );
  await expect(
    as(4, () => db.query("select * from private.mail_preferences")),
  ).rejects.toThrow(/permission denied/);
  await expect(
    as(4, () => db.query("update private.mail_preferences set muted='{}'")),
  ).rejects.toThrow(/permission denied/);
  await expect(
    as(4, () => db.query(`select private.mail_muted('${id(6)}','assigned')`)),
  ).rejects.toThrow(/permission denied/);
  await expect(
    as(4, () =>
      db.query("select * from public.claim_assignment_emails('a','b',1)"),
    ),
  ).rejects.toThrow(/permission denied/);
  await expect(
    as(4, () =>
      db.query("select * from public.claim_feedback_emails('a','b',1)"),
    ),
  ).rejects.toThrow(/permission denied/);
  await expect(myMuted(null)).rejects.toThrow(/permission denied/);
  await expect(setMuted(null, ["assigned"])).rejects.toThrow(
    /permission denied/,
  );
});

it("a muted kind is not claimed and its job is closed; other kinds still go out", async () => {
  await publish("2099-01-04");
  expect((await outbox()).map((j) => j.kind)).toEqual(["assigned"]);
  // Muting after the job was queued also skips it.
  await setMuted(4, ["assigned"]);
  expect(await claim()).toEqual([]);
  expect(await outbox()).toEqual([
    { kind: "assigned", status: "cancelled", last_error: "muted_by_user" },
  ]);
  // Another kind for the same person is not muted.
  await publish("2099-01-11");
  const jobs = await claim();
  expect(jobs.map((j) => j.message.kind)).toEqual(["schedule_changed"]);
  // «Lo que me toca» turned off covers it too.
  await setMuted(4, ["topic_mine"]);
  await publish("2099-01-18");
  expect(await claim()).toEqual([]);
});

it("a muted job already tried once goes to review, not cancelled", async () => {
  await publish("2099-03-01");
  await db.exec(
    "update private.assignment_email_outbox set status='processing',attempts=1,first_attempt_at=clock_timestamp(),lease_until=clock_timestamp()-interval '1 minute'",
  );
  await setMuted(4, ["schedule_changed", "assigned"]);
  expect(await claim()).toEqual([]);
  expect((await outbox()).map((j) => [j.status, j.last_error])).toEqual([
    ["review", "muted_by_user"],
  ]);
});

it("an unmuted person still gets the same kind", async () => {
  // Beto mutes the kind Ana is about to get; Ana's mail still goes out.
  // The meeting is already published, so a new date queues «schedule_changed».
  await setMuted(6, ["schedule_changed"]);
  await publish("2099-02-01");
  const jobs = await claim();
  expect(jobs.map((j) => j.message.kind)).toEqual(["schedule_changed"]);
});

it("the feedback mail honours «feedback_requested»", async () => {
  await db.exec(`set session_replication_role=replica;
   insert into private.feedback_requests(participant_id,meeting_id,org_id,user_id,due_at)
    values(gen_random_uuid(),'${meeting}','${org}','${id(4)}',now()-interval '1 minute'),
          (gen_random_uuid(),'${meeting}','${org}','${id(6)}',now()-interval '1 minute');
   insert into private.feedback_email_outbox(request_id) select id from private.feedback_requests;
   set session_replication_role=origin;`);
  await setMuted(4, ["topic_asks"]);
  const jobs = await claimFeedback();
  expect(jobs).toHaveLength(1);
  const sent = await db.query<{ user_id: string }>(
    "select r.user_id from private.feedback_requests r where r.id=$1",
    [jobs[0].requestId],
  );
  expect(sent.rows[0].user_id).toBe(id(6));
  const closed = await db.query<{ status: string; last_error: string }>(
    "select o.status,o.last_error from private.feedback_email_outbox o join private.feedback_requests r on r.id=o.request_id where r.user_id=$1",
    [id(4)],
  );
  expect(closed.rows).toEqual([
    { status: "cancelled", last_error: "muted_by_user" },
  ]);
});
