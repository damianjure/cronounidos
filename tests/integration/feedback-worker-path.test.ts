import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

let db: PGlite;
const original =
  "supabase/migrations/20261016211147_sprint5_feedback_email_scheduler.sql";
const repair = "supabase/migrations/20261019051614_feedback_worker_subpath.sql";
const root = "https://preview.example.com/api/internal/feedback-email";
const production = "https://unidos.digital/crono/api/internal/feedback-email";

beforeAll(async () => {
  db = new PGlite();
  // Minimal network/Vault doubles: no actual HTTP, keys, or hosted data.
  await db.exec(`
    create role anon; create role authenticated;
    create schema private; create schema auth; create schema vault; create schema net;
    create table vault.decrypted_secrets(name text primary key,decrypted_secret text);
    create table net.calls(id bigserial primary key,url text,headers jsonb);
    create function net.http_post(url text,body jsonb default '{}',params jsonb default '{}',headers jsonb default '{}',timeout_milliseconds integer default 1000)
    returns bigint language plpgsql as $$declare result bigint;begin
      insert into net.calls(url,headers) values(url,headers) returning id into result;return result;end$$;
    create table private.feedback_email_outbox(request_id integer,status text,next_attempt_at timestamptz,lease_until timestamptz);
    create table private.feedback_requests(id integer,org_id integer,user_id integer,submitted_at timestamptz);
    create table public.memberships(org_id integer,user_id integer,status text);
    create table public.profiles(user_id integer,approved_at timestamptz);
    create table auth.users(id integer,email_confirmed_at timestamptz);
    insert into private.feedback_requests values(1,1,1,null);
    insert into public.memberships values(1,1,'approved');
    insert into public.profiles values(1,now());
    insert into auth.users values(1,now());
  `);
  await db.exec(readFileSync(original, "utf8"));
  await db.exec(readFileSync(repair, "utf8"));
});
afterAll(async () => {
  await db.close();
});
beforeEach(async () => {
  await db.exec(`truncate vault.decrypted_secrets,net.calls,private.feedback_email_dispatches,private.feedback_email_outbox;
    insert into private.feedback_email_outbox values(1,'pending',now(),null);
    update public.memberships set status='approved';
    insert into vault.decrypted_secrets values
      ('crono_unidos_feedback_worker_secret',repeat('s',64)),
      ('crono_unidos_feedback_vercel_bypass','test-only-bypass');`);
});
async function target(url: string) {
  await db.query(
    "insert into vault.decrypted_secrets values('crono_unidos_feedback_worker_url',$1)",
    [url],
  );
}
async function kick() {
  return (
    await db.query<{ id: number | null }>(
      "select private.kick_feedback_email_worker() id",
    )
  ).rows[0].id;
}
it.each([root, production])(
  "dispatches only the approved worker path: %s",
  async (url) => {
    await target(url);
    expect(await kick()).not.toBeNull();
    const { rows } = await db.query<{
      url: string;
      headers: Record<string, string>;
    }>("select url,headers from net.calls");
    expect(rows).toHaveLength(1);
    expect(rows[0].url).toBe(url);
    expect(rows[0].headers.Authorization).toBe(`Bearer ${"s".repeat(64)}`);
    expect(rows[0].headers["x-vercel-protection-bypass"]).toBe(
      "test-only-bypass",
    );
    expect(
      (await db.query("select * from private.feedback_email_dispatches")).rows,
    ).toHaveLength(1);
  },
);
it.each([
  "http://unidos.digital/crono/api/internal/feedback-email",
  "https://user:password@unidos.digital/crono/api/internal/feedback-email",
  "https://unidos.digital:443/crono/api/internal/feedback-email",
  "https://unidos.digital/other/api/internal/feedback-email",
  "https://unidos.digital/crono/crono/api/internal/feedback-email",
  `${production}?token=not-allowed`,
  `${production}#fragment`,
  `${production}/`,
  "https://unidos.digital/crono/../api/internal/feedback-email",
  "https://unidos.digital/crono/api/internal/feedback-email\r\nX-Test: yes",
])("rejects unsafe or unapproved target: %s", async (url) => {
  await target(url);
  await expect(kick()).rejects.toThrow("Invalid feedback worker configuration");
  expect((await db.query("select * from net.calls")).rows).toEqual([]);
});
it("does not dispatch without explicit Vault target", async () => {
  expect(await kick()).toBeNull();
  expect((await db.query("select * from net.calls")).rows).toEqual([]);
});
it("does not dispatch jobs for suspended members", async () => {
  await target(production);
  await db.exec("update public.memberships set status='suspended'");
  expect(await kick()).toBeNull();
  expect((await db.query("select * from net.calls")).rows).toEqual([]);
});
it("does not claim a processing job with a live lease", async () => {
  await target(production);
  await db.exec(
    "update private.feedback_email_outbox set status='processing',lease_until=now()+interval '2 minutes'",
  );
  expect(await kick()).toBeNull();
});
