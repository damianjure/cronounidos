import { afterAll, beforeAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

let db: PGlite;
const id = (n: number) =>
  `92000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  team = id(200),
  admin = id(1);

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
const claim = async (n: number | null) =>
  (
    await as<{ r: { approved: boolean; reason?: string } }>(
      n,
      "select public.claim_my_invitation() r",
    )
  )[0].r;
const request = async (n: number) =>
  (
    await db.query<Record<string, string | null>>(
      "select status, approved_via, approved_at is not null as decided from public.directory_access_requests where person_id=$1",
      [id(500 + n)],
    )
  ).rows[0];
const grants = async (n: number) =>
  (
    await db.query<{
      permission: string;
      granted_by: string;
      team_id: string | null;
    }>(
      "select permission::text, granted_by::text, team_id::text from public.permission_grants where subject_user_id=$1 order by permission::text",
      [id(n)],
    )
  ).rows;
const approved = async (n: number) =>
  (
    await db.query<{ status: string; approved_at: string | null }>(
      "select m.status::text, p.approved_at::text from public.memberships m join public.profiles p on p.user_id=m.user_id where m.user_id=$1",
      [id(n)],
    )
  ).rows[0];

// One invited person per scenario: user n, person 500+n, email n@example.invalid.
async function invite(
  n: number,
  over: {
    role?: string | null;
    special?: string;
    levels?: string;
    confirmed?: boolean;
    requestEmail?: string;
    expires?: string;
    status?: string;
    userId?: string | null;
    team?: boolean;
    membership?: string;
  } = {},
) {
  const email = `p${n}@example.invalid`;
  await db.exec(`
    insert into auth.users(id,email,email_confirmed_at) values ('${id(n)}','${email}',${over.confirmed === false ? "null" : "now()"});
    insert into public.people(id,org_id,first_name,last_name) values ('${id(500 + n)}','${org}','Persona','N${n}');
    insert into public.memberships(org_id,user_id,status) values ('${org}','${id(n)}','${over.membership ?? "pending"}');
    insert into public.directory_access_requests(org_id,person_id,email,requested_role,special_role,area_levels,team_id,status,user_id,created_by,invited_at,expires_at)
    values ('${org}','${id(500 + n)}','${over.requestEmail ?? email}',${over.role === null ? "null" : `'${over.role ?? "member"}'`},${over.special ? `'${over.special}'` : "null"},'${over.levels ?? "[]"}'::jsonb,${over.team || over.role === "leader" ? `'${team}'` : "null"},'${over.status ?? "pending"}',${over.userId === null ? "null" : `'${over.userId ?? id(n)}'`},'${admin}',now(),${over.expires ?? "now() + interval '30 days'"});`);
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`
    insert into public.organizations(id,name,slug) values ('${org}','Demo','invite-demo');
    insert into public.teams(id,org_id,name) values ('${team}','${org}','Música');
    insert into auth.users(id,email,email_confirmed_at) values ('${admin}','admin@example.invalid',now());
    update public.profiles set approved_at=now() where user_id='${admin}';
    insert into public.memberships(org_id,user_id,status) values ('${org}','${admin}','approved');
    insert into public.permission_grants(org_id,subject_user_id,permission) values ('${org}','${admin}','administer');`);
});
afterAll(async () => db.close());

it("a verified email that is the invited account is approved and linked, and the team the administrator chose is an offer attributed to them", async () => {
  await invite(10, {
    role: null,
    levels: JSON.stringify([{ team, level: "responsible" }]),
  });
  expect(await claim(10)).toMatchObject({ approved: true });
  expect(await request(10)).toMatchObject({
    status: "approved",
    approved_via: "invitation",
    decided: true,
  });
  expect(await approved(10)).toMatchObject({ status: "approved" });
  // E16: the team is an offer attributed to the inviter, not access.
  const roles = await db.query(
    "select 1 from public.area_roles where user_id=$1",
    [id(10)],
  );
  expect(roles.rows).toEqual([]);
  const offer = await db.query<{
    team_id: string;
    level: string;
    created_by: string;
    status: string;
  }>(
    "select team_id::text, level, created_by::text, status from public.invitation_team_offers where user_id=$1",
    [id(10)],
  );
  expect(offer.rows).toEqual([
    {
      team_id: team,
      level: "responsible",
      created_by: admin,
      status: "pending",
    },
  ]);
  const profile = await db.query<{ person_id: string }>(
    "select person_id::text from public.profiles where user_id=$1",
    [id(10)],
  );
  expect(profile.rows[0].person_id).toBe(id(510));
});
it("a Consulta invitation is approved as Pastor (own access) and no area", async () => {
  await invite(41, { role: null, special: "consulta" });
  expect((await claim(41)).approved).toBe(true);
  const roles = await db.query<{ role: string }>(
    "select 'pastor' as role from public.pastor_access where user_id=$1 union all select role from public.special_roles where user_id=$1",
    [id(41)],
  );
  expect(roles.rows).toEqual([{ role: "pastor" }]);
});
it("an Admin invitation in the new shape enters directly (V2 stage 3, owner decision of 11/11/2026)", async () => {
  await invite(42, { role: null, special: "admin" });
  expect(await claim(42)).toMatchObject({ approved: true });
  expect((await request(42))?.status).toBe("approved");
  expect((await grants(42)).map((x) => x.permission)).toContain("administer");
});
it("an old editor request waits for an administrator to redo the access", async () => {
  await invite(43, { role: "editor" });
  expect(await claim(43)).toMatchObject({
    approved: false,
    reason: "needs_admin",
  });
  expect((await request(43))?.status).toBe("pending");
  expect((await grants(43)).map((x) => x.permission)).toEqual([]);
});
it("a leader invitation keeps the team, and only for that team", async () => {
  await invite(11, { role: "leader" });
  expect((await claim(11)).approved).toBe(true);
  const g = await grants(11);
  expect(g.find((x) => x.permission === "assign")?.team_id).toBe(team);
  expect(g.find((x) => x.permission === "read_agenda")?.team_id).toBeNull();
});
it("a member invitation grants only reading the agenda", async () => {
  await invite(12);
  await claim(12);
  expect((await grants(12)).map((x) => x.permission)).toEqual(["read_agenda"]);
});
it("a second claim does nothing more", async () => {
  expect(await claim(12)).toMatchObject({ approved: false, reason: "none" });
});
it("an unverified email is never approved", async () => {
  await invite(13, { confirmed: false });
  expect(await claim(13)).toMatchObject({
    approved: false,
    reason: "unverified",
  });
  expect(await request(13)).toMatchObject({ status: "pending" });
  expect(await grants(13)).toEqual([]);
});
it("a different email is not approved: it waits for the administrator", async () => {
  await invite(14, { requestEmail: "otra-persona@example.invalid" });
  expect(await claim(14)).toMatchObject({ approved: false, reason: "none" });
  expect((await approved(14)).status).toBe("pending");
});
it("email case does not matter", async () => {
  await invite(15, { requestEmail: "P15@Example.INVALID" });
  expect((await claim(15)).approved).toBe(true);
});
it("an expired invitation is not approved", async () => {
  await invite(16, { expires: "now() - interval '1 minute'" });
  expect(await claim(16)).toMatchObject({ approved: false, reason: "expired" });
  expect((await approved(16)).status).toBe("pending");
});
it("an old invitation for the admin role also enters directly, only if the administrator who made it still is one", async () => {
  await invite(17, { role: "admin" });
  expect(await claim(17)).toMatchObject({ approved: true });
  expect((await grants(17)).map((x) => x.permission)).toContain("administer");
  await invite(44, { role: "admin" });
  await db.exec(
    `delete from public.permission_grants where subject_user_id='${id(1)}' and permission='administer'`,
  );
  expect(await claim(44)).toMatchObject({
    approved: false,
    reason: "inviter_revoked",
  });
  expect(await grants(44)).toEqual([]);
  await db.exec(
    `insert into public.permission_grants(org_id,subject_user_id,permission) values ('${org}','${admin}','administer')`,
  );
});
it("a cancelled invitation is not approved", async () => {
  await invite(18, { status: "cancelled" });
  expect(await claim(18)).toMatchObject({ approved: false, reason: "none" });
});
it("someone else's invitation cannot be claimed, even by the same email in another account", async () => {
  await invite(19, { userId: id(1) });
  expect(await claim(19)).toMatchObject({ approved: false, reason: "none" });
  expect((await approved(19)).status).toBe("pending");
});
it("a suspended member is not re-enabled by an old invitation", async () => {
  await invite(20, { membership: "suspended" });
  expect(await claim(20)).toMatchObject({
    approved: false,
    reason: "no_membership",
  });
  expect((await approved(20)).status).toBe("suspended");
});
it("anon cannot claim, and an account with no invitation gets nothing", async () => {
  await expect(claim(null)).rejects.toThrow();
  await db.exec(
    `insert into auth.users(id,email,email_confirmed_at) values ('${id(30)}','nadie@example.invalid',now())`,
  );
  expect(await claim(30)).toMatchObject({ approved: false, reason: "none" });
});

it("the administrator's own approval still works and is recorded as theirs", async () => {
  await invite(21);
  await as(1, "select public.approve_directory_access($1,$2)", [
    org,
    (
      await db.query<{ id: string }>(
        "select id from public.directory_access_requests where person_id=$1",
        [id(521)],
      )
    ).rows[0].id,
  ]);
  expect(await request(21)).toMatchObject({
    status: "approved",
    approved_via: "admin",
  });
  expect((await grants(21)).every((g) => g.granted_by === admin)).toBe(true);
});
it("an ordinary user cannot approve through the administrator path", async () => {
  await invite(22);
  const reqId = (
    await db.query<{ id: string }>(
      "select id from public.directory_access_requests where person_id=$1",
      [id(522)],
    )
  ).rows[0].id;
  await expect(
    as(22, "select public.approve_directory_access($1,$2)", [org, reqId]),
  ).rejects.toThrow();
  await expect(
    as(22, "select public.approve_member($1,$2,'admin',null)", [org, id(22)]),
  ).rejects.toThrow();
  await expect(
    as(22, "select private.approve_member_core($1,$2,'admin',null,$2)", [
      org,
      id(22),
    ]),
  ).rejects.toThrow();
});
it("only an administrator can cancel or renew, and a cancelled invitation can no longer be approved", async () => {
  await invite(23);
  const reqId = (
    await db.query<{ id: string }>(
      "select id from public.directory_access_requests where person_id=$1",
      [id(523)],
    )
  ).rows[0].id;
  await expect(
    as(23, "select public.cancel_directory_invitation($1,$2)", [org, reqId]),
  ).rejects.toThrow();
  await expect(
    as(23, "select public.renew_directory_invitation($1,$2)", [org, reqId]),
  ).rejects.toThrow();
  const renewed = await as<{ r: boolean }>(
    1,
    "select public.renew_directory_invitation($1,$2) r",
    [org, reqId],
  );
  expect(renewed[0].r).toBe(true);
  await as(1, "select public.cancel_directory_invitation($1,$2)", [org, reqId]);
  expect(await request(23)).toMatchObject({ status: "cancelled" });
  expect(await claim(23)).toMatchObject({ approved: false });
  await expect(
    as(1, "select public.approve_directory_access($1,$2)", [org, reqId]),
  ).rejects.toThrow();
});
it("registering an invitation starts its 30 days", async () => {
  await db.exec(
    `insert into auth.users(id,email,email_confirmed_at) values ('${id(40)}','p40@example.invalid',null);
     insert into public.people(id,org_id,first_name,last_name) values ('${id(540)}','${org}','Persona','N40');
     insert into public.memberships(org_id,user_id,status) values ('${org}','${id(40)}','pending');
     insert into public.directory_access_requests(org_id,person_id,email,requested_role,status,attempt_id,attempted_at,created_by)
     values ('${org}','${id(540)}','p40@example.invalid','member','sending','${id(900)}',now(),'${admin}');`,
  );
  const reqId = (
    await db.query<{ id: string }>(
      "select id from public.directory_access_requests where person_id=$1",
      [id(540)],
    )
  ).rows[0].id;
  await as(1, "select public.finish_directory_invitation($1,$2,$3,$4,true)", [
    org,
    reqId,
    id(900),
    id(40),
  ]);
  const row = (
    await db.query<{ days: number; status: string }>(
      "select round(extract(epoch from expires_at - invited_at)/86400)::int days, status from public.directory_access_requests where id=$1",
      [reqId],
    )
  ).rows[0];
  expect(row).toEqual({ days: 30, status: "pending" });
});
