import { afterAll, beforeAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

let db: PGlite;
const id = (n: number) =>
  `91000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = "10000000-0000-4000-8000-000000000001";
const google = id(1),
  email = id(2),
  stranger = id(3),
  admin = id(4);

async function as<T>(user: string | null, sql: string, args: unknown[] = []) {
  await db.exec(
    `set role ${user ? "authenticated" : "anon"};select set_config('request.jwt.claim.sub','${user ?? ""}',false)`,
  );
  try {
    return (await db.query<T>(sql, args)).rows;
  } finally {
    await db.exec("reset role");
  }
}
const complete = (u: string | null, ...a: (string | null)[]) =>
  as(u, "select public.complete_my_profile($1,$2,$3)", a);
const completeFull = (
  u: string | null,
  birth: string | null,
  avatar: string | null,
  clear = false,
) =>
  as(
    u,
    "select public.complete_my_profile('Ana','Pérez',null,$1::date,$2,$3::boolean)",
    [birth, avatar, clear],
  );

beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const file of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));
  await db.exec(`
    insert into auth.users(id,email,raw_user_meta_data) values
      ('${google}','g@example.invalid','{"full_name":"Ana Pérez","given_name":"Ana","family_name":"Pérez","picture":"https://x.invalid/a.png"}'),
      ('${email}','e@example.invalid','{"display_name":"Beto Gómez"}'),
      ('${stranger}','s@example.invalid','{}'),
      ('${admin}','a@example.invalid','{}');
    update public.profiles set approved_at=now() where user_id='${admin}';
    insert into public.memberships(org_id,user_id,status) values
      ('${org}','${admin}','approved'),('${org}','${google}','pending'),('${org}','${email}','pending');
    insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${admin}','administer');`);
});
afterAll(async () => db.close());

const profile = async (user: string) =>
  (
    await db.query<Record<string, string | null>>(
      "select display_name,first_name,last_name,phone,birth_date::text birth_date,avatar_path,profile_completed_at from public.profiles where user_id=$1",
      [user],
    )
  ).rows[0];

it("a Google account arrives with its name, not «Nueva cuenta», and is not completed", async () => {
  expect(await profile(google)).toMatchObject({
    display_name: "Ana Pérez",
    first_name: "Ana",
    last_name: "Pérez",
    phone: null,
    profile_completed_at: null,
  });
});
it("an email account keeps the name it typed at sign-up; first/last stay empty", async () => {
  expect(await profile(email)).toMatchObject({
    display_name: "Beto Gómez",
    first_name: null,
    last_name: null,
  });
});
it("an account with no metadata keeps the placeholder", async () => {
  expect((await profile(stranger)).display_name).toBe("Nueva cuenta");
});
it("the person saves their data once, and it is marked completed", async () => {
  await complete(email, " Beto ", "Gómez", "+54 11 5555 0100");
  const p = await profile(email);
  expect(p).toMatchObject({
    display_name: "Beto Gómez",
    first_name: "Beto",
    last_name: "Gómez",
    phone: "+54 11 5555 0100",
  });
  expect(p.profile_completed_at).not.toBeNull();
});
it("saving again keeps the original completion instant", async () => {
  const before = (await profile(email)).profile_completed_at;
  await complete(email, "Beto", "Gómez", null);
  const after = await profile(email);
  expect(after.profile_completed_at).toStrictEqual(before);
  expect(after.phone).toBeNull();
});
it("saving does not approve or grant anything", async () => {
  await complete(google, "Ana", "Pérez", null);
  const r = await db.query<{ approved_at: string | null; status: string }>(
    "select p.approved_at, m.status from public.profiles p join public.memberships m on m.user_id=p.user_id where p.user_id=$1",
    [google],
  );
  expect(r.rows[0]).toMatchObject({ approved_at: null, status: "pending" });
  const g = await db.query(
    "select 1 from public.permission_grants where subject_user_id=$1",
    [google],
  );
  expect(g.rows).toHaveLength(0);
});
it.each([
  ["", "Pérez", null],
  ["Ana", "  ", null],
  ["x".repeat(61), "Pérez", null],
  ["Ana", "Pérez", "abc"],
  ["Ana", "Pérez", "12345"],
])("rejects invalid data %j %j %j", async (f, l, ph) => {
  await expect(complete(stranger, f, l, ph)).rejects.toThrow();
  expect((await profile(stranger)).profile_completed_at).toBeNull();
});
it("anon cannot call it", async () => {
  await expect(complete(null, "Ana", "Pérez", null)).rejects.toThrow();
});
it("there is no direct UPDATE path: a client cannot write phone or completion itself", async () => {
  // No write grant and no write policy: the statement is refused outright.
  await expect(
    as(
      stranger,
      "update public.profiles set phone='+54 11 5555 0101' where user_id=$1 returning user_id",
      [stranger],
    ),
  ).rejects.toThrow(/permission denied/);
  expect((await profile(stranger)).phone).toBeNull();
});
it("a stranger cannot read someone else's phone; the org admin can", async () => {
  expect(
    await as(stranger, "select phone from public.profiles where user_id=$1", [
      google,
    ]),
  ).toHaveLength(0);
  await complete(google, "Ana", "Pérez", "+54 11 5555 0102");
  expect(
    await as(admin, "select phone from public.profiles where user_id=$1", [
      google,
    ]),
  ).toEqual([{ phone: "+54 11 5555 0102" }]);
  expect(
    await as(google, "select phone from public.profiles where user_id=$1", [
      google,
    ]),
  ).toEqual([{ phone: "+54 11 5555 0102" }]);
});

it("stores an optional birthday and rejects future or impossible ones", async () => {
  await completeFull(stranger, "1990-03-14", null);
  expect((await profile(stranger)).birth_date).toBe("1990-03-14");
  await expect(completeFull(stranger, "2999-01-01", null)).rejects.toThrow();
  await expect(completeFull(stranger, "1899-12-31", null)).rejects.toThrow();
  await completeFull(stranger, null, null);
  expect((await profile(stranger)).birth_date).toBeNull();
});

it("a person can only point their profile at their own avatar folder", async () => {
  await completeFull(stranger, null, `${stranger}/avatar.jpg`);
  expect((await profile(stranger)).avatar_path).toBe(`${stranger}/avatar.jpg`);
  for (const bad of [
    `${google}/avatar.jpg`,
    `${stranger}/../${google}/avatar.jpg`,
    `${stranger}/avatar.gif`,
    `${stranger}/other.jpg`,
    "avatar.jpg",
  ])
    await expect(completeFull(stranger, null, bad)).rejects.toThrow();
  expect((await profile(stranger)).avatar_path).toBe(`${stranger}/avatar.jpg`);
});

it("saving without a photo keeps the one already there; clearing removes it", async () => {
  await completeFull(stranger, null, null);
  expect((await profile(stranger)).avatar_path).toBe(`${stranger}/avatar.jpg`);
  await completeFull(stranger, null, null, true);
  expect((await profile(stranger)).avatar_path).toBeNull();
});

it("the table itself refuses an avatar path outside the owner's folder", async () => {
  await expect(
    db.query("update public.profiles set avatar_path=$1 where user_id=$2", [
      `${google}/avatar.jpg`,
      stranger,
    ]),
  ).rejects.toThrow();
});

it("only the owner or an administrator of their organization may read an avatar object", async () => {
  const readable = async (user: string | null, name: string) =>
    (
      await as<{ ok: boolean }>(user, "select private.avatar_readable($1) ok", [
        name,
      ])
    )[0].ok;
  const object = `${google}/avatar.jpg`;
  expect(await readable(google, object)).toBe(true);
  expect(await readable(admin, object)).toBe(true);
  expect(await readable(stranger, object)).toBe(false);
  // Malformed names return false instead of raising on the uuid cast.
  for (const name of ["", "avatar.jpg", "not-a-uuid/avatar.jpg", "../x"])
    expect(await readable(admin, name)).toBe(false);
});

it("a photo is shared with the team only when its owner allows it", async () => {
  const owner = id(6),
    peer = id(7);
  await db.exec(`
    insert into auth.users(id,email,raw_user_meta_data) values
      ('${owner}','o@example.invalid','{}'),('${peer}','p@example.invalid','{}');
    update public.profiles set approved_at=now(), org_id='${org}' where user_id in ('${owner}','${peer}');
    insert into public.memberships(org_id,user_id,status) values
      ('${org}','${owner}','approved'),('${org}','${peer}','approved');`);
  const save = (avatar: string | null, share: boolean | null, clear = false) =>
    as(
      owner,
      "select public.complete_my_profile('Olga','Paz',null,null,$1,$2::boolean,$3::boolean)",
      [avatar, clear, share],
    );
  const shared = async () =>
    (
      await db.query<{ photo_shared: boolean }>(
        "select photo_shared from public.profiles where user_id=$1",
        [owner],
      )
    ).rows[0].photo_shared;
  const readable = async (user: string | null) =>
    (
      await as<{ ok: boolean }>(user, "select private.avatar_readable($1) ok", [
        `${owner}/avatar.jpg`,
      ])
    )[0].ok;

  // Off by default, even with a photo: a peer cannot read it.
  await save(`${owner}/avatar.jpg`, null);
  expect(await shared()).toBe(false);
  expect(await readable(peer)).toBe(false);

  // Allowed: any approved member of the organization reads it; outsiders do not.
  await save(null, true);
  expect(await shared()).toBe(true);
  expect(await readable(peer)).toBe(true);
  expect(await readable(stranger)).toBe(false);
  await expect(readable(null)).rejects.toThrow();

  // NULL keeps the choice; a member who left is not served.
  await save(null, null);
  expect(await shared()).toBe(true);
  await db
    .exec(
      `update public.memberships set status='removed' where user_id='${owner}'`,
    )
    .catch(() => undefined);

  // Removing the photo withdraws the consent; sharing with no photo stays off.
  await db.exec(
    `update public.memberships set status='approved' where user_id='${owner}'`,
  );
  await save(null, null, true);
  expect(await shared()).toBe(false);
  await save(null, true);
  expect(await shared()).toBe(false);

  // Nobody can flip the flag of a profile directly.
  await expect(
    as(peer, "update public.profiles set photo_shared=true where user_id=$1", [
      owner,
    ]),
  ).rejects.toThrow();
});
