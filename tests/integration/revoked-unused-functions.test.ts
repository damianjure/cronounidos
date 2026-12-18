import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Audit 16/12/2026, point 8: functions the app never calls lose their EXECUTE
// for every API role. They are not dropped, so the revoke can be undone.
const revoked = [
  "public.can_manage_church_calendar(uuid)",
  "public.feedback_mention_options(uuid)",
  "public.list_task_suggestions(uuid)",
  "public.series_renumber_preview(uuid,date,time,uuid)",
];
// Neighbours the app does call: they must keep working.
const kept = [
  "public.calendar_subscription_status(uuid)",
  "public.feedback_request_mention_options(uuid)",
  "public.series_summary(uuid)",
  "public.list_area_prep(uuid,uuid)",
];

let db: PGlite;
const can = async (role: string, fn: string) =>
  (
    await db.query<{ ok: boolean }>(
      `select has_function_privilege('${role}','${fn}','execute') ok`,
    )
  ).rows[0].ok;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
}, 120_000);
afterAll(() => db.close());

describe("funciones sin uso: sin EXECUTE para la API", () => {
  it.each(revoked)("%s no la ejecuta ni authenticated ni anon", async (fn) => {
    expect(await can("authenticated", fn)).toBe(false);
    expect(await can("anon", fn)).toBe(false);
  });

  it.each(revoked)(
    "%s sigue existiendo (solo se quitó el permiso)",
    async (fn) => {
      const r = await db.query<{ n: number }>(
        `select count(*)::int n from pg_proc where oid = to_regprocedure('${fn}')`,
      );
      expect(r.rows[0].n).toBe(1);
    },
  );

  it.each(kept)(
    "%s, vecina que sí se usa, la sigue ejecutando authenticated",
    async (fn) => {
      expect(await can("authenticated", fn)).toBe(true);
    },
  );

  it("authenticated recibe «permission denied» al llamarla", async () => {
    await db.exec("set role authenticated");
    try {
      await expect(
        db.query(
          "select public.can_manage_church_calendar('00000000-0000-4000-8000-000000000001')",
        ),
      ).rejects.toThrow(/permission denied/);
    } finally {
      await db.exec("reset role");
    }
  });
});
