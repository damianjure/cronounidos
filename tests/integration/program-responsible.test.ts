import { PRODUCTION_CLEANUP } from "../helpers/legacy-production";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

// Slice 4 (migration 3): private.is_program_responsible reads the Responsable of the
// program team; is_production keeps answering from special_roles until slice 5.
const id = (n: number) =>
  `95000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
async function boot(only: (f: string) => boolean) {
  const db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    if (only(f))
      await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  return db;
}
async function actor(db: PGlite, n: number | null, sql: string) {
  await db.exec(
    `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
  );
  try {
    return await db.query<Record<string, unknown>>(sql);
  } finally {
    await db.exec(
      "reset role;select set_config('request.jwt.claim.sub','',false)",
    );
  }
}

describe("program as a base area (all migrations)", () => {
  let db: PGlite;
  const org = id(100),
    other = id(101),
    program = id(200),
    music = id(201),
    common = id(202);
  const admin = 1,
    programResp = 2,
    programCollab = 3,
    musicResp = 4,
    production = 5,
    plain = 6,
    outsider = 7,
    commonResp = 8;
  const save = (user: number, special: string | null, areas: unknown[] = []) =>
    `select public.save_member_access('${org}','${id(user)}',null,${special ? `'${special}'` : "null"},'${JSON.stringify(areas)}'::jsonb)`;
  const flag = async (user: number, fn: string, o = org) =>
    (await actor(db, user, `select ${fn}('${o}') as v`)).rows[0].v as boolean;

  beforeAll(async () => {
    db = await boot((f) => f < PRODUCTION_CLEANUP);
    const users = [1, 2, 3, 4, 5, 6, 8];
    await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','program-area'),('${other}','Otra','program-other');
 insert into auth.users(id) values ${[...users, 7].map((n) => `('${id(n)}')`).join(",")};
 update public.profiles set approved_at=now();
 insert into public.memberships(org_id,user_id,status) values ${users.map((n) => `('${org}','${id(n)}','approved')`).join(",")},('${other}','${id(outsider)}','approved');
 insert into public.teams(id,org_id,name) values('${program}','${org}','Programa'),('${music}','${org}','Música'),('${common}','${org}','Bienvenida');
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(admin)}','administer',null),('${other}','${id(outsider)}','administer',null);`);
    const as = (n: number, sql: string) => actor(db, n, sql);
    await as(
      admin,
      save(programResp, null, [{ team: program, level: "responsible" }]),
    );
    await as(
      admin,
      save(programCollab, null, [{ team: program, level: "collaborator" }]),
    );
    await as(
      admin,
      save(musicResp, null, [{ team: music, level: "responsible" }]),
    );
    await as(admin, save(production, "production"));
    await as(
      admin,
      save(commonResp, null, [{ team: common, level: "responsible" }]),
    );
  });
  afterAll(async () => await db.close());
  describe("is_program_responsible", () => {
    it("is true only for the Responsable of the program team", async () => {
      expect(await flag(programResp, "private.is_program_responsible")).toBe(
        true,
      );
      for (const u of [
        programCollab,
        musicResp,
        commonResp,
        production,
        plain,
        admin,
      ])
        expect(await flag(u, "private.is_program_responsible")).toBe(false);
    });
    it("does not leak across organizations", async () => {
      expect(await flag(outsider, "private.is_program_responsible")).toBe(
        false,
      );
      expect(
        await flag(programResp, "private.is_program_responsible", other),
      ).toBe(false);
    });
    it("is false while the program team is archived or missing", async () => {
      await db.exec(
        `update public.teams set active=false where id='${program}'`,
      );
      expect(await flag(programResp, "private.is_program_responsible")).toBe(
        false,
      );
      await db.exec(
        `update public.teams set active=true where id='${program}'`,
      );
      expect(await flag(programResp, "private.is_program_responsible")).toBe(
        true,
      );
    });
    it("has a user-id variant used by account lookups", async () => {
      const q = (u: number) =>
        db.query<{ v: boolean }>(
          `select private.user_is_program_responsible('${org}','${id(u)}') as v`,
        );
      expect((await q(programResp)).rows[0].v).toBe(true);
      expect((await q(programCollab)).rows[0].v).toBe(false);
      expect((await q(plain)).rows[0].v).toBe(false);
    });
  });

  describe("is_production answers for the Responsable de Programa (slice 5)", () => {
    it("is true for the special role Producción and for Admin", async () => {
      expect(await flag(production, "private.is_production")).toBe(true);
      expect(await flag(admin, "private.is_production")).toBe(true);
    });
    it("is true for the Responsable de Programa and false for the rest", async () => {
      expect(await flag(programResp, "private.is_production")).toBe(true);
      for (const u of [plain, musicResp, commonResp, programCollab])
        expect(await flag(u, "private.is_production")).toBe(false);
      expect(await flag(outsider, "private.is_production")).toBe(false);
    });
  });
});
