import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { MAIL_TOPICS } from "@/lib/mail-preferences";
import { migratedDb } from "./support/migrated-db";

// Avisos tanda 2 (S6-S8 of odd/tasks/avisos-tanda-2.md): Mi cuenta stores one of
// three switches, and every mail obeys the switch it belongs to.
const MIGRATION = "supabase/migrations/20270218123300_mail_topics.sql";
let db: PGlite;
const ana = "92000000-0000-4000-8000-000000000001",
  beto = "92000000-0000-4000-8000-000000000002";
async function as<T>(user: string | null, run: () => Promise<T>) {
  await db.exec(
    `set role ${user ? "authenticated" : "anon"};select set_config('request.jwt.claim.sub','${user ?? ""}',false)`,
  );
  try {
    return await run();
  } finally {
    await db.exec(
      "reset role;select set_config('request.jwt.claim.sub','',false)",
    );
  }
}
const setMuted = (user: string, kinds: string[]) =>
  as(user, () => db.query("select public.set_my_mail_muted($1)", [kinds]));
const muted = async (user: string, kind: string) =>
  (
    await db.query<{ m: boolean }>("select private.mail_muted($1,$2) m", [
      user,
      kind,
    ])
  ).rows[0].m;
const topics = async () =>
  (
    await db.query<{ kind: string; topic: string | null }>(
      `select k kind,private.mail_topic(k) topic from unnest(private.mutable_mail_kinds()) k
        where not starts_with(k,'topic_') order by 1`,
    )
  ).rows;

beforeAll(async () => {
  db = await migratedDb(
    `create role anon nologin;create role authenticated nologin;create role service_role nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  await db.exec(
    `insert into auth.users(id,email) values('${ana}','ana@example.invalid'),('${beto}','beto@example.invalid')`,
  );
}, 120_000);
afterAll(async () => await db.close());
beforeEach(async () => {
  await db.exec("delete from private.mail_preferences");
});

it("every mail a person can turn off belongs to the approved switch", async () => {
  const by = Object.fromEntries((await topics()).map((r) => [r.kind, r.topic]));
  const mine = "topic_mine",
    asks = "topic_asks";
  // A new kind fails here until it names its switch in private.mail_topic.
  expect(by).toEqual({
    assigned: mine,
    schedule_changed: mine,
    removed: mine,
    meeting_cancelled: mine,
    meeting_reminder: mine,
    team_published: mine,
    team_cancelled: mine,
    team_pending: asks,
    team_left_posts: asks,
    availability_asked: asks,
    assignment_no_answer: asks,
    days: asks,
    request: asks,
    feedback_requested: asks,
    planner_unavailable_response: asks,
    invitation_expired: asks,
    review: asks,
    week: "topic_summary",
  });
});

it("a switch turned off mutes all its kinds and no other", async () => {
  for (const { key } of MAIL_TOPICS) {
    await setMuted(ana, [key]);
    for (const { kind, topic } of await topics())
      expect(await muted(ana, kind), `${key}/${kind}`).toBe(topic === key);
    expect(await muted(beto, "assigned")).toBe(false);
  }
});

it("the database accepts exactly the switches of the screen", async () => {
  const rows = await db.query<{ k: string }>(
    "select k from unnest(private.mutable_mail_kinds()) k where starts_with(k,'topic_') order by 1",
  );
  expect(rows.rows.map((r) => r.k)).toEqual(
    MAIL_TOPICS.map((t) => t.key).sort(),
  );
  await expect(setMuted(ana, ["topic_other"])).rejects.toThrow(
    /Invalid mail kind/,
  );
});

it("a single kind can still be muted, and account mail never", async () => {
  await setMuted(ana, ["removed"]);
  expect(await muted(ana, "removed")).toBe(true);
  expect(await muted(ana, "assigned")).toBe(false);
  await setMuted(
    ana,
    MAIL_TOPICS.map((t) => t.key),
  );
  const account = await db.query<{ kind: string }>(
    "select kind from private.mail_kinds where class='account'",
  );
  expect(account.rows.length).toBeGreaterThan(0);
  for (const { kind } of account.rows)
    expect(await muted(ana, kind), kind).toBe(false);
});

it("the worker cancels the mail of a switch turned off", async () => {
  await db.exec(
    `update auth.users set email_confirmed_at=now();
     select private.enqueue_mail('${ana}','week','t1','{}'),private.enqueue_mail('${beto}','week','t1','{}')`,
  );
  await setMuted(ana, ["topic_summary"]);
  await db.exec("set role service_role");
  try {
    const { rows } = await db.query<{ j: { recipient: string }[] }>(
      "select public.claim_mail_emails('crono@example.invalid','https://crono.example.invalid',5) j",
    );
    expect(rows[0].j.map((r) => r.recipient)).toEqual(["beto@example.invalid"]);
  } finally {
    await db.exec("reset role");
  }
});

it("is closed to anon and signed-in users, and can be applied twice", async () => {
  for (const user of [null, ana])
    await expect(
      as(user, () => db.query("select private.mail_topic('assigned')")),
    ).rejects.toThrow(/permission denied/);
  const defs = async () =>
    (
      await db.query(
        `select pg_get_functiondef(p.oid) d,p.proacl::text a from pg_proc p where p.proname in('mail_topic','mail_muted','mutable_mail_kinds') order by 1`,
      )
    ).rows;
  const before = await defs();
  expect(before).toHaveLength(3);
  await db.exec(readFileSync(MIGRATION, "utf8"));
  // Avisos tanda 3 adds its two kinds to the list, so it goes again.
  await db.exec(
    readFileSync("supabase/migrations/20270218123500_team_notices.sql", "utf8"),
  );
  // And so does «dejó el equipo».
  await db.exec(
    readFileSync(
      "supabase/migrations/20270218135100_dejo_el_equipo_un_aviso.sql",
      "utf8",
    ),
  );
  expect(await defs()).toEqual(before);
});
