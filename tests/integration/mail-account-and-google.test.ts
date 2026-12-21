import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { World, U, id, org } from "../helpers/access-world";

// Tanda 2 of docs/PLAN-CORREOS.md: mail 08 (account approved) and mail 14
// (Google connected / disconnected) are queued by triggers.
const MIGRATION =
  "supabase/migrations/20270218122300_mail_account_and_google.sql";
let w: World;
beforeAll(async () => {
  w = await World.create(4);
}, 120_000);
afterAll(async () => {
  await w.db.close();
});
beforeEach(async () => {
  await w.db.exec("delete from private.mail_outbox");
});

const NEW = 14,
  NEW2 = 15,
  GUEST = 16,
  GONE = 9500;
const queued = async (user: number, kind?: string) =>
  (
    await w.db.query<{
      kind: string;
      class: string;
      fact: string;
      payload: Record<string, unknown>;
    }>(
      `select kind,class,fact,payload from private.mail_outbox where user_id='${id(user)}' ${kind ? `and kind='${kind}'` : ""} order by created_at`,
    )
  ).rows;
const pending = (user: number) =>
  w.db.exec(
    `update public.profiles set approved_at=null where user_id='${id(user)}'`,
  );
const approve = (user: number, role: string, team?: string, by = U.admin) =>
  w.as(
    by,
    `select public.approve_member('${org}','${id(user)}','${role}'${team ? `,'${team}'` : ""})`,
  );
const identity = (user: number, provider: string, n: number) =>
  w.db.exec(
    `insert into auth.identities(id,user_id,provider) values('${id(9000 + n)}','${id(user)}','${provider}')`,
  );

it("the two kinds are account mail", async () => {
  const { rows } = await w.db.query(
    "select kind,class from private.mail_kinds where kind in ('account_approved','google_identity') order by kind",
  );
  expect(rows).toEqual([
    { kind: "account_approved", class: "account" },
    { kind: "google_identity", class: "account" },
  ]);
});

it("approving an account queues one account_approved with the approver and the team", async () => {
  await w.db.exec(
    `update public.profiles set display_name='Laura' where user_id='${id(U.admin)}'`,
  );
  await pending(NEW);
  await approve(NEW, "leader", w.teams.sound);
  const rows = await queued(NEW);
  expect(rows).toEqual([
    {
      kind: "account_approved",
      class: "account",
      fact: "approved",
      payload: { approver: "Laura", teams: ["Sonido"], role: "responsible" },
    },
  ]);
  // No address travels in the payload.
  expect(JSON.stringify(rows[0].payload)).not.toContain("@");
});

it("a member with no team gets the mail with an empty team list", async () => {
  await pending(NEW2);
  await approve(NEW2, "member");
  expect((await queued(NEW2))[0].payload).toMatchObject({
    teams: [],
    role: "member",
  });
});

it("a team the person already belongs to is named, as a member", async () => {
  const person = id(8100);
  await w.db.exec(
    `insert into public.people(id,org_id,first_name,last_name) values('${person}','${org}','Mara','Prueba');
     insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${w.teams.sound}','${person}'),('${org}','${w.teams.music}','${person}');
     update public.profiles set org_id='${org}',person_id='${person}',approved_at=null where user_id='${id(GUEST)}'`,
  );
  await approve(GUEST, "member");
  expect((await queued(GUEST))[0].payload).toMatchObject({
    teams: ["Música", "Sonido"],
    role: "member",
  });
});

it("a role in another organization is not named", async () => {
  await pending(NEW2);
  await w.db.exec(
    `insert into public.memberships(org_id,user_id,status) values('${id(101)}','${id(NEW2)}','approved');
     insert into public.area_roles(org_id,user_id,team_id,level) values('${id(101)}','${id(NEW2)}','${w.foreignTeam}','responsible')`,
  );
  try {
    await approve(NEW2, "member");
    expect((await queued(NEW2))[0].payload).toMatchObject({
      teams: [],
      role: "member",
    });
  } finally {
    await w.db.exec(
      `delete from public.memberships where org_id='${id(101)}' and user_id='${id(NEW2)}'`,
    );
  }
});

it("approving twice queues one", async () => {
  await pending(NEW);
  await approve(NEW, "member");
  await pending(NEW);
  await approve(NEW, "member");
  expect(await queued(NEW, "account_approved")).toHaveLength(1);
});

it("an account approved by itself, or with nobody signed in, queues none", async () => {
  // The person approving their own profile (the pre-approved invitation path).
  await pending(NEW);
  // Transaction-local claim, as PostgREST sets it: still there at commit, when
  // the deferred trigger reads it.
  await w.db.exec(
    `begin;select set_config('request.jwt.claim.sub','${id(NEW)}',true);update public.profiles set approved_at=now() where user_id='${id(NEW)}';commit`,
  );
  expect(await queued(NEW)).toEqual([]);
  // The same transaction-local claim from another person does queue it.
  await pending(NEW);
  await w.db.exec(
    `begin;select set_config('request.jwt.claim.sub','${id(U.admin)}',true);update public.profiles set approved_at=now() where user_id='${id(NEW)}';commit`,
  );
  expect(await queued(NEW, "account_approved")).toHaveLength(1);
  await w.db.exec("delete from private.mail_outbox");
  // No session at all (a job or the console).
  await pending(NEW);
  await w.db.exec(
    `update public.profiles set approved_at=now() where user_id='${id(NEW)}'`,
  );
  expect(await queued(NEW)).toEqual([]);
});

it("Google added to an account that already had another way in queues connected", async () => {
  await identity(NEW, "email", 1);
  await identity(NEW, "google", 2);
  const rows = await queued(NEW, "google_identity");
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({
    class: "account",
    fact: `connected:${id(9002)}`,
    payload: { action: "connected" },
  });
  expect(String(rows[0].payload.at)).toMatch(
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/,
  );
});

it("signing up with Google (the first identity) queues nothing", async () => {
  await identity(NEW2, "google", 3);
  expect(await queued(NEW2)).toEqual([]);
});

it("another provider queues nothing", async () => {
  await identity(NEW, "email", 4);
  await identity(NEW, "github", 5);
  expect(await queued(NEW)).toEqual([]);
});

it("unlinking Google queues disconnected, and a later reconnect sends again", async () => {
  await identity(NEW, "email", 6);
  await identity(NEW, "google", 7);
  await w.db.exec(`delete from auth.identities where id='${id(9007)}'`);
  await identity(NEW, "google", 8);
  // Rows queued within the same millisecond have no reliable order: sort by fact.
  const rows = (await queued(NEW, "google_identity")).sort((a, b) =>
    a.fact.localeCompare(b.fact),
  );
  expect(rows.map((r) => [r.payload.action, r.fact])).toEqual([
    ["connected", `connected:${id(9007)}`],
    ["connected", `connected:${id(9008)}`],
    ["disconnected", `disconnected:${id(9007)}`],
  ]);
});

it("deleting the whole account does not fail and queues nothing", async () => {
  // A user of its own, with no grants or memberships holding it in place.
  await w.db.exec(
    `insert into auth.users(id,email,email_confirmed_at) values('${id(GONE)}','gone@example.test',now())`,
  );
  await identity(GONE, "email", 9);
  await identity(GONE, "google", 10);
  await w.db.exec("delete from private.mail_outbox");
  await w.db.exec(`delete from auth.users where id='${id(GONE)}'`);
  expect(await queued(GONE)).toEqual([]);
  const { rows } = await w.db.query(
    `select 1 from auth.users where id='${id(GONE)}'`,
  );
  expect(rows).toEqual([]);
});

it("an error inside the trigger never blocks the identity", async () => {
  await identity(NEW2, "email", 11);
  await w.db.exec(
    "delete from private.mail_kinds where kind='google_identity'",
  );
  try {
    await identity(NEW2, "google", 12);
    await w.db.exec(`delete from auth.identities where id='${id(9012)}'`);
  } finally {
    await w.db.exec(
      "insert into private.mail_kinds(kind,class) values('google_identity','account') on conflict do nothing",
    );
  }
  expect(await queued(NEW2)).toEqual([]);
  const { rows } = await w.db.query(
    `select 1 from auth.identities where id='${id(9012)}'`,
  );
  expect(rows).toEqual([]);
});

it("the trigger functions are closed to anon and authenticated", async () => {
  const { rows } = await w.db.query<{
    sig: string;
    anon: boolean;
    auth: boolean;
  }>(
    `select p.oid::regprocedure::text sig,
       has_function_privilege('anon',p.oid,'execute') anon,
       has_function_privilege('authenticated',p.oid,'execute') auth
     from pg_proc p join pg_namespace n on n.oid=p.pronamespace
     where n.nspname='private' and p.proname in ('queue_account_approved_mail','queue_google_identity_mail')`,
  );
  expect(rows).toHaveLength(2);
  for (const r of rows)
    expect([r.sig, r.anon, r.auth]).toEqual([r.sig, false, false]);
});

it("applying the migration twice changes nothing", async () => {
  const snapshot = async () =>
    (
      await w.db.query(
        `select (select jsonb_agg(k order by k.kind) from private.mail_kinds k) kinds,
         (select jsonb_agg(t.tgname||':'||t.tgrelid::regclass::text order by t.tgname) from pg_trigger t where not t.tgisinternal and t.tgname like 'mail_%') triggers,
         (select jsonb_agg(pg_get_functiondef(p.oid) order by p.proname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname in ('queue_account_approved_mail','queue_google_identity_mail')) fns`,
      )
    ).rows;
  const before = await snapshot();
  await w.db.exec(readFileSync(MIGRATION, "utf8"));
  expect(await snapshot()).toEqual(before);
  expect((before[0] as { triggers: unknown[] }).triggers).toHaveLength(3);
});
