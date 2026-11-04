import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

// Slice 6 (S4): per-area switches that govern what a Colabora of that team can do.
const id = (n: number) =>
  `98000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const SWITCHES = [
  "assign",
  "confirm",
  "edit_roles",
  "operate_live",
  "read_content",
  "read_people",
];

describe("area switches", () => {
  let db: PGlite;
  const org = id(100);
  const admin = 1,
    programResp = 2,
    programCollab = 3,
    musicResp = 4,
    musicCollab = 5,
    soundResp = 6,
    soundCollab = 7,
    viewer = 8,
    loose = 9;
  let program = "",
    music = "",
    sound = "";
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
  const save = (user: number, areas: unknown[]) =>
    actor(
      admin,
      `select public.save_member_access('${org}','${id(user)}',null,null,'${JSON.stringify(areas)}'::jsonb)`,
    );
  const setSwitch = (user: number, team: string, name: string, on: boolean) =>
    actor(
      user,
      `select public.set_area_switch('${org}','${team}','${name}',${on})`,
    );
  const orgPerms = async (user: number) =>
    (
      await db.query<{ permission: string }>(
        `select permission::text from public.permission_grants where org_id='${org}' and subject_user_id='${id(user)}' and team_id is null and source='area_role' order by 1`,
      )
    ).rows.map((r) => r.permission);
  const teamPerms = async (user: number, team: string) =>
    (
      await db.query<{ permission: string }>(
        `select permission::text from public.permission_grants where org_id='${org}' and subject_user_id='${id(user)}' and team_id='${team}' and source='area_role' order by 1`,
      )
    ).rows.map((r) => r.permission);
  const canLive = async (user: number) =>
    (
      await actor(
        user,
        `select public.has_permission('${org}','operate_live') r`,
      )
    ).rows[0].r;
  const states = async (user: number, team: string) =>
    Object.fromEntries(
      (
        await actor(
          user,
          `select switch, enabled from public.area_switch_states('${org}','${team}')`,
        )
      ).rows.map((r) => [r.switch, r.enabled]),
    );

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(
      `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
    );
    for (const f of readdirSync("supabase/migrations").sort())
      await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
    const users = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','switches');
 insert into auth.users(id) values ${users.map((n) => `('${id(n)}')`).join(",")};
 update public.profiles set approved_at=now();
 insert into public.memberships(org_id,user_id,status) values ${users.map((n) => `('${org}','${id(n)}','approved')`).join(",")};
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(admin)}','administer',null);
 select private.ensure_base_teams('${org}');`);
    const team = async (key: string) =>
      (
        await db.query<{ id: string }>(
          `select id from public.teams where org_id='${org}' and area_key='${key}'`,
        )
      ).rows[0].id;
    program = await team("program");
    music = await team("music");
    sound = await team("sound");
    await save(programResp, [{ team: program, level: "responsible" }]);
    await save(programCollab, [{ team: program, level: "collaborator" }]);
    await save(musicResp, [{ team: music, level: "responsible" }]);
    await save(musicCollab, [{ team: music, level: "collaborator" }]);
    await save(soundResp, [{ team: sound, level: "responsible" }]);
    await save(soundCollab, [{ team: sound, level: "collaborator" }]);
    await save(viewer, [{ team: music, level: "viewer" }]);
  });
  afterAll(async () => await db.close());

  describe("defaults", () => {
    it("Colabora outside Programa starts with every switch off and no grants", async () => {
      expect(await states(musicResp, music)).toEqual(
        Object.fromEntries(SWITCHES.map((s) => [s, false])),
      );
      expect(await orgPerms(musicCollab)).toEqual([]);
      expect(await teamPerms(musicCollab, music)).toEqual([]);
    });
    it("Programa keeps what its Colabora already had: read_people and read_content on", async () => {
      expect(await states(programResp, program)).toEqual({
        ...Object.fromEntries(SWITCHES.map((s) => [s, false])),
        read_people: true,
        read_content: true,
      });
      expect(await orgPerms(programCollab)).toEqual([
        "edit_schedule",
        "plan",
        "read_content",
        "read_people",
      ]);
    });
    it("operate_live is off in every area", async () => {
      expect(await canLive(programCollab)).toBe(false);
      expect(await canLive(musicCollab)).toBe(false);
    });
  });

  describe("who can change a switch", () => {
    it("Admin and the Responsable of that team can", async () => {
      await setSwitch(admin, music, "confirm", true);
      await setSwitch(musicResp, music, "confirm", false);
      expect((await states(admin, music)).confirm).toBe(false);
    });
    it("Colabora, Solo ve and the Responsable of another area cannot", async () => {
      for (const who of [musicCollab, viewer, soundResp, programCollab]) {
        await expect(setSwitch(who, music, "confirm", true)).rejects.toThrow(
          /Forbidden/,
        );
      }
      expect((await states(admin, music)).confirm).toBe(false);
    });
    it("rejects unknown switches", async () => {
      await expect(setSwitch(admin, music, "administer", true)).rejects.toThrow(
        /Invalid switch/,
      );
      await expect(setSwitch(admin, music, "plan", true)).rejects.toThrow(
        /Invalid switch/,
      );
    });
    it("records who changed it and when", async () => {
      await setSwitch(musicResp, music, "read_people", true);
      const r = await db.query<{ updated_by: string; updated_at: string }>(
        `select updated_by, updated_at from public.area_switches where team_id='${music}' and switch='read_people'`,
      );
      expect(r.rows[0].updated_by).toBe(id(musicResp));
      expect(r.rows[0].updated_at).toBeTruthy();
      await setSwitch(musicResp, music, "read_people", false);
    });
    it("Colabora cannot write the table directly", async () => {
      await expect(
        actor(
          musicCollab,
          `insert into public.area_switches(org_id,team_id,switch,enabled) values('${org}','${music}','assign',true)`,
        ),
      ).rejects.toThrow();
    });
  });

  describe("grants follow the switches", () => {
    it("each switch gives a Colabora of that team the permission, scoped to the team, and removes it when off", async () => {
      for (const sw of SWITCHES.filter((s) => s !== "operate_live")) {
        await setSwitch(musicResp, music, sw, true);
        expect(await teamPerms(musicCollab, music)).toEqual([sw]);
        await setSwitch(musicResp, music, sw, false);
        expect(await teamPerms(musicCollab, music)).toEqual([]);
      }
    });
    it("does not leak to other teams, Responsables, or Solo ve", async () => {
      await setSwitch(musicResp, music, "assign", true);
      expect(await teamPerms(soundCollab, sound)).toEqual([]);
      expect(await teamPerms(soundCollab, music)).toEqual([]);
      expect(await teamPerms(viewer, music)).toEqual([]);
      expect(await orgPerms(soundCollab)).toEqual([]);
      const resp = await teamPerms(musicResp, music);
      expect(resp).toEqual([
        "assign",
        "confirm",
        "edit_roles",
        "read_content",
        "read_people",
      ]);
      await setSwitch(musicResp, music, "assign", false);
      expect(await teamPerms(musicResp, music)).toEqual(resp);
    });
    it("operate_live is derived organization-wide and works for the real check", async () => {
      await setSwitch(soundResp, sound, "operate_live", true);
      expect(await orgPerms(soundCollab)).toEqual(["operate_live"]);
      expect(await canLive(soundCollab)).toBe(true);
      expect(await canLive(musicCollab)).toBe(false);
      expect(await canLive(viewer)).toBe(false);
      await setSwitch(admin, sound, "operate_live", false);
      expect(await canLive(soundCollab)).toBe(false);
      expect(await orgPerms(soundCollab)).toEqual([]);
    });
    it("changing a Colabora's level or removing them retires the switch grants", async () => {
      await setSwitch(musicResp, music, "confirm", true);
      await setSwitch(musicResp, music, "operate_live", true);
      expect(await teamPerms(musicCollab, music)).toEqual(["confirm"]);
      expect(await canLive(musicCollab)).toBe(true);
      await actor(
        musicResp,
        `select public.save_area_member('${music}','${id(musicCollab)}','viewer')`,
      );
      expect(await teamPerms(musicCollab, music)).toEqual([]);
      expect(await canLive(musicCollab)).toBe(false);
      await actor(
        musicResp,
        `select public.save_area_member('${music}','${id(musicCollab)}','collaborator')`,
      );
      expect(await teamPerms(musicCollab, music)).toEqual(["confirm"]);
      await actor(
        musicResp,
        `select public.remove_area_member('${music}','${id(musicCollab)}')`,
      );
      expect(await teamPerms(musicCollab, music)).toEqual([]);
      expect(await canLive(musicCollab)).toBe(false);
      await actor(
        musicResp,
        `select public.save_area_member('${music}','${id(musicCollab)}','collaborator')`,
      );
      await setSwitch(musicResp, music, "confirm", false);
      await setSwitch(musicResp, music, "operate_live", false);
    });
    it("Programa: switches act org-wide, the fixed package stays, read_* can be switched off", async () => {
      await setSwitch(programResp, program, "assign", true);
      expect(await orgPerms(programCollab)).toEqual([
        "assign",
        "edit_schedule",
        "plan",
        "read_content",
        "read_people",
      ]);
      await setSwitch(programResp, program, "read_people", false);
      await setSwitch(programResp, program, "operate_live", true);
      expect(await orgPerms(programCollab)).toEqual([
        "assign",
        "edit_schedule",
        "operate_live",
        "plan",
        "read_content",
      ]);
      expect(await canLive(programCollab)).toBe(true);
      await setSwitch(programResp, program, "assign", false);
      await setSwitch(programResp, program, "read_people", true);
      await setSwitch(programResp, program, "operate_live", false);
      expect(await orgPerms(programCollab)).toEqual([
        "edit_schedule",
        "plan",
        "read_content",
        "read_people",
      ]);
    });
    it("manual grants (source null) are never touched and sync is idempotent", async () => {
      await save(loose, [{ team: music, level: "collaborator" }]);
      await db.exec(
        `insert into public.permission_grants(org_id,subject_user_id,team_id,permission) values('${org}','${id(loose)}',null,'confirm'),('${org}','${id(loose)}','${music}','assign')`,
      );
      await setSwitch(musicResp, music, "assign", true);
      await setSwitch(musicResp, music, "assign", true);
      await setSwitch(musicResp, music, "assign", false);
      const rows = await db.query<{
        permission: string;
        team_id: string | null;
      }>(
        `select permission::text, team_id from public.permission_grants where subject_user_id='${id(loose)}' and source is null and permission<>'read_agenda' order by 1`,
      );
      expect(rows.rows.map((r) => r.permission)).toEqual(["assign", "confirm"]);
      expect(await teamPerms(loose, music)).toEqual([]);
    });
  });

  describe("reading the switches", () => {
    it("people with a level in the team read the states, strangers do not", async () => {
      expect(Object.keys(await states(musicCollab, music)).sort()).toEqual(
        SWITCHES,
      );
      expect(Object.keys(await states(viewer, music)).sort()).toEqual(SWITCHES);
      await expect(states(soundResp, music)).rejects.toThrow(/Forbidden/);
    });
  });
});
