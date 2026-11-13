import { afterAll, beforeAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

// An approved account without a directory person gets one automatically, so
// nobody is left unable to be assigned or to answer availability (12/11/2026).
let db: PGlite;
const id = (n: number) =>
  `95000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  otherOrg = id(101);

async function as<T>(n: number, sql: string) {
  await db.exec(
    `set role authenticated;select set_config('request.jwt.claim.sub','${id(n)}',false)`,
  );
  try {
    return (await db.query<T>(sql)).rows;
  } finally {
    await db.exec("reset role");
  }
}
type Result = { linked: boolean; reason?: string; personId?: string };
const ensure = async (n: number) =>
  (await as<{ r: Result }>(n, "select public.ensure_my_person() r"))[0].r;
const profile = async (n: number) =>
  (
    await db.query<{ person_id: string | null; org_id: string | null }>(
      "select person_id::text, org_id::text from public.profiles where user_id=$1",
      [id(n)],
    )
  ).rows[0];
const personName = async (personId: string) =>
  (
    await db.query<{ first_name: string; last_name: string }>(
      "select first_name, last_name from public.people where id=$1",
      [personId],
    )
  ).rows[0];
const count = async (sql: string, args: unknown[] = []) =>
  Number((await db.query<{ c: number }>(sql, args)).rows[0].c);
const access = (n: number) =>
  count(
    `select (select count(*) from public.permission_grants where subject_user_id=$1)
          + (select count(*) from public.area_roles where user_id=$1)
          + (select count(*) from public.special_roles where user_id=$1) c`,
    [id(n)],
  );

async function user(
  n: number,
  o: {
    status?: string;
    meta?: Record<string, string>;
    orgs?: string[];
  } = {},
) {
  await db.query(
    "insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values ($1,$2,now(),$3)",
    [id(n), `u${n}@example.invalid`, JSON.stringify(o.meta ?? {})],
  );
  for (const o2 of o.orgs ?? [org])
    await db.query(
      "insert into public.memberships(org_id,user_id,status) values ($1,$2,$3)",
      [o2, id(n), o.status ?? "approved"],
    );
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(
    `insert into public.organizations(id,name,slug) values ('${org}','Demo','ensure-demo'),('${otherOrg}','Otra','ensure-other');`,
  );
});
afterAll(async () => db.close());

it("creates and links a person from the profile name, granting nothing", async () => {
  await user(1, { meta: { given_name: "Ana", family_name: "Gómez" } });
  const before = await access(1);
  const r = await ensure(1);
  expect(r).toMatchObject({ linked: true, reason: "created" });
  const p = await profile(1);
  expect(p.person_id).toBe(r.personId);
  expect(p.org_id).toBe(org);
  expect(await personName(p.person_id!)).toEqual({
    first_name: "Ana",
    last_name: "Gómez",
  });
  expect(await access(1)).toBe(before);
  expect(
    await count(
      "select count(*) c from public.team_memberships where person_id=$1",
      [p.person_id],
    ),
  ).toBe(0);
});

it("is idempotent: a second call keeps the same person", async () => {
  const first = (await profile(1)).person_id;
  const people = await count("select count(*) c from public.people");
  expect(await ensure(1)).toMatchObject({
    linked: true,
    reason: "already_linked",
    personId: first,
  });
  expect(await count("select count(*) c from public.people")).toBe(people);
});

it("falls back to the display name when there is no first/last name", async () => {
  await user(2, { meta: { display_name: "Damián Jure" } });
  const r = await ensure(2);
  expect(r.linked).toBe(true);
  expect(await personName(r.personId!)).toEqual({
    first_name: "Damián",
    last_name: "Jure",
  });
  await user(3, { meta: { display_name: "Mati" } });
  const r3 = await ensure(3);
  expect(r3.linked).toBe(true);
  expect((await personName(r3.personId!)).first_name).toBe("Mati");
});

it("does not create anything for a pending or suspended account", async () => {
  await user(4, { status: "pending", meta: { display_name: "Pen Diente" } });
  await user(5, { status: "suspended", meta: { display_name: "Sus Pendida" } });
  const people = await count("select count(*) c from public.people");
  expect(await ensure(4)).toMatchObject({
    linked: false,
    reason: "not_approved",
  });
  expect(await ensure(5)).toMatchObject({
    linked: false,
    reason: "not_approved",
  });
  expect(await count("select count(*) c from public.people")).toBe(people);
  expect((await profile(4)).person_id).toBeNull();
});

it("does not duplicate a person already in the directory with the same email", async () => {
  await db.exec(
    `insert into public.people(id,org_id,first_name,last_name) values ('${id(506)}','${org}','Existe','Ya');
     insert into public.person_contacts(org_id,person_id,email) values ('${org}','${id(506)}','u6@example.invalid');`,
  );
  await user(6, { meta: { display_name: "Existe Ya" } });
  const people = await count("select count(*) c from public.people");
  expect(await ensure(6)).toMatchObject({
    linked: false,
    reason: "suggestion",
  });
  expect(await count("select count(*) c from public.people")).toBe(people);
  expect((await profile(6)).person_id).toBeNull();
});

it("does not guess between two organizations", async () => {
  await user(7, { orgs: [org, otherOrg], meta: { display_name: "Dos Orgs" } });
  expect(await ensure(7)).toMatchObject({ linked: false, reason: "ambiguous" });
  expect((await profile(7)).person_id).toBeNull();
});

it("asks for the name instead of inventing «Sin nombre» (placeholder profile)", async () => {
  await user(8);
  const people = await count("select count(*) c from public.people");
  expect(await ensure(8)).toMatchObject({
    linked: false,
    reason: "needs_name",
  });
  expect(await count("select count(*) c from public.people")).toBe(people);
  expect((await profile(8)).person_id).toBeNull();
});

it("is not callable without a session", async () => {
  await db.exec("set role anon");
  try {
    await expect(db.query("select public.ensure_my_person()")).rejects.toThrow(
      /permission denied/,
    );
  } finally {
    await db.exec("reset role");
  }
});
