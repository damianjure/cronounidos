import { beforeAll, it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
let db: PGlite;
const id = (n: number) =>
  `91000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = "10000000-0000-4000-8000-000000000001",
  ana = id(1),
  beto = id(2);
async function as<T = Record<string, unknown>>(
  user: string | null,
  text: string,
) {
  await db.exec(
    `set role ${user ? "authenticated" : "anon"};select set_config('request.jwt.claim.sub','${user ?? ""}',false)`,
  );
  try {
    return (await db.query<T>(text)).rows;
  } finally {
    await db.exec("reset role");
  }
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const file of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));
  await db.exec(
    `insert into auth.users(id,email) values ('${ana}','a@example.invalid'),('${beto}','b@example.invalid');update public.profiles set approved_at=now() where user_id in ('${ana}','${beto}');insert into public.memberships(org_id,user_id,status) values ('${org}','${ana}','approved'),('${org}','${beto}','approved');`,
  );
});

const mine = (u: string) =>
  as(u, "select user_id from public.first_steps_dismissals");

it("an account can dismiss its own card and read it back", async () => {
  await as(
    ana,
    `insert into public.first_steps_dismissals(user_id) values ('${ana}')`,
  );
  expect((await mine(ana)).map((r) => r.user_id)).toEqual([ana]);
});

it("another account neither sees nor overwrites the mark", async () => {
  expect(await mine(beto)).toEqual([]);
  await expect(
    as(
      beto,
      `insert into public.first_steps_dismissals(user_id) values ('${ana}')`,
    ),
  ).rejects.toThrow();
  await as(beto, `delete from public.first_steps_dismissals`);
  expect((await mine(ana)).length).toBe(1);
});

it("the person can bring the card back by deleting their own mark", async () => {
  await as(ana, `delete from public.first_steps_dismissals`);
  expect(await mine(ana)).toEqual([]);
});

it("anon has no access", async () => {
  await expect(
    as(null, "select * from public.first_steps_dismissals"),
  ).rejects.toThrow();
  await expect(
    as(
      null,
      `insert into public.first_steps_dismissals(user_id) values ('${ana}')`,
    ),
  ).rejects.toThrow();
});

it("dismissing twice is idempotent (the action's upsert path)", async () => {
  const sql = `insert into public.first_steps_dismissals(user_id) values ('${ana}') on conflict (user_id) do nothing`;
  await as(ana, sql);
  await as(ana, sql);
  expect((await mine(ana)).length).toBe(1);
});

it("nobody can update a mark, their own or someone else's", async () => {
  await expect(
    as(ana, `update public.first_steps_dismissals set user_id = '${beto}'`),
  ).rejects.toThrow();
  await expect(
    as(beto, `update public.first_steps_dismissals set dismissed_at = now()`),
  ).rejects.toThrow();
});

it("another account cannot delete a mark by naming it; anon cannot delete", async () => {
  await as(
    beto,
    `delete from public.first_steps_dismissals where user_id = '${ana}'`,
  );
  expect((await mine(ana)).length).toBe(1);
  await expect(
    as(null, "delete from public.first_steps_dismissals"),
  ).rejects.toThrow();
});
