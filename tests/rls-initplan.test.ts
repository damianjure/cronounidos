import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const migration = readFileSync(
  "supabase/migrations/20261103100000_rls_auth_uid_initplan.sql",
  "utf8",
);

it("rewrites the 17 flagged policies", () => {
  expect(migration.match(/^alter policy /gm)).toHaveLength(17);
});
it("only wraps auth.uid(): no bare call remains and nothing else is altered", () => {
  expect(migration.replaceAll("(select auth.uid())", "")).not.toContain("auth.uid()");
  expect(migration).not.toMatch(/\b(drop|create|disable|grant|revoke)\b/i);
  expect(migration).not.toMatch(/using \(?true\)?/i);
});
