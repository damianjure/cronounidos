import { afterAll, beforeAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";

// DB-6: every policy in `public` wraps auth.uid() in a sub-select (initplan),
// whatever migration last defined it.
let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
}, 120_000);
afterAll(() => db.close());
it("ninguna política de public deja auth.uid() desnudo", async () => {
  const { rows } = await db.query<{ policyname: string; text: string }>(
    `select tablename||'.'||policyname policyname, coalesce(qual,'')||' '||coalesce(with_check,'') text from pg_policies where schemaname='public'`,
  );
  const bare = rows
    .filter((r) =>
      r.text
        .replace(/\(?\s*select auth\.uid\(\)(\s+as\s+uid)?\s*\)?/gi, "")
        .includes("auth.uid()"),
    )
    .map((r) => r.policyname);
  expect(bare).toEqual([]);
});
it("area_tasks.read_rows sigue siendo un select para authenticated", async () => {
  const { rows } = await db.query<{ cmd: string; roles: string }>(
    `select cmd, roles::text from pg_policies where tablename='area_tasks' and policyname='read_rows'`,
  );
  expect(rows).toEqual([{ cmd: "SELECT", roles: "{authenticated}" }]);
});
