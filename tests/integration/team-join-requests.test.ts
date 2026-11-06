import { afterAll, beforeAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

let db: PGlite;
const id = (n: number) =>
  `93000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  music = id(200),
  media = id(201),
  admin = id(1),
  leadMusic = id(2),
  invitee = id(10),
  inviteePerson = id(510);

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
const submit = (n: number | null, teams: string[]) =>
  as<{ r: number }>(
    n,
    "select public.submit_my_team_requests($1,$2::uuid[]) r",
    [org, teams],
  );
const rows = (n: number | null) =>
  as<{ team_id: string; status: string }>(
    n,
    "select team_id::text, status from public.team_join_requests order by team_id",
  );
const resolve = (n: number | null, req: string, ok: boolean) =>
  as(n, "select public.resolve_team_request($1,$2)", [req, ok]);
const requestId = async (team: string) =>
  (
    await db.query<{ id: string }>(
      "select id::text from public.team_join_requests where user_id=$1 and team_id=$2",
      [invitee, team],
    )
  ).rows[0]?.id;
const inTeam = async (team: string) =>
  (
    await db.query(
      "select 1 from public.team_memberships where team_id=$1 and person_id=$2",
      [team, inviteePerson],
    )
  ).rows.length === 1;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`
    insert into public.organizations(id,name,slug) values ('${org}','Demo','tjr-demo');
    insert into public.teams(id,org_id,name) values ('${music}','${org}','Música'),('${media}','${org}','Media');
    insert into auth.users(id,email,email_confirmed_at) values
      ('${admin}','admin@example.invalid',now()),('${leadMusic}','lead@example.invalid',now()),('${invitee}','p10@example.invalid',now());
    update public.profiles set approved_at=now() where user_id in ('${admin}','${leadMusic}');
    insert into public.memberships(org_id,user_id,status) values ('${org}','${admin}','approved'),('${org}','${leadMusic}','approved'),('${org}','${invitee}','pending');
    insert into public.permission_grants(org_id,subject_user_id,permission) values ('${org}','${admin}','administer');
    insert into public.area_roles(org_id,user_id,team_id,level,granted_by) values ('${org}','${leadMusic}','${music}','responsible','${admin}');
    insert into public.people(id,org_id,first_name,last_name) values ('${inviteePerson}','${org}','Persona','Invitada');
    insert into public.directory_access_requests(org_id,person_id,email,requested_role,area_levels,status,user_id,created_by,invited_at,expires_at)
      values ('${org}','${inviteePerson}','p10@example.invalid',null,'[]'::jsonb,'pending','${invitee}','${admin}',now(),now()+interval '30 days');`);
});
afterAll(async () => db.close());

it("an invited person's team choice is a pending request that grants nothing", async () => {
  expect((await submit(10, [music, media]))[0].r).toBe(2);
  expect((await rows(10)).map((r) => r.status)).toEqual(["pending", "pending"]);
  expect(await inTeam(music)).toBe(false);
  expect(await inTeam(media)).toBe(false);
});
it("does not expose pending requester names through the general directory RLS", async () => {
  const visible = await as<{ first_name: string | null }>(
    2,
    "select p.first_name from public.team_join_requests r left join public.people p on p.id=r.person_id and p.org_id=r.org_id where r.team_id=$1 and r.status='pending'",
    [music],
  );
  expect(visible).toEqual([]);
});
it("sending again replaces the pending set instead of duplicating it", async () => {
  await submit(10, [music]);
  const all = await rows(10);
  expect(all.find((r) => r.team_id === music)?.status).toBe("pending");
  expect(all.find((r) => r.team_id === media)?.status).toBe("cancelled");
});
it("a responsable cannot bypass the minimal inbox by selecting the table directly", async () => {
  await submit(10, [music, media]);
  expect(await rows(2)).toEqual([]);
});
it("a responsable sees and resolves only their own team's requests through the guarded function", async () => {
  await submit(10, [music, media]);
  expect(await rows(2)).toEqual([]);
  expect(
    (
      await as<{ id: string }>(
        2,
        "select id::text from public.list_team_join_requests($1,null)",
        [org],
      )
    ).map((r) => r.id),
  ).toEqual([await requestId(music)]);
  await expect(resolve(2, (await requestId(media))!, true)).rejects.toThrow();
  expect(await inTeam(media)).toBe(false);
  await resolve(2, (await requestId(music))!, true);
  expect(await inTeam(music)).toBe(true);
});
it("an administrator sees every request and can reject one without adding the person", async () => {
  expect((await rows(1)).length).toBeGreaterThanOrEqual(2);
  await resolve(1, (await requestId(media))!, false);
  expect(await inTeam(media)).toBe(false);
  expect((await rows(1)).find((r) => r.team_id === media)?.status).toBe(
    "rejected",
  );
});
it("a decided request cannot be decided again", async () => {
  await expect(resolve(1, (await requestId(media))!, true)).rejects.toThrow();
  expect(await inTeam(media)).toBe(false);
});
it("a person only sees their own requests and others cannot submit for them", async () => {
  expect(
    (await rows(10)).every((r) => [music, media].includes(r.team_id)),
  ).toBe(true);
  expect(await rows(null).catch(() => [])).toEqual([]);
  await expect(submit(null, [music])).rejects.toThrow();
});
it("nobody can write the table directly", async () => {
  await expect(
    as(10, "update public.team_join_requests set status='approved'"),
  ).rejects.toThrow();
  await expect(
    as(
      10,
      "insert into public.team_join_requests(org_id,team_id,person_id,user_id) values ($1,$2,$3,$4)",
      [org, media, inviteePerson, invitee],
    ),
  ).rejects.toThrow();
});
it("a person with no invitation cannot request teams", async () => {
  await expect(submit(2, [media])).rejects.toThrow();
});
it("a rejected team is not counted as sent and stays rejected", async () => {
  await resolve(2, (await requestId(music))!, false).catch(() => undefined);
  const media_ = (await requestId(media))!;
  expect(media_).toBeDefined();
  const sent = await submit(10, [media]);
  expect(sent[0].r).toBe(0);
  expect((await rows(10)).find((r) => r.team_id === media)?.status).toBe(
    "rejected",
  );
});
it("a suspended account cannot request teams", async () => {
  await db.exec(
    `update public.memberships set status='suspended' where user_id='${invitee}'`,
  );
  await expect(submit(10, [music])).rejects.toThrow();
});

it("indexes request foreign keys and evaluates auth.uid once in its RLS policy", async () => {
  const indexes = await db.query<{ indexname: string }>(
    "select indexname from pg_indexes where schemaname='public' and tablename='team_join_requests'",
  );
  const indexNames = indexes.rows.map((row) => row.indexname);
  expect(indexNames).toEqual(
    expect.arrayContaining([
      "team_join_requests_decided_by_idx",
      "team_join_requests_org_person_idx",
      "team_join_requests_org_team_idx",
      "team_join_requests_user_idx",
    ]),
  );
  const policies = await db.query<{ qual: string }>(
    "select pg_get_expr(polqual, polrelid) as qual from pg_policy where polrelid='public.team_join_requests'::regclass and polname='read_rows'",
  );
  expect(policies.rows[0]?.qual.toLowerCase()).toContain("select auth.uid");
});
