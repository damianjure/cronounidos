import { afterAll, beforeAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

let db: PGlite;
const id = (n: number) =>
  `95000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  otherOrg = id(101),
  music = id(200),
  media = id(201),
  video = id(202),
  archived = id(203),
  foreign = id(204),
  admin = id(1);

async function as<T>(n: number | null, sql: string) {
  await db.exec(
    `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
  );
  try {
    return (await db.query<T>(sql)).rows;
  } finally {
    await db.exec("reset role");
  }
}
type Info = {
  orgId: string;
  offered: string[];
  member: string[];
  requested: string[];
  teams: { id: string; name: string }[];
} | null;
const info = async (n: number | null) =>
  (await as<{ r: Info }>(n, "select public.my_team_invitation() r"))[0].r;

async function invite(
  n: number,
  levels: string,
  expires = "now() + interval '30 days'",
) {
  await db.exec(`
    insert into auth.users(id,email,email_confirmed_at) values ('${id(n)}','u${n}@example.invalid',now());
    insert into public.people(id,org_id,first_name,last_name) values ('${id(500 + n)}','${org}','Persona','N${n}');
    insert into public.memberships(org_id,user_id,status) values ('${org}','${id(n)}','pending');
    insert into public.directory_access_requests(org_id,person_id,email,requested_role,area_levels,status,user_id,created_by,invited_at,expires_at)
    values ('${org}','${id(500 + n)}','u${n}@example.invalid',null,'${levels}'::jsonb,'pending','${id(n)}','${admin}',now(),${expires})`);
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`
    insert into public.organizations(id,name,slug) values ('${org}','Demo','mti-demo'),('${otherOrg}','Otra','mti-other');
    insert into public.teams(id,org_id,name,active) values ('${music}','${org}','Música',true),('${media}','${org}','Media',true),('${video}','${org}','Video',true),('${archived}','${org}','Archivado',false),('${foreign}','${otherOrg}','Ajeno',true);
    insert into auth.users(id,email,email_confirmed_at) values ('${admin}','admin@example.invalid',now());
    update public.profiles set approved_at=now() where user_id='${admin}';
    insert into public.memberships(org_id,user_id,status) values ('${org}','${admin}','approved');
    insert into public.permission_grants(org_id,subject_user_id,permission) values ('${org}','${admin}','administer');`);
});
afterAll(async () => db.close());

it("shows the teams the inviter chose, the active teams of the organization and nothing else", async () => {
  await invite(10, JSON.stringify([{ team: music, level: "collaborator" }]));
  const r = (await info(10))!;
  expect(r.orgId).toBe(org);
  expect(r.offered).toEqual([music]);
  expect(r.member).toEqual([]);
  expect(r.requested).toEqual([]);
  expect(r.teams.map((t) => t.name).sort()).toEqual([
    "Media",
    "Música",
    "Video",
  ]);
});
it("an invitation with no teams offers none", async () => {
  await invite(11, "[]");
  expect((await info(11))!.offered).toEqual([]);
});
it("reflects the teams already requested and the teams the person already belongs to", async () => {
  await db.exec(
    `insert into public.team_memberships(org_id,team_id,person_id) values ('${org}','${video}','${id(510)}')`,
  );
  await db.exec(`select set_config('request.jwt.claim.sub','${id(10)}',false)`);
  await as(
    10,
    `select public.submit_my_team_requests('${org}', array['${media}']::uuid[])`,
  );
  const r = (await info(10))!;
  expect(r.requested).toEqual([media]);
  expect(r.member).toEqual([video]);
});
it("an expired invitation, no invitation and anonymous callers get nothing", async () => {
  await invite(12, "[]", "now() - interval '1 day'");
  expect(await info(12)).toBeNull();
  expect(await info(1)).toBeNull();
  await expect(info(null)).rejects.toThrow();
});
