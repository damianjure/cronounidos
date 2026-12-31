import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";

// The provider rejecting the key or the credit (401/402/403) pauses the three
// queues instead of discarding mail (odd/tasks/correos-proveedor-bloqueado.md).

let db: PGlite;
const id = (n: number) =>
  `93000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  ana = id(4);
const sender = "crono@example.invalid",
  origin = "https://crono.example.invalid";

type Queue = "mail" | "assignment" | "feedback";
type Job = { queue: Queue; key: string; lease: string };

const asService = async <T>(run: () => Promise<T>) => {
  await db.exec("set role service_role");
  try {
    return await run();
  } finally {
    await db.exec("reset role");
  }
};
const claim = (queue: Queue): Promise<Job[]> =>
  asService(async () => {
    const fn = {
      mail: "claim_mail_emails",
      assignment: "claim_assignment_emails",
      feedback: "claim_feedback_emails",
    }[queue];
    const { rows } = await db.query<{
      jobs: { id?: string; requestId?: string; leaseToken: string }[];
    }>(`select public.${fn}($1,$2,5) jobs`, [sender, origin]);
    return rows[0].jobs.map((job) => ({
      queue,
      key: (job.id ?? job.requestId)!,
      lease: job.leaseToken,
    }));
  });
const claimAll = async () => [
  ...(await claim("mail")),
  ...(await claim("feedback")),
  ...(await claim("assignment")),
];
const finish = (job: Job, outcome: string) =>
  asService(() =>
    db.query(`select public.finish_${job.queue}_email($1,$2,$3,$4)`, [
      job.key,
      job.lease,
      outcome,
      outcome === "accepted" ? "fictitious-message" : null,
    ]),
  );

const table = {
  mail: "private.mail_outbox",
  assignment: "private.assignment_email_outbox",
  feedback: "private.feedback_email_outbox",
} as const;
let fact = 0;
async function queue(name: Queue) {
  fact++;
  if (name === "mail")
    await db.query("select private.enqueue_mail($1,'test_notice',$2,'{}')", [
      ana,
      `f${fact}`,
    ]);
  else if (name === "assignment")
    await db.exec(`insert into private.assignment_email_outbox(org_id,user_id,meeting_id,kind,fact,version,items)
      values('${org}','${ana}',gen_random_uuid(),'assigned','f${fact}','v','[]')`);
  else
    await db.exec(`set session_replication_role=replica;
      with r as (insert into private.feedback_requests(participant_id,meeting_id,org_id,user_id,due_at)
        values(gen_random_uuid(),gen_random_uuid(),'${org}','${ana}',now()) returning id)
      insert into private.feedback_email_outbox(request_id) select id from r;
      set session_replication_role=origin`);
}
const row = async (name: Queue) =>
  (
    await db.query<{
      status: string;
      attempts: number;
      last_error: string | null;
      sender_email: string | null;
      recipient_email: string | null;
    }>(
      `select status,attempts,last_error,sender_email,recipient_email from ${table[name]}`,
    )
  ).rows[0];
const block = async () =>
  (
    await db.query<{ blocked_since: string | null }>(
      "select blocked_since from private.mail_provider_block",
    )
  ).rows[0].blocked_since;
const probeDue = () =>
  db.exec(
    "update private.mail_provider_block set last_probe_at=last_probe_at-interval '16 minutes'",
  );
const due = () =>
  db.exec(
    Object.values(table)
      .map((t) => `update ${t} set next_attempt_at=now()`)
      .join(";"),
  );
/** Blocks the provider with one mail of the given queue. */
async function blockWith(name: Queue) {
  await queue(name);
  const [job] = await claim(name);
  await finish(job, "provider_blocked");
  return job;
}
const queues: Queue[] = ["mail", "assignment", "feedback"];

beforeAll(async () => {
  db = await migratedDb(
    `create role anon nologin;create role authenticated nologin;create role service_role nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Freno','freno-m');
insert into auth.users(id,email,email_confirmed_at) values ('${ana}','ana@example.invalid',now());
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ('${org}','${ana}','approved');
insert into private.mail_kinds(kind,class) values('test_notice','notice');
-- What an assignment mail says is not under test here.
create or replace function private.assignment_email_message(p_id uuid) returns jsonb language sql as $$select '{}'::jsonb$$;`);
});
afterAll(async () => await db.close());
beforeEach(async () => {
  await db.exec(`delete from private.mail_outbox;delete from private.assignment_email_outbox;
    delete from private.feedback_email_attempts;delete from private.feedback_email_outbox;
    update private.mail_provider_block set blocked_since=null,last_probe_at=null`);
});

it.each(queues)(
  "%s: a blocked mail returns to the queue intact, without spending the attempt",
  async (name) => {
    const job = await blockWith(name);
    expect(await row(name)).toEqual({
      status: "pending",
      attempts: 0,
      last_error: "provider_blocked",
      sender_email: null,
      recipient_email: null,
    });
    expect(await block()).not.toBeNull();
    // A repeated acknowledgement is harmless.
    await finish(job, "provider_blocked");
    expect((await row(name)).status).toBe("pending");
  },
);

const elapse = (name: Queue, interval: string) =>
  db.exec(
    `update ${table[name]} set first_attempt_at=first_attempt_at-interval '${interval}' where first_attempt_at is not null`,
  );

it.each(queues)(
  "%s: a mail that had already tried goes back to retry, still inside its ten minute window",
  async (name) => {
    await queue(name);
    const [first] = await claim(name);
    await finish(first, "uncertain");
    await due();
    const [second] = await claim(name);
    await finish(second, "provider_blocked");
    expect(await row(name)).toMatchObject({
      status: "retry",
      attempts: 1,
      sender_email: sender,
      recipient_email: "ana@example.invalid",
    });
    // A repeated acknowledgement is harmless.
    await finish(second, "provider_blocked");
    expect((await row(name)).status).toBe("retry");
  },
);

it.each(queues)(
  "%s: a mail that may have been delivered is not sent again hours later",
  async (name) => {
    await queue(name);
    const [first] = await claim(name);
    await finish(first, "uncertain");
    await due();
    const [second] = await claim(name);
    await finish(second, "provider_blocked");
    await elapse(name, "3 hours");
    await db.exec("select private.mail_provider_accepted()");
    await due();
    expect(await claim(name)).toEqual([]);
    expect(await row(name)).toMatchObject({ status: "review" });
  },
);

it.each(queues)(
  "%s: a mail waiting to retry when another one raises the block ends in review",
  async (name) => {
    await queue(name);
    const [first] = await claim(name);
    await finish(first, "retry");
    await blockWith(name === "mail" ? "assignment" : "mail");
    await elapse(name, "11 minutes");
    await due();
    expect(await claim(name)).toEqual([]);
    expect(await row(name)).toMatchObject({ status: "review" });
  },
);

it.each(
  queues.flatMap((name) =>
    ["retry", "uncertain", "invalid_response"].map(
      (outcome) => [name, outcome] as const,
    ),
  ),
)(
  "%s: a probe that ends %s does not waste the next 15 minutes",
  async (name, outcome) => {
    await blockWith(name);
    await probeDue();
    const [probe] = await claim(name);
    await finish(probe, outcome);
    await due();
    expect(await claim(name)).toHaveLength(1);
    expect(await claim(name)).toEqual([]);
    expect(await block()).not.toBeNull();
  },
);

it("while blocked nothing is claimed, and the block keeps its first time", async () => {
  await blockWith("mail");
  const since = await block();
  for (const name of queues) await queue(name);
  expect(await claimAll()).toEqual([]);
  expect(await block()).toEqual(since);
});

it("after 15 minutes one mail in total goes out as a probe", async () => {
  await blockWith("mail");
  for (const name of queues) await queue(name);
  await probeDue();
  expect(await claimAll()).toHaveLength(1);
  expect(await claimAll()).toEqual([]);
});

it("a queue with nothing to send does not spend the probe", async () => {
  await blockWith("assignment");
  await probeDue();
  expect(await claim("mail")).toEqual([]);
  expect(await claim("assignment")).toHaveLength(1);
});

it.each(["accepted", "duplicate"])(
  "a probe that ends %s lifts the block and the queue goes on",
  async (outcome) => {
    await blockWith("feedback");
    await queue("mail");
    await queue("assignment");
    await probeDue();
    const [probe] = await claimAll();
    await finish(probe, outcome);
    expect(await block()).toBeNull();
    expect(await claimAll()).toHaveLength(2);
  },
);

it.each(["rejected", "provider_blocked"])(
  "a probe that ends %s keeps the block and the wait",
  async (outcome) => {
    await blockWith("mail");
    await probeDue();
    const [probe] = await claim("mail");
    await finish(probe, outcome);
    expect(await block()).not.toBeNull();
    await queue("assignment");
    expect(await claimAll()).toEqual([]);
  },
);

it.each(queues)(
  "%s: a mail unsent for 24 hours is cancelled, blocked or not, and never sent",
  async (name) => {
    await blockWith(name);
    await db.exec(
      `update ${table[name]} set created_at=now()-interval '25 hours'`,
    );
    await probeDue();
    expect(await claim(name)).toEqual([]);
    expect(await row(name)).toMatchObject({ status: "cancelled" });
  },
);

it.each(queues)(
  "%s: retries, rejections and the ten minute window behave as before",
  async (name) => {
    await queue(name);
    const [first] = await claim(name);
    await finish(first, "retry");
    expect(await row(name)).toMatchObject({ status: "retry", attempts: 1 });
    await due();
    const [second] = await claim(name);
    await finish(second, "rejected");
    expect(await row(name)).toMatchObject({ status: "failed", attempts: 2 });
    await db.exec(
      `delete from private.feedback_email_attempts;delete from ${table[name]}`,
    );
    await queue(name);
    const [third] = await claim(name);
    await finish(third, "retry");
    await db.exec(
      `update ${table[name]} set first_attempt_at=now()-interval '11 minutes'`,
    );
    await claim(name);
    expect(await row(name)).toMatchObject({ status: "review" });
    expect(await block()).toBeNull();
  },
);

it("only the worker touches the block", async () => {
  await db.exec("set role authenticated");
  await expect(
    db.query("select * from private.mail_provider_block"),
  ).rejects.toThrow(/permission denied/);
  await expect(
    db.query("select public.claim_mail_emails($1,$2,5)", [sender, origin]),
  ).rejects.toThrow(/permission denied/);
  await db.exec("reset role");
});

async function status(user: string | null, orgId = org) {
  await db.exec(
    `set role ${user ? "authenticated" : "anon"};select set_config('request.jwt.claim.sub','${user ?? ""}',false)`,
  );
  try {
    return (
      await db.query<{ s: unknown }>(
        "select public.mail_provider_status($1) s",
        [orgId],
      )
    ).rows[0].s;
  } finally {
    await db.exec(
      "reset role;select set_config('request.jwt.claim.sub','',false)",
    );
  }
}

it("Admin reads since when mail is blocked and how much failed or needs review", async () => {
  await db.exec(
    `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${ana}','administer',null) on conflict do nothing`,
  );
  expect(await status(ana)).toEqual({
    blockedSince: null,
    timezone: "America/Argentina/Buenos_Aires",
    failed: 0,
    review: 0,
  });
  for (const name of queues) await queue(name);
  await db.exec(`update private.mail_outbox set status='failed';
    update private.assignment_email_outbox set status='review';
    update private.feedback_email_outbox set status='failed'`);
  await db.exec("select private.mail_provider_blocked()");
  const read = (await status(ana)) as Record<string, unknown>;
  expect(read).toMatchObject({ failed: 2, review: 1 });
  expect(read.blockedSince).toEqual(expect.any(String));
  // No address and no content: these four fields are everything.
  expect(Object.keys(read).sort()).toEqual([
    "blockedSince",
    "failed",
    "review",
    "timezone",
  ]);
});

it("nobody but an Admin of the organisation reads the mail status", async () => {
  await db.exec("delete from public.permission_grants");
  await expect(status(ana)).rejects.toThrow(/Forbidden/);
  await expect(status(null)).rejects.toThrow(/permission denied/);
});

const orgB = id(101),
  bea = id(5),
  cora = id(6);
async function withOtherOrganisation() {
  await db.exec(`insert into public.organizations(id,name,slug) values('${orgB}','Otra','otra-m') on conflict do nothing;
    insert into auth.users(id,email,email_confirmed_at) values('${bea}','bea@example.invalid',now()),('${cora}','cora@example.invalid',now()) on conflict do nothing;
    update public.profiles set approved_at=now();
    insert into public.memberships(org_id,user_id,status) values('${orgB}','${bea}','approved') on conflict do nothing;
    insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${ana}','administer',null),('${orgB}','${bea}','administer',null) on conflict do nothing;`);
}

it("the general queue counts only mail to people of the Admin's organisation", async () => {
  await withOtherOrganisation();
  // Ana belongs to this organisation, Bea to the other one, Cora to none.
  for (const user of [ana, bea, cora])
    await db.query(
      "select private.enqueue_mail($1,'test_notice','count','{}')",
      [user],
    );
  await db.exec("update private.mail_outbox set status='failed'");
  expect(await status(ana)).toMatchObject({ failed: 1, review: 0 });
});

it("an Admin of another organisation reads nothing of this one", async () => {
  await withOtherOrganisation();
  await expect(status(bea)).rejects.toThrow(/Forbidden/);
});

it.each([
  "private.mail_provider_blocked()",
  "private.mail_provider_accepted()",
  "private.mail_provider_room(integer)",
  "public.finish_mail_email(uuid,uuid,text,text)",
  "public.finish_assignment_email(uuid,uuid,text,text)",
  "public.finish_feedback_email(uuid,uuid,text,text)",
  "public.claim_assignment_emails(text,text,integer)",
  "public.claim_feedback_emails(text,text,integer)",
])("%s is not for signed in or anonymous users", async (fn) => {
  const args = fn
    .slice(fn.indexOf("(") + 1, -1)
    .split(",")
    .filter(Boolean)
    .map((type) => `null::${type}`);
  const call = `select ${fn.slice(0, fn.indexOf("("))}(${args.join(",")})`;
  for (const role of ["authenticated", "anon"]) {
    const { rows } = await db.query<{ can: boolean }>(
      "select has_function_privilege($1,$2,'execute') can",
      [role, fn],
    );
    expect(rows[0].can).toBe(false);
    await db.exec(`set role ${role}`);
    await expect(db.query(call)).rejects.toThrow(/permission denied/);
    await db.exec("reset role");
  }
});

type Problem = {
  kind: string;
  status: string;
  reason: string | null;
  person: string | null;
  at: string;
};
async function problems(user: string | null, orgId = org) {
  await db.exec(
    `set role ${user ? "authenticated" : "anon"};select set_config('request.jwt.claim.sub','${user ?? ""}',false)`,
  );
  try {
    return (
      await db.query<{ s: Problem[] }>("select public.mail_problems($1) s", [
        orgId,
      ])
    ).rows[0].s;
  } finally {
    await db.exec(
      "reset role;select set_config('request.jwt.claim.sub','',false)",
    );
  }
}

it("Admin lists which mails failed or need review, newest first and without addresses", async () => {
  await db.exec(
    `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${ana}','administer',null) on conflict do nothing;
     update public.profiles set display_name='Ana Ficticia' where user_id='${ana}'`,
  );
  expect(await problems(ana)).toEqual([]);
  for (const name of queues) await queue(name);
  // Waiting or sent mail is not a problem.
  await queue("mail");
  await db.exec(`update private.mail_outbox set status='failed',last_error='invalid_recipient',recipient_email='ana@example.invalid',created_at=now()-interval '3 hours'
      where fact=(select min(fact) from private.mail_outbox);
    update private.assignment_email_outbox set status='review',last_error='uncertain',recipient_email='ana@example.invalid',created_at=now()-interval '1 hour';
    update private.feedback_email_outbox set status='failed',last_error='provider_rejected',created_at=now()-interval '2 hours'`);
  const read = await problems(ana);
  expect(read.map((r) => [r.kind, r.status, r.reason, r.person])).toEqual([
    ["assigned", "review", "uncertain", "Ana Ficticia"],
    ["feedback", "failed", "provider_rejected", "Ana Ficticia"],
    ["test_notice", "failed", "invalid_recipient", "Ana Ficticia"],
  ]);
  expect(Object.keys(read[0]).sort()).toEqual([
    "at",
    "kind",
    "person",
    "reason",
    "status",
  ]);
  expect(JSON.stringify(read)).not.toContain("@");
  // The list and the count of the same screen say the same.
  expect(await status(ana)).toMatchObject({ failed: 2, review: 1 });
});

it("nobody but an Admin of the organisation lists the mails", async () => {
  await db.exec("delete from public.permission_grants");
  await expect(problems(ana)).rejects.toThrow(/Forbidden/);
  await expect(problems(null)).rejects.toThrow(/permission denied/);
  await db.exec(
    `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${ana}','administer',null)`,
  );
  await expect(problems(ana, id(999))).rejects.toThrow(/Forbidden/);
  // Another permission is not enough.
  await db.exec(
    `update public.permission_grants set permission='plan' where subject_user_id='${ana}'`,
  );
  await expect(problems(ana)).rejects.toThrow(/Forbidden/);
});

it("the mails of another organisation never show", async () => {
  const other = id(901),
    bruno = id(905);
  await db.exec(`delete from public.permission_grants;
    insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${ana}','administer',null);
    insert into public.organizations(id,name,slug) values('${other}','Otra','otra-correos');
    insert into auth.users(id,email,email_confirmed_at) values('${bruno}','bruno@example.invalid',now());
    insert into public.memberships(org_id,user_id,status) values('${other}','${bruno}','approved');
    insert into private.assignment_email_outbox(org_id,user_id,meeting_id,kind,fact,version,items,status)
      values('${other}','${bruno}',gen_random_uuid(),'assigned','x','v','[]','failed');
    insert into private.mail_outbox(user_id,kind,class,fact,status) values('${bruno}','test_notice','notice','x','failed')`);
  expect(await problems(ana)).toEqual([]);
});
