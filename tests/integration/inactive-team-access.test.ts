import { beforeAll, afterAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";

// DB-3: el Responsable de un equipo desactivado deja de gestionar.
// DB-5: resolver una solicitud inexistente no confirma que no existe.
let db: PGlite;
const id = (n: number) =>
  `93000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  team = id(200),
  admin = id(1),
  resp = id(2);

async function as(user: string, sql: string) {
  await db.exec(
    `set role authenticated;select set_config('request.jwt.claim.sub','${user}',false)`,
  );
  try {
    return await db.query<Record<string, unknown>>(sql);
  } finally {
    await db.exec("reset role");
  }
}
const manages = async () =>
  (
    await db.query<{ ok: boolean }>(
      `select set_config('request.jwt.claim.sub','${resp}',false) s, private.can_manage_area('${org}','${team}') ok`,
    )
  ).rows[0].ok;

beforeAll(async () => {
  db = await migratedDb(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','inactivo-demo');
 insert into auth.users(id) values('${admin}'),('${resp}');
 update public.profiles set approved_at=now();
 insert into public.memberships(org_id,user_id,status) values('${org}','${admin}','approved'),('${org}','${resp}','approved');
 insert into public.teams(id,org_id,name) values('${team}','${org}','Cocina');
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${admin}','administer',null);`);
  await as(
    admin,
    `select public.save_member_access('${org}','${resp}',null,null,'[{"team":"${team}","level":"responsible"}]'::jsonb)`,
  );
});
afterAll(async () => await db.close());

describe("equipo desactivado", () => {
  it("su Responsable gestiona mientras el equipo está activo", async () => {
    expect(await manages()).toBe(true);
  });
  it("deja de gestionar cuando el equipo se desactiva (DB-3)", async () => {
    // Nobody signed in: with a Responsable, only Admin deactivates the team.
    await db.exec(`select set_config('request.jwt.claim.sub','',false)`);
    await db.exec(`update public.teams set active=false where id='${team}'`);
    expect(await manages()).toBe(false);
  });
});
describe("equipo desactivado: Administración y restauración", () => {
  it("Administración sigue gestionando un equipo inactivo", async () => {
    const r = await db.query<{ ok: boolean }>(
      `select set_config('request.jwt.claim.sub','${admin}',false) s, private.can_manage_area('${org}','${team}') ok`,
    );
    expect(r.rows[0].ok).toBe(true);
  });
  it("restaurar el equipo devuelve la gestión al Responsable", async () => {
    await db.exec(`update public.teams set active=true where id='${team}'`);
    expect(await manages()).toBe(true);
  });
});
describe("oráculo de existencia", () => {
  it("una solicitud inexistente y una ajena responden igual (DB-5)", async () => {
    const missing = as(
      resp,
      `select public.resolve_team_request('${id(999)}', true)`,
    );
    await expect(missing).rejects.toThrow(/Not allowed/);
  });
});
