import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { emptyBlock } from "@/lib/editor/model";

// Slice 3: editing the draft (editor_allowed) is separate from publishing
// (`publish`). The migration under test is applied AFTER seeding the users
// that could publish before it, so the backfill is observed on real rows.
let db: PGlite;
const id = (n: number) =>
  `96000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  media = id(200);
const admin = 1,
  planner = 2,
  editor = 3,
  production = 4,
  teamPlanOnly = 5,
  drafter = 6,
  publishOnly = 7,
  member = 8,
  newEditor = 9,
  newPlanner = 10,
  newLeader = 11,
  newMember = 12,
  newAdmin = 13,
  newProduction = 14,
  newResponsible = 15;
const users = Array.from({ length: 15 }, (_, i) => i + 1);
const MIGRATION = "publish_permission_enforced.sql";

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
const grants = async (user: number) =>
  (
    await db.query<{ g: string }>(
      `select permission::text || case when team_id is null then '' else '@' || team_id::text end || case when source is null then '' else '#' || source end as g from public.permission_grants where subject_user_id='${id(user)}'`,
    )
  ).rows
    .map((r) => r.g)
    .sort();
const has = async (user: number, permission: string) =>
  (await grants(user)).some(
    (g) => g === permission || g.startsWith(`${permission}#`),
  );

const metadata = JSON.stringify({
  title: "Encuentro DEMO",
  date: "2026-11-08",
  startLocalTime: "10:00",
  timezone: "America/Argentina/Buenos_Aires",
  meetingTypeId: null,
  seriesId: null,
});
type Snapshot = {
  meetingId: string;
  version: number;
  revisionId: string;
  metadata: unknown;
};
async function newMeeting(user: number) {
  const created = await actor(
    user,
    `select public.create_editor_meeting('${org}','${metadata}'::jsonb,null) result`,
  );
  return (created.rows[0] as { result: Snapshot }).result;
}
const blocks = JSON.stringify([emptyBlock("Actividad DEMO")]);
const meetingState = async (meetingId: string) =>
  (
    await db.query(
      `select m.version, m.status, m.draft_revision_id, m.published_revision_id, (select count(*)::int from public.meeting_revisions r where r.meeting_id=m.id) as revisions, (select count(*)::int from public.meeting_revisions r where r.meeting_id=m.id and r.published_at is not null) as published_revisions from public.meetings m where m.id='${meetingId}'`,
    )
  ).rows[0];

beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  // Slice 5 redefines save_member_access, which this migration rewrites by text:
  // the test fixes the state as of the publish slice.
  const files = readdirSync("supabase/migrations")
    .sort()
    .filter((f) => f < "20261103090900");
  for (const f of files.filter((f) => !f.endsWith(MIGRATION)))
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  // Users that could publish (org-wide `plan`) before the migration, with the
  // exact grants each preset gave them.
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','publish-permission');
 insert into auth.users(id) values ${users.map((n) => `('${id(n)}')`).join(",")};
 update public.profiles set approved_at=now();
 insert into public.memberships(org_id,user_id,status) values ${users.map((n) => `('${org}','${id(n)}','approved')`).join(",")};
 insert into public.teams(id,org_id,name) values('${media}','${org}','Multimedia');
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id,source) values
  ('${org}','${id(admin)}','administer',null,null),
  ${["plan", "assign", "edit_roles", "confirm", "read_people", "read_content", "operate_live", "manage_contacts"].map((p) => `('${org}','${id(planner)}','${p}',null,null)`).join(",")},
  ${["plan", "edit_schedule", "read_people", "read_content"].map((p) => `('${org}','${id(editor)}','${p}',null,null)`).join(",")},
  ${["plan", "assign", "edit_roles", "confirm", "read_people", "read_content", "operate_live"].map((p) => `('${org}','${id(production)}','${p}',null,'area_role')`).join(",")},
  ('${org}','${id(teamPlanOnly)}','plan','${media}',null),
  ('${org}','${id(teamPlanOnly)}','assign',null,null),
  ('${org}','${id(member)}','read_agenda',null,null);`);
  for (const f of files.filter((f) => f.endsWith(MIGRATION)))
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  // Created after the migration: they never held the old behavior.
  await db.exec(`insert into public.permission_grants(org_id,subject_user_id,permission) values
  ${["plan", "read_content", "read_people", "assign"].map((p) => `('${org}','${id(drafter)}','${p}')`).join(",")},
  ${["publish", "read_content", "read_people", "assign"].map((p) => `('${org}','${id(publishOnly)}','${p}')`).join(",")};`);
});
afterAll(async () => await db.close());

describe("backfill: whoever could publish keeps publishing", () => {
  it("gives publish to every org-wide plan holder and keeps the source of the plan grant", async () => {
    expect(await grants(planner)).toContain("publish");
    expect(await grants(editor)).toContain("publish");
    expect(await grants(production)).toContain("publish#area_role");
  });

  it("gives nothing to Admin (administer already implies it), team-only plan or non-planners", async () => {
    expect(await has(admin, "publish")).toBe(false);
    expect(await has(teamPlanOnly, "publish")).toBe(false);
    expect(await has(member, "publish")).toBe(false);
  });

  it("changes no other grant of those users", async () => {
    expect(await grants(planner)).toEqual(
      [
        "plan",
        "assign",
        "edit_roles",
        "confirm",
        "read_people",
        "read_content",
        "operate_live",
        "manage_contacts",
        "publish",
      ].sort(),
    );
    expect(await grants(editor)).toEqual(
      [
        "plan",
        "edit_schedule",
        "read_people",
        "read_content",
        "publish",
      ].sort(),
    );
  });
});

describe("publishing needs publish on top of plan", () => {
  it("lets a drafter without publish save the draft but not publish it", async () => {
    const snapshot = await newMeeting(drafter);
    const saved = (
      await actor(
        drafter,
        `select public.save_editor_snapshot('${snapshot.meetingId}',${snapshot.version},'${JSON.stringify(snapshot.metadata)}'::jsonb,'${blocks}'::jsonb) result`,
      )
    ).rows[0].result as Snapshot;
    const before = await meetingState(snapshot.meetingId);
    await expect(
      actor(
        drafter,
        `select public.publish_editor_snapshot('${snapshot.meetingId}',${saved.version},'${JSON.stringify(snapshot.metadata)}'::jsonb,'${blocks}'::jsonb)`,
      ),
    ).rejects.toThrow("Publish permission required");
    await expect(
      actor(
        drafter,
        `select public.publish_revision('${snapshot.meetingId}','${saved.revisionId}',${saved.version})`,
      ),
    ).rejects.toThrow("Publish permission required");
    // Nothing moved: the failed publish also rolled back its draft save.
    expect(await meetingState(snapshot.meetingId)).toEqual(before);
  });

  it("publishes for planner, editor, production and Admin", async () => {
    for (const user of [planner, editor, production, admin]) {
      const snapshot = await newMeeting(user);
      const published = await actor(
        user,
        `select public.publish_editor_snapshot('${snapshot.meetingId}',${snapshot.version},'${JSON.stringify(snapshot.metadata)}'::jsonb,'${blocks}'::jsonb) result`,
      );
      expect(
        (published.rows[0].result as { publishedRevisionId: string })
          .publishedRevisionId,
      ).toBeTruthy();
    }
  });

  it("does not let publish alone replace plan or draft access", async () => {
    await expect(
      actor(
        publishOnly,
        `select public.create_editor_meeting('${org}','${metadata}'::jsonb,null)`,
      ),
    ).rejects.toThrow("Forbidden");
    const snapshot = await newMeeting(planner);
    await expect(
      actor(
        publishOnly,
        `select public.publish_editor_snapshot('${snapshot.meetingId}',${snapshot.version},'${JSON.stringify(snapshot.metadata)}'::jsonb,'${blocks}'::jsonb)`,
      ),
    ).rejects.toThrow("Forbidden");
  });

  it("still reports a version conflict and a closed meeting to someone who can publish", async () => {
    const snapshot = await newMeeting(planner);
    await expect(
      actor(
        planner,
        `select public.publish_editor_snapshot('${snapshot.meetingId}',${snapshot.version + 5},'${JSON.stringify(snapshot.metadata)}'::jsonb,'${blocks}'::jsonb)`,
      ),
    ).rejects.toThrow("Version conflict");
    await db.exec(
      `update public.meetings set status='cancelled' where id='${snapshot.meetingId}'`,
    );
    await expect(
      actor(
        planner,
        `select public.publish_editor_snapshot('${snapshot.meetingId}',${snapshot.version},'${JSON.stringify(snapshot.metadata)}'::jsonb,'${blocks}'::jsonb)`,
      ),
    ).rejects.toThrow("Meeting closed");
  });

  it("keeps an unrelated outsider and an anonymous caller forbidden", async () => {
    const snapshot = await newMeeting(planner);
    await expect(
      actor(
        member,
        `select public.publish_revision('${snapshot.meetingId}','${snapshot.revisionId}',${snapshot.version})`,
      ),
    ).rejects.toThrow("Forbidden");
    await expect(
      actor(
        null,
        `select public.publish_revision('${snapshot.meetingId}','${snapshot.revisionId}',${snapshot.version})`,
      ),
    ).rejects.toThrow();
  });
});

describe("can_publish_meetings", () => {
  it("is true for holders of publish and Admin, false for a drafter and anonymous", async () => {
    const ask = async (user: number | null) =>
      (await actor(user, `select public.can_publish_meetings('${org}') ok`))
        .rows[0].ok;
    expect(await ask(planner)).toBe(true);
    expect(await ask(admin)).toBe(true);
    expect(await ask(drafter)).toBe(false);
    expect(await ask(member)).toBe(false);
  });

  it("is not callable by anon", async () => {
    await expect(
      actor(null, `select public.can_publish_meetings('${org}')`),
    ).rejects.toThrow();
  });
});

describe("presets", () => {
  const approve = (user: number, role: string, team?: string) =>
    actor(
      admin,
      `select public.approve_member('${org}','${id(user)}','${role}'${team ? `,'${team}'` : ""})`,
    );

  it("approve_member planner and editor publish, the rest keep their exact permissions", async () => {
    await approve(newEditor, "editor");
    await approve(newPlanner, "planner");
    await approve(newLeader, "leader", media);
    await approve(newMember, "member");
    await approve(newAdmin, "admin");

    expect(await grants(newEditor)).toEqual(
      [
        "plan",
        "edit_schedule",
        "read_people",
        "read_content",
        "read_agenda",
        "publish",
      ].sort(),
    );
    expect(await grants(newPlanner)).toEqual(
      [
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
      ].sort(),
    );
    expect(await grants(newLeader)).toEqual(
      [
        "read_agenda",
        ...[
          "assign",
          "edit_roles",
          "confirm",
          "read_people",
          "read_content",
        ].map((p) => `${p}@${media}`),
      ].sort(),
    );
    expect(await grants(newMember)).toEqual(["read_agenda"]);
    expect(await grants(newAdmin)).toEqual(["administer", "read_agenda"]);
  });

  it("save_member_access Producción publishes (and keeps doing so after a re-save); Responsable does not", async () => {
    const save = (user: number, special: string | null, areas: unknown[]) =>
      actor(
        admin,
        `select public.save_member_access('${org}','${id(user)}',null,${special ? `'${special}'` : "null"},'${JSON.stringify(areas)}'::jsonb)`,
      );
    await save(newProduction, "production", []);
    await save(newResponsible, null, [{ team: media, level: "responsible" }]);
    const expected = [
      "plan",
      "assign",
      "edit_roles",
      "confirm",
      "read_people",
      "read_content",
      "operate_live",
      "publish",
    ].map((p) => `${p}#area_role`);
    expect(await grants(newProduction)).toEqual(
      ["read_agenda", ...expected].sort(),
    );
    await save(newProduction, "production", []);
    expect(await grants(newProduction)).toEqual(
      ["read_agenda", ...expected].sort(),
    );
    expect(await has(newResponsible, "publish")).toBe(false);
    // Dropping the Producción special role removes the derived publish too.
    await save(newProduction, null, []);
    expect(await has(newProduction, "publish")).toBe(false);
  });
});
