import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

let db: PGlite;
const id = (n: number) =>
  `90000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  team = id(200),
  role = id(210),
  meeting = id(300),
  rev1 = id(310),
  position = id(330),
  position2 = id(331),
  ana = id(400),
  beto = id(401),
  asgAna = id(500),
  asgAna2 = id(501);
// Users: 1 admin, 3 planner, 4 Ana, 6 Beto.
const sender = "crono@example.invalid",
  origin = "https://crono.example.invalid";
type Job = {
  id: string;
  leaseToken: string;
  recipient: string;
  message: {
    kind: string;
    title: string;
    date: string;
    time: string;
    previousDate?: string;
    person?: string;
    roles: string[];
  };
};
const claim = async () =>
  (
    await db.query<{ jobs: Job[] }>(
      "select public.claim_assignment_emails($1,$2,5) jobs",
      [sender, origin],
    )
  ).rows[0].jobs;
const finish = (job: Job, outcome: string) =>
  db.query("select public.finish_assignment_email($1,$2,$3,$4)", [
    job.id,
    job.leaseToken,
    outcome,
    outcome === "accepted" ? "fictitious-message" : null,
  ]);
async function drain() {
  const all: Job[] = [];
  for (;;) {
    const jobs = await claim();
    if (!jobs.length) return all;
    for (const job of jobs) await finish(job, "accepted");
    all.push(...jobs);
  }
}
let revision = 1;
async function publish(date: string, time = "10:00") {
  const rev = id(310 + revision++);
  await db.exec(`insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at)
    values('${rev}','${org}','${meeting}',${revision},'${id(3)}','${date}T13:00:00Z','Reunión pública','${date}','${time}',now());
    update public.meetings set published_revision_id='${rev}',date='${date}',status='published' where id='${meeting}';`);
}
const reminders = async (kind = "reminder_pending") =>
  (
    await db.query<{ date: string }>(
      "select payload_json->>'date' date from public.assignment_notifications where kind::text=$1 order by 1",
      [kind],
    )
  ).rows.map((r) => r.date);
const day = async (offset: number) =>
  (
    await db.query<{ d: string }>(
      "select ((now() at time zone 'America/Argentina/Buenos_Aires')::date + $1::int)::text d",
      [offset],
    )
  ).rows[0].d;

// Removing an assignment takes its history rows first (they reference it).
const unassign = (where: string) =>
  db.exec(
    `begin;delete from public.assignment_events where assignment_id in (select id from public.assignments where ${where});
     delete from public.assignments where ${where};commit;`,
  );

beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create role service_role nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Avisos','avisos-a');
insert into auth.users(id,email,email_confirmed_at) values ${[1, 3, 4, 6].map((n) => `('${id(n)}','u${n}@example.invalid',now())`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${[1, 3, 4, 6].map((n) => `('${org}','${id(n)}','approved')`).join(",")};
insert into public.teams(id,org_id,name) values('${team}','${org}','Media');
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${team}','Operador de stream');
insert into public.people(id,org_id,first_name,last_name) values('${ana}','${org}','Ana','Ficticia'),('${beto}','${org}','Beto','Ficticio');
update public.profiles set person_id='${ana}',org_id='${org}' where user_id='${id(4)}';
update public.profiles set person_id='${beto}',org_id='${org}' where user_id='${id(6)}';
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(3)}','plan',null),('${org}','${id(3)}','assign','${team}'),('${org}','${id(1)}','plan',null);
insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(3)}','${team}','responsible');
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Reunión pública','2099-01-04','10:00');
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${position}','${org}','${meeting}','${team}','${role}','critical',1),('${position2}','${org}','${meeting}','${team}','${role}','required',2);`);
});
afterAll(async () => await db.close());
beforeEach(async () => {
  await db.exec("delete from private.assignment_email_outbox");
});

it("a draft never enqueues mail", async () => {
  await db.exec(`insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
    values('${rev1}','${org}','${meeting}',1,'${id(3)}','2099-01-04T13:00:00Z','Reunión pública','2099-01-04','10:00');
    insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${asgAna}','${org}','${meeting}','${position}','${ana}'),('${asgAna2}','${org}','${meeting}','${position2}','${ana}');`);
  expect(
    (await db.query("select * from private.assignment_email_outbox")).rows,
  ).toEqual([]);
});

it("publishing sends one «assigned» per person and meeting, once", async () => {
  await publish("2099-01-04");
  const first = await claim();
  expect(first).toHaveLength(1);
  expect(first[0].recipient).toBe("u4@example.invalid");
  expect(first[0].message).toMatchObject({
    kind: "assigned",
    title: "Reunión pública",
    date: "2099-01-04",
    time: "10:00",
    roles: ["Media · Operador de stream"],
  });
  // A second worker while the lease is alive gets nothing.
  expect(await claim()).toEqual([]);
  await finish(first[0], "accepted");
  await finish(first[0], "accepted");
  expect(await claim()).toEqual([]);
  // Republishing without changes adds nothing.
  await publish("2099-01-04");
  expect(await claim()).toEqual([]);
});

it("moving the date sends the change; an older move is cancelled", async () => {
  await publish("2099-01-11");
  await publish("2099-01-18", "11:00");
  const jobs = await drain();
  expect(jobs.map((j) => j.message.kind)).toEqual(["schedule_changed"]);
  expect(jobs[0].message).toMatchObject({
    date: "2099-01-18",
    time: "11:00",
    // The date in between was never mailed, so «before» is the one they knew.
    previousDate: "2099-01-04",
  });
});

it("removal sends one mail; being put back before sending cancels it", async () => {
  // Ana still holds that role in the other post: nothing to say.
  await unassign(`id='${asgAna2}'`);
  expect(await drain()).toEqual([]);
  await db.exec(
    `insert into public.assignments(org_id,meeting_id,position_id,person_id) values('${org}','${meeting}','${position2}','${beto}')`,
  );
  await drain();
  await unassign(`person_id='${beto}'`);
  const jobs = await drain();
  expect(jobs.map((j) => j.message.kind)).toEqual(["removed"]);
  expect(jobs[0].message.date).toBe("2099-01-18");
});

it("the planner hears that someone stepped down, checked at send time", async () => {
  await db.exec(
    `update public.assignments set status='unavailable' where id='${asgAna}'`,
  );
  const jobs = await drain();
  // Only the Responsable of the team (u3); Coordinación (u1) is not mailed.
  expect(jobs.map((j) => [j.recipient, j.message.kind])).toEqual([
    ["u3@example.invalid", "planner_unavailable_response"],
  ]);
  expect(jobs[0].message.person).toBe("Ana Ficticia");
  await db.exec(
    `update public.assignments set status='pending' where id='${asgAna}';
     delete from private.assignment_email_outbox;
     update public.assignments set status='unavailable' where id='${asgAna}';
     delete from public.permission_grants where subject_user_id='${id(3)}'`,
  );
  expect(await claim()).toEqual([]);
  await db.exec(
    `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(3)}','plan',null),('${org}','${id(3)}','assign','${team}')`,
  );
});

it("no mail for an assignment that is gone, a suspended account or a stale item", async () => {
  const insert = () =>
    db.exec(
      `insert into public.assignments(org_id,meeting_id,position_id,person_id) values('${org}','${meeting}','${position2}','${beto}')`,
    );
  const remove = () => unassign(`person_id='${beto}'`);
  await insert();
  await db.exec(
    `update public.memberships set status='suspended' where user_id='${id(6)}'`,
  );
  expect(await claim()).toEqual([]);
  await db.exec(
    `update public.memberships set status='approved' where user_id='${id(6)}'`,
  );
  await remove();
  await db.exec("delete from private.assignment_email_outbox");
  await insert();
  await db.exec(
    "update private.assignment_email_outbox set created_at=now()-interval '25 hours'",
  );
  expect(await claim()).toEqual([]);
  await remove();
});

it("a provider failure keeps the in-app notice and retries the same item", async () => {
  await db.exec("delete from public.assignment_notifications");
  await db.exec(
    `insert into public.assignments(org_id,meeting_id,position_id,person_id) values('${org}','${meeting}','${position2}','${beto}')`,
  );
  const [job] = await claim();
  await finish(job, "retry");
  expect(await claim()).toEqual([]);
  await db.exec(
    "update private.assignment_email_outbox set next_attempt_at=now()",
  );
  expect((await claim())[0].id).toBe(job.id);
  expect(await reminders("assigned")).toHaveLength(1);
});

it("only the machine role reaches the queue", async () => {
  const { rows } = await db.query<Record<string, boolean>>(`select
    has_function_privilege('authenticated','public.claim_assignment_emails(text,text,integer)','execute') a,
    has_function_privilege('anon','public.finish_assignment_email(uuid,uuid,text,text)','execute') b,
    has_table_privilege('authenticated','private.assignment_email_outbox','select') c,
    (select relrowsecurity from pg_class where oid='private.assignment_email_outbox'::regclass) rls,
    has_function_privilege('service_role','public.claim_assignment_emails(text,text,integer)','execute') s`);
  expect(rows[0]).toEqual({ a: false, b: false, c: false, rls: true, s: true });
});

it("moving the date drops the old reminders and the new ones go out", async () => {
  const soon = await day(2),
    later = await day(3);
  await db.exec("delete from public.assignment_notifications");
  await publish(soon);
  await db.query("select private.send_assignment_reminders()");
  expect(await reminders()).toContain(soon);
  await publish(later);
  expect(await reminders()).toEqual([]);
  await db.query("select private.send_assignment_reminders()");
  expect(await reminders()).toContain(later);
  expect(await reminders()).not.toContain(soon);
});

it("the scheduler also wakes the worker for assignment mail", async () => {
  await db.exec(`create schema vault; create schema net;
    create table vault.decrypted_secrets(name text primary key,decrypted_secret text);
    create table net.calls(id bigserial primary key);
    create function net.http_post(url text,body jsonb default '{}',params jsonb default '{}',headers jsonb default '{}',timeout_milliseconds integer default 1000)
    returns bigint language sql as $$insert into net.calls default values returning id$$;
    insert into vault.decrypted_secrets values('crono_unidos_feedback_worker_url','https://crono.example.invalid/api/internal/feedback-email'),('crono_unidos_feedback_worker_secret',repeat('s',64));`);
  const kick = async () =>
    (
      await db.query<{ id: number | null }>(
        "select private.kick_feedback_email_worker() id",
      )
    ).rows[0].id;
  expect(await kick()).toBeNull();
  await db.exec(
    `insert into public.assignments(org_id,meeting_id,position_id,person_id) values('${org}','${meeting}','${position}','${beto}')`,
  );
  // With the channel off, pending mail never wakes the worker.
  expect(await kick()).toBeNull();
  await db.exec(
    "insert into vault.decrypted_secrets values('crono_unidos_assignment_email_enabled','true')",
  );
  expect(await kick()).not.toBeNull();
});
