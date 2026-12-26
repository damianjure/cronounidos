import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cleanupSql, disposableUserEmail } from "./e2e-auth/cleanup";

const org = "11111111-2222-4333-8444-555555555555";
const user = "66666666-7777-4888-8999-000000000000";

describe("E2E auth teardown", () => {
  it("rejects identifiers that could inject SQL", () => {
    expect(() => cleanupSql("x' or true --", [])).toThrow();
    expect(() => cleanupSql(org, ["'; drop table people; --"])).toThrow();
  });

  it("scopes every delete to the fixture org or its disposable users", () => {
    const sql = cleanupSql(org, [user]);
    for (const line of sql.split("\n").filter((l) => /^delete /.test(l)))
      expect(line).toMatch(new RegExp(`${org}|${user}`));
    expect(sql).not.toMatch(/delete from public\.organizations/);
  });

  it("restores FK enforcement before deleting users and verifies leftovers", () => {
    const sql = cleanupSql(org, [user]);
    const origin = sql.indexOf("session_replication_role=origin");
    expect(origin).toBeGreaterThan(
      sql.indexOf("session_replication_role=replica"),
    );
    expect(sql.indexOf("delete from auth.users")).toBeGreaterThan(origin);
    expect(sql).toMatch(/raise exception 'cleanup left % dangling rows/);
    expect(sql).toMatch(/raise exception 'cleanup left % rows in/);
    expect(sql.trim().endsWith("commit;")).toBe(true);
  });

  // Tables keyed only by account: the org sweep never reaches them.
  it.each([
    "public.first_steps_dismissals",
    "private.mail_outbox",
    "private.mail_preferences",
  ])(
    "removes the disposable users' rows of %s before the ownership check",
    (table) => {
      const sql = cleanupSql(org, [user]);
      const rows = sql.indexOf(`delete from ${table} where user_id=any(`);
      expect(rows).toBeGreaterThan(-1);
      expect(rows).toBeLessThan(sql.indexOf("do $owners$"));
    },
  );

  it("refuses cascades into other orgs before deleting auth users", () => {
    const sql = cleanupSql(org, [user]);
    const guard = sql.indexOf("$owners$");
    expect(guard).toBeGreaterThan(
      sql.indexOf("session_replication_role=origin"),
    );
    expect(guard).toBeLessThan(sql.indexOf("delete from auth.users"));
    expect(sql).toMatch(/confdeltype in\('c','n'\)/);
    expect(sql).toMatch(
      /disposable users still own % rows in % outside the fixture/,
    );
  });

  it("keeps the shared admin and accepts per-test accounts", () => {
    expect(disposableUserEmail.test("e2e-admin@cronounidos.invalid")).toBe(
      false,
    );
    for (const email of [
      "e2e-member-swap-desktop-auth-1@cronounidos.invalid",
      "e2e-reader-abc@cronounidos.invalid",
      "e2e-operator-abc@cronounidos.invalid",
      "e2e-editor-abc@cronounidos.invalid",
    ])
      expect(disposableUserEmail.test(email)).toBe(true);
    expect(disposableUserEmail.test("reg-1-admin@cronounidos.invalid")).toBe(
      false,
    );
  });

  it("deletes every private table keyed only by meeting_id (V2 added heartbeat and substitute)", () => {
    const sql = cleanupSql("11111111-1111-4111-8111-111111111111", []);
    const migrations = readdirSync("supabase/migrations")
      .sort()
      .map((f) => readFileSync(`supabase/migrations/${f}`, "utf8"))
      .join("\n");
    const keyed = [
      ...migrations.matchAll(
        /create table (?:if not exists )?private\.(\w+)\s*\(([\s\S]{0,500})/g,
      ),
    ]
      .filter(([, , body]) => /meeting_id/.test(body) && !/org_id/.test(body))
      .map(([, table]) => table);
    expect(keyed.length).toBeGreaterThan(0);
    for (const table of keyed)
      expect(sql, table).toContain(
        `delete from private.${table} where meeting_id`,
      );
  });
});
