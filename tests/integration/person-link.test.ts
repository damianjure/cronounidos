import { afterAll, beforeAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

let db: PGlite;
const id = (n: number) =>
  `94000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  otherOrg = id(101),
  team = id(200),
  admin = id(1);
const person = (n: number) => id(500 + n);

async function as<T>(n: number | null, sql: string, args: unknown[] = []) {
  await db.exec(
    `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
  );
  try {
    return (await db.query<T>(sql, args)).rows;
  } finally {
    await db.exec("reset role");
  }
}
type Suggestion = {
  orgId: string;
  personId: string;
  name: string;
  source: string;
} | null;
const suggestion = async (n: number | null) =>
  (await as<{ r: Suggestion }>(n, "select public.my_person_suggestion() r"))[0]
    .r;
const accept = (n: number | null) =>
  as(n, "select public.accept_my_person_suggestion() r");
const claim = async (n: number) =>
  (
    await as<{ r: { approved: boolean; reason?: string; linked?: boolean } }>(
      n,
      "select public.claim_my_invitation() r",
    )
  )[0].r;
const linked = async (n: number) =>
  (
    await db.query<{ person_id: string | null }>(
      "select person_id::text from public.profiles where user_id=$1",
      [id(n)],
    )
  ).rows[0]?.person_id ?? null;
const access = async (n: number) =>
  (
    await db.query<{ c: number }>(
      `select (select count(*) from public.permission_grants where subject_user_id=$1)
            + (select count(*) from public.area_roles where user_id=$1)
            + (select count(*) from public.special_roles where user_id=$1) c`,
      [id(n)],
    )
  ).rows[0].c;

async function user(
  n: number,
  o: { confirmed?: boolean; member?: string } = {},
) {
  await db.exec(`
    insert into auth.users(id,email,email_confirmed_at) values ('${id(n)}','u${n}@example.invalid',${o.confirmed === false ? "null" : "now()"});
    insert into public.memberships(org_id,user_id,status) values ('${org}','${id(n)}','${o.member ?? "pending"}');`);
}
async function personRow(n: number, contactEmail?: string, orgId = org) {
  await db.exec(
    `insert into public.people(id,org_id,first_name,last_name) values ('${person(n)}','${orgId}','Persona','N${n}');` +
      (contactEmail
        ? `insert into public.person_contacts(org_id,person_id,email) values ('${orgId}','${person(n)}','${contactEmail}');`
        : ""),
  );
}
async function invitation(
  n: number,
  o: { role?: string | null; special?: string; email?: string } = {},
) {
  await db.exec(`
    insert into public.directory_access_requests(org_id,person_id,email,requested_role,special_role,area_levels,status,user_id,created_by,invited_at,expires_at)
    values ('${org}','${person(n)}','${o.email ?? `u${n}@example.invalid`}',${o.role === null ? "null" : `'${o.role ?? "member"}'`},${o.special ? `'${o.special}'` : "null"},'[]'::jsonb,'pending','${id(n)}','${admin}',now(),now()+interval '30 days')`);
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`
    insert into public.organizations(id,name,slug) values ('${org}','Demo','link-demo'),('${otherOrg}','Otra','link-other');
    insert into public.teams(id,org_id,name) values ('${team}','${org}','Música');
    insert into auth.users(id,email,email_confirmed_at) values ('${admin}','admin@example.invalid',now());
    update public.profiles set approved_at=now() where user_id='${admin}';
    insert into public.memberships(org_id,user_id,status) values ('${org}','${admin}','approved');
    insert into public.permission_grants(org_id,subject_user_id,permission) values ('${org}','${admin}','administer');`);
});
afterAll(async () => db.close());

it("an admin invitation links the verified account to its person but still waits for an administrator", async () => {
  await user(10);
  await personRow(10);
  await invitation(10, { role: null, special: "admin" });
  expect(await claim(10)).toMatchObject({
    approved: false,
    reason: "needs_admin",
    linked: true,
  });
  expect(await linked(10)).toBe(person(10));
  expect(await access(10)).toBe(0);
  const req = await db.query<{ status: string }>(
    "select status from public.directory_access_requests where user_id=$1",
    [id(10)],
  );
  expect(req.rows[0].status).toBe("pending");
});
it("an old editor invitation also links without granting anything", async () => {
  await user(11);
  await personRow(11);
  await invitation(11, { role: "editor" });
  expect(await claim(11)).toMatchObject({
    reason: "needs_admin",
    linked: true,
  });
  expect(await linked(11)).toBe(person(11));
  expect(await access(11)).toBe(0);
});
it("an unverified email never links", async () => {
  await user(12, { confirmed: false });
  await personRow(12);
  await invitation(12, { role: null, special: "admin" });
  expect(await claim(12)).toMatchObject({ reason: "unverified" });
  expect(await linked(12)).toBeNull();
});
it("an invitation addressed to another email never links", async () => {
  await user(13);
  await personRow(13);
  await invitation(13, {
    role: null,
    special: "admin",
    email: "other@example.invalid",
  });
  expect((await claim(13)).approved).toBe(false);
  expect(await linked(13)).toBeNull();
});
it("a verified account with a live invitation gets that person as the suggestion", async () => {
  await user(20);
  await personRow(20);
  await invitation(20, { role: "member" });
  expect(await suggestion(20)).toEqual({
    orgId: org,
    personId: person(20),
    name: "Persona N20",
    source: "invitation",
  });
});
it("accepting the suggestion links the person and grants no access", async () => {
  await accept(20);
  expect(await linked(20)).toBe(person(20));
  expect(await access(20)).toBe(0);
  expect(await suggestion(20)).toBeNull();
});
it("an account without invitation is suggested the person whose contact email matches its verified email", async () => {
  await user(30, { member: "approved" });
  await personRow(30, "u30@example.invalid");
  expect(await suggestion(30)).toMatchObject({
    personId: person(30),
    source: "contact_email",
  });
  await accept(30);
  expect(await linked(30)).toBe(person(30));
  expect(await access(30)).toBe(0);
});
it("the contact match ignores case", async () => {
  await user(31, { member: "approved" });
  await personRow(31, "U31@Example.Invalid");
  expect(await suggestion(31)).toMatchObject({ personId: person(31) });
});
it("an unverified email gets no suggestion and cannot accept one", async () => {
  await user(32, { member: "approved", confirmed: false });
  await personRow(32, "u32@example.invalid");
  expect(await suggestion(32)).toBeNull();
  await expect(accept(32)).rejects.toThrow();
  expect(await linked(32)).toBeNull();
});
it("two people with the same contact email are ambiguous: no suggestion", async () => {
  await user(33, { member: "approved" });
  await personRow(33, "u33@example.invalid");
  await personRow(34, "u33@example.invalid");
  expect(await suggestion(33)).toBeNull();
});
it("a person already linked to another account is not suggested", async () => {
  await user(35, { member: "approved" });
  await user(36, { member: "approved" });
  await personRow(35, "u35@example.invalid");
  await db.exec(
    `update public.profiles set org_id='${org}', person_id='${person(35)}' where user_id='${id(36)}'`,
  );
  expect(await suggestion(35)).toBeNull();
});
it("a contact in an organization where the account is not a member is not suggested", async () => {
  await user(37, { member: "approved" });
  await personRow(37, "u37@example.invalid", otherOrg);
  expect(await suggestion(37)).toBeNull();
});
it("an already linked account gets no suggestion", async () => {
  expect(await suggestion(30)).toBeNull();
  await expect(accept(30)).rejects.toThrow();
});
it("anonymous callers cannot use either function", async () => {
  await expect(suggestion(null)).rejects.toThrow();
  await expect(accept(null)).rejects.toThrow();
});
it("the suggestion does not expose the contact email", async () => {
  await user(38, { member: "approved" });
  await personRow(38, "u38@example.invalid");
  const s = await suggestion(38);
  expect(Object.keys(s!).sort()).toEqual([
    "name",
    "orgId",
    "personId",
    "source",
  ]);
});
it("a contact email never takes a person who has a live invitation for another account", async () => {
  await user(40);
  await user(41, { member: "approved" });
  await personRow(40, "u41@example.invalid");
  await invitation(40, { role: "member" });
  expect(await suggestion(41)).toBeNull();
  await expect(accept(41)).rejects.toThrow();
  expect((await claim(40)).approved).toBe(true);
  expect(await linked(40)).toBe(person(40));
});
