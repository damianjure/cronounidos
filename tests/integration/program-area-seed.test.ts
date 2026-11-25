import { PRODUCTION_CLEANUP } from "../helpers/legacy-production";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

// Slice 4 (migration 2): every organization ends up with the five base teams, reusing
// a team whose normalized name already matches and never duplicating.
const id = (n: number) =>
  `95000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
// Last migration before this slice; the seeding tests start from this state.
const BEFORE = "20261103090500_team_membership_audit_lock.sql";
// Only the roles-programa window is reapplied: later migrations from other
// work (for example the profile completion) are not required to be re-runnable.
const LAST = "20261103092200";
const BASE = [
  ["music", "Música"],
  ["sound", "Sonido"],
  ["stream", "Transmisión"],
  ["multimedia", "Multimedia"],
  ["program", "Programa"],
] as const;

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
const migrationsAfter = () =>
  readdirSync("supabase/migrations")
    .sort()
    .filter((f) => f > BEFORE && f < LAST);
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
    outsider = 7,
    commonResp = 8;
  const save = (user: number, special: string | null, areas: unknown[] = []) =>
    `select public.save_member_access('${org}','${id(user)}',null,${special ? `'${special}'` : "null"},'${JSON.stringify(areas)}'::jsonb)`;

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
  describe("ensure_base_teams for a new organization", () => {
    it("creates the six base teams, once (V2 adds Sonido Stream)", async () => {
      const fresh = id(110);
      await db.exec(
        `insert into public.organizations(id,name,slug) values('${fresh}','Nueva','program-fresh')`,
      );
      const rows = () =>
        db.query<{ name: string; area_key: string; active: boolean }>(
          `select name,area_key,active from public.teams where org_id='${fresh}' order by area_key`,
        );
      expect((await rows()).rows).toEqual([]);
      await db.exec(`select private.ensure_base_teams('${fresh}')`);
      await db.exec(`select private.ensure_base_teams('${fresh}')`);
      const got = (await rows()).rows;
      expect(got.map((r) => [r.area_key, r.name])).toEqual(
        [...BASE, ["sound_stream", "Sonido Stream"] as const]
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([k, n]) => [k, n]),
      );
      expect(got.every((r) => r.active)).toBe(true);
    });
    it("is not callable by API roles", async () => {
      await expect(
        actor(db, admin, `select private.ensure_base_teams('${org}')`),
      ).rejects.toThrow(/permission denied/);
    });
  });
});

describe("seeding existing organizations (migrations applied over live data)", () => {
  let db: PGlite;
  const A = id(300), // has «Programa» without key and «Música» keyed
    B = id(301), // has no base team at all
    C = id(302), // accents, stray spaces, archived, case-only duplicates
    D = id(303), // «Producción interna», no program team yet
    E = id(304); // «Programa» carries another key, set by hand
  const t = (org: number, n: number) => id(org * 10 + n);
  const teams = async (org: string) =>
    (
      await db.query<{
        id: string;
        name: string;
        area_key: string | null;
        active: boolean;
      }>(
        `select id,name,area_key,active from public.teams where org_id='${org}' order by name`,
      )
    ).rows;
  const keyed = async (org: string) =>
    Object.fromEntries(
      (await teams(org)).filter((r) => r.area_key).map((r) => [r.area_key, r]),
    );

  beforeAll(async () => {
    db = await boot((f) => f <= BEFORE);
    await db.exec(`insert into public.organizations(id,name,slug) values
 ('${A}','A','seed-a'),('${B}','B','seed-b'),('${C}','C','seed-c'),('${D}','D','seed-d'),('${E}','E','seed-e');
 insert into public.teams(id,org_id,name) values
 ('${t(30, 1)}','${A}','Programa'),('${t(30, 2)}','${A}','Música'),('${t(30, 3)}','${A}','Bienvenida'),
 ('${t(31, 1)}','${B}','Cierre'),
 ('${t(32, 1)}','${C}','  programa '),('${t(32, 2)}','${C}','Sónido'),('${t(32, 3)}','${C}','Stream'),('${t(32, 4)}','${C}','Multimedia'),('${t(32, 5)}','${C}','multimedia'),('${t(32, 6)}','${C}','Música'),
 ('${t(33, 1)}','${D}','Programa'),('${t(34, 1)}','${E}','Programa');
 update public.teams set active=false where id in ('${t(32, 3)}');
 update public.teams set name='Producción interna' where id='${t(33, 1)}';
 update public.teams set area_key=null where id='${t(33, 1)}';
 update public.teams set area_key='music' where id='${t(34, 1)}';`);
    await db.exec(`insert into auth.users(id) values('${id(900)}');
 update public.profiles set approved_at=now() where user_id='${id(900)}';
 insert into public.memberships(org_id,user_id,status) values('${A}','${id(900)}','approved');
 insert into public.area_roles(org_id,user_id,team_id,level) values('${A}','${id(900)}','${t(30, 1)}','responsible');`);
    for (const f of migrationsAfter())
      await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  });
  afterAll(async () => await db.close());

  it("reuses the existing «Programa» team and keys it (no duplicate)", async () => {
    const k = await keyed(A);
    expect(k.program?.id).toBe(t(30, 1));
    expect(k.music?.id).toBe(t(30, 2));
    expect(
      (await teams(A)).filter((r) => /programa/i.test(r.name)),
    ).toHaveLength(1);
  });
  it("keeps the area roles pointing at the reused team", async () => {
    const r = await db.query(
      `select team_id,level from public.area_roles where org_id='${A}' and user_id='${id(900)}'`,
    );
    expect(r.rows).toEqual([{ team_id: t(30, 1), level: "responsible" }]);
  });
  it("creates the missing base teams in an organization without them", async () => {
    const k = await keyed(B);
    expect(Object.keys(k).sort()).toEqual([
      "multimedia",
      "music",
      "program",
      "sound",
      "stream",
    ]);
    expect(k.program.name).toBe("Programa");
    expect((await teams(B)).filter((r) => r.name === "Cierre")).toHaveLength(1);
  });
  it("matches by normalized name and keeps the original spelling", async () => {
    const k = await keyed(C);
    expect(k.program.id).toBe(t(32, 1));
    expect(k.program.name).toBe("  programa ");
    expect(k.sound.id).toBe(t(32, 2));
    expect(k.sound.name).toBe("Sónido");
    expect(k.music.id).toBe(t(32, 6));
  });
  it("does not duplicate when two names normalize alike", async () => {
    const all = await teams(C);
    expect(all.filter((r) => r.area_key === "multimedia")).toHaveLength(1);
    expect(all.filter((r) => /^multimedia$/i.test(r.name))).toHaveLength(2);
    expect(all).toHaveLength(6);
  });
  it("brings an archived base team back to active", async () => {
    const k = await keyed(C);
    expect(k.stream.id).toBe(t(32, 3));
    expect(k.stream.active).toBe(true);
  });
  it("does not rename or delete anything: every pre-existing team survives", async () => {
    expect((await teams(D)).find((r) => r.id === t(33, 1))?.name).toBe(
      "Producción interna",
    );
    for (const org of [A, B, C, D]) {
      const k = await keyed(org);
      expect(Object.keys(k).sort()).toEqual([
        "multimedia",
        "music",
        "program",
        "sound",
        "stream",
      ]);
    }
    expect(await teams(D)).toHaveLength(6);
  });
  it("is idempotent: running the migrations and the function again changes nothing", async () => {
    const snap = async () =>
      (
        await db.query(
          `select id,org_id,name,area_key,active from public.teams order by id`,
        )
      ).rows;
    const before = await snap();
    for (const f of migrationsAfter())
      await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
    for (const org of [A, B, C, D, E])
      await db.exec(`select private.ensure_base_teams('${org}')`);
    expect(await snap()).toEqual(before);
  });
  it("skips instead of failing when a hand-keyed team already holds the exact name", async () => {
    const all = await teams(E);
    expect(all.filter((r) => r.name === "Programa")).toHaveLength(1);
    expect(all.find((r) => r.name === "Programa")?.area_key).toBe("music");
    expect(Object.keys(await keyed(E)).sort()).toEqual([
      "multimedia",
      "music",
      "sound",
      "stream",
    ]);
  });
  it("leaves the unique key per organization intact", async () => {
    const r = await db.query<{ c: number }>(
      `select count(*)::int c from public.teams where area_key is not null group by org_id,area_key having count(*)>1`,
    );
    expect(r.rows).toEqual([]);
  });
});
