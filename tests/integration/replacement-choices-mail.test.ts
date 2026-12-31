import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";

// The «no puede» mail lists who could cover the post. u5 is the Responsable of
// Sonido; Martín steps down on 2099-02-01.
let db: PGlite;
const id = (n: number) =>
  `92000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  team = id(200),
  other = id(201),
  role = id(210),
  meeting = id(300),
  day = "2099-02-01";
const people = {
  Martin: 400,
  Pablo: 401, // said yes
  Sofia: 402, // never asked
  Away: 403, // loaded an absence
  SaidNo: 404,
  BusyHere: 405, // another post in this meeting
  BusyThere: 406, // a post in another meeting that day
  Blocked: 407,
  Outsider: 408, // another team
  Inactive: 409,
};
type Message = {
  person?: string;
  replacement?: {
    assignmentId: string;
    people: { name: string; role?: string; answer: string; times: number }[];
    more: number;
  };
};
let serial = 0;
async function assign(m: string, person: number, status = "pending") {
  const n = ++serial;
  const a = id(5000 + n);
  await db.exec(
    `insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(6000 + n)}','${org}','${m}','${team}','${role}','required',${n});
     insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${a}','${org}','${m}','${id(6000 + n)}','${id(person)}');
     update public.assignments set status='${status}' where id='${a}';`,
  );
  return a;
}
async function stepDown() {
  const a = await assign(meeting, people.Martin);
  await db.exec(
    `delete from private.assignment_email_outbox;
     update public.assignments set status='unavailable' where id='${a}';`,
  );
  const { rows } = await db.query<{
    jobs: { recipient: string; message: Message }[];
  }>(
    "select public.claim_assignment_emails('crono@example.invalid','https://crono.example.invalid',5) jobs",
  );
  return { a, jobs: rows[0].jobs };
}

beforeAll(async () => {
  db = await migratedDb(
    `create role anon nologin;create role authenticated nologin;create role service_role nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  const names = Object.entries(people);
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','A','rep-a');
insert into auth.users(id,email,email_confirmed_at) values ${[1, 5, 7, 8].map((n) => `('${id(n)}','u${n}@example.invalid',now())`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values('${org}','${id(1)}','approved'),('${org}','${id(5)}','approved'),('${org}','${id(7)}','suspended'),('${org}','${id(8)}','approved');
insert into public.teams(id,org_id,name) values('${team}','${org}','Sonido'),('${other}','${org}','Otra');
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${team}','Consola');
insert into public.people(id,org_id,first_name,last_name,active) values ${names.map(([name, n]) => `('${id(n)}','${org}','${name}','Ficticia',${n !== people.Inactive})`).join(",")};
update public.profiles set person_id='${id(people.Blocked)}',org_id='${org}' where user_id='${id(7)}';
insert into public.team_memberships(org_id,team_id,person_id) values ${names.map(([, n]) => `('${org}','${n === people.Outsider ? other : team}','${id(n)}')`).join(",")};
insert into public.team_member_roles(org_id,team_id,person_id,role_id) values('${org}','${team}','${id(people.Pablo)}','${role}');
insert into public.team_primary_functions(org_id,team_id,person_id,role_id) values('${org}','${team}','${id(people.Pablo)}','${role}');
insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(5)}','${team}','responsible');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(5)}','assign','${team}'),('${org}','${id(5)}','read_people','${team}');
insert into public.meetings(id,org_id,title,date,start_local_time) values
  ('${meeting}','${org}','Reunión','${day}','10:00'),
  ('${id(301)}','${org}','Otra reunión','${day}','19:00'),
  ('${id(302)}','${org}','Anterior','2099-01-18','10:00'),
  ('${id(303)}','${org}','Vieja','2098-12-01','10:00');
insert into public.person_unavailability(org_id,person_id,starts_on,ends_on) values('${org}','${id(people.Away)}','${day}','${day}');
insert into private.availability_requests(org_id,team_id,person_id,date,response,responded_at) values
  ('${org}','${team}','${id(people.Pablo)}','${day}','can',now()),
  ('${org}','${team}','${id(people.SaidNo)}','${day}','cannot',now());`);
  await assign(meeting, people.BusyHere, "confirmed");
  await assign(id(301), people.BusyThere, "confirmed");
  // Pablo served once in the last 30 days, and once long before.
  await assign(id(302), people.Pablo, "confirmed");
  await assign(id(303), people.Pablo, "confirmed");
  await db.exec(`insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at)
      values('${id(1000)}','${org}','${meeting}',1,'${id(1)}','${day}T13:00:00Z','Encuentro','${day}','10:00',now());
    update public.meetings set published_revision_id='${id(1000)}',status='published' where id='${meeting}';`);
});
afterAll(async () => await db.close());
beforeEach(async () => {
  await db.exec("delete from private.assignment_email_outbox");
});

it("lists only who is free, first who said yes", async () => {
  const { a, jobs } = await stepDown();
  expect(jobs.map((j) => j.recipient)).toEqual(["u5@example.invalid"]);
  expect(jobs[0].message.replacement).toEqual({
    assignmentId: a,
    people: [
      { name: "Pablo Ficticia", role: "Consola", answer: "can", times: 1 },
      { name: "Sofia Ficticia", answer: "none", times: 0 },
    ],
    more: 0,
  });
});

it("names three and counts the rest", async () => {
  const extra = [420, 421, 422];
  await db.exec(`insert into public.people(id,org_id,first_name,last_name) values ${extra.map((n) => `('${id(n)}','${org}','Zoe${n}','Ficticia')`).join(",")};
    insert into public.team_memberships(org_id,team_id,person_id) values ${extra.map((n) => `('${org}','${team}','${id(n)}')`).join(",")};`);
  try {
    const { jobs } = await stepDown();
    expect(jobs[0].message.replacement?.people).toHaveLength(3);
    expect(jobs[0].message.replacement?.more).toBe(2);
  } finally {
    await db.exec(
      `delete from public.team_memberships where person_id in (${extra.map((n) => `'${id(n)}'`).join(",")})`,
    );
  }
});

it("gives no names to a reader who may not assign in the team", async () => {
  const { a } = await stepDown();
  const ask = async (user: string) => {
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      user,
    ]);
    const { rows } = await db.query<{ r: unknown }>(
      "select private.replacement_choices($1,$2) r",
      [a, day],
    );
    await db.query("select set_config('request.jwt.claim.sub','',false)");
    return rows[0].r;
  };
  expect(await ask(id(5))).not.toBeNull();
  expect(await ask(id(7))).toBeNull();
  expect(await ask("")).toBeNull();
});

it("needs the right to read the team's people too", async () => {
  await db.exec(
    `delete from public.permission_grants where permission='read_people'`,
  );
  try {
    const { jobs } = await stepDown();
    expect(jobs).toHaveLength(1);
    expect(jobs[0].message.replacement).toBeUndefined();
  } finally {
    await db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(5)}','read_people','${team}')`,
    );
  }
});

it("follows what a Responsable said about serving in this meeting", async () => {
  // Sofia is a second Responsable of the team.
  await db.exec(`update public.profiles set person_id='${id(people.Sofia)}',org_id='${org}' where user_id='${id(8)}';
    insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(8)}','${team}','responsible');`);
  const listed = async (serves: boolean) => {
    await db.exec(
      `delete from private.meeting_lead_service;
       insert into private.meeting_lead_service(org_id,meeting_id,team_id,person_id,day,serves) values('${org}','${meeting}','${team}','${id(people.Sofia)}','${day}',${serves});`,
    );
    const { jobs } = await stepDown();
    return jobs
      .find((j) => j.recipient === "u5@example.invalid")
      ?.message.replacement?.people.find((p) => p.name === "Sofia Ficticia");
  };
  try {
    expect(await listed(false)).toBeUndefined();
    expect(await listed(true)).toMatchObject({ answer: "can" });
  } finally {
    await db.exec(`delete from private.meeting_lead_service;
      delete from public.area_roles where user_id='${id(8)}';
      update public.profiles set person_id=null where user_id='${id(8)}';`);
  }
});

it("still mails when the list cannot be read", async () => {
  await db.exec(
    "alter function public.unreachable_people(uuid) rename to unreachable_people_off",
  );
  try {
    const { jobs } = await stepDown();
    expect(jobs).toHaveLength(1);
    expect(jobs[0].message.person).toBe("Martin Ficticia");
    expect(jobs[0].message.replacement).toBeUndefined();
    // The worker's own identity is put back, whatever happened inside.
    const { rows } = await db.query<{ sub: string }>(
      "select coalesce(current_setting('request.jwt.claim.sub',true),'') sub",
    );
    expect(rows[0].sub).toBe("");
  } finally {
    await db.exec(
      "alter function public.unreachable_people_off(uuid) rename to unreachable_people",
    );
  }
});

it("is closed to the app's roles", async () => {
  const { rows } = await db.query<{ open: boolean }>(
    `select bool_or(has_function_privilege(r,f,'execute')) open
     from unnest(array['public','anon','authenticated']) r,
       unnest(array['private.replacement_choices(uuid,date)','private.assignment_email_message(uuid)']) f`,
  );
  expect(rows[0].open).toBe(false);
});
