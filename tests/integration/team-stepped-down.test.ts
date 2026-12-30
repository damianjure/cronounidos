import { afterAll, beforeAll, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";

let db: PGlite;
const id = (n: number) =>
  `92000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  team = id(200),
  otherTeam = id(201),
  role = id(210),
  meeting = id(300),
  draftMeeting = id(301),
  position = id(310),
  draftPosition = id(311),
  ana = id(400),
  beto = id(401);
// Users: 1 Responsable of Media, 2 plain member, 3 Responsable of another team.
const asUser = (n: number) =>
  db.exec(`select set_config('request.jwt.claim.sub','${id(n)}',false)`);
const stepped = async (m: string) => {
  const r = await db.query<{ r: unknown }>(
    "select public.team_stepped_down($1,$2,$3) r",
    [org, team, m],
  );
  return r.rows[0].r;
};

beforeAll(async () => {
  db = await migratedDb(
    `create role anon nologin;create role authenticated nologin;create role service_role nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  const rev = id(1000);
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','A','sd-a');
insert into auth.users(id,email,email_confirmed_at) values ${[1, 2, 3].map((n) => `('${id(n)}','u${n}@example.invalid',now())`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${[1, 2, 3].map((n) => `('${org}','${id(n)}','approved')`).join(",")};
insert into public.teams(id,org_id,name) values('${team}','${org}','Media'),('${otherTeam}','${org}','Otra');
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${team}','Operador');
insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(1)}','${team}','responsible'),('${org}','${id(3)}','${otherTeam}','responsible');
insert into public.people(id,org_id,first_name,last_name) values('${ana}','${org}','Ana','Ficticia'),('${beto}','${org}','Beto','Ficticio');
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Reunión','2099-02-01','10:00'),('${draftMeeting}','${org}','Borrador','2099-02-08','10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at)
  values('${rev}','${org}','${meeting}',1,'${id(1)}','2099-02-01T13:00:00Z','Reunión','2099-02-01','10:00',now());
update public.meetings set published_revision_id='${rev}',status='published' where id='${meeting}';
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${position}','${org}','${meeting}','${team}','${role}','required',1),('${draftPosition}','${org}','${draftMeeting}','${team}','${role}','required',1);
insert into public.assignments(org_id,meeting_id,position_id,person_id) values('${org}','${meeting}','${position}','${ana}'),('${org}','${draftMeeting}','${draftPosition}','${ana}');
update public.assignments set status='unavailable';`);
});
afterAll(async () => await db.close());

it("the team's Responsable sees who stepped down and from which post", async () => {
  await asUser(1);
  expect(await stepped(meeting)).toEqual([
    { personName: "Ana Ficticia", roleName: "Operador", leftTeam: false },
  ]);
});

it("a post someone else already covers is not listed", async () => {
  await asUser(1);
  await db.exec(
    `insert into public.assignments(org_id,meeting_id,position_id,person_id) values('${org}','${meeting}','${position}','${beto}')`,
  );
  expect(await stepped(meeting)).toEqual([]);
  await db.exec(`delete from public.assignment_events where assignment_id in (select id from public.assignments where person_id='${beto}');
    delete from public.assignments where person_id='${beto}'`);
});

it("a meeting that is not published tells nothing", async () => {
  await asUser(1);
  expect(await stepped(draftMeeting)).toEqual([]);
});

it("a plain member or another team's Responsable is refused", async () => {
  for (const n of [2, 3]) {
    await asUser(n);
    await expect(stepped(meeting)).rejects.toThrow("Forbidden");
  }
});

it("anon cannot run it, and a member of another organization is refused", async () => {
  const anon = await db.query<{ ok: boolean }>(
    "select has_function_privilege('anon','public.team_stepped_down(uuid,uuid,uuid)','execute') ok",
  );
  expect(anon.rows[0].ok).toBe(false);
  await db.exec(`insert into public.organizations(id,name,slug) values('${id(101)}','B','sd-b');
    insert into auth.users(id,email,email_confirmed_at) values('${id(8)}','u8@example.invalid',now());
    update public.profiles set approved_at=now();
    insert into public.memberships(org_id,user_id,status) values('${id(101)}','${id(8)}','approved');
    insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${id(101)}','${id(8)}','plan',null)`);
  await asUser(8);
  await expect(stepped(meeting)).rejects.toThrow("Forbidden");
});

it("someone who plans the whole organization reads it without being Responsable", async () => {
  await db.exec(
    `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(2)}','plan',null)`,
  );
  await asUser(2);
  expect(await stepped(meeting)).toEqual([
    { personName: "Ana Ficticia", roleName: "Operador", leftTeam: false },
  ]);
  await db.exec(
    `delete from public.permission_grants where subject_user_id='${id(2)}'`,
  );
});

it("a team's private rehearsal tells nobody outside its audience, not even who plans", async () => {
  await db.exec(`update public.meetings set owner_team_id='${team}' where id='${meeting}';
    insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(2)}','plan',null)`);
  try {
    await asUser(2);
    expect(await stepped(meeting)).toEqual([]);
    await asUser(1);
    expect(await stepped(meeting)).toEqual([
      { personName: "Ana Ficticia", roleName: "Operador", leftTeam: false },
    ]);
  } finally {
    await db.exec(`delete from public.permission_grants where subject_user_id='${id(2)}';
      update public.meetings set owner_team_id=null where id='${meeting}'`);
  }
});

it("an inactive team's Responsable is refused", async () => {
  // Nobody signed in: with a Responsable, only Admin deactivates the team.
  await db.exec(`select set_config('request.jwt.claim.sub','',false);
    update public.teams set active=false where id='${team}'`);
  try {
    await asUser(1);
    await expect(stepped(meeting)).rejects.toThrow("Forbidden");
  } finally {
    await db.exec(`update public.teams set active=true where id='${team}'`);
  }
});
