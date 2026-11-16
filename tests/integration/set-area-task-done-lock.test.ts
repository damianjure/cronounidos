import { afterAll, beforeAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";

// A task cancelled in parallel must not be markable as done: the function locks
// the task row before it checks the status.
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
it("set_area_task_done bloquea la fila antes de mirar el estado y sigue sin dar acceso a anon", async () => {
  const { rows } = await db.query<{ def: string; anon: boolean }>(
    `select pg_get_functiondef('public.set_area_task_done(uuid,boolean)'::regprocedure) def,
            has_function_privilege('anon','public.set_area_task_done(uuid,boolean)','execute') anon`,
  );
  expect(rows[0].def).toMatch(
    /from public\.area_tasks where id = p_task for update/,
  );
  expect(rows[0].def).toContain("t.status <> 'active'");
  // Lock order: meeting first (open_meeting), then the task row; the same as
  // cancel_area_task / reactivate_area_task, so the three cannot deadlock.
  expect(rows[0].def.indexOf("private.open_meeting(mid)")).toBeGreaterThan(-1);
  expect(rows[0].def.indexOf("private.open_meeting(mid)")).toBeLessThan(
    rows[0].def.indexOf("for update"),
  );
  expect(rows[0].anon).toBe(false);
});
