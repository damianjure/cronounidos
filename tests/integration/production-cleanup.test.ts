import { afterAll, beforeAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { PRODUCTION_CLEANUP } from "../helpers/legacy-production";

const migration = "20261215090000_production_cleanup.sql";
const id = (n: number) =>
  `95200000-0000-4000-8000-${String(n).padStart(12, "0")}`;
let db: PGlite;
const cleanup = () =>
  db.exec(readFileSync(`supabase/migrations/${migration}`, "utf8"));
const snapshot = async () =>
  (
    await db.query(`select
  (select jsonb_agg(to_jsonb(s) order by org_id,user_id) from public.special_roles s) special,
  (select jsonb_agg(to_jsonb(a) order by org_id,user_id,team_id) from public.area_roles a) areas,
  (select jsonb_agg(to_jsonb(g) order by id) from public.permission_grants g) grants,
  (select jsonb_agg(to_jsonb(m) order by org_id,user_id) from public.memberships m) members`)
  ).rows;
const backups = async () =>
  (
    await db.query<{ n: number }>(
      `select count(*)::int n from pg_tables where schemaname='private' and tablename like 'legacy_access_%'`,
    )
  ).rows[0].n;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role service_role nologin; create role supabase_realtime_admin nologin; create role anon nologin; create role authenticated nologin;
    create schema auth; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;`);
  for (const file of readdirSync("supabase/migrations").sort()) {
    if (file < migration)
      await db.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
  }
  await db.exec(`insert into public.organizations(id,name,slug) values('${id(100)}','Synthetic','cleanup-test');
    insert into auth.users(id) values('${id(1)}'),('${id(2)}'),('${id(3)}');
    update public.profiles set approved_at=now();
    insert into public.memberships(org_id,user_id,status) values('${id(100)}','${id(1)}','approved'),('${id(100)}','${id(2)}','approved'),('${id(100)}','${id(3)}','approved');
    insert into public.permission_grants(org_id,subject_user_id,permission) values('${id(100)}','${id(1)}','administer');
    select private.ensure_base_teams('${id(100)}');`);
});
afterAll(async () => {
  await db.close();
});

it("aborts atomically for any production account, including Programa Responsable, without promotion or changed access", async () => {
  for (const responsible of [false, true]) {
    await db.exec("begin");
    try {
      await db.exec(
        `insert into public.special_roles(org_id,user_id,role) values('${id(100)}','${id(2)}','production');`,
      );
      if (responsible)
        await db.exec(
          `insert into public.area_roles(org_id,user_id,team_id,level) select '${id(100)}','${id(2)}',id,'responsible' from public.teams where org_id='${id(100)}' and area_key='program'`,
        );
      const before = await snapshot();
      const count = await backups();
      await db.exec("savepoint cleanup");
      await expect(cleanup()).rejects.toThrow(
        "Production cleanup aborted: access equivalence is not proven.",
      );
      await db.exec("rollback to savepoint cleanup");
      expect(await snapshot()).toEqual(before);
      expect(await backups()).toBe(count);
    } finally {
      await db.exec("rollback");
    }
  }
});

it("cleans only legacy tables when no production rows exist; existing access and RLS stay intact", async () => {
  const before = await snapshot();
  expect(await backups()).toBe(4);
  await cleanup();
  expect(await backups()).toBe(0);
  expect(await snapshot()).toEqual(before);
  // A second run is harmless; no CASCADE or access re-derivation is required.
  await cleanup();
  expect(await snapshot()).toEqual(before);
  for (const [user, allowed] of [
    [1, true],
    [2, false],
  ] as const) {
    await db.exec(
      `set role authenticated; select set_config('request.jwt.claim.sub','${id(user)}',false)`,
    );
    try {
      const result = await db.query<{ allowed: boolean }>(
        `select public.has_permission('${id(100)}','administer',null) allowed`,
      );
      expect(result.rows[0].allowed).toBe(allowed);
    } finally {
      await db.exec("reset role");
    }
  }
});

it("rejects production through the public save RPC without partial writes; Admin and Pastor remain supported", async () => {
  await db.exec(
    `set role authenticated; select set_config('request.jwt.claim.sub','${id(1)}',false)`,
  );
  const save = (special: string, pastor = false) =>
    db.exec(
      `select public.save_member_access('${id(100)}','${id(3)}',null,'${special}','[]',${pastor})`,
    );
  try {
    const before = await snapshot();
    await expect(save("production")).rejects.toThrow();
    expect(await snapshot()).toEqual(before);
    await save("admin", true);
    expect(
      (
        await db.query(
          `select role from public.special_roles where user_id='${id(3)}'`,
        )
      ).rows,
    ).toEqual([{ role: "admin" }]);
    expect(
      (
        await db.query(
          `select user_id from public.pastor_access where user_id='${id(3)}'`,
        )
      ).rows,
    ).toEqual([{ user_id: id(3) }]);
  } finally {
    await db.exec("reset role");
  }
});

it("the historical window used by legacy suites ends exactly at this migration", () => {
  expect(migration.startsWith(PRODUCTION_CLEANUP)).toBe(true);
  expect(readdirSync("supabase/migrations")).toContain(migration);
});
