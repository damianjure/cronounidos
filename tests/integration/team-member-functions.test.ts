import { beforeAll, afterAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
let db: PGlite;
const id = (n: number) =>
  `80000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  otherOrg = id(101),
  team = id(200),
  otherTeam = id(201),
  foreignTeam = id(202),
  person = id(300);
async function actor(n: number | null, sql: string) {
  await db.exec(
    `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
  );
  try {
    return await db.query(sql);
  } finally {
    await db.exec("reset role");
  }
}
const insert = (role: number, t = team, p = person, o = org) =>
  `insert into public.team_member_roles(org_id,team_id,person_id,role_id) values('${o}','${t}','${p}','${id(role)}')`;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','funciones-demo'),('${otherOrg}','Otra','funciones-otra');
 insert into auth.users(id) values ${[1, 2, 3, 4, 5].map((n) => `('${id(n)}')`).join(",")};update public.profiles set approved_at=now() where user_id<>'${id(5)}';
 insert into public.memberships(org_id,user_id,status) values ${[1, 2, 3, 4, 5].map((n) => `('${org}','${id(n)}','${n === 5 ? "pending" : "approved"}')`).join(",")};
 insert into public.teams(id,org_id,name) values('${team}','${org}','Música'),('${otherTeam}','${org}','Audio'),('${foreignTeam}','${otherOrg}','Otra');
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(1)}','administer',null),('${org}','${id(2)}','assign','${team}'),('${org}','${id(2)}','read_people','${team}'),('${org}','${id(3)}','read_people',null),('${org}','${id(5)}','administer',null);
 insert into public.people(id,org_id,first_name,last_name) values('${person}','${org}','Ana','Demo'),('${id(301)}','${org}','Sin','Equipo'),('${id(302)}','${otherOrg}','Otra','Persona');
 insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${person}'),('${org}','${otherTeam}','${person}');
 insert into public.roles(id,org_id,team_id,name,active) values('${id(400)}','${org}','${team}','Voz',true),('${id(401)}','${org}','${team}','Instrumento',true),('${id(402)}','${org}','${otherTeam}','Sonido',true),('${id(403)}','${org}',null,'Apoyo general',true),('${id(404)}','${org}','${team}','Inactiva',false),('${id(405)}','${otherOrg}','${foreignTeam}','Ajena',true);`);
});
afterAll(async () => await db.close());
it("allows multiple functions in the same membership without granting app permissions", async () => {
  await actor(1, insert(400));
  await actor(1, insert(401));
  await actor(1, insert(403));
  expect(
    (await actor(2, "select * from public.team_member_roles")).rows,
  ).toHaveLength(3);
  expect(
    (await actor(3, "select * from public.team_member_roles")).rows,
  ).toHaveLength(3);
  expect(
    (await actor(4, "select * from public.team_member_roles")).rows,
  ).toHaveLength(0);
  expect(
    (await actor(5, "select * from public.team_member_roles")).rows,
  ).toHaveLength(0);
  await expect(
    actor(null, "select * from public.team_member_roles"),
  ).rejects.toThrow(/permission denied/);
  expect(
    (await actor(3, `select public.has_permission('${org}','assign') allowed`))
      .rows,
  ).toEqual([{ allowed: false }]);
  await expect(actor(3, insert(402, otherTeam))).rejects.toThrow();
});
it("requires existing membership, same org/team and active applicable role; rejects duplicates", async () => {
  for (const sql of [
    insert(400),
    insert(402),
    insert(404),
    insert(405),
    insert(400, team, id(301)),
    insert(400, foreignTeam, person, otherOrg),
  ])
    await expect(actor(1, sql)).rejects.toThrow();
  await expect(actor(2, insert(402, otherTeam))).rejects.toThrow();
  await actor(1, insert(402, otherTeam));
  expect(
    (await actor(2, "select * from public.team_member_roles")).rows,
  ).toHaveLength(3);
});
it("blocks moving a used function to an incompatible team, including direct table APIs", async () => {
  await expect(
    actor(
      1,
      `update public.roles set team_id='${otherTeam}' where id='${id(400)}'`,
    ),
  ).rejects.toThrow(/team|equipo/i);
  await expect(
    actor(
      1,
      `update public.roles set team_id='${foreignTeam}',org_id='${otherOrg}' where id='${id(401)}'`,
    ),
  ).rejects.toThrow();
  await expect(
    actor(
      2,
      `update public.team_member_roles set team_id='${otherTeam}' where role_id='${id(400)}'`,
    ),
  ).rejects.toThrow();
});
it("preserves inactive function history and removes function links when membership is removed", async () => {
  await actor(1, `update public.roles set active=false where id='${id(400)}'`);
  expect(
    (
      await actor(
        2,
        `select * from public.team_member_roles where role_id='${id(400)}'`,
      )
    ).rows,
  ).toHaveLength(1);
  await actor(
    2,
    `delete from public.team_memberships where team_id='${team}' and person_id='${person}'`,
  );
  expect(
    (
      await actor(
        1,
        `select * from public.team_member_roles where team_id='${team}'`,
      )
    ).rows,
  ).toHaveLength(0);
  expect(
    (await actor(1, "select * from public.team_member_roles")).rows,
  ).toHaveLength(1);
});
