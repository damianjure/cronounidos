import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

let db: PGlite;
const id = (n: number) =>
  `91000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  orgB = id(101),
  team = id(200),
  teamB = id(201),
  role = id(210),
  roleB = id(211);
// Users: 1 admin, 3 planner, 4 Ana, 6 Beto, 8 planner of org B, 9 Carla (org B).
const ana = id(400),
  beto = id(401),
  carla = id(402);
const rehearsal = id(300),
  meeting = id(301),
  meetingB = id(302);
type Job = {
  id: string;
  leaseToken: string;
  recipient: string;
  message: {
    kind: string;
    title: string;
    previousDate?: string;
    person?: string;
    roles: string[];
  };
};
const claim = async () =>
  (
    await db.query<{ jobs: Job[] }>(
      "select public.claim_assignment_emails('crono@example.invalid','https://crono.example.invalid',5) jobs",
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
const summary = (jobs: Job[]) =>
  jobs.map((j) => `${j.recipient.split("@")[0]}:${j.message.kind}`).sort();
let serial = 0;
async function publish(m: string, o: string, date: string) {
  const rev = id(1000 + ++serial);
  // Publishing always has a user; for the rehearsal, one inside its audience.
  await db.exec(`begin;
    select set_config('request.jwt.claim.sub','${m === rehearsal ? id(4) : ""}',true);
    insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at)
      values('${rev}','${o}','${m}',${serial},'${id(1)}','${date}T13:00:00Z','Encuentro ${m.slice(-3)}','${date}','10:00',now());
    update public.meetings set published_revision_id='${rev}',date='${date}',status='published' where id='${m}';
    commit;`);
  return rev;
}
let asg = 0;
const assign = (m: string, o: string, person: string, position: string) =>
  db.exec(
    `insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${id(5000 + ++asg)}','${o}','${m}','${position}','${person}')`,
  );
const unassign = (where: string) =>
  db.exec(
    `begin;delete from public.assignment_events where assignment_id in (select id from public.assignments where ${where});
     delete from public.assignments where ${where};commit;`,
  );
let position = 0;
async function newPosition(m: string, o: string, t: string, r: string) {
  const p = id(6000 + ++position);
  await db.exec(
    `insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${p}','${o}','${m}','${t}','${r}','required',${position})`,
  );
  return p;
}
const clear = () => db.exec("delete from private.assignment_email_outbox");

beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create role service_role nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  const users = [1, 3, 4, 5, 6, 8, 9, 10];
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','A','aud-a'),('${orgB}','B','aud-b');
insert into auth.users(id,email,email_confirmed_at) values ${users.map((n) => `('${id(n)}','u${n}@example.invalid',now())`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${[1, 3, 4, 5, 6].map((n) => `('${org}','${id(n)}','approved')`).join(",")},('${orgB}','${id(8)}','approved'),('${orgB}','${id(9)}','approved'),('${orgB}','${id(10)}','approved');
insert into public.teams(id,org_id,name) values('${team}','${org}','Media'),('${teamB}','${orgB}','Sonido');
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${team}','Operador'),('${roleB}','${orgB}','${teamB}','Consola');
insert into public.people(id,org_id,first_name,last_name) values('${ana}','${org}','Ana','Ficticia'),('${beto}','${org}','Beto','Ficticio'),('${carla}','${orgB}','Carla','Ficticia');
update public.profiles set person_id='${ana}',org_id='${org}' where user_id='${id(4)}';
update public.profiles set person_id='${beto}',org_id='${org}' where user_id='${id(6)}';
update public.profiles set person_id='${carla}',org_id='${orgB}' where user_id='${id(9)}';
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(3)}','plan',null),('${orgB}','${id(8)}','plan',null);
insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(5)}','${team}','responsible'),('${orgB}','${id(10)}','${teamB}','responsible');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(5)}','assign','${team}'),('${orgB}','${id(10)}','assign','${teamB}');
insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id) values('${rehearsal}','${org}','Ensayo','2099-01-04','10:00','${team}');
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Reunión','2099-02-01','10:00'),('${meetingB}','${orgB}','Reunión B','2099-02-01','10:00');`);
});
afterAll(async () => await db.close());
beforeEach(clear);

let rehearsalPosition = "";
it("a private rehearsal reaches the assigned person", async () => {
  rehearsalPosition = await newPosition(rehearsal, org, team, role);
  await assign(rehearsal, org, ana, rehearsalPosition);
  await publish(rehearsal, org, "2099-01-04");
  expect(summary(await drain())).toEqual(["u4:assigned"]);
  await publish(rehearsal, org, "2099-01-11");
  expect(summary(await drain())).toEqual(["u4:schedule_changed"]);
});

it("a planner outside the rehearsal audience hears nothing of it", async () => {
  await db.exec(
    `update public.assignments set status='unavailable' where meeting_id='${rehearsal}'`,
  );
  // The team's Responsable (u5) is inside the rehearsal audience and is mailed.
  expect(summary(await drain())).toEqual(["u5:planner_unavailable_response"]);
  // The planner got the in-app row queued; the send-time audience check stops it.
  expect(
    (
      await db.query(
        "select last_error from private.assignment_email_outbox where user_id=$1",
        [id(3)],
      )
    ).rows,
  ).toEqual([{ last_error: "no_longer_valid" }]);
});

it("«removed» is not sent when the role was given back", async () => {
  const p = await newPosition(meeting, org, team, role);
  await assign(meeting, org, beto, p);
  await publish(meeting, org, "2099-02-01");
  await drain();
  await unassign(`meeting_id='${meeting}' and person_id='${beto}'`);
  const [job] = await claim();
  expect(job.message.kind).toBe("removed");
  await finish(job, "retry");
  await assign(meeting, org, beto, p);
  await db.exec(
    "update private.assignment_email_outbox set next_attempt_at=now()",
  );
  expect(summary(await drain())).toEqual(["u6:assigned"]);
});

it("leaving and coming back before sending mails nothing", async () => {
  await unassign(`meeting_id='${meeting}' and person_id='${beto}'`);
  await db.exec(`delete from private.assignment_email_outbox`);
  const p = await newPosition(meeting, org, team, role);
  await assign(meeting, org, beto, p);
  await unassign(`meeting_id='${meeting}' and person_id='${beto}'`);
  expect(await drain()).toEqual([]);
  await assign(meeting, org, beto, p);
  await unassign(`meeting_id='${meeting}' and person_id='${beto}'`);
  await assign(meeting, org, beto, p);
  expect(summary(await drain())).toEqual(["u6:assigned"]);
});

it("a date that goes and comes back before sending mails nothing", async () => {
  await publish(meeting, org, "2099-02-08");
  await publish(meeting, org, "2099-02-01");
  expect(await drain()).toEqual([]);
  await publish(meeting, org, "2099-02-08");
  await publish(meeting, org, "2099-02-15");
  const jobs = await drain();
  expect(summary(jobs)).toEqual(["u6:schedule_changed"]);
  expect(jobs[0].message.previousDate).toBe("2099-02-01");
});

it("declining twice before sending mails the planner once", async () => {
  for (const status of ["unavailable", "pending", "unavailable"])
    await db.exec(
      `update public.assignments set status='${status}' where meeting_id='${meeting}'`,
    );
  // Coordinación (u3) is not mailed: only the Responsable of the team (u5).
  expect(summary(await drain())).toEqual(["u5:planner_unavailable_response"]);
});

it("a block that exists only in the draft is never mentioned", async () => {
  const draft = id(2000),
    block = id(2001);
  await db.exec(`insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
      values('${draft}','${org}','${meeting}',900,'${id(1)}','2099-02-15T13:00:00Z','Borrador','2099-02-15','10:00');
    insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,team_id) values('${block}','${org}','${draft}',0,'Bloque secreto',600,'${team}');
    update public.meetings set draft_revision_id='${draft}' where id='${meeting}';
    insert into public.assignments(org_id,meeting_id,block_id,person_id,team_id) values('${org}','${meeting}','${block}','${ana}','${team}');
    update public.assignments set status='unavailable' where block_id='${block}';`);
  expect(await drain()).toEqual([]);
});

it("each organization only hears about its own people", async () => {
  const p = await newPosition(meetingB, orgB, teamB, roleB);
  await assign(meetingB, orgB, carla, p);
  await publish(meetingB, orgB, "2099-02-01");
  expect(summary(await drain())).toEqual(["u9:assigned"]);
  await db.exec(
    `update public.assignments set status='unavailable' where meeting_id='${meetingB}'`,
  );
  expect(summary(await drain())).toEqual(["u10:planner_unavailable_response"]);
});

// Someone steps down from a fresh position of the Media team; returns who was mailed.
async function stepDown() {
  const p = await newPosition(meeting, org, team, role);
  await assign(meeting, org, ana, p);
  await drain();
  await db.exec(
    `update public.assignments set status='unavailable' where position_id='${p}'`,
  );
  return summary(await drain());
}

it("the Responsable of another team is not mailed about this team", async () => {
  const other = id(7001);
  await db.exec(`insert into public.teams(id,org_id,name) values('${other}','${org}','Otra');
    insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(6)}','${other}','responsible');
    insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(6)}','assign',null);`);
  try {
    // u6 is a valid recipient (org-wide assign) but answers for another team.
    expect(await stepDown()).toEqual(["u5:planner_unavailable_response"]);
  } finally {
    await db.exec(`delete from public.permission_grants where subject_user_id='${id(6)}';
      delete from public.area_roles where user_id='${id(6)}';`);
  }
});

it("an inactive team's Responsable is not mailed", async () => {
  await db.exec(`update public.teams set active=false where id='${team}'`);
  try {
    expect(await stepDown()).toEqual([]);
  } finally {
    await db.exec(`update public.teams set active=true where id='${team}'`);
  }
});

it("someone who only asked, without being Responsable, is not mailed", async () => {
  const p = await newPosition(meeting, org, team, role);
  await assign(meeting, org, ana, p);
  await drain();
  await db.exec(`insert into private.assignment_asks(assignment_id,org_id,meeting_id,person_id,date,asked_by,batch)
    select a.id,a.org_id,a.meeting_id,a.person_id,'2099-02-01','${id(1)}',gen_random_uuid()
    from public.assignments a where a.position_id='${p}';
    update public.assignments set status='unavailable' where position_id='${p}'`);
  expect(summary(await drain())).toEqual(["u5:planner_unavailable_response"]);
});

it("an expired lease is taken over and the old token is refused", async () => {
  const p = await newPosition(meeting, org, team, role);
  await assign(meeting, org, ana, p);
  const [old] = await claim();
  await db.exec(
    "update private.assignment_email_outbox set lease_until=now()-interval '1 second'",
  );
  const [fresh] = await claim();
  expect(fresh.id).toBe(old.id);
  await expect(finish(old, "accepted")).rejects.toThrow("Stale mail lease");
  await finish(fresh, "accepted");
});

it("keeps no recipient once done, and drops the row 48 h after the close", async () => {
  const p = await newPosition(meetingB, orgB, teamB, roleB);
  await unassign(`meeting_id='${meetingB}'`);
  await clear();
  await assign(meetingB, orgB, carla, p);
  await drain();
  expect(
    (
      await db.query(
        "select status,recipient_email from private.assignment_email_outbox",
      )
    ).rows,
  ).toEqual([{ status: "accepted", recipient_email: null }]);
  await db.exec(
    `update public.meetings set status='cancelled' where id='${meetingB}'`,
  );
  await db.query(
    "select private.expire_operational_notices(now()+interval '49 hours')",
  );
  expect(
    (await db.query("select * from private.assignment_email_outbox")).rows,
  ).toEqual([]);
});

it("moving the date keeps every notice that is not a reminder", async () => {
  const kept = async () =>
    (
      await db.query<{ n: number }>(
        "select count(*)::int n from public.assignment_notifications where kind::text in('assigned','removed')",
      )
    ).rows[0].n;
  const before = await kept();
  await publish(meeting, org, "2099-03-01");
  expect(await kept()).toBe(before);
});

it("coming back on another date mails the new «assigned»", async () => {
  await unassign(`meeting_id='${meeting}'`);
  await clear();
  const p = await newPosition(meeting, org, team, role);
  await assign(meeting, org, beto, p);
  await drain();
  await unassign(`meeting_id='${meeting}' and person_id='${beto}'`);
  await publish(meeting, org, "2099-04-05");
  await assign(meeting, org, beto, p);
  expect(summary(await drain())).toEqual(["u6:assigned"]);
});

it("leaving after a move, before anything was sent, mails nothing", async () => {
  await unassign(`meeting_id='${meeting}'`);
  await clear();
  const p = await newPosition(meeting, org, team, role);
  await assign(meeting, org, beto, p);
  await publish(meeting, org, "2099-04-12");
  await unassign(`meeting_id='${meeting}' and person_id='${beto}'`);
  expect(await drain()).toEqual([]);
});

it("a cancelled meeting tells whoever still had a post, once", async () => {
  await unassign(`meeting_id='${meeting}'`);
  const p = await newPosition(meeting, org, team, role);
  const other = await newPosition(meeting, org, team, role);
  await assign(meeting, org, beto, p);
  await assign(meeting, org, ana, other);
  await drain();
  await db.exec(
    `update public.assignments set status='unavailable' where meeting_id='${meeting}' and person_id='${ana}'`,
  );
  await drain();
  await clear();
  await db.exec(
    `update public.meetings set status='cancelled' where id='${meeting}'`,
  );
  const jobs = await drain();
  expect(summary(jobs)).toEqual(["u6:meeting_cancelled"]);
  expect(jobs[0].message.roles).toEqual(["Media · Operador"]);
  expect(await drain()).toEqual([]);
});

it("cancelling what was never published mails nothing", async () => {
  const draft = id(303);
  await db.exec(
    `insert into public.meetings(id,org_id,title,date,start_local_time) values('${draft}','${org}','Borrador','2099-05-03','10:00')`,
  );
  await assign(draft, org, beto, await newPosition(draft, org, team, role));
  await db.exec(
    `update public.meetings set status='cancelled' where id='${draft}'`,
  );
  expect(await drain()).toEqual([]);
});
