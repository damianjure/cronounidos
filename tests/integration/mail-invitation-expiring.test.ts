import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { e18World, U } from "../helpers/e18-world";
import { id, org } from "../helpers/access-world";

// Tanda 5 of docs/PLAN-CORREOS.md: mail 13. invitation_expiring goes to the
// invited person (class account) 3 days before the invitation expires;
// invitation_expired goes to whoever invited (class notice) after it expired.
const MIGRATION =
  "supabase/migrations/20270218122500_mail_invitation_expiring.sql";
const sender = "crono@example.invalid",
  origin = "https://crono.example.invalid";

let x: Awaited<ReturnType<typeof e18World>>;
const db = () => x.w.db;
const person = (n: number) => id(900 + n);
const request = (n: number) => id(920 + n);

type Row = {
  kind: string;
  class: string;
  fact: string;
  payload: Record<string, unknown>;
};
const queued = async (user?: number) =>
  (
    await db().query<Row>(
      `select kind,class,fact,payload from private.mail_outbox ${user ? `where user_id='${id(user)}'` : ""} order by kind,fact`,
    )
  ).rows;
const run = async (now = "now()") =>
  (
    await db().query<{ n: number }>(
      `select private.dispatch_invitation_mails(${now}) n`,
    )
  ).rows[0].n;

// One invitation row. `expiresIn` and `invitedAgo` are SQL intervals.
async function invite(
  n: number,
  o: {
    user?: number | null;
    email?: string | null;
    status?: string;
    expiresIn: string;
    invitedAgo?: string;
    by?: number;
    team?: boolean;
  },
) {
  const user = o.user === undefined ? U.plain : o.user;
  await db().exec(
    `insert into public.people(id,org_id,first_name,last_name) values('${person(n)}','${org}','Martín','Demo') on conflict do nothing;
     delete from public.directory_access_requests where id='${request(n)}';
     insert into public.directory_access_requests(id,org_id,person_id,email,requested_role,team_id,status,user_id,created_by,invited_at,expires_at)
     values('${request(n)}','${org}','${person(n)}',${o.email === undefined ? "'martin@example.invalid'" : o.email === null ? "null" : `'${o.email}'`},
      ${o.team ? "'leader'" : "'member'"},${o.team ? `'${x.teams.music}'` : "null"},'${o.status ?? "pending"}',${user === null ? "null" : `'${id(user)}'`},'${id(o.by ?? U.admin)}',
      now()-interval '${o.invitedAgo ?? "27 days"}',now()+interval '${o.expiresIn}')`,
  );
}

beforeAll(async () => {
  x = await e18World();
  await db().exec(`
    update public.profiles set display_name='Laura Méndez' where user_id='${id(U.admin)}';
    update auth.users set email='u'||right(id::text,3)||'@example.invalid',email_confirmed_at=now();
    update auth.users set email='martin@example.invalid',email_confirmed_at=null where id='${id(U.plain)}';`);
}, 120_000);
afterAll(async () => await db().close());
beforeEach(async () => {
  await db().exec(
    "delete from private.mail_outbox; delete from private.mail_preferences; delete from public.directory_access_requests",
  );
});

describe("registration", () => {
  it("the invited person's mail is account mail and the inviter's is a notice", async () => {
    const { rows } = await db().query(
      "select kind,class from private.mail_kinds where kind like 'invitation_%' order by kind",
    );
    expect(rows).toEqual([
      { kind: "invitation_expired", class: "notice" },
      { kind: "invitation_expiring", class: "account" },
    ]);
  });

  it("the inviter can mute theirs; the invited person's cannot be muted", async () => {
    await x.w.as(
      U.admin,
      "select public.set_my_mail_muted(array['invitation_expired'])",
    );
    expect(
      (
        await x.w.as<{ m: string[] }>(
          U.admin,
          "select public.my_mail_muted() m",
        )
      ).rows[0].m,
    ).toEqual(["invitation_expired"]);
    expect(
      await x.outcome(
        U.admin,
        "select public.set_my_mail_muted(array['invitation_expiring'])",
      ),
    ).toMatch(/Invalid mail kind/);
  });

  it("anon and a signed-in user cannot call the job", async () => {
    for (const who of [null, U.admin])
      expect(
        await x.outcome(who, "select private.dispatch_invitation_mails(now())"),
      ).toMatch(/permission denied|does not exist/i);
  });
});

describe("the invited person's mail", () => {
  it("is queued once when the invitation expires within 3 days, with names and dates only", async () => {
    await invite(1, { expiresIn: "2 days 20 hours", team: true });
    expect(await run()).toBe(1);
    const rows = await queued(U.plain);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      kind: "invitation_expiring",
      class: "account",
    });
    const expires = (
      await db().query<{ d: string }>(
        `select ((expires_at at time zone 'America/Argentina/Buenos_Aires')::date)::text d from public.directory_access_requests where id='${request(1)}'`,
      )
    ).rows[0].d;
    expect(rows[0].payload).toEqual({
      person: "Martín",
      inviter: "Laura Méndez",
      teams: ["Música"],
      expires,
      days: 27,
    });
    // The address is read from the account at send time: never stored, and
    // the inviter's address is never in a payload.
    expect(JSON.stringify(rows[0].payload)).not.toMatch(/@/);
    // Running again, even days later, queues nothing new.
    expect(await run()).toBe(0);
    expect(await run("now()+interval '1 day'")).toBe(0);
    expect(await queued(U.plain)).toHaveLength(1);
  });

  it("waits until 3 days before and makes up a missed run", async () => {
    await invite(1, { expiresIn: "3 days 2 hours" });
    expect(await run()).toBe(0);
    expect(await run("now()+interval '3 hours'")).toBe(1);
    await db().exec("delete from private.mail_outbox");
    await invite(2, { user: U.musicCollab, expiresIn: "20 hours" });
    expect(await run()).toBe(1); // a run missed for two days is still made up
  });

  it.each(["approved", "cancelled", "draft", "sending", "needs_review"])(
    "nothing for an invitation that is %s",
    async (status) => {
      await invite(1, { expiresIn: "2 days", status });
      expect(await run()).toBe(0);
      expect(await queued()).toEqual([]);
    },
  );

  it("nothing once it is renewed, and nothing for one already expired", async () => {
    await invite(1, { expiresIn: "2 days" });
    await db().exec(
      `update public.directory_access_requests set expires_at=now()+interval '30 days' where id='${request(1)}'`,
    );
    expect(await run()).toBe(0);
    await invite(1, { expiresIn: "-1 hour" });
    await run();
    // Expired: the inviter is told, the invited person is not.
    expect((await queued()).map((r) => r.kind)).toEqual(["invitation_expired"]);
  });

  it("an invitation sent again later is a new invitation", async () => {
    await invite(1, { expiresIn: "2 days" });
    await run();
    await invite(1, { expiresIn: "2 days", invitedAgo: "26 days" });
    await run();
    expect(await queued(U.plain)).toHaveLength(2);
  });
});

describe("the inviter's mail", () => {
  it("is queued once after the invitation expired without an answer", async () => {
    await invite(1, { expiresIn: "-1 day", invitedAgo: "31 days", team: true });
    expect(await run()).toBe(1);
    const rows = await queued(U.admin);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      kind: "invitation_expired",
      class: "notice",
    });
    expect(rows[0].payload).toEqual({
      person: "Martín",
      teams: ["Música"],
      days: 30,
    });
    expect(JSON.stringify(rows[0].payload)).not.toMatch(/@/);
    expect(await queued(U.plain)).toEqual([]);
    expect(await run()).toBe(0);
    expect(await run("now()+interval '1 day'")).toBe(0);
  });

  it("not too early, not too late, and not when it was accepted or revoked", async () => {
    await invite(1, { expiresIn: "1 hour" });
    await run();
    expect(await queued(U.admin)).toEqual([]); // not expired yet
    // (the invited person's own mail is due, and is not what this test is about)
    await db().exec("delete from private.mail_outbox");
    await invite(1, { expiresIn: "-6 days", invitedAgo: "36 days" });
    expect(await run()).toBe(0);
    for (const status of ["approved", "cancelled"]) {
      await invite(1, { expiresIn: "-1 day", invitedAgo: "31 days", status });
      expect(await run()).toBe(0);
    }
    // A renewed invitation has not expired.
    await invite(1, { expiresIn: "-1 day", invitedAgo: "31 days" });
    await db().exec(
      `update public.directory_access_requests set expires_at=now()+interval '30 days' where id='${request(1)}'`,
    );
    expect(await run()).toBe(0);
    expect(await queued()).toEqual([]);
  });

  it("goes to the person who invited, whoever that is", async () => {
    await invite(1, {
      expiresIn: "-1 day",
      invitedAgo: "31 days",
      by: U.musicResp,
    });
    await run();
    expect(await queued(U.musicResp)).toHaveLength(1);
    expect(await queued(U.admin)).toEqual([]);
  });
});

describe("reaching an unconfirmed address", () => {
  type Job = { kind: string; recipient: string };
  const claim = async () => {
    await db().exec("set role service_role");
    try {
      return (
        await db().query<{ jobs: Job[] }>(
          "select public.claim_mail_emails($1,$2,5) jobs",
          [sender, origin],
        )
      ).rows[0].jobs;
    } finally {
      await db().exec("reset role");
    }
  };
  const status = async () =>
    (
      await db().query<{ status: string; last_error: string | null }>(
        "select status,last_error from private.mail_outbox",
      )
    ).rows[0];

  it("serves the invited address of a live invitation, and only that address", async () => {
    await invite(1, { expiresIn: "2 days" });
    await run();
    const jobs = await claim();
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({
      kind: "invitation_expiring",
      recipient: "martin@example.invalid",
    });
  });

  it("does not serve it when the account's address is not the invitation's own", async () => {
    await invite(1, { expiresIn: "2 days" });
    await run();
    await db().exec(
      `update auth.users set email='otro@example.invalid' where id='${id(U.plain)}'`,
    );
    expect(await claim()).toEqual([]);
    expect((await status()).last_error).toBe("no_longer_valid");
    await db().exec(
      `update auth.users set email='martin@example.invalid' where id='${id(U.plain)}'`,
    );
  });

  it("does not serve it once the invitation is no longer live", async () => {
    for (const set of [
      "status='cancelled'",
      "status='approved'",
      "expires_at=now()-interval '1 minute'",
    ]) {
      await db().exec("delete from private.mail_outbox");
      await invite(1, { expiresIn: "2 days" });
      await run();
      await db().exec(
        `update public.directory_access_requests set ${set} where id='${request(1)}'`,
      );
      expect(await claim()).toEqual([]);
    }
  });

  it("does not open the exception for any other kind", async () => {
    await invite(1, { expiresIn: "2 days" });
    await db().exec(
      `select private.enqueue_mail('${id(U.plain)}','meeting_reminder','meeting:x','{}'::jsonb);
       select private.enqueue_mail('${id(U.plain)}','google_identity','g','{}'::jsonb)`,
    );
    expect(await claim()).toEqual([]);
    expect(
      (
        await db().query<{ n: number }>(
          "select count(*)::int n from private.mail_outbox where status='cancelled'",
        )
      ).rows[0].n,
    ).toBe(2);
  });

  it("serves an invited person who already confirmed, and skips a muted inviter", async () => {
    await invite(1, { expiresIn: "2 days" });
    await invite(2, {
      user: U.musicResp,
      expiresIn: "-1 day",
      invitedAgo: "31 days",
      by: U.admin,
    });
    await db().exec(
      `update auth.users set email_confirmed_at=now() where id='${id(U.plain)}'`,
    );
    await x.w.as(
      U.admin,
      "select public.set_my_mail_muted(array['invitation_expired'])",
    );
    await run();
    const jobs = await claim();
    expect(jobs.map((j) => j.kind)).toEqual(["invitation_expiring"]);
    await db().exec(
      `update auth.users set email_confirmed_at=null where id='${id(U.plain)}'`,
    );
  });
});

describe("the migration", () => {
  it("can be applied twice without changing anything", async () => {
    const sql = readFileSync(MIGRATION, "utf8");
    const snapshot = async () =>
      (
        await db().query<{ s: string }>(
          `select md5(coalesce((select string_agg(pg_get_functiondef(p.oid),'|' order by p.oid::regprocedure::text) from pg_proc p where p.proname in ('dispatch_invitation_mails','invitation_team_names','claim_mail_emails')),'')
            ||(select string_agg(kind||class,',' order by kind) from private.mail_kinds)) s`,
        )
      ).rows[0].s;
    const before = await snapshot();
    await db().exec(sql);
    await db().exec(sql);
    expect(await snapshot()).toBe(before);
  });
});
