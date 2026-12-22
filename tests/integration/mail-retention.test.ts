import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { e18World, U } from "../helpers/e18-world";
import { id, org } from "../helpers/access-world";

// Owner decision of 22/12/2026: mail records are kept 90 days. The daily job
// clears the three queues, except work still open and mail about a date to come.
let x: Awaited<ReturnType<typeof e18World>>;
const db = () => x.w.db;
const NOW = "2031-06-01 06:00:00+00";
const OLD = "2031-03-03 05:59:00+00"; // 90 days and one minute before.
const RECENT = "2031-03-03 06:01:00+00"; // One minute short of 90 days.
const meeting = id(960),
  revision = id(961),
  participant = id(962),
  request = id(963);

const mail = (
  fact: string,
  created: string,
  payload: object = {},
  status = "accepted",
  kind = "review",
) =>
  db().query(
    `insert into private.mail_outbox(user_id,kind,class,fact,payload,status,created_at)
     select $1,$2,k.class,$3,$4,$5,$6 from private.mail_kinds k where k.kind=$2`,
    [id(U.admin), kind, fact, JSON.stringify(payload), status, created],
  );
const facts = async () =>
  (
    await db().query<{ fact: string }>(
      "select fact from private.mail_outbox order by fact",
    )
  ).rows.map((r) => r.fact);
const assignmentMail = (fact: string, created: string, status = "accepted") =>
  db().query(
    `insert into private.assignment_email_outbox(org_id,user_id,meeting_id,kind,fact,version,items,status,created_at)
     values($1,$2,$3,'assigned',$4,'1','[]',$5,$6)`,
    [org, id(U.admin), meeting, fact, status, created],
  );
const purge = async () =>
  (
    await db().query<{ n: number }>(
      `select private.purge_old_mail('${NOW}'::timestamptz) n`,
    )
  ).rows[0].n;

beforeAll(async () => {
  x = await e18World();
}, 120_000);
afterAll(async () => await db().close());
beforeEach(async () => {
  await db().exec(
    "delete from private.mail_outbox; delete from private.assignment_email_outbox;",
  );
});

describe("mail records after 90 days", () => {
  it("go away once settled, whatever the result, and newer ones stay", async () => {
    for (const status of ["accepted", "review", "failed", "cancelled"])
      await mail(`old-${status}`, OLD, {}, status);
    await mail("recent", RECENT);
    expect(await purge()).toBe(4);
    expect(await facts()).toEqual(["recent"]);
    expect(await purge()).toBe(0);
  });

  it("stay while the send is still open", async () => {
    for (const status of ["pending", "processing", "retry"])
      await mail(status, OLD, {}, status);
    expect(await purge()).toBe(0);
    expect(await facts()).toEqual(["pending", "processing", "retry"]);
  });

  it("stay while their meeting or month is still to come", async () => {
    await mail("meeting-today", OLD, { date: "2031-06-01" });
    await mail("meeting-past", OLD, { date: "2031-05-31" });
    await mail("month-now", OLD, { month: "2031-06-01" }, "accepted", "days");
    await mail("month-past", OLD, { month: "2031-05-01" }, "accepted", "days");
    expect(await purge()).toBe(2);
    expect(await facts()).toEqual(["meeting-today", "month-now"]);
  });

  it("covers the assignment queue too", async () => {
    await assignmentMail("old", OLD);
    await assignmentMail("open", OLD, "pending");
    await assignmentMail("recent", RECENT);
    expect(await purge()).toBe(1);
    const { rows } = await db().query(
      "select fact from private.assignment_email_outbox order by fact",
    );
    expect(rows).toEqual([{ fact: "open" }, { fact: "recent" }]);
  });

  describe("in the feedback queue", () => {
    const state = async () =>
      (
        await db().query(
          `select (select count(*)::int from private.feedback_email_outbox) mails,
            (select count(recipient_email)::int from private.feedback_email_outbox) addresses,
            (select count(*)::int from private.feedback_email_attempts) attempts,
            (select count(*)::int from private.feedback_requests) requests`,
        )
      ).rows[0];
    const sent = async (o: { answered: boolean; acceptedAt?: string }) =>
      db().exec(`
        set session_replication_role=replica;
        insert into private.feedback_requests(id,participant_id,meeting_id,org_id,user_id,due_at,submitted_at)
          values('${request}','${participant}','${meeting}','${org}','${id(U.admin)}','2031-02-03',${o.answered ? "'2031-02-04'" : "null"});
        set session_replication_role=origin;
        insert into private.feedback_email_outbox(request_id,status,recipient_email,created_at,accepted_at)
          values('${request}','accepted','a@example.invalid','${OLD}','${o.acceptedAt ?? OLD}');
        insert into private.feedback_email_attempts(request_id,attempt,lease_token) values('${request}',1,gen_random_uuid());`);

    beforeAll(async () => {
      await db().exec(`
        insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Reunión','2031-02-02','10:00');
        insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
          values('${revision}','${org}','${meeting}',1,'${id(U.admin)}','2031-02-02 13:00+00','Reunión','2031-02-02','10:00');`);
    });
    beforeEach(async () => {
      await db().exec(`
        delete from public.personal_notifications where feedback_request_id='${request}';
        delete from private.feedback_email_attempts; delete from private.feedback_email_outbox;
        set session_replication_role=replica;
        delete from private.feedback_requests;
        set session_replication_role=origin;`);
    });

    it("an answered request loses its mail and attempts, not the request", async () => {
      await sent({ answered: true });
      expect(await purge()).toBe(1);
      expect(await state()).toEqual({
        mails: 0,
        addresses: 0,
        attempts: 0,
        requests: 1,
      });
    });

    it("an unanswered one only forgets the address, so a new notice sends no second mail", async () => {
      await sent({ answered: false });
      expect(await purge()).toBe(0);
      const kept = { mails: 1, addresses: 0, attempts: 0, requests: 1 };
      expect(await state()).toEqual(kept);
      await db().exec(
        `insert into public.personal_notifications(org_id,user_id,feedback_request_id) values('${org}','${id(U.admin)}','${request}')`,
      );
      expect(await state()).toEqual(kept);
      const { rows } = await db().query(
        "select status from private.feedback_email_outbox",
      );
      expect(rows).toEqual([{ status: "accepted" }]);
    });

    it("the 90 days count from the send, not from when it was queued", async () => {
      await sent({ answered: true, acceptedAt: RECENT });
      expect(await purge()).toBe(0);
      expect(await state()).toMatchObject({ mails: 1, addresses: 1 });
    });
  });

  it("nobody but the database can run it", async () => {
    for (const who of [null, U.admin])
      expect(
        await x.outcome(who, "select private.purge_old_mail(now())"),
      ).toMatch(/permission denied/i);
    const { rows } = await db().query(
      "select r.rolname from pg_roles r where r.rolname in('anon','authenticated','service_role') and has_function_privilege(r.rolname,'private.purge_old_mail(timestamptz)','execute')",
    );
    expect(rows).toEqual([]);
  });
});
