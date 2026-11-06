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
  otherTeam = id(202);
async function as<T>(user: number | null, sql: string, args: unknown[] = []) {
  await db.exec(
    `set role ${user === null ? "anon" : "authenticated"}; select set_config('request.jwt.claim.sub','${user === null ? "" : id(user)}',false)`,
  );
  try {
    return (await db.query<T>(sql, args)).rows;
  } finally {
    await db.exec("reset role");
  }
}
type Row = { id: string; personName: string; teamName: string };
const inbox = (user: number | null, o = org, t: string | null = null) =>
  as<Row>(user, "select * from public.list_team_join_requests($1,$2)", [o, t]);
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`
    insert into public.organizations(id,name,slug) values ('${org}','Demo','inbox-demo'),('${otherOrg}','Otra','inbox-other');
    insert into public.teams(id,org_id,name) values ('${music}','${org}','Música'),('${media}','${org}','Media'),('${otherTeam}','${otherOrg}','Otro equipo');
  `);
  for (const n of [1, 2, 3, 4, 5, 10]) {
    await db.exec(`
      insert into auth.users(id,email,email_confirmed_at) values ('${id(n)}','u${n}@example.invalid',now());
      update public.profiles set approved_at=now() where user_id='${id(n)}';
      insert into public.memberships(org_id,user_id,status) values ('${org}','${id(n)}','${n === 4 ? "suspended" : n === 5 ? "pending" : "approved"}');
    `);
  }
  await db.exec(`
    insert into public.permission_grants(org_id,subject_user_id,permission) values ('${org}','${id(1)}','administer');
    insert into public.area_roles(org_id,user_id,team_id,level,granted_by) values
      ('${org}','${id(2)}','${music}','responsible','${id(1)}'),
      ('${org}','${id(3)}','${music}','collaborator','${id(1)}'),
      ('${org}','${id(4)}','${music}','responsible','${id(1)}'),
      ('${org}','${id(5)}','${music}','responsible','${id(1)}');
    insert into public.people(id,org_id,first_name,last_name) values ('${id(510)}','${org}','Persona','Invitada'),('${id(511)}','${otherOrg}','Otra','Persona');
    insert into public.team_join_requests(id,org_id,team_id,person_id,user_id,status) values
      ('${id(600)}','${org}','${music}','${id(510)}','${id(10)}','pending'),
      ('${id(601)}','${org}','${media}','${id(510)}','${id(10)}','pending'),
      ('${id(602)}','${otherOrg}','${otherTeam}','${id(511)}','${id(10)}','pending'),
      ('${id(603)}','${org}','${music}','${id(510)}','${id(3)}','rejected');
  `);
});
afterAll(async () => db.close());

it("shows a pending person's name to their team responsible without opening the directory", async () => {
  expect(
    await as(2, "select id from public.people where id=$1", [id(510)]),
  ).toEqual([]);
  expect(await inbox(2)).toEqual([
    { id: id(600), personName: "Persona Invitada", teamName: "Música" },
  ]);
});
it("admin sees all pending requests in the requested organization only", async () => {
  expect(await inbox(1)).toEqual([
    { id: id(600), personName: "Persona Invitada", teamName: "Música" },
    { id: id(601), personName: "Persona Invitada", teamName: "Media" },
  ]);
});
it("a team selector narrows the admin list but never expands the responsible scope", async () => {
  expect((await inbox(1, org, media)).map((r) => r.id)).toEqual([id(601)]);
  expect(await inbox(2, org, media)).toEqual([]);
  expect(await inbox(2, org, otherTeam)).toEqual([]);
  expect(await inbox(2, org, id(999))).toEqual([]);
});
it.each([1, 2, 3, 10])(
  "does not leak another organization's requests to user %s",
  async (user) => {
    expect(await inbox(user, otherOrg)).toEqual([]);
  },
);
it.each([3, 4, 5, 10])(
  "does not expose a managerial inbox to collaborator, suspended, pending or requester %s",
  async (user) => {
    expect(await inbox(user)).toEqual([]);
  },
);
it("denies anonymous execution", async () => {
  await expect(inbox(null)).rejects.toThrow(/permission denied/i);
});
it("cannot be called with an empty authenticated identity to reveal data", async () => {
  await db.exec(
    "set role authenticated;select set_config('request.jwt.claim.sub','',false)",
  );
  try {
    expect(
      (
        await db.query(
          "select * from public.list_team_join_requests($1,null)",
          [org],
        )
      ).rows,
    ).toEqual([]);
  } finally {
    await db.exec("reset role");
  }
});
