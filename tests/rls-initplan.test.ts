import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const migration = readFileSync(
  "supabase/migrations/20261102231842_rls_auth_uid_initplan.sql",
  "utf8",
);

it("rewrites the 17 policies flagged by the Supabase auth_rls_initplan advisor", () => {
  expect(migration.match(/^alter policy /gm)).toHaveLength(17);
});
it("leaves no bare auth.uid() and adds no destructive statement", () => {
  expect(migration.replaceAll("(select auth.uid())", "")).not.toContain(
    "auth.uid()",
  );
  expect(migration).not.toMatch(/\b(drop|create|disable|grant|revoke)\b/i);
  expect(migration).not.toMatch(/using \(?true\)?/i);
});
