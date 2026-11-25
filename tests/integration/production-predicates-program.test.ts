import { PRODUCTION_CLEANUP } from "../helpers/legacy-production";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

// Slice 5 (S1, S5): the predicates behind Producción answer for the Responsable de Programa.
const id = (n: number) =>
  `97100000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("Producción predicates and Programa", () => {
  let db: PGlite;
  const org = id(100),
    other = id(101);
  const admin = 1,
    resp = 2,
    collab = 3,
    musicResp = 4,
    musicCollab = 5,
    production = 6,
    plain = 7,
    outsider = 9;
  let program = "",
    music = "";
  async function actor(n: number, sql: string) {
    await db.exec(
      `set role authenticated;select set_config('request.jwt.claim.sub','${id(n)}',false)`,
    );
    try {
      return await db.query<Record<string, unknown>>(sql);
    } finally {
      await db.exec(
        "reset role;select set_config('request.jwt.claim.sub','',false)",
      );
    }
  }
  const save = (user: number, special: string | null, areas: unknown[] = []) =>
    actor(
      admin,
      `select public.save_member_access('${org}','${id(user)}',null,${special ? `'${special}'` : "null"},'${JSON.stringify(areas)}'::jsonb)`,
    );
  const flag = async (user: number, fn: string, o = org) =>
    (await actor(user, `select ${fn}('${o}') v`)).rows[0].v as boolean;
  const userFlag = async (target: number) =>
    (
      await db.query<{ v: boolean }>(
        `select private.user_is_production('${org}','${id(target)}') v`,
      )
    ).rows[0].v;

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(
      `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
    );
    // Historical window: Producción cannot exist after the cleanup migration.
    for (const f of readdirSync("supabase/migrations").sort())
      if (f < PRODUCTION_CLEANUP)
        await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
    const users = [1, 2, 3, 4, 5, 6, 7, 8];
    await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','derived'),('${other}','Otra','derived-o');
 insert into auth.users(id) values ${[...users, outsider].map((n) => `('${id(n)}')`).join(",")};
 update public.profiles set approved_at=now();
 insert into public.memberships(org_id,user_id,status) values ${users.map((n) => `('${org}','${id(n)}','approved')`).join(",")},('${other}','${id(outsider)}','approved');
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(admin)}','administer',null),('${other}','${id(outsider)}','administer',null);
 select private.ensure_base_teams('${org}');`);
    program = (
      await db.query<{ id: string }>(
        `select id from public.teams where org_id='${org}' and area_key='program'`,
      )
    ).rows[0].id;
    music = (
      await db.query<{ id: string }>(
        `select id from public.teams where org_id='${org}' and area_key='music'`,
      )
    ).rows[0].id;
    await save(resp, null, [{ team: program, level: "responsible" }]);
    await save(collab, null, [{ team: program, level: "collaborator" }]);
    await save(musicResp, null, [{ team: music, level: "responsible" }]);
    await save(musicCollab, null, [{ team: music, level: "collaborator" }]);
    await save(production, "production");
  });
  afterAll(async () => await db.close());

  describe("Producción predicates", () => {
    it("is_production: special role, Admin and Responsable de Programa are true", async () => {
      for (const u of [production, admin, resp])
        expect(await flag(u, "private.is_production")).toBe(true);
    });
    it("is_production: Colabora, other areas, plain members and outsiders are false", async () => {
      for (const u of [collab, musicResp, musicCollab, plain])
        expect(await flag(u, "private.is_production")).toBe(false);
      expect(await flag(outsider, "private.is_production")).toBe(false);
      expect(await flag(resp, "private.is_production", other)).toBe(false);
    });
    it("user_is_production mirrors it for account lookups", async () => {
      for (const u of [production, admin, resp])
        expect(await userFlag(u)).toBe(true);
      for (const u of [collab, musicResp, musicCollab, plain])
        expect(await userFlag(u)).toBe(false);
    });
    it("a Responsable de Programa without the org-wide operate_live grant is not a live recipient", async () => {
      await db.exec(
        `delete from public.permission_grants where subject_user_id='${id(resp)}' and permission='operate_live'`,
      );
      expect(await userFlag(resp)).toBe(false);
      await save(resp, null, [{ team: program, level: "responsible" }]);
      expect(await userFlag(resp)).toBe(true);
    });
    it("meeting_audience includes the Responsable de Programa", async () => {
      const m = await db.query<{ id: string }>(
        `insert into public.meetings(org_id,title,date,start_local_time,timezone) values('${org}','Audiencia','2030-01-01','10:00','America/Argentina/Buenos_Aires') returning id`,
      );
      const r = await db.query<{ user_id: string }>(
        `select user_id from private.meeting_audience('${m.rows[0].id}')`,
      );
      const ids = r.rows.map((x) => x.user_id);
      expect(ids).toContain(id(resp));
      expect(ids).toContain(id(production));
      expect(ids).not.toContain(id(collab));
    });
  });
});
