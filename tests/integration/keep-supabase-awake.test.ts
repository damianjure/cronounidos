import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

let db: PGlite;
const dir = "supabase/migrations";
const file = readdirSync(dir).find((f) =>
  f.endsWith("_despertar_supabase.sql"),
);
const migration = file ? readFileSync(`${dir}/${file}`, "utf8") : "";
const app = "https://abcdefghijklmnopqrst.supabase.co";
const key = "sb_publishable_test-only_123";
const NOW = "2031-06-08 06:45:00+00";

beforeAll(async () => {
  db = new PGlite();
  // Minimal network, Vault and scheduler doubles: no actual HTTP or keys.
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema private; create schema vault; create schema net; create schema cron;
    grant usage on schema private to anon,authenticated,service_role;
    create table vault.decrypted_secrets(name text primary key,decrypted_secret text);
    create table net.calls(id bigserial primary key,url text,params jsonb,headers jsonb);
    create function net.http_get(url text,params jsonb default '{}',headers jsonb default '{}',timeout_milliseconds integer default 1000)
    returns bigint language plpgsql as $$declare result bigint;begin
      insert into net.calls(url,params,headers) values(url,params,headers) returning id into result;return result;end$$;
    create table cron.job_run_details(jobid bigint,runid bigserial primary key,command text,
      status text,start_time timestamptz,end_time timestamptz);
    insert into cron.job_run_details(command,status,start_time,end_time) values
      ('old','succeeded',now()-interval '8 days',now()-interval '8 days'),
      ('recent','failed',now()-interval '6 days',now()-interval '6 days'),
      ('running','running',now(),null),
      ('waiting','starting',null,null);
  `);
  await db.exec(migration);
});
afterAll(async () => {
  await db.close();
});

const history = async () =>
  (
    await db.query<{ command: string }>(
      "select command from cron.job_run_details order by runid",
    )
  ).rows.map((r) => r.command);

// First: it reads what the migration itself left behind.
it("shrinks the run history once, keeps the last week and the run numbers", async () => {
  expect(await history()).toEqual(["recent", "running", "waiting"]);
  const kept = await db.query<{ runid: number; status: string }>(
    "select runid,status from cron.job_run_details order by runid",
  );
  expect(kept.rows).toEqual([
    { runid: 2, status: "failed" },
    { runid: 3, status: "running" },
    { runid: 4, status: "starting" },
  ]);
  const next = await db.query<{ runid: number }>(
    "insert into cron.job_run_details(command) values('next') returning runid",
  );
  expect(next.rows[0].runid).toBe(5);
});

describe("wake-up request", () => {
  beforeEach(async () => {
    await db.exec(`truncate vault.decrypted_secrets,net.calls;
      insert into vault.decrypted_secrets values
        ('crono_unidos_feedback_worker_secret',repeat('s',64)),
        ('crono_unidos_feedback_vercel_bypass','test-only-bypass');`);
  });
  async function setup(url: string | null, publicKey: string | null) {
    for (const [name, value] of [
      ["crono_unidos_supabase_url", url],
      ["crono_unidos_supabase_publishable_key", publicKey],
    ])
      if (value !== null)
        await db.query("insert into vault.decrypted_secrets values($1,$2)", [
          name,
          value,
        ]);
  }
  const wake = async () =>
    (
      await db.query<{ id: number | null }>(
        "select private.keep_supabase_awake() id",
      )
    ).rows[0].id;
  const calls = async () =>
    (await db.query("select url,params,headers from net.calls")).rows;

  it("asks for the health check with the public key and nothing else", async () => {
    await setup(app, key);
    expect(await wake()).not.toBeNull();
    // Exact call: the worker secret and the bypass must never travel here.
    expect(await calls()).toEqual([
      { url: `${app}/auth/v1/health`, params: {}, headers: { apikey: key } },
    ]);
  });

  it.each([
    [null, null],
    [app, null],
    [null, key],
  ])("asks for nothing until both are set up (%s, %s)", async (url, k) => {
    await setup(url, k);
    expect(await wake()).toBeNull();
    expect(await calls()).toEqual([]);
  });

  it.each([
    "http://abcdefghijklmnopqrst.supabase.co",
    "https://user:pass@abcdefghijklmnopqrst.supabase.co",
    "https://abcdefghijklmnopqrst.supabase.co.example.com",
    "https://abcdefghijklmnopqrst.supabase.co/rest/v1",
    "https://example.com",
    `${app}\r\nX-Test: yes`,
  ])("refuses an address it does not know: %s", async (url) => {
    await setup(url, key);
    await expect(wake()).rejects.toThrow("Invalid Supabase address");
    expect(await calls()).toEqual([]);
  });

  it.each([
    "sb_secret_test-only_123",
    "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.test",
    `${key}\r\nX-Test: yes`,
  ])("never sends a key that is not the public one", async (k) => {
    await setup(app, k);
    // The message must not repeat the key: it stays in the run history.
    await expect(wake()).rejects.toThrow(/^Invalid Supabase public key$/);
    expect(await calls()).toEqual([]);
  });

  it.each(["anon", "authenticated", "service_role"])(
    "%s cannot ask for it",
    async (role) => {
      await setup(app, key);
      await db.exec(`set role ${role}`);
      try {
        await expect(wake()).rejects.toThrow("permission denied for function");
      } finally {
        await db.exec("reset role");
      }
      expect(await calls()).toEqual([]);
    },
  );
});

describe("daily clean-up of the run history", () => {
  beforeEach(async () => {
    await db.exec(`truncate cron.job_run_details`);
    const row = (command: string, start: string | null, end: string | null) =>
      db.query(
        "insert into cron.job_run_details(command,status,start_time,end_time) values($1,'x',$2,$3)",
        [command, start, end],
      );
    await row("past", "2031-06-01 06:44:00+00", "2031-06-01 06:44:59+00");
    await row("limit", "2031-06-01 06:44:00+00", "2031-06-01 06:45:00+00");
    await row("stuck", "2031-05-01 00:00:00+00", null);
    await row("waiting", null, null);
    await row("today", "2031-06-08 06:44:00+00", "2031-06-08 06:44:01+00");
  });
  const purge = () =>
    db.query<{ n: number }>("select private.purge_cron_history($1) n", [NOW]);

  it("removes only what is over seven days old, and can run again", async () => {
    expect((await purge()).rows[0].n).toBe(2);
    expect(await history()).toEqual(["limit", "waiting", "today"]);
    expect((await purge()).rows[0].n).toBe(0);
  });

  it.each(["anon", "authenticated", "service_role"])(
    "%s cannot run it",
    async (role) => {
      await db.exec(`set role ${role}`);
      try {
        await expect(purge()).rejects.toThrow("permission denied for function");
      } finally {
        await db.exec("reset role");
      }
      expect(await history()).toHaveLength(5);
    },
  );

  it("does nothing where the scheduler is not installed", async () => {
    await db.exec("alter schema cron rename to cron_off");
    try {
      expect((await purge()).rows[0].n).toBe(0);
    } finally {
      await db.exec("alter schema cron_off rename to cron");
    }
  });
});
