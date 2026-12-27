import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

let db: PGlite;
const migration = "supabase/migrations/20270218132100_mantener_activa.sql";
const worker = "/api/internal/feedback-email";

beforeAll(async () => {
  db = new PGlite();
  // Minimal network/Vault doubles: no actual HTTP, keys, or hosted data.
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema private; create schema vault; create schema net;
    grant usage on schema private to anon,authenticated,service_role;
    create table vault.decrypted_secrets(name text primary key,decrypted_secret text);
    create table net.calls(id bigserial primary key,url text,params jsonb,headers jsonb);
    create function net.http_get(url text,params jsonb default '{}',headers jsonb default '{}',timeout_milliseconds integer default 1000)
    returns bigint language plpgsql as $$declare result bigint;begin
      insert into net.calls(url,params,headers) values(url,params,headers) returning id into result;return result;end$$;
  `);
  await db.exec(readFileSync(migration, "utf8"));
});
afterAll(async () => {
  await db.close();
});
beforeEach(async () => {
  await db.exec(`truncate vault.decrypted_secrets,net.calls;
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
async function visit() {
  return (
    await db.query<{ id: number | null }>("select private.keep_app_awake() id")
  ).rows[0].id;
}
async function calls() {
  return (
    await db.query<{ url: string; params: object; headers: object }>(
      "select url,params,headers from net.calls",
    )
  ).rows;
}

it.each([
  ["https://unidos.digital/crono", "https://unidos.digital/crono/"],
  ["https://preview.example.com", "https://preview.example.com/"],
])("visits the public front page of %s and sends no key", async (app, page) => {
  await target(app + worker);
  expect(await visit()).not.toBeNull();
  // Exact call: the worker secret and the bypass must never travel here.
  expect(await calls()).toEqual([{ url: page, params: {}, headers: {} }]);
});

it("visits nothing when the address is not set up", async () => {
  expect(await visit()).toBeNull();
  expect(await calls()).toEqual([]);
});

it.each([
  `http://unidos.digital/crono${worker}`,
  `https://user:password@unidos.digital/crono${worker}`,
  `https://unidos.digital:443/crono${worker}`,
  `https://unidos.digital/other${worker}`,
  `https://unidos.digital/crono${worker}?token=not-allowed`,
  `https://unidos.digital/crono${worker}\r\nX-Test: yes`,
])("refuses an address it does not know: %s", async (url) => {
  await target(url);
  await expect(visit()).rejects.toThrow("Invalid app address");
  expect(await calls()).toEqual([]);
});

it.each(["anon", "authenticated", "service_role"])(
  "%s cannot ask for a visit",
  async (role) => {
    await target(`https://unidos.digital/crono${worker}`);
    await db.exec(`set role ${role}`);
    try {
      await expect(visit()).rejects.toThrow("permission denied for function");
    } finally {
      await db.exec("reset role");
    }
    expect(await calls()).toEqual([]);
  },
);
