import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { setMailQuiet } from "../helpers/mail-quiet";
import { migratedDb } from "./support/migrated-db";

// Quiet hours: from 22:00 to 07:59 Buenos Aires no first attempt of a mail
// starts in any of the three queues. Held rows stay untouched and go at 08:00.

let db: PGlite;
const id = (n: number) =>
  `93000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  team = id(200),
  role = id(210),
  meeting = id(300),
  position = id(330),
  ana = id(400);
// Users: 3 planner, 4 Ana, 6 Beto.
const sender = "crono@example.invalid",
  origin = "https://crono.example.invalid";
const MIGRATION = "supabase/migrations/20270218122900_mail_quiet_hours.sql";

const asService = async <T>(run: () => Promise<T>) => {
  await db.exec("set role service_role");
  try {
    return await run();
  } finally {
    await db.exec("reset role");
  }
};
const claimMail = () =>
  asService(
    async () =>
      (
        await db.query<{ jobs: { kind: string }[] }>(
          "select public.claim_mail_emails($1,$2,5) jobs",
          [sender, origin],
        )
      ).rows[0].jobs,
  );
const claimAssignment = () =>
  asService(
    async () =>
      (
        await db.query<{ jobs: unknown[] }>(
          "select public.claim_assignment_emails($1,$2,5) jobs",
          [sender, origin],
        )
      ).rows[0].jobs,
  );
const claimFeedback = () =>
  asService(
    async () =>
      (
        await db.query<{ jobs: unknown[] }>(
          "select public.claim_feedback_emails($1,$2,5) jobs",
          [sender, origin],
        )
      ).rows[0].jobs,
  );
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
const quiet = (on: boolean) => setMailQuiet(db, on);
const enqueue = async (user: string, kind: string, fact: string) =>
  (
    await db.query<{ q: string | null }>(
      "select private.enqueue_mail($1,$2,$3,'{}') q",
      [user, kind, fact],
    )
  ).rows[0].q;
let revision = 1;
async function publish(date: string) {
  const rev = id(310 + revision++);
  await db.exec(`insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at)
    values('${rev}','${org}','${meeting}',${revision},'${id(3)}','${date}T13:00:00Z','Reunión pública','${date}','10:00',now());
    update public.meetings set published_revision_id='${rev}',date='${date}',status='published' where id='${meeting}';`);
}
const feedback = () =>
  db.exec(`set session_replication_role=replica;
   insert into private.feedback_requests(participant_id,meeting_id,org_id,user_id,due_at)
    values(gen_random_uuid(),'${meeting}','${org}','${id(4)}',now()-interval '1 minute');
   insert into private.feedback_email_outbox(request_id) select id from private.feedback_requests;
   set session_replication_role=origin;`);
// One first-attempt row in each queue, plus how to claim it and read it back.
const queues = {
  mail: {
    seed: () => enqueue(id(4), "test_notice", "n1"),
    claim: claimMail,
    state:
      "select status,attempts,last_error,lease_until from private.mail_outbox",
    retry:
      "update private.mail_outbox set status='retry',attempts=1,first_attempt_at=clock_timestamp(),next_attempt_at=clock_timestamp()-interval '1 second'",
  },
  assignment: {
    // A new date each time, or the republish changes nothing and queues nothing.
    seed: () => publish(`2099-02-${String(10 + revision).padStart(2, "0")}`),
    claim: claimAssignment,
    state:
      "select status,attempts,last_error,lease_until from private.assignment_email_outbox",
    retry:
      "update private.assignment_email_outbox set status='retry',attempts=1,first_attempt_at=clock_timestamp(),next_attempt_at=clock_timestamp()-interval '1 second'",
  },
  feedback: {
    seed: feedback,
    claim: claimFeedback,
    state:
      "select status,attempts,last_error,lease_until from private.feedback_email_outbox",
    retry:
      "update private.feedback_email_outbox set status='retry',attempts=1,first_attempt_at=clock_timestamp(),next_attempt_at=clock_timestamp()-interval '1 second'",
  },
} as const;
const states = async (sql: string) => (await db.query(sql)).rows;

beforeAll(async () => {
  db = await migratedDb(
    `create role anon nologin;create role authenticated nologin;create role service_role nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Silencio','silencio-m');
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
insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${id(500)}','${org}','${meeting}','${position}','${ana}');
insert into private.mail_kinds(kind,class) values('test_account','account'),('test_notice','notice');
-- Doubles for the worker wake-up: no HTTP, no real secrets.
create schema if not exists vault; create schema if not exists net;
create table if not exists vault.decrypted_secrets(name text primary key,decrypted_secret text);
create table if not exists net.calls(id bigserial primary key);
create or replace function net.http_post(url text,body jsonb default '{}',params jsonb default '{}',headers jsonb default '{}',timeout_milliseconds integer default 1000)
 returns bigint language plpgsql as $$declare r bigint;begin insert into net.calls default values returning id into r;return r;end$$;`);
});
afterAll(async () => await db.close());
beforeEach(async () => {
  await quiet(false);
  await db.exec(
    `delete from private.mail_outbox;delete from private.assignment_email_outbox;delete from private.feedback_email_attempts;delete from private.feedback_email_outbox;delete from private.feedback_requests;
     delete from vault.decrypted_secrets;delete from net.calls;delete from private.feedback_email_dispatches;
     insert into vault.decrypted_secrets values
      ('crono_unidos_feedback_worker_url','https://preview.example.com/api/internal/feedback-email'),
      ('crono_unidos_feedback_worker_secret',repeat('s',64)),
      ('crono_unidos_mail_outbox_enabled','true'),
      ('crono_unidos_assignment_email_enabled','true');`,
  );
});

it("quiet is 22:00 to 07:59 in Buenos Aires, not in UTC", async () => {
  const at = async (utc: string) =>
    (
      await db.query<{ q: boolean }>(
        "select private.mail_quiet($1::timestamptz) q",
        [utc],
      )
    ).rows[0].q;
  // Buenos Aires is UTC-3 all year.
  expect(await at("2099-01-10T00:59:00Z")).toBe(false); // 21:59
  expect(await at("2099-01-10T01:00:00Z")).toBe(true); // 22:00
  expect(await at("2099-01-10T06:00:00Z")).toBe(true); // 03:00
  expect(await at("2099-01-10T10:59:00Z")).toBe(true); // 07:59
  expect(await at("2099-01-10T11:00:00Z")).toBe(false); // 08:00
  expect(await at("2099-01-10T15:00:00Z")).toBe(false); // 12:00
});

it.each(Object.keys(queues) as (keyof typeof queues)[])(
  "%s queue: a first attempt is held while quiet, untouched, and served once quiet ends",
  async (name) => {
    const q = queues[name];
    await q.seed();
    const before = await states(q.state);
    expect(before).toHaveLength(1);
    expect(before[0]).toMatchObject({ status: "pending", attempts: 0 });
    await quiet(true);
    expect(await q.claim()).toEqual([]);
    expect(await q.claim()).toEqual([]);
    expect(await states(q.state)).toEqual(before); // pending, attempts 0, no lease, no error
    await quiet(false);
    expect(await q.claim()).toHaveLength(1);
    expect((await states(q.state))[0]).toMatchObject({ status: "processing" });
  },
);

it.each(Object.keys(queues) as (keyof typeof queues)[])(
  "%s queue: a send that already began is retried during quiet hours",
  async (name) => {
    const q = queues[name];
    await q.seed();
    await db.exec(q.retry);
    await quiet(true);
    expect(await q.claim()).toHaveLength(1);
    expect((await states(q.state))[0]).toMatchObject({
      status: "processing",
      attempts: 2, // the claim counts this attempt
    });
  },
);

it("account mail and the meeting reminder go out at any hour; a notice waits", async () => {
  await enqueue(id(4), "test_account", "a1");
  await enqueue(id(4), "meeting_reminder", "r1");
  await enqueue(id(6), "test_notice", "n1");
  await quiet(true);
  const jobs = await claimMail();
  expect(jobs.map((j) => j.kind).sort()).toEqual([
    "meeting_reminder",
    "test_account",
  ]);
  const left = await states(
    "select kind,status from private.mail_outbox where status='pending'",
  );
  expect(left).toEqual([{ kind: "test_notice", status: "pending" }]);
});

it("more than 50 held rows do not use up the batch of an exempt mail", async () => {
  await db.exec(`insert into private.mail_outbox(user_id,kind,class,fact,next_attempt_at)
   select '${id(6)}','test_notice','notice',g::text,clock_timestamp()-interval '1 hour' from generate_series(1,60) g`);
  await enqueue(id(4), "meeting_reminder", "r1");
  await quiet(true);
  const jobs = await claimMail();
  expect(jobs.map((j) => j.kind)).toEqual(["meeting_reminder"]);
  expect(
    await states(
      "select count(*)::int n from private.mail_outbox where status='pending' and attempts=0",
    ),
  ).toEqual([{ n: 60 }]);
  await quiet(false);
  expect(await claimMail()).toHaveLength(5); // and they are served once quiet ends
});

const kick = async () =>
  (
    await db.query<{ id: number | null }>(
      "select private.kick_feedback_email_worker() id",
    )
  ).rows[0].id;
const calls = async () =>
  (await db.query<{ n: number }>("select count(*)::int n from net.calls"))
    .rows[0].n;

it.each(Object.keys(queues) as (keyof typeof queues)[])(
  "%s queue: the worker is not woken for a held row, and is once it is due",
  async (name) => {
    await queues[name].seed();
    await quiet(true);
    expect(await kick()).toBeNull();
    expect(await calls()).toBe(0);
    await quiet(false);
    expect(await kick()).not.toBeNull();
    expect(await calls()).toBe(1);
  },
);

it("the worker is still woken in quiet hours for account mail and for a retry", async () => {
  await enqueue(id(4), "test_account", "a1");
  await quiet(true);
  expect(await kick()).not.toBeNull();
  await db.exec("delete from private.mail_outbox;delete from net.calls");
  await queues.assignment.seed();
  await db.exec(queues.assignment.retry);
  expect(await kick()).not.toBeNull();
});

it("nobody but the database reaches the quiet-hours functions", async () => {
  for (const user of [null, 4]) {
    await expect(
      as(user, () => db.query("select private.mail_quiet(now())")),
    ).rejects.toThrow(/permission denied/);
    await expect(
      as(user, () => db.query("select private.mail_quiet_now()")),
    ).rejects.toThrow(/permission denied/);
  }
});

it("applying the migration again changes nothing, and the real clock follows the rule", async () => {
  const defs = async () =>
    (
      await db.query(
        `select p.oid::regprocedure::text sig,pg_get_functiondef(p.oid) def,p.proacl::text acl from pg_proc p
         where p.oid in('public.claim_assignment_emails(text,text,integer)'::regprocedure,
          'public.claim_mail_emails(text,text,integer,text[])'::regprocedure,
          'public.claim_feedback_emails(text,text,integer)'::regprocedure,
          'private.kick_feedback_email_worker()'::regprocedure,
          'private.mail_quiet(timestamptz)'::regprocedure,
          'private.mail_quiet_now()'::regprocedure) order by 1`,
      )
    ).rows;
  const sql = readFileSync(MIGRATION, "utf8");
  await db.exec(sql);
  const first = await defs();
  await db.exec(sql);
  expect(await defs()).toEqual(first);
  // With the real wrapper in place (the suite replaces it), it reads the clock.
  expect(
    (
      await db.query<{ same: boolean }>(
        "select private.mail_quiet_now()=private.mail_quiet(clock_timestamp()) same",
      )
    ).rows[0].same,
  ).toBe(true);
});
