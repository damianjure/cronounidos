import { PRODUCTION_CLEANUP } from "../helpers/legacy-production";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

// Slice 5 (S1, S5): Responsable and Colabora de Programa carry org-wide derived
// grants (the predicates behind Producción are in production-predicates-program).
const id = (n: number) =>
  `97000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const PRODUCTION = [
  "assign",
  "confirm",
  "edit_roles",
  "operate_live",
  "plan",
  "publish",
  "read_content",
  "read_people",
];
const COLLABORATOR = ["edit_schedule", "plan", "read_content", "read_people"];

describe("Programa derived grants", () => {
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
    resp2 = 8,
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
  const perms = async (user: number) =>
    (
      await db.query<{ permission: string }>(
        `select permission::text from public.permission_grants where org_id='${org}' and subject_user_id='${id(user)}' and team_id is null and permission<>'read_agenda' order by 1`,
      )
    ).rows.map((r) => r.permission);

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

  describe("derived grants", () => {
    it("Responsable de Programa carries the full Producción package", async () => {
      expect(await perms(resp)).toEqual(PRODUCTION);
      const src = await db.query<{ n: string }>(
        `select count(*) n from public.permission_grants where subject_user_id='${id(resp)}' and team_id is null and permission<>'read_agenda' and source='area_role'`,
      );
      expect(Number(src.rows[0].n)).toBe(8);
    });
    it("Colabora de Programa gets plan, edit_schedule, read_people, read_content and no publish", async () => {
      expect(await perms(collab)).toEqual(COLLABORATOR);
    });
    it("lowering the level retires the extra grants and removing the area retires all", async () => {
      await save(resp2, null, [{ team: program, level: "responsible" }]);
      expect(await perms(resp2)).toEqual(PRODUCTION);
      await save(resp2, null, [{ team: program, level: "collaborator" }]);
      expect(await perms(resp2)).toEqual(COLLABORATOR);
      await save(resp2, null, []);
      expect(await perms(resp2)).toEqual([]);
    });
    it("Responsable de Programa naming a Colabora derives the grants; removing retires them", async () => {
      await actor(
        resp,
        `select public.save_area_member('${program}','${id(plain)}','collaborator')`,
      );
      expect(await perms(plain)).toEqual(COLLABORATOR);
      await expect(
        actor(
          resp,
          `select public.save_area_member('${program}','${id(plain)}','viewer')`,
        ),
      ).rejects.toThrow(/Invalid level/);
      expect(await perms(plain)).toEqual(COLLABORATOR);
      await actor(
        resp,
        `select public.remove_area_member('${program}','${id(plain)}')`,
      );
      expect(await perms(plain)).toEqual([]);
    });
    it("keeps loose (source null) grants when the derived ones change", async () => {
      await db.exec(
        `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(plain)}','manage_contacts',null)`,
      );
      await actor(
        resp,
        `select public.save_area_member('${program}','${id(plain)}','collaborator')`,
      );
      await actor(
        resp,
        `select public.remove_area_member('${program}','${id(plain)}')`,
      );
      expect(await perms(plain)).toEqual(["manage_contacts"]);
      await db.exec(
        `delete from public.permission_grants where subject_user_id='${id(plain)}' and permission='manage_contacts'`,
      );
    });
    // behavior kept from before this slice
    it("other areas still derive nothing org-wide and Producción keeps its package", async () => {
      expect(await perms(musicResp)).toEqual([]);
      expect(await perms(musicCollab)).toEqual([]);
      expect(await perms(production)).toEqual(PRODUCTION);
      const scoped = await db.query<{ permission: string }>(
        `select permission::text from public.permission_grants where subject_user_id='${id(musicResp)}' and team_id='${music}' order by 1`,
      );
      expect(scoped.rows.map((r) => r.permission)).toEqual([
        "assign",
        "confirm",
        "edit_roles",
        "read_content",
        "read_people",
      ]);
    });
    it("saving the Responsable de Programa again does not duplicate or lose anything", async () => {
      await save(resp, null, [{ team: program, level: "responsible" }]);
      expect(await perms(resp)).toEqual(PRODUCTION);
    });
  });
});
