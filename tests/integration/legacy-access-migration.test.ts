import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

// Slice 5 (S1): Producción and Editor move into the Programa team. The data
// migrations run over a database that already holds real-shaped legacy access.
const id = (n: number) =>
  `96000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const FIRST = "20261103090900";
// Only the roles-programa window is reapplied: later migrations from other
// work (for example the profile completion) are not required to be re-runnable.
const LAST = "20261103092200";
const migrations = readdirSync("supabase/migrations")
  .sort()
  .filter((f) => f >= FIRST && f < LAST);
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
const EDITOR_BEFORE = [
  "edit_schedule",
  "plan",
  "publish",
  "read_content",
  "read_people",
];
const COLLABORATOR = ["edit_schedule", "plan", "read_content", "read_people"];

const GRANTS =
  "select org_id,subject_user_id,team_id,permission::text p,source,granted_by from public.permission_grants order by org_id,subject_user_id,team_id nulls first,permission";

async function boot() {
  const db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    if (f < FIRST)
      await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  return db;
}
async function actor(db: PGlite, n: number, sql: string) {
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

describe("legacy Producción and Editor migrate into Programa", () => {
  let db: PGlite;
  const org = id(100),
    orgB = id(101);
  const admin = 1,
    prod = 2,
    prodEditor = 3,
    editorA = 4,
    editorB = 5,
    planner = 6,
    loose = 7,
    looseSolo = 8,
    leader = 9,
    consulta = 10,
    plain = 11,
    existingResp = 12,
    editorViewer = 13,
    prodOther = 20,
    adminOther = 21;
  const all = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
  let program = "",
    music = "";
  const perms = async (user: number, o = org) =>
    (
      await db.query<{ permission: string }>(
        `select permission::text from public.permission_grants where org_id='${o}' and subject_user_id='${id(user)}' and team_id is null and permission<>'read_agenda' order by 1`,
      )
    ).rows.map((r) => r.permission);
  const level = async (user: number, team = program) =>
    (
      await db.query<{ level: string }>(
        `select level from public.area_roles where org_id='${org}' and user_id='${id(user)}' and team_id='${team}'`,
      )
    ).rows[0]?.level ?? null;
  const counts = async () =>
    (
      await db.query<Record<string, string>>(
        `select (select count(*) from public.permission_grants) g,(select count(*) from public.area_roles) a,(select count(*) from public.special_roles) s,(select count(*) from private.legacy_access_backup_permission_grants) bg,(select count(*) from private.legacy_access_backup_special_roles) bs,(select count(*) from private.legacy_access_unmapped) u`,
      )
    ).rows[0];
  const before = new Map<number, string[]>();
  let preGrants = 0,
    preSpecial = 0;

  beforeAll(async () => {
    db = await boot();
    await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','legacy-a'),('${orgB}','Sin equipos','legacy-b');
 insert into auth.users(id) values ${[...all, prodOther, adminOther].map((n) => `('${id(n)}')`).join(",")};
 update public.profiles set approved_at=now();
 insert into public.memberships(org_id,user_id,status) values ${all.map((n) => `('${org}','${id(n)}','approved')`).join(",")},('${orgB}','${id(prodOther)}','approved'),('${orgB}','${id(adminOther)}','approved');
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(admin)}','administer',null),('${orgB}','${id(adminOther)}','administer',null);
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
    const as = (n: number, sql: string) => actor(db, n, sql);
    const save = (
      o: string,
      user: number,
      special: string | null,
      areas = "[]",
    ) =>
      `select public.save_member_access('${o}','${id(user)}',null,${special ? `'${special}'` : "null"},'${areas}'::jsonb)`;
    const approve = (user: number, role: string, team = "null") =>
      `select public.approve_member('${org}','${id(user)}','${role}',${team})`;
    await as(admin, save(org, prod, "production"));
    await as(admin, save(org, prodEditor, "production"));
    await as(admin, approve(prodEditor, "editor"));
    await as(admin, approve(editorA, "editor"));
    await as(admin, approve(editorB, "editor"));
    await as(admin, approve(planner, "planner"));
    await as(admin, approve(loose, "editor"));
    await as(admin, approve(leader, "leader", `'${music}'`));
    await as(admin, save(org, consulta, "consulta"));
    await as(admin, approve(editorViewer, "editor"));
    await as(
      admin,
      save(
        org,
        existingResp,
        null,
        JSON.stringify([{ team: program, level: "responsible" }]),
      ),
    );
    await db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(loose)}','confirm',null),('${org}','${id(looseSolo)}','read_content',null)`,
    );
    await db.exec(
      `insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(editorViewer)}','${program}','viewer')`,
    );
    await db.exec(
      `insert into public.special_roles(org_id,user_id,role) values('${orgB}','${id(prodOther)}','production')`,
    );
    for (const n of all) before.set(n, await perms(n));
    const pre = await db.query<{ g: string; s: string }>(
      "select (select count(*) from public.permission_grants) g,(select count(*) from public.special_roles) s",
    );
    preGrants = Number(pre.rows[0].g);
    preSpecial = Number(pre.rows[0].s);
    for (const f of migrations)
      await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  });
  afterAll(async () => await db.close());

  it("sanity: the fixture holds the legacy packages before the migration", () => {
    expect(before.get(prod)).toEqual(PRODUCTION);
    expect(before.get(editorA)).toEqual(EDITOR_BEFORE);
  });

  it("backs up special_roles and permission_grants as they were", async () => {
    const c = await counts();
    expect(Number(c.bg)).toBe(preGrants);
    expect(Number(c.bs)).toBe(Number(preSpecial));
    const row = await db.query<{ p: string[] }>(
      `select array_agg(permission::text order by permission::text) p from private.legacy_access_backup_permission_grants where subject_user_id='${id(prod)}' and permission<>'read_agenda'`,
    );
    expect(row.rows[0].p).toEqual(before.get(prod));
    const stamp = await db.query<{ d: string }>(
      "select count(*) d from private.legacy_access_backup_special_roles where backed_up_at is not null",
    );
    expect(Number(stamp.rows[0].d)).toBe(Number(preSpecial));
  });

  it("closes the backups to API roles", async () => {
    await expect(
      actor(
        db,
        admin,
        "select * from private.legacy_access_backup_permission_grants",
      ),
    ).rejects.toThrow();
  });

  it("makes every Producción a Responsable de Programa with the same package", async () => {
    expect(await level(prod)).toBe("responsible");
    expect(await perms(prod)).toEqual(before.get(prod));
    const src = await db.query<{ n: string }>(
      `select count(*) n from public.permission_grants where subject_user_id='${id(prod)}' and team_id is null and permission<>'read_agenda' and source is distinct from 'area_role'`,
    );
    expect(Number(src.rows[0].n)).toBe(0);
  });

  it("keeps the special_roles rows (compatibility until the next slices)", async () => {
    const r = await db.query<{ n: string }>(
      `select count(*) n from public.special_roles where role='production' and org_id='${org}'`,
    );
    expect(Number(r.rows[0].n)).toBe(2);
  });

  it("a user with Producción and the Editor package ends as Responsable and keeps the loose edit_schedule", async () => {
    expect(await level(prodEditor)).toBe("responsible");
    expect(await perms(prodEditor)).toEqual(
      [...PRODUCTION, "edit_schedule"].sort(),
    );
  });

  it("moves exact Editors to Colabora de Programa without publish", async () => {
    for (const u of [editorA, editorB]) {
      expect(await level(u)).toBe("collaborator");
      expect(await perms(u)).toEqual(COLLABORATOR);
      const src = await db.query<{ n: string }>(
        `select count(*) n from public.permission_grants where subject_user_id='${id(u)}' and team_id is null and permission<>'read_agenda' and source is distinct from 'area_role'`,
      );
      expect(Number(src.rows[0].n)).toBe(0);
    }
    const can = async (u: number, p: string) =>
      (await actor(db, u, `select private.can('${org}','${p}') v`)).rows[0].v;
    expect(await can(editorA, "plan")).toBe(true);
    expect(await can(editorA, "publish")).toBe(false);
    expect(await can(prod, "publish")).toBe(true);
  });

  it("does not touch Planificador, mixed or loose grants, leaders, Consulta or plain members", async () => {
    for (const u of [planner, loose, looseSolo, leader, consulta, plain]) {
      expect(await perms(u)).toEqual(before.get(u));
      expect(await level(u)).toBeNull();
    }
    const reasons = await db.query<{ user_id: string; reason: string }>(
      `select user_id, reason from private.legacy_access_unmapped where org_id='${org}' order by user_id`,
    );
    const map = Object.fromEntries(
      reasons.rows.map((r) => [r.user_id, r.reason]),
    );
    expect(map[id(planner)]).toBe("planner_package");
    expect(map[id(loose)]).toBe("loose_grants");
    expect(map[id(looseSolo)]).toBe("loose_grants");
    expect(map[id(editorA)]).toBeUndefined();
    expect(map[id(prod)]).toBeUndefined();
  });

  it("keeps an Editor who is already a Solo ve in Programa unchanged and lists them", async () => {
    expect(await level(editorViewer)).toBe("viewer");
    expect(await perms(editorViewer)).toEqual(before.get(editorViewer));
    const r = await db.query<{ reason: string }>(
      `select reason from private.legacy_access_unmapped where user_id='${id(editorViewer)}'`,
    );
    expect(r.rows[0].reason).toBe("editor_with_other_program_level");
  });

  it("gives the existing Responsable de Programa the Producción package", async () => {
    expect(await level(existingResp)).toBe("responsible");
    expect(await perms(existingResp)).toEqual(PRODUCTION);
  });

  it("creates the Programa team where the organization lacked one", async () => {
    const r = await db.query<{ id: string }>(
      `select id from public.teams where org_id='${orgB}' and area_key='program'`,
    );
    expect(r.rows).toHaveLength(1);
    const lvl = await db.query<{ level: string }>(
      `select level from public.area_roles where org_id='${orgB}' and user_id='${id(prodOther)}' and team_id='${r.rows[0].id}'`,
    );
    expect(lvl.rows[0].level).toBe("responsible");
    expect(await perms(prodOther, orgB)).toEqual(PRODUCTION);
  });

  it("is idempotent: a second run changes and duplicates nothing", async () => {
    const first = await counts();
    const snap = JSON.stringify((await db.query(GRANTS)).rows);
    for (const f of migrations)
      await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
    expect(await counts()).toEqual(first);
    const again = JSON.stringify((await db.query(GRANTS)).rows);
    expect(again).toBe(snap);
    // the backup keeps the pre-migration state, not the migrated one
    expect(Number(first.bg)).toBe(preGrants);
  });
});
