import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

// D1 (15/11/2026): hasta 4 Responsables por equipo, aplicado por la base.
let db: PGlite;
const id = (n: number) =>
  `92000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  music = id(200),
  sound = id(201),
  admin = 1;
const users = [1, 2, 3, 4, 5, 6];

async function asAdmin(sql: string) {
  await db.exec(
    `set role authenticated;select set_config('request.jwt.claim.sub','${id(admin)}',false)`,
  );
  try {
    return await db.query(sql);
  } finally {
    await db.exec("reset role");
  }
}
const save = (user: number, team: string, level: string) =>
  `select public.save_member_access('${org}','${id(user)}',null,null,'${JSON.stringify([{ team, level }])}'::jsonb)`;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','limite-demo');
 insert into auth.users(id) values ${users.map((n) => `('${id(n)}')`).join(",")};
 update public.profiles set approved_at=now();
 insert into public.memberships(org_id,user_id,status) values ${users.map((n) => `('${org}','${id(n)}','approved')`).join(",")};
 insert into public.teams(id,org_id,name) values('${music}','${org}','Música'),('${sound}','${org}','Sonido');
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(admin)}','administer',null);`);
});
afterAll(async () => await db.close());

describe("límite de Responsables por equipo", () => {
  it("permite hasta 4 y rechaza el quinto", async () => {
    for (const user of [2, 3, 4, 5])
      await asAdmin(save(user, music, "responsible"));
    await expect(asAdmin(save(6, music, "responsible"))).rejects.toThrow(
      /Too many responsibles/,
    );
    const count = await db.query<{ c: number }>(
      `select count(*)::int c from public.area_roles where team_id='${music}' and level='responsible'`,
    );
    expect(count.rows[0].c).toBe(4);
  });
  it("el tope es por equipo: otro equipo sigue aceptando", async () => {
    await asAdmin(save(6, sound, "responsible"));
  });
  it("quien ya es Responsable puede volver a guardarse sin contar doble", async () => {
    await asAdmin(save(2, music, "responsible"));
  });
  it("un cargo que no es Responsable no cuenta para el tope", async () => {
    await asAdmin(save(6, music, "collaborator"));
  });
  it("ascender a Responsable con el equipo lleno también se rechaza", async () => {
    // El usuario 6 quedó como Integrante de Música en la prueba anterior.
    await expect(asAdmin(save(6, music, "responsible"))).rejects.toThrow(
      /Too many responsibles/,
    );
    const level = await db.query<{ level: string }>(
      `select level from public.area_roles where team_id='${music}' and user_id='${id(6)}'`,
    );
    expect(level.rows[0].level).toBe("collaborator");
  });
});
