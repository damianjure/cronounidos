import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

// ADM-2: guardar la ficha con cargos viejos ya no borra el cargo recién concedido.
let db: PGlite;
const id = (n: number) =>
  `93000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  music = id(200),
  sound = id(201);
async function as(user: number | null, sql: string) {
  await db.exec(
    `set role ${user === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${user === null ? "" : id(user)}',false)`,
  );
  try {
    return await db.query(sql);
  } finally {
    await db.exec("reset role");
  }
}
const checked = (
  areas: { team: string; level: string }[],
  expected: Record<string, string>,
) =>
  `select public.save_member_access_checked('${org}','${id(2)}',null,null,'${JSON.stringify(areas)}'::jsonb,false,'${JSON.stringify(expected)}'::jsonb)`;
const roles = async () =>
  (
    await db.query<{ team_id: string; level: string }>(
      `select team_id::text, level from public.area_roles where user_id='${id(2)}' order by team_id`,
    )
  ).rows;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','adm2');
 insert into auth.users(id) values ('${id(1)}'),('${id(2)}'),('${id(3)}');
 update public.profiles set approved_at=now();
 insert into public.memberships(org_id,user_id,status) values ('${org}','${id(1)}','approved'),('${org}','${id(2)}','approved'),('${org}','${id(3)}','approved');
 insert into public.teams(id,org_id,name) values('${music}','${org}','Música'),('${sound}','${org}','Sonido');
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(1)}','administer',null);`);
});
afterAll(async () => await db.close());

describe("save_member_access_checked", () => {
  it("guarda cuando los cargos coinciden con los que vio la ficha", async () => {
    await as(1, checked([{ team: music, level: "collaborator" }], {}));
    expect(await roles()).toEqual([{ team_id: music, level: "collaborator" }]);
  });
  it("rechaza y no borra nada si el cargo cambió después de abrir la ficha", async () => {
    // Someone granted Sonido meanwhile; the stale form only knows about Música.
    await db.exec(
      `insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(2)}','${sound}','collaborator')`,
    );
    await expect(
      as(1, checked([], { [music]: "collaborator" })),
    ).rejects.toThrow(/Roles changed/);
    expect(await roles()).toHaveLength(2);
  });
  it("con los cargos actuales vuelve a guardar", async () => {
    await as(
      1,
      checked([{ team: music, level: "collaborator" }], {
        [music]: "collaborator",
        [sound]: "collaborator",
      }),
    );
    expect(await roles()).toEqual([{ team_id: music, level: "collaborator" }]);
  });
  it("solo Administración puede usarla", async () => {
    await expect(as(3, checked([], {}))).rejects.toThrow(/Forbidden/);
    await expect(as(null, checked([], {}))).rejects.toThrow();
  });
});
