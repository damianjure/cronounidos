import { PRODUCTION_CLEANUP } from "../helpers/legacy-production";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

// Slice 2: `publish` is reserved in permission_action but nothing grants or checks it yet.
// Presets keep giving exactly the permissions they gave before; since slice 3
// the ones that could publish (planner, editor, Producción) also give `publish`.
let db: PGlite;
const id = (n: number) =>
  `95000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  media = id(200),
  sound = id(201);
const admin = 1,
  publisher = 2,
  plainMember = 3,
  teamPublisher = 4,
  presetAdmin = 5,
  presetPlanner = 6,
  presetEditor = 7,
  presetLeader = 8,
  presetMember = 9,
  production = 10,
  responsible = 11;
const users = [
  admin,
  publisher,
  plainMember,
  teamPublisher,
  presetAdmin,
  presetPlanner,
  presetEditor,
  presetLeader,
  presetMember,
  production,
  responsible,
];

async function actor(n: number | null, sql: string) {
  await db.exec(
    `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
  );
  try {
    return await db.query<Record<string, unknown>>(sql);
  } finally {
    await db.exec("reset role");
  }
}
const can = async (user: number, permission: string, teamId?: string) =>
  (
    await actor(
      user,
      `select private.can('${org}','${permission}'${teamId ? `,'${teamId}'` : ""}) as ok`,
    )
  ).rows[0].ok as boolean;
// "permission" for an org-wide grant, "permission@team" for a team-scoped one.
const grants = async (user: number) =>
  (
    await db.query<{ g: string }>(
      `select permission::text || case when team_id is null then '' else '@' || team_id::text end as g from public.permission_grants where subject_user_id='${id(user)}'`,
    )
  ).rows
    .map((r) => r.g)
    .sort();
const orgWide = (...permissions: string[]) => permissions.sort();
const scoped = (teamId: string, ...permissions: string[]) =>
  permissions.map((p) => `${p}@${teamId}`);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  // Historical window: Producción cannot exist after the cleanup migration.
  for (const f of readdirSync("supabase/migrations").sort())
    if (f < PRODUCTION_CLEANUP)
      await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','permission-publish');
 insert into auth.users(id) values ${users.map((n) => `('${id(n)}')`).join(",")};
 update public.profiles set approved_at=now();
 insert into public.memberships(org_id,user_id,status) values ${users.map((n) => `('${org}','${id(n)}','approved')`).join(",")};
 insert into public.teams(id,org_id,name) values('${media}','${org}','Multimedia'),('${sound}','${org}','Sonido');
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values
  ('${org}','${id(admin)}','administer',null);`);
});
afterAll(async () => await db.close());

describe("permission_action enum", () => {
  it("contains publish in addition to every previous value", async () => {
    const { rows } = await db.query<{ v: string }>(
      `select unnest(enum_range(null::public.permission_action))::text as v`,
    );
    expect(rows.map((r) => r.v).sort()).toEqual(
      [
        "administer",
        "plan",
        "assign",
        "edit_roles",
        "confirm",
        "read_agenda",
        "read_people",
        "read_content",
        "operate_live",
        "manage_contacts",
        "edit_schedule",
        "publish",
      ].sort(),
    );
  });
});

describe("private.can with publish", () => {
  it("is true only for the user holding the grant, and Admin satisfies it too", async () => {
    await db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(publisher)}','publish',null)`,
    );
    expect(await can(publisher, "publish")).toBe(true);
    expect(await can(plainMember, "publish")).toBe(false);
    expect(await can(admin, "publish")).toBe(true);
  });

  it("does not let a team-scoped publish grant satisfy the check without a team", async () => {
    await db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(teamPublisher)}','publish','${media}')`,
    );
    expect(await can(teamPublisher, "publish")).toBe(false);
    expect(await can(teamPublisher, "publish", media)).toBe(true);
    expect(await can(teamPublisher, "publish", sound)).toBe(false);
  });
});

describe("existing presets keep their exact permissions (publish only where publishing already worked)", () => {
  const preset = (user: number, role: string, team?: string) =>
    actor(
      admin,
      `select public.approve_member('${org}','${id(user)}','${role}'${team ? `,'${team}'` : ""})`,
    );

  it("approve_member admin / planner / editor / leader / member", async () => {
    await preset(presetAdmin, "admin");
    await preset(presetPlanner, "planner");
    await preset(presetEditor, "editor");
    await preset(presetLeader, "leader", media);
    await preset(presetMember, "member");

    expect(await grants(presetAdmin)).toEqual(
      orgWide("administer", "read_agenda"),
    );
    expect(await grants(presetPlanner)).toEqual(
      orgWide(
        "plan",
        "assign",
        "edit_roles",
        "confirm",
        "read_people",
        "read_content",
        "operate_live",
        "manage_contacts",
        "read_agenda",
        "publish",
      ),
    );
    expect(await grants(presetEditor)).toEqual(
      orgWide(
        "plan",
        "edit_schedule",
        "read_people",
        "read_content",
        "read_agenda",
        "publish",
      ),
    );
    expect(await grants(presetLeader)).toEqual(
      [
        ...orgWide("read_agenda"),
        ...scoped(
          media,
          "assign",
          "edit_roles",
          "confirm",
          "read_people",
          "read_content",
        ),
      ].sort(),
    );
    expect(await grants(presetMember)).toEqual(orgWide("read_agenda"));
  });

  it("save_member_access Producción and Responsable", async () => {
    await actor(
      admin,
      `select public.save_member_access('${org}','${id(production)}',null,'production','[]'::jsonb)`,
    );
    await actor(
      admin,
      `select public.save_member_access('${org}','${id(responsible)}',null,null,'${JSON.stringify([{ team: media, level: "responsible" }])}'::jsonb)`,
    );

    expect(await grants(production)).toEqual(
      orgWide(
        "plan",
        "assign",
        "edit_roles",
        "confirm",
        "read_people",
        "read_content",
        "operate_live",
        "read_agenda",
        "publish",
      ),
    );
    expect(await grants(responsible)).toEqual(
      [
        ...orgWide("read_agenda"),
        ...scoped(
          media,
          "assign",
          "edit_roles",
          "confirm",
          "read_people",
          "read_content",
        ),
      ].sort(),
    );
  });

  it("admin, leader and member presets leave no publish grant behind", async () => {
    const { rows } = await db.query<{ n: number }>(
      `select count(*)::int as n from public.permission_grants where permission::text='publish' and subject_user_id in ('${id(presetAdmin)}','${id(presetLeader)}','${id(presetMember)}','${id(responsible)}','${id(plainMember)}')`,
    );
    expect(rows[0].n).toBe(0);
  });
});
