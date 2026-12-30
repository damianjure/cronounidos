import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { setMailQuiet } from "../helpers/mail-quiet";
import { migratedDb } from "./support/migrated-db";

let db: PGlite;
const id = (n: number) =>
  `92000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  ana = id(4),
  beto = id(6);
const sender = "crono@example.invalid",
  origin = "https://crono.example.invalid";
const MIGRATION = "supabase/migrations/20270218122200_mail_outbox.sql";

type Job = {
  id: string;
  leaseToken: string;
  sender: string;
  kind: string;
  class: string;
  payload: unknown;
};
const asService = async <T>(run: () => Promise<T>) => {
  await db.exec("set role service_role");
  try {
    return await run();
  } finally {
    await db.exec("reset role");
  }
};
const claim = (classes: string[] | null = null, from = sender) =>
  asService(
    async () =>
      (
        await db.query<{ jobs: Job[] }>(
          classes
            ? "select public.claim_mail_emails($1,$2,5,$3) jobs"
            : "select public.claim_mail_emails($1,$2,5) jobs",
          classes ? [from, origin, classes] : [from, origin],
        )
      ).rows[0].jobs,
  );
const finish = (job: Job, outcome: string, messageId: string | null = null) =>
  asService(() =>
    db.query("select public.finish_mail_email($1,$2,$3,$4)", [
      job.id,
      job.leaseToken,
      outcome,
      messageId,
    ]),
  );
const enqueue = async (
  user: string,
  kind: string,
  fact: string,
  payload: object = {},
) =>
  (
    await db.query<{ q: string | null }>(
      "select private.enqueue_mail($1,$2,$3,$4) q",
      [user, kind, fact, JSON.stringify(payload)],
    )
  ).rows[0].q;
const rows = async () =>
  (
    await db.query<{
      kind: string;
      status: string;
      last_error: string | null;
      attempts: number;
      recipient_email: string | null;
      sender_email: string | null;
    }>(
      "select kind,status,last_error,attempts,recipient_email,sender_email from private.mail_outbox order by created_at,fact",
    )
  ).rows;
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
// «Accepted» rows only exist to be counted: the outboxes are filled directly.
const accepted = (table: string, n: number, at = "clock_timestamp()") => {
  if (table === "mail_outbox")
    return db.exec(`insert into private.mail_outbox(user_id,kind,class,fact,status,accepted_at)
      select '${beto}','test_bulk','bulk',g::text||'-${Math.random()}','accepted',${at} from generate_series(1,${n}) g`);
  if (table === "assignment_email_outbox")
    return db.exec(`insert into private.assignment_email_outbox(org_id,user_id,meeting_id,kind,fact,version,items,status,accepted_at)
      select '${org}','${beto}',gen_random_uuid(),'assigned',g::text||'-${Math.random()}','v','[]','accepted',${at} from generate_series(1,${n}) g`);
  return db.exec(`set session_replication_role=replica;
    insert into private.feedback_email_outbox(request_id,status,accepted_at) select gen_random_uuid(),'accepted',${at} from generate_series(1,${n});
    set session_replication_role=origin`);
};
const sentToday = async () =>
  (await db.query<{ n: number }>("select private.mail_sent_today() n")).rows[0]
    .n;

beforeAll(async () => {
  db = await migratedDb(
    `create role anon nologin;create role authenticated nologin;create role service_role nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Correos','correos-m');
insert into auth.users(id,email,email_confirmed_at) values ('${ana}','ana@example.invalid',now()),('${beto}','beto@example.invalid',now());
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ('${org}','${ana}','approved'),('${org}','${beto}','approved');
-- Tanda 1 ships no real kind: these exist only in this test database.
insert into private.mail_kinds(kind,class) values('test_account','account'),('test_notice','notice'),('test_bulk','bulk');`);
});
afterAll(async () => await db.close());
beforeEach(async () => {
  await db.exec(
    "delete from private.mail_outbox;delete from private.assignment_email_outbox;delete from private.feedback_email_outbox;delete from private.mail_preferences",
  );
});

it("a queued mail is claimed once, with sender and origin frozen, and the address is forgotten when it closes", async () => {
  await enqueue(ana, "test_notice", "f1", { n: 1 });
  const [job] = await claim();
  expect(job).toMatchObject({
    kind: "test_notice",
    class: "notice",
    payload: { n: 1 },
  });
  expect(await claim()).toEqual([]); // a live lease is not claimed twice
  expect((await rows())[0]).toMatchObject({
    status: "processing",
    recipient_email: "ana@example.invalid",
  });
  await finish(job, "accepted", "fictitious-id");
  expect((await rows())[0]).toMatchObject({
    status: "accepted",
    recipient_email: null,
    sender_email: sender,
  });
});

it("retry keeps the same job and its frozen sender; a stale lease or a missing id is refused", async () => {
  await enqueue(ana, "test_notice", "f1");
  const [job] = await claim();
  await finish(job, "retry");
  await db.exec("update private.mail_outbox set next_attempt_at=now()");
  const [again] = await claim(null, "otro@example.invalid");
  expect(again.id).toBe(job.id);
  expect(again.sender).toBe(sender); // never crosses a sender cutover
  await expect(finish(job, "accepted", "x")).rejects.toThrow(
    /Stale mail lease/,
  );
  await expect(finish(again, "accepted")).rejects.toThrow(
    /Provider message ID required/,
  );
  await finish(again, "rejected");
  expect((await rows())[0]).toMatchObject({ status: "failed", attempts: 2 });
});

it("queuing the same fact twice is one mail; an unknown kind is refused", async () => {
  expect(await enqueue(ana, "test_notice", "f1")).not.toBeNull();
  expect(await enqueue(ana, "test_notice", "f1")).toBeNull();
  expect(await enqueue(beto, "test_notice", "f1")).not.toBeNull();
  await expect(enqueue(ana, "nope", "f1")).rejects.toThrow(/Unknown mail kind/);
  expect(await rows()).toHaveLength(2);
});

it("account mail goes first, then notices, bulk last, whatever the queuing order", async () => {
  await enqueue(ana, "test_bulk", "b");
  await enqueue(ana, "test_notice", "n");
  await enqueue(ana, "test_account", "a");
  expect((await claim()).map((j) => j.class)).toEqual([
    "account",
    "notice",
    "bulk",
  ]);
});

it("the worker can ask for some classes only", async () => {
  await enqueue(ana, "test_bulk", "b");
  await enqueue(ana, "test_account", "a");
  expect((await claim(["account"])).map((j) => j.kind)).toEqual([
    "test_account",
  ]);
  await expect(claim(["urgent"])).rejects.toThrow(/Invalid mail class/);
});

it("counts what was accepted today in Buenos Aires over the three outboxes, not yesterday", async () => {
  await accepted("mail_outbox", 3);
  await accepted("assignment_email_outbox", 4);
  await accepted("feedback_email_outbox", 5);
  const midnight = `(date_trunc('day',clock_timestamp() at time zone 'America/Argentina/Buenos_Aires') at time zone 'America/Argentina/Buenos_Aires')`;
  await accepted("mail_outbox", 2, `${midnight}-interval '1 minute'`);
  await accepted("mail_outbox", 1, `${midnight}`);
  expect(await sentToday()).toBe(3 + 4 + 5 + 1);
});

it("bulk stops at 250 and the others at 300, counting every outbox", async () => {
  await accepted("feedback_email_outbox", 100);
  await accepted("assignment_email_outbox", 100);
  await accepted("mail_outbox", 49);
  await enqueue(ana, "test_bulk", "b");
  await enqueue(ana, "test_notice", "n");
  // 249 sent: one more bulk fits.
  expect((await claim(["bulk"])).map((j) => j.kind)).toEqual(["test_bulk"]);
  await db.exec(
    "delete from private.mail_outbox where kind='test_bulk' and status<>'accepted'",
  );
  await accepted("mail_outbox", 1);
  await enqueue(beto, "test_bulk", "b2");
  // 250 sent: bulk waits, a notice still goes.
  expect(await claim(["bulk"])).toEqual([]);
  expect(
    (await rows()).find(
      (r) => r.kind === "test_bulk" && r.status === "pending",
    ),
  ).toBeDefined();
  expect((await claim()).map((j) => j.kind)).toEqual(["test_notice"]);
});

it("notices and account mail stop at 300, and the batch in hand counts", async () => {
  await accepted("mail_outbox", 298);
  await enqueue(ana, "test_account", "a");
  await enqueue(ana, "test_notice", "n1");
  await enqueue(ana, "test_notice", "n2");
  expect((await claim()).map((j) => j.kind)).toEqual([
    "test_account",
    "test_notice",
  ]);
  expect((await rows()).filter((r) => r.status === "pending")).toHaveLength(1);
});

it("a bulk job left over the cap goes out the next day, untouched", async () => {
  await accepted("mail_outbox", 250);
  await enqueue(ana, "test_bulk", "b");
  expect(await claim()).toEqual([]);
  await db.exec(
    "update private.mail_outbox set accepted_at=accepted_at-interval '1 day' where status='accepted'",
  );
  expect((await claim()).map((j) => j.kind)).toEqual(["test_bulk"]);
});

it("security mail ignores the mute list; a notice that was muted is closed unsent", async () => {
  await enqueue(ana, "test_account", "a");
  await enqueue(ana, "test_notice", "n");
  // The account kind cannot be muted through the app...
  await expect(
    as(ana, () =>
      db.query("select public.set_my_mail_muted('{test_account}')"),
    ),
  ).rejects.toThrow(/Invalid mail kind/);
  // ...and even a mute stored some other way is not read for it.
  await db.exec(
    `insert into private.mail_preferences(user_id,muted) values('${ana}','{test_account,test_notice}')`,
  );
  expect((await claim()).map((j) => j.kind)).toEqual(["test_account"]);
  expect((await rows()).find((r) => r.kind === "test_notice")).toMatchObject({
    status: "cancelled",
    last_error: "muted_by_user",
  });
});

it("a registered kind that is not account mail can be muted; one that is cannot", async () => {
  await as(ana, () =>
    db.query("select public.set_my_mail_muted('{test_bulk,assigned}')"),
  );
  expect(
    (
      await db.query<{ m: string[] }>(
        "select muted m from private.mail_preferences",
      )
    ).rows[0].m,
  ).toEqual(["assigned", "test_bulk"]);
});

it("the existing assignment queue still honours the mute list and closes what no longer holds", async () => {
  const meeting = id(300);
  const add = (fact: string) =>
    db.exec(`insert into private.assignment_email_outbox(org_id,user_id,meeting_id,kind,fact,version,items)
      values('${org}','${ana}','${meeting}','assigned','${fact}','v','[]')`);
  await add("m1");
  await asService(() =>
    db.query("select public.claim_assignment_emails($1,$2,5)", [
      sender,
      origin,
    ]),
  );
  const state = () =>
    db.query<{ status: string; last_error: string }>(
      "select status,last_error from private.assignment_email_outbox",
    );
  expect((await state()).rows).toEqual([
    { status: "cancelled", last_error: "no_longer_valid" },
  ]);
  await db.exec("delete from private.assignment_email_outbox");
  await db.exec(
    `insert into private.mail_preferences(user_id,muted) values('${ana}','{assigned}')`,
  );
  await add("m2");
  await asService(() =>
    db.query("select public.claim_assignment_emails($1,$2,5)", [
      sender,
      origin,
    ]),
  );
  expect((await state()).rows).toEqual([
    { status: "cancelled", last_error: "muted_by_user" },
  ]);
});

it("nobody but the worker reaches the queue", async () => {
  await expect(
    as(ana, () => db.query("select * from private.mail_outbox")),
  ).rejects.toThrow(/permission denied/);
  await expect(
    as(ana, () =>
      db.query("select public.claim_mail_emails($1,$2)", [sender, origin]),
    ),
  ).rejects.toThrow(/permission denied/);
  await expect(
    as(null, () =>
      db.query("select private.enqueue_mail($1,'test_notice','x')", [ana]),
    ),
  ).rejects.toThrow(/permission denied/);
  await expect(
    as(ana, () => db.query("select * from private.mail_kinds")),
  ).rejects.toThrow(/permission denied/);
  await expect(
    as(ana, () =>
      db.query(
        "select public.finish_mail_email(gen_random_uuid(),gen_random_uuid(),'accepted',null)",
      ),
    ),
  ).rejects.toThrow(/permission denied/);
  await expect(
    as(null, () => db.query("select public.set_my_mail_muted('{}')")),
  ).rejects.toThrow(/permission denied/);
});

it("applying the migration again changes nothing", async () => {
  await enqueue(ana, "test_notice", "keep");
  const snapshot = async () => ({
    functions: (
      await db.query(
        `select p.oid::regprocedure::text sig,pg_get_functiondef(p.oid) def,p.proacl::text acl from pg_proc p
         join pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','private') and p.prokind='f' order by 1`,
      )
    ).rows,
    outbox: (await db.query("select * from private.mail_outbox")).rows,
    kinds: (await db.query("select * from private.mail_kinds order by 1")).rows,
    triggers: (
      await db.query(
        "select tgname,tgrelid::regclass::text t from pg_trigger where not tgisinternal order by 1,2",
      )
    ).rows,
    constraints: (
      await db.query(
        "select conrelid::regclass::text t,conname from pg_constraint where connamespace='private'::regnamespace order by 1,2",
      )
    ).rows,
  });
  const before = await snapshot();
  await db.exec(readFileSync(MIGRATION, "utf8"));
  // Tanda 5 patches claim_mail_emails after this migration, so it goes again.
  await db.exec(
    readFileSync(
      "supabase/migrations/20270218122500_mail_invitation_expiring.sql",
      "utf8",
    ),
  );
  // Tanda 4 patches it again.
  await db.exec(
    readFileSync(
      "supabase/migrations/20270218122600_mail_requests.sql",
      "utf8",
    ),
  );
  // Quiet hours patch it once more; the suite's «never quiet» clock goes back.
  await db.exec(
    readFileSync(
      "supabase/migrations/20270218122900_mail_quiet_hours.sql",
      "utf8",
    ),
  );
  await setMailQuiet(db);
  // Avisos tanda 1 patches it again.
  await db.exec(
    readFileSync(
      "supabase/migrations/20270218123100_team_published_notice.sql",
      "utf8",
    ),
  );
  // Avisos tanda 2 patches it once more.
  await db.exec(
    readFileSync("supabase/migrations/20270218123200_mail_review.sql", "utf8"),
  );
  // The three switches of Mi cuenta redefine the list of kinds.
  await db.exec(
    readFileSync("supabase/migrations/20270218123300_mail_topics.sql", "utf8"),
  );
  // Avisos tanda 3 patches the claim and the list of kinds again.
  await db.exec(
    readFileSync("supabase/migrations/20270218123500_team_notices.sql", "utf8"),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/20270218123700_team_notice_rehearsals.sql",
      "utf8",
    ),
  );
  // The provider pause patches the claim and redefines the finish.
  await db.exec(
    readFileSync(
      "supabase/migrations/20270218124200_mail_provider_block.sql",
      "utf8",
    ),
  );
  // «Dejó el equipo» patches it last.
  await db.exec(
    readFileSync(
      "supabase/migrations/20270218135100_dejo_el_equipo_un_aviso.sql",
      "utf8",
    ),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/20270218135200_dejo_el_equipo_ajustes.sql",
      "utf8",
    ),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/20270218124400_mail_provider_block_window.sql",
      "utf8",
    ),
  );
  // The account review mail says which account, and closes once answered.
  await db.exec(
    readFileSync(
      "supabase/migrations/20270218140800_cuenta_no_aprobada.sql",
      "utf8",
    ),
  );
  // `create or replace` drops the Buenos Aires day of the ones that read it.
  await db.exec(
    readFileSync(
      "supabase/migrations/20270218141400_dia_de_buenos_aires.sql",
      "utf8",
    ),
  );
  expect(await snapshot()).toEqual(before);
});
