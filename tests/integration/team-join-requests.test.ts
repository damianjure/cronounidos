import { afterAll, beforeAll, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";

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
// Only Administración may say that Programa runs a team.
const runsMedia = (on: boolean) =>
  as(1, "update public.teams set program_managed=$1 where id=$2 returning id", [
    on,
    media,
  ]);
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
  db = await migratedDb(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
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
it("a rejected team can be asked again and waits for a new answer", async () => {
  await resolve(2, (await requestId(music))!, false).catch(() => undefined);
  const media_ = (await requestId(media))!;
  expect(media_).toBeDefined();
  const sent = await submit(10, [media]);
  expect(sent[0].r).toBe(1);
  expect((await rows(10)).find((r) => r.team_id === media)?.status).toBe(
    "pending",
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

// E16 T8: an optional note of up to 500 characters on the request, readable only
// by who requested, the destination team's Responsable and Administración (and
// Responsable de Programa when the team has no Responsable). Approving gives
// Integrante access straight away for an active account.
const prog = id(202),
  other = id(11),
  progLead = id(3),
  requester2 = id(12),
  requester2Person = id(512);
const submitNote = (n: number, teams: string[], note: string | null) =>
  as<{ r: number }>(
    n,
    "select public.submit_my_team_requests($1,$2::uuid[],$3) r",
    [org, teams, note],
  );
const notesFor = (n: number, team: string | null = null) =>
  as<{ id: string; note: string | null }>(
    n,
    "select id::text, note from public.team_join_request_notes($1,$2)",
    [org, team],
  );
const savedNote = async (user: string, team: string) =>
  (
    await db.query<{ note: string | null }>(
      "select note from public.team_join_requests where user_id=$1 and team_id=$2",
      [user, team],
    )
  ).rows[0]?.note;

it("E16: the note is stored trimmed, empty means none, 501 characters fail", async () => {
  await db.exec(`
    insert into public.teams(id,org_id,name,area_key) values ('${prog}','${org}','Programa','program');
    insert into auth.users(id,email,email_confirmed_at) values ('${other}','o11@example.invalid',now()),('${progLead}','pl@example.invalid',now()),('${requester2}','p12@example.invalid',now());
    update public.profiles set approved_at=now() where user_id in ('${other}','${progLead}','${requester2}');
    insert into public.memberships(org_id,user_id,status) values ('${org}','${other}','approved'),('${org}','${progLead}','approved'),('${org}','${requester2}','approved');
    insert into public.area_roles(org_id,user_id,team_id,level,granted_by) values ('${org}','${other}','${music}','collaborator','${admin}'),('${org}','${progLead}','${prog}','responsible','${admin}');
    insert into public.people(id,org_id,first_name,last_name) values ('${requester2Person}','${org}','Otra','Persona'),('${id(513)}','${org}','Tercera','Persona');
    insert into auth.users(id,email,email_confirmed_at) values ('${id(13)}','p13@example.invalid',now());
    insert into public.memberships(org_id,user_id,status) values ('${org}','${id(13)}','pending');
    insert into public.directory_access_requests(org_id,person_id,email,requested_role,area_levels,status,user_id,created_by,invited_at,expires_at)
      values ('${org}','${id(513)}','p13@example.invalid',null,'[]'::jsonb,'pending','${id(13)}','${admin}',now(),now()+interval '30 days');
    insert into public.directory_access_requests(org_id,person_id,email,requested_role,area_levels,status,user_id,created_by,invited_at,expires_at)
      values ('${org}','${requester2Person}','p12@example.invalid',null,'[]'::jsonb,'approved','${requester2}','${admin}',now(),now()+interval '30 days');`);
  await submitNote(12, [music, media], "  Toco la guitarra  ");
  expect(await savedNote(requester2, music)).toBe("Toco la guitarra");
  await submitNote(12, [music], "   ");
  expect(await savedNote(requester2, music)).toBeNull();
  await expect(submitNote(12, [music], "x".repeat(501))).rejects.toThrow();
  await submitNote(12, [music, media], "x".repeat(500));
  expect((await savedNote(requester2, media))?.length).toBe(500);
});
it("E16: only the requester, the destination Responsable, Administración and (no Responsable) Programa read the note", async () => {
  await submitNote(12, [music, media], "Quiero sumarme");
  // the requester reads their own row
  expect((await rows(12)).length).toBeGreaterThan(0);
  const mine = await as<{ note: string | null }>(
    12,
    "select note from public.team_join_requests where team_id=$1",
    [music],
  );
  expect(mine[0].note).toBe("Quiero sumarme");
  // Responsable of music: only music
  expect((await notesFor(2)).map((r) => r.note)).toEqual(["Quiero sumarme"]);
  // another Integrante of music: nothing, neither through the function nor the table
  expect(await notesFor(11)).toEqual([]);
  expect(await as(11, "select note from public.team_join_requests")).toEqual(
    [],
  );
  // Administración: all
  expect((await notesFor(1)).length).toBe(2);
  // media has no Responsable: Programa reads it only while it runs the team
  // (29/12/2026); music has one: Programa does not
  expect(await notesFor(3, media)).toEqual([]);
  await runsMedia(true);
  expect((await notesFor(3, media)).map((r) => r.note)).toEqual([
    "Quiero sumarme",
  ]);
  await runsMedia(false);
  expect(await notesFor(3, music)).toEqual([]);
  await expect(notesFor(null as unknown as number)).rejects.toThrow();
});
it("E16: approving gives Integrante access to an active account, and only the roster to a pending one", async () => {
  await submitNote(12, [music], "Hola");
  const req = (
    await db.query<{ id: string }>(
      "select id::text from public.team_join_requests where user_id=$1 and team_id=$2",
      [requester2, music],
    )
  ).rows[0].id;
  await resolve(2, req, true);
  const roles = await db.query(
    "select level from public.area_roles where user_id=$1 and team_id=$2",
    [requester2, music],
  );
  expect(roles.rows).toEqual([{ level: "collaborator" }]);
  // The pending account of the first requester gets the roster only.
  await submitNote(13, [music], null);
  const req3 = (
    await db.query<{ id: string }>(
      "select id::text from public.team_join_requests where user_id=$1 and team_id=$2",
      [id(13), music],
    )
  ).rows[0].id;
  await resolve(2, req3, true);
  const pendingRoles = await db.query(
    "select 1 from public.area_roles where user_id=$1",
    [id(13)],
  );
  expect(pendingRoles.rows).toEqual([]);
  const roster = await db.query(
    "select 1 from public.team_memberships where team_id=$1 and person_id=$2",
    [music, id(513)],
  );
  expect(roster.rows.length).toBe(1);
});
it("E16: anon cannot read notes, and a new note replaces the pending one", async () => {
  await expect(
    as(null, "select * from public.team_join_request_notes($1,null)", [org]),
  ).rejects.toThrow();
  await submitNote(12, [media], "Primera");
  await submitNote(12, [media], "Segunda");
  expect(await savedNote(requester2, media)).toBe("Segunda");
});

// E16 T9: a Responsable asks for one of their people to join ANOTHER team. They
// do not grant it: the destination team's Responsable resolves (Responsable de
// Programa and Administración when the team has none) and approving only makes
// the person an OFFER to accept (two steps).
const voz = id(203),
  vozLead = id(14),
  nobody = id(15);
const ask = (n: number, person: string, team: string, note: string | null) =>
  as<{ r: string }>(n, "select public.request_team_for_person($1,$2,$3,$4) r", [
    org,
    person,
    team,
    note,
  ]);
const listIds = (n: number, team: string | null = null) =>
  as<{ id: string }>(
    n,
    "select id::text from public.list_team_join_requests($1,$2)",
    [org, team],
  );
const reqFor = async (user: string, team: string) =>
  (
    await db.query<{ id: string; status: string; requested_by: string | null }>(
      "select id::text, status, requested_by::text from public.team_join_requests where user_id=$1 and team_id=$2",
      [user, team],
    )
  ).rows[0];
const offersOf = async (user: string) =>
  (
    await db.query<{ team_id: string; status: string; created_by: string }>(
      "select team_id::text, status, created_by::text from public.invitation_team_offers where user_id=$1",
      [user],
    )
  ).rows;

it("E16: a Responsable's request for another team is not an approval, and the requester cannot resolve it", async () => {
  await db.exec(`
    insert into public.teams(id,org_id,name) values ('${voz}','${org}','Voces');
    insert into auth.users(id,email,email_confirmed_at) values ('${vozLead}','v14@example.invalid',now()),('${nobody}','n15@example.invalid',now());
    update public.profiles set approved_at=now() where user_id in ('${vozLead}','${nobody}');
    insert into public.memberships(org_id,user_id,status) values ('${org}','${vozLead}','approved'),('${org}','${nobody}','approved');
    insert into public.area_roles(org_id,user_id,team_id,level,granted_by) values ('${org}','${vozLead}','${voz}','responsible','${admin}'),('${org}','${leadMusic}','${voz}','responsible','${admin}');`);
  await ask(2, requester2Person, voz, "Canta bien");
  const r = await reqFor(requester2, voz);
  expect(r).toMatchObject({ status: "pending", requested_by: id(2) });
  // The person is not in the team and has no access.
  expect(
    (
      await db.query(
        "select 1 from public.area_roles where user_id=$1 and team_id=$2",
        [requester2, voz],
      )
    ).rows,
  ).toEqual([]);
  await expect(resolve(2, r.id, true)).rejects.toThrow();
  expect((await reqFor(requester2, voz)).status).toBe("pending");
  expect((await notesFor(14)).map((n) => n.note)).toEqual(["Canta bien"]);
});
it("E16: approving leaves an offer to accept, not access; accepting activates it", async () => {
  const r = await reqFor(requester2, voz);
  await resolve(14, r.id, true);
  expect((await reqFor(requester2, voz)).status).toBe("approved");
  expect(await offersOf(requester2)).toEqual([
    { team_id: voz, status: "pending", created_by: id(14) },
  ]);
  expect(
    (
      await db.query(
        "select 1 from public.area_roles where user_id=$1 and team_id=$2",
        [requester2, voz],
      )
    ).rows,
  ).toEqual([]);
  const offer = (
    await db.query<{ id: string }>(
      "select id::text from public.invitation_team_offers where user_id=$1 and team_id=$2",
      [requester2, voz],
    )
  ).rows[0].id;
  await as(12, "select public.respond_invitation_offer($1,true)", [offer]);
  expect(
    (
      await db.query(
        "select level from public.area_roles where user_id=$1 and team_id=$2",
        [requester2, voz],
      )
    ).rows,
  ).toEqual([{ level: "collaborator" }]);
});
it("E16: without a Responsable at the destination, Administración resolves it, and Responsable de Programa where it runs the team", async () => {
  // media has no Responsable. The person's own pending request is withdrawn first.
  await submitNote(12, [], null);
  await ask(2, requester2Person, media, null);
  const r = await reqFor(requester2, media);
  expect((await listIds(3)).map((x) => x.id)).not.toContain(r.id);
  await expect(resolve(3, r.id, true)).rejects.toThrow();
  expect((await listIds(1)).map((x) => x.id)).toContain(r.id);
  await runsMedia(true);
  expect((await listIds(3)).map((x) => x.id)).toContain(r.id);
  expect((await listIds(2)).map((x) => x.id)).not.toContain(r.id);
  await expect(resolve(2, r.id, true)).rejects.toThrow();
  await resolve(3, r.id, true);
  await runsMedia(false);
  expect((await offersOf(requester2)).map((o) => o.team_id)).toContain(media);
});
it("E16: only a Responsable asks, for their own people, someone with an account, and a team they do not already share", async () => {
  await expect(ask(11, requester2Person, voz, null)).rejects.toThrow();
  await expect(ask(15, requester2Person, voz, null)).rejects.toThrow();
  await expect(ask(14, inviteePerson, media, null)).rejects.toThrow();
  await expect(ask(2, requester2Person, music, null)).rejects.toThrow();
  await expect(
    as(null, "select public.request_team_for_person($1,$2,$3,null)", [
      org,
      requester2Person,
      voz,
    ]),
  ).rejects.toThrow();
  await expect(
    ask(2, requester2Person, voz, "x".repeat(501)),
  ).rejects.toThrow();
});
it("E16: withdrawing a Responsable's request and sending it again makes it the person's own", async () => {
  const danza = id(204);
  await db.exec(
    `insert into public.teams(id,org_id,name) values ('${danza}','${org}','Danza')`,
  );
  await ask(2, requester2Person, danza, null);
  await submitNote(12, [], null);
  expect((await reqFor(requester2, danza)).status).toBe("cancelled");
  await submitNote(12, [danza], "Mío");
  expect(await reqFor(requester2, danza)).toMatchObject({
    status: "pending",
    requested_by: null,
  });
});
