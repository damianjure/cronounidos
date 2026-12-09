import { beforeAll, afterAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

let db: PGlite;
const id = (n: number) =>
  `93000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  team = id(200),
  otherTeam = id(201),
  ana = id(400),
  beto = id(401),
  org2 = id(101),
  team2 = id(202);
// Users: 1 admin, 3 planner, 4 Ana (team), 5 leader of team, 6 Beto (other team).
async function as(n: number | null, sql: string) {
  await db.exec(
    `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
  );
  try {
    return await db.query(sql);
  } finally {
    await db.exec("reset role");
  }
}
const absences = (n: number | null, t: string) =>
  as(
    n,
    `select name, (starts_on - current_date)::int s, (ends_on - current_date)::int e from public.team_absences('${t}')`,
  );
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Ausencias','aus-a');
insert into auth.users(id) values ('${id(7)}'),${[1, 3, 4, 5, 6].map((n) => `('${id(n)}')`).join(",")};
insert into public.organizations(id,name,slug) values('${org2}','Ausencias B','aus-b');
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values('${org2}','${id(7)}','approved');
insert into public.teams(id,org_id,name) values('${team2}','${org2}','Media B');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org2}','${id(7)}','administer',null);
insert into public.memberships(org_id,user_id,status) values ${[1, 3, 4, 5, 6].map((n) => `('${org}','${id(n)}','approved')`).join(",")};
insert into public.teams(id,org_id,name) values('${team}','${org}','Media'),('${otherTeam}','${org}','Alabanza');
insert into public.people(id,org_id,first_name,last_name) values('${ana}','${org}','Ana','Ficticia'),('${beto}','${org}','Beto','Ficticio');
update public.profiles set person_id='${ana}',org_id='${org}' where user_id='${id(4)}';
update public.profiles set person_id='${beto}',org_id='${org}' where user_id='${id(6)}';
insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${ana}'),('${org}','${otherTeam}','${beto}');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(1)}','administer',null),('${org}','${id(3)}','plan',null),('${org}','${id(5)}','assign','${team}');
insert into public.person_unavailability(org_id,person_id,starts_on,ends_on,note) values
 ('${org}','${ana}',current_date+3,current_date+5,'Viaje privado'),
 ('${org}','${ana}',current_date-9,current_date-7,'Pasada'),
 ('${org}','${ana}',current_date+400,current_date+401,'Lejana'),
 ('${org}','${beto}',current_date+2,current_date+2,'Otro equipo')`);
});
afterAll(async () => await db.close());

it("the team's leader sees the upcoming days of the people of that team, dates only", async () => {
  expect((await absences(5, team)).rows).toEqual([
    { name: "Ana Ficticia", s: 3, e: 5 },
  ]);
  expect((await absences(3, team)).rows).toEqual([
    { name: "Ana Ficticia", s: 3, e: 5 },
  ]);
  const cols = await as(5, `select * from public.team_absences('${team}')`);
  expect(cols.fields.map((f) => f.name)).toEqual([
    "person_id",
    "name",
    "starts_on",
    "ends_on",
  ]);
});
it("people outside the team, other teams' leaders and anon do not see them", async () => {
  await expect(absences(4, team)).rejects.toThrow(/Forbidden/);
  await expect(absences(6, team)).rejects.toThrow(/Forbidden/);
  await expect(absences(5, otherTeam)).rejects.toThrow(/Forbidden/);
  await expect(absences(null, team)).rejects.toThrow(/permission denied/);
  expect(
    (await absences(5, otherTeam).catch(() => ({ rows: [] }))).rows,
  ).toEqual([]);
});
it("the private note never appears in the output of team_absences", async () => {
  for (const n of [3, 5]) {
    const all = await as(
      n,
      `select to_jsonb(a) j from public.team_absences('${team}') a`,
    );
    expect(all.rows.length).toBeGreaterThan(0);
    const dump = JSON.stringify(all.rows);
    for (const secret of ["Viaje privado", "Pasada", "Otro equipo", "note"])
      expect(dump, `user ${n} ${secret}`).not.toContain(secret);
  }
});
it("an administrator of another organization gets Forbidden for this team", async () => {
  await expect(absences(7, team)).rejects.toThrow(/Forbidden/);
});
