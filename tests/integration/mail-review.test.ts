import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { emptyBlock } from "@/lib/editor/model";
import { World, U, id, org } from "../helpers/access-world";

// Avisos tanda 2 (S1-S5 of odd/tasks/avisos-tanda-2.md): «Enviar a revisión»
// and «Devuelto» are also mailed. Always through the public RPCs
// submit_meeting_for_review and return_meeting_review. Fictitious data only.
const MIGRATION = "supabase/migrations/20270218123200_mail_review.sql";
const sender = "crono@example.invalid",
  origin = "https://crono.example.invalid";
const SECRET_REASON = "MOTIVO-PRIVADO-777",
  SECRET_TEXT = "TEXTO-DEL-BORRADOR-888";

let w: World;
const db = () => w.db;
// Who does what: the collaborator prepares drafts and sends them; the admin
// and the second publisher review them.
const collab = U.programCollab,
  admin = U.admin,
  publisher = U.programResp;

const meta = (title: string) =>
  JSON.stringify({
    title,
    date: "2026-12-27",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  });
const blocks = JSON.stringify([
  { ...emptyBlock(SECRET_TEXT), notes: SECRET_TEXT },
]);
const version = async (m: string) =>
  (
    await db().query<{ version: number }>(
      `select version from public.meetings where id='${m}'`,
    )
  ).rows[0].version;
// A meeting with a saved draft (titled «Borrador …»), made by the admin and
// edited by the collaborator.
let seq = 0;
const fresh = async () => {
  const created = await w.as<{ r: { meetingId: string; version: number } }>(
    admin,
    `select public.create_editor_meeting('${org}','${meta(`Programa ${++seq}`)}'::jsonb,null) r`,
  );
  const m = created.rows[0].r.meetingId;
  await w.as(
    collab,
    `select public.save_editor_snapshot('${m}',${await version(m)},'${meta(`Borrador ${seq}`)}'::jsonb,'${blocks}'::jsonb)`,
  );
  return m;
};
const submit = async (m: string, by: number = collab) =>
  w.as(
    by,
    `select public.submit_meeting_for_review('${m}',${await version(m)})`,
  );
const giveBack = (m: string, by: number = admin, reason = SECRET_REASON) =>
  w.as(by, `select public.return_meeting_review('${m}','${reason}')`);
const outcome = (p: Promise<unknown>) =>
  p.then(
    () => "ALLOWED",
    (e: Error) => e.message,
  );

type Mail = {
  user_id: string;
  class: string;
  fact: string;
  status: string;
  attempts: number;
  last_error: string | null;
  payload: Record<string, unknown>;
};
const mails = async (user?: number) =>
  (
    await db().query<Mail>(
      `select user_id,class,fact,status,attempts,last_error,payload from private.mail_outbox
        where kind='review' ${user ? `and user_id='${id(user)}'` : ""} order by created_at,id`,
    )
  ).rows;
const claim = async () => {
  await db().exec("set role service_role");
  try {
    return (
      await db().query<{ jobs: { kind: string; user_id?: string }[] }>(
        "select public.claim_mail_emails($1,$2,10) jobs",
        [sender, origin],
      )
    ).rows[0].jobs;
  } finally {
    await db().exec("reset role");
  }
};
const noticeKinds = async (user: number) =>
  (
    await db().query<{ kind: string }>(
      `select kind::text from public.assignment_notifications where user_id='${id(user)}' and kind::text like 'review_%' order by created_at,id`,
    )
  ).rows.map((r) => r.kind);
const reviewRow = async (m: string) =>
  (
    await db().query<{ status: string; submitted_at: string }>(
      `select status,submitted_at::text from private.meeting_reviews where meeting_id='${m}'`,
    )
  ).rows[0];

beforeAll(async () => {
  w = await World.create();
  await w.save(U.programCollab, null, [
    { team: w.teams.program, level: "collaborator" },
  ]);
  await w.save(U.programResp, null, [
    { team: w.teams.program, level: "responsible" },
  ]);
  await db().exec(`
    update auth.users set email='u'||right(id::text,3)||'@example.invalid',email_confirmed_at=now();
    update public.profiles set display_name='Laura Demo' where user_id='${id(collab)}';
    update public.profiles set display_name='Marta Demo' where user_id='${id(admin)}';
    update public.profiles set display_name='' where user_id='${id(publisher)}';
    insert into public.permission_grants(org_id,subject_user_id,permission,team_id)
     select '${org}','${id(publisher)}',p,null from unnest(array['plan','publish']::public.permission_action[]) p
     where not exists(select 1 from public.permission_grants g where g.org_id='${org}' and g.subject_user_id='${id(publisher)}' and g.permission=p and g.team_id is null);`);
}, 120_000);
afterAll(async () => await db().close());
beforeEach(async () => {
  await db().exec(
    `delete from private.mail_outbox; delete from private.mail_preferences;
     delete from public.assignment_notifications;
     update public.memberships set status='approved' where org_id='${org}';`,
  );
});

describe("registration", () => {
  it("is notice mail that a person can mute", async () => {
    expect(
      (
        await db().query(
          "select kind,class from private.mail_kinds where kind='review'",
        )
      ).rows,
    ).toEqual([{ kind: "review", class: "notice" }]);
    await w.as(admin, "select public.set_my_mail_muted(array['review'])");
    expect(
      (await w.as<{ m: string[] }>(admin, "select public.my_mail_muted() m"))
        .rows[0].m,
    ).toEqual(["review"]);
  });

  it("anon and a signed-in user cannot call the new functions", async () => {
    for (const who of [null, admin])
      for (const sql of [
        `select private.review_mail_open('${id(admin)}','pending:${id(1)}:1')`,
        "select private.queue_review_mail()",
      ])
        expect(await outcome(w.as(who, sql))).toMatch(
          /permission denied|does not exist/i,
        );
  });
});

describe("sent to review", () => {
  it("mails each publisher once and never the sender", async () => {
    const m = await fresh();
    await submit(m);
    const rows = await mails();
    expect(rows.map((r) => r.user_id).sort()).toEqual(
      [id(admin), id(publisher)].sort(),
    );
    expect(await mails(collab)).toEqual([]);
    const at = await db().query<{ us: string }>(
      `select (floor(extract(epoch from submitted_at)*1000000))::bigint::text us from private.meeting_reviews where meeting_id='${m}'`,
    );
    for (const r of rows) {
      expect(r).toMatchObject({
        class: "notice",
        status: "pending",
        fact: `pending:${m}:${at.rows[0].us}`,
      });
    }
    // Draft title (not the meeting's), the sender's first name, nothing else.
    expect(rows.find((r) => r.user_id === id(admin))!.payload).toEqual({
      type: "pending",
      meetingId: m,
      title: `Borrador ${seq}`,
      date: "2026-12-27",
      person: "Laura",
    });
  });

  it("leaves the name out when the sender has none", async () => {
    const m = await fresh();
    await w.as(
      publisher,
      `select public.submit_meeting_for_review('${m}',${await version(m)})`,
    );
    const mine = (await mails(admin))[0].payload;
    expect(mine).toEqual({
      type: "pending",
      meetingId: m,
      title: `Borrador ${seq}`,
      date: "2026-12-27",
    });
    expect(await mails(publisher)).toEqual([]);
  });

  it("a second «Enviar» while pending sends nothing new", async () => {
    const m = await fresh();
    await submit(m);
    await submit(m);
    await submit(m);
    expect(await mails()).toHaveLength(2);
  });

  it("a second «Enviar» with a new date corrects the mail that has not left", async () => {
    const m = await fresh();
    await submit(m);
    await db().exec(
      `update private.mail_outbox set attempts=1,status='retry' where kind='review' and user_id='${id(publisher)}'`,
    );
    await w.as(
      collab,
      `select public.save_editor_snapshot('${m}',${await version(m)},'${meta("Otro nombre").replace("2026-12-27", "2026-12-28")}'::jsonb,'${blocks}'::jsonb)`,
    );
    await submit(m);
    expect(await mails()).toHaveLength(2);
    expect((await mails(admin))[0]).toMatchObject({
      status: "pending",
      payload: { title: "Otro nombre", date: "2026-12-28", person: "Laura" },
    });
    // One that already began to leave keeps what it said.
    expect((await mails(publisher))[0].payload.date).toBe("2026-12-27");
  });

  it("goes again after a return and a new send, even if the first notice is unread", async () => {
    const m = await fresh();
    await submit(m);
    await giveBack(m);
    await submit(m);
    // The first in-app notice of each publisher is still unread: no second one.
    expect(await noticeKinds(publisher)).toEqual(["review_pending"]);
    const forPublisher = await mails(publisher);
    expect(forPublisher).toHaveLength(2);
    expect(forPublisher.map((r) => r.status)).toEqual(["cancelled", "pending"]);
    expect(forPublisher[0].last_error).toBe("replaced");
    expect(forPublisher[0].fact).not.toBe(forPublisher[1].fact);
  });

  it("does not carry the reason or draft text", async () => {
    const m = await fresh();
    await submit(m);
    await giveBack(m);
    const all = JSON.stringify(await mails());
    expect(all).not.toContain(SECRET_REASON);
    expect(all).not.toContain(SECRET_TEXT);
  });
});

describe("returned", () => {
  it("goes only to the sender, with the first name of who returned it", async () => {
    const m = await fresh();
    await submit(m);
    await db().exec("delete from private.mail_outbox");
    await giveBack(m);
    const rows = await mails();
    expect(rows).toHaveLength(1);
    const at = await db().query<{ us: string }>(
      `select (floor(extract(epoch from returned_at)*1000000))::bigint::text us from private.meeting_reviews where meeting_id='${m}'`,
    );
    expect(rows[0]).toMatchObject({
      user_id: id(collab),
      class: "notice",
      status: "pending",
      fact: `returned:${m}:${at.rows[0].us}`,
      payload: {
        type: "returned",
        meetingId: m,
        title: `Borrador ${seq}`,
        date: "2026-12-27",
        person: "Marta",
      },
    });
    expect(Object.keys(rows[0].payload).sort()).toEqual(
      ["date", "meetingId", "person", "title", "type"].sort(),
    );
    expect(JSON.stringify(rows)).not.toContain(SECRET_REASON);
    expect(JSON.stringify(rows)).not.toContain(SECRET_TEXT);
  });

  it("a repeated return changes nothing", async () => {
    const m = await fresh();
    await submit(m);
    await giveBack(m);
    const before = await mails();
    expect(await outcome(giveBack(m))).toMatch(/No pending review/);
    expect(await mails()).toEqual(before);
  });

  it("replaces the sender's unsent mail of a request, and the other way round", async () => {
    // The publisher sends it, the admin gets a request; the admin returns it
    // and the publisher gets the return.
    const m = await fresh();
    await submit(m, publisher);
    await giveBack(m, admin);
    expect((await mails(publisher)).map((r) => r.fact.split(":")[0])).toEqual([
      "returned",
    ]);
    // The admin now sends it: the publisher's unsent return is replaced.
    await submit(m, admin);
    expect(
      (await mails(publisher)).map((r) => [
        r.fact.split(":")[0],
        r.status,
        r.last_error,
      ]),
    ).toEqual([
      ["returned", "cancelled", "replaced"],
      ["pending", "pending", null],
    ]);
  });

  it("does not replace a mail that already began to send", async () => {
    const m = await fresh();
    await submit(m);
    await db().exec(
      `update private.mail_outbox set attempts=1,status='retry' where kind='review' and user_id='${id(publisher)}'`,
    );
    await giveBack(m);
    await submit(m);
    expect((await mails(publisher)).map((r) => r.status)).toEqual([
      "retry",
      "pending",
    ]);
  });
});

describe("still true at send time", () => {
  const sendable = async () =>
    (await claim()).filter((j) => j.kind === "review");

  it("goes out while that submission is pending", async () => {
    const m = await fresh();
    await submit(m);
    expect(await sendable()).toHaveLength(2);
    expect(m).toBeTruthy();
  });

  it("pending is cancelled once the draft was returned", async () => {
    const m = await fresh();
    await submit(m);
    await giveBack(m);
    const jobs = await sendable();
    // Only the return goes out; both requests are no longer true.
    expect(jobs).toHaveLength(1);
    const pending = (await mails()).filter((r) =>
      r.fact.startsWith("pending:"),
    );
    expect(pending.map((r) => [r.status, r.last_error])).toEqual([
      ["cancelled", "no_longer_valid"],
      ["cancelled", "no_longer_valid"],
    ]);
  });

  it("pending is cancelled when it is not that same submission any more", async () => {
    const m = await fresh();
    await submit(m);
    await db().exec(
      `update private.meeting_reviews set submitted_at=submitted_at+interval '1 second' where meeting_id='${m}'`,
    );
    expect(await sendable()).toEqual([]);
    expect((await mails()).map((r) => r.last_error)).toEqual([
      "no_longer_valid",
      "no_longer_valid",
    ]);
  });

  it("pending is cancelled when the meeting was published meanwhile", async () => {
    const m = await fresh();
    await submit(m);
    const snapshot = (
      await db().query<{ blocks: unknown }>(
        `select coalesce((select jsonb_agg(b) from jsonb_array_elements(private.editor_snapshot(m.id)->'blocks') b),'[]') blocks from public.meetings m where m.id='${m}'`,
      )
    ).rows[0].blocks;
    await w.as(
      admin,
      `select public.publish_editor_snapshot('${m}',${await version(m)},'${meta(`Borrador ${seq}`)}'::jsonb,'${JSON.stringify(snapshot)}'::jsonb)`,
    );
    expect(await reviewRow(m)).toBeUndefined();
    expect(await sendable()).toEqual([]);
    expect((await mails()).map((r) => r.status)).toEqual([
      "cancelled",
      "cancelled",
    ]);
  });

  it("both are cancelled when the meeting was cancelled meanwhile", async () => {
    const m = await fresh();
    await submit(m);
    await giveBack(m);
    await submit(m);
    await giveBack(m);
    await db().exec(
      `update public.meetings set status='cancelled' where id='${m}'`,
    );
    expect(await sendable()).toEqual([]);
    const open = (await mails()).filter((r) => r.status === "pending");
    expect(open).toEqual([]);
    const m2 = await fresh();
    await submit(m2);
    await db().exec(
      `update public.meetings set status='cancelled' where id='${m2}'`,
    );
    expect(await sendable()).toEqual([]);
    expect(
      (await mails())
        .filter((r) => r.fact.includes(m2))
        .map((r) => r.last_error),
    ).toEqual(["no_longer_valid", "no_longer_valid"]);
  });

  it("pending is cancelled when the person can no longer publish", async () => {
    const m = await fresh();
    await submit(m);
    await db().exec(
      `delete from public.permission_grants where subject_user_id='${id(publisher)}' and permission='publish' and team_id is null`,
    );
    try {
      expect(await sendable()).toHaveLength(1);
      expect(await mails(publisher)).toMatchObject([
        { status: "cancelled", last_error: "no_longer_valid" },
      ]);
    } finally {
      await db().exec(
        `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(publisher)}','publish',null)`,
      );
    }
  });

  it("pending is not sent to a publisher who cannot read that meeting", async () => {
    // A private team rehearsal: org-wide «publish» does not open it.
    const m = await fresh();
    await submit(m);
    await db().exec(
      `update public.meetings set owner_team_id='${w.teams.music}' where id='${m}'`,
    );
    expect(await sendable()).toHaveLength(1);
    expect(await mails(admin)).toMatchObject([{ status: "processing" }]);
    expect(await mails(publisher)).toMatchObject([
      { status: "cancelled", last_error: "no_longer_valid" },
    ]);
  });

  it("puts the caller back after asking as the recipient", async () => {
    const m = await fresh();
    await submit(m);
    const fact = (await mails(admin))[0].fact;
    for (const f of [fact, "pending:not-a-uuid:1"]) {
      const { rows } = await db().query<{ sub: string }>(
        `with c as materialized (select set_config('request.jwt.claim.sub','before',false)),
              o as materialized (select private.review_mail_open('${id(admin)}','${f}') from c)
         select current_setting('request.jwt.claim.sub') sub from o`,
      );
      expect(rows[0].sub).toBe("before");
    }
    await db().exec("select set_config('request.jwt.claim.sub','',false)");
  });

  it("someone from another organization is never a recipient", async () => {
    const m = await fresh();
    await submit(m);
    const fact = (await mails(admin))[0].fact;
    const other = (
      await db().query<{ user_id: string }>(
        `select user_id from public.memberships where org_id<>'${org}' limit 1`,
      )
    ).rows[0];
    expect(other).toBeDefined();
    expect((await mails()).some((r) => r.user_id === other.user_id)).toBe(
      false,
    );
    expect(
      (
        await db().query<{ o: boolean }>(
          `select private.review_mail_open('${other.user_id}','${fact}') o`,
        )
      ).rows[0].o,
    ).toBe(false);
  });

  it("returned goes out while that return is the state and the sender can still edit", async () => {
    const m = await fresh();
    await submit(m);
    await db().exec("delete from private.mail_outbox");
    await giveBack(m);
    const jobs = await sendable();
    expect(jobs).toHaveLength(1);
    expect(jobs[0].user_id ?? id(collab)).toBe(id(collab));
  });

  it("returned is cancelled when the draft was sent again", async () => {
    const m = await fresh();
    await submit(m);
    await db().exec("delete from private.mail_outbox");
    await giveBack(m);
    await submit(m);
    const jobs = await sendable();
    // The new requests go out; the return is no longer the state.
    expect(jobs).toHaveLength(2);
    expect((await mails(collab)).map((r) => [r.status, r.last_error])).toEqual([
      ["cancelled", "no_longer_valid"],
    ]);
  });

  it("returned is cancelled when it is not that same return any more", async () => {
    const m = await fresh();
    await submit(m);
    await db().exec("delete from private.mail_outbox");
    await giveBack(m);
    await db().exec(
      `update private.meeting_reviews set returned_at=returned_at+interval '1 second' where meeting_id='${m}'`,
    );
    expect(await sendable()).toEqual([]);
    expect((await mails(collab))[0].last_error).toBe("no_longer_valid");
  });

  it("returned is cancelled when the meeting was cancelled", async () => {
    const m = await fresh();
    await submit(m);
    await db().exec("delete from private.mail_outbox");
    await giveBack(m);
    await db().exec(
      `update public.meetings set status='cancelled' where id='${m}'`,
    );
    expect(await sendable()).toEqual([]);
    expect((await mails(collab))[0].last_error).toBe("no_longer_valid");
  });

  it("returned is cancelled when the sender can no longer edit it", async () => {
    const m = await fresh();
    await submit(m);
    await db().exec("delete from private.mail_outbox");
    await giveBack(m);
    // Take the sender's «plan» grants away and put the same rows back after.
    await db().exec(
      `create temp table kept_grants as select * from public.permission_grants where subject_user_id='${id(collab)}' and permission='plan';
       delete from public.permission_grants where subject_user_id='${id(collab)}' and permission='plan'`,
    );
    try {
      expect(await sendable()).toEqual([]);
      expect((await mails(collab))[0]).toMatchObject({
        status: "cancelled",
        last_error: "no_longer_valid",
      });
    } finally {
      await db().exec(
        `insert into public.permission_grants select * from kept_grants; drop table kept_grants`,
      );
    }
  });

  it("returned is cancelled when the sender is no longer approved", async () => {
    const m = await fresh();
    await submit(m);
    await db().exec("delete from private.mail_outbox");
    await giveBack(m);
    await db().exec(
      `update public.memberships set status='suspended' where org_id='${org}' and user_id='${id(collab)}'`,
    );
    expect(await sendable()).toEqual([]);
    expect((await mails(collab))[0].last_error).toBe("no_longer_valid");
  });

  it("is not sent to someone who muted it", async () => {
    const m = await fresh();
    await submit(m);
    await w.as(admin, "select public.set_my_mail_muted(array['review'])");
    expect(await sendable()).toHaveLength(1);
    expect(await mails(admin)).toMatchObject([
      { status: "cancelled", last_error: "muted_by_user" },
    ]);
  });

  it("a send that already began goes to review", async () => {
    const m = await fresh();
    await submit(m);
    expect(await sendable()).toHaveLength(2);
    await giveBack(m);
    await db().exec(
      `update private.mail_outbox set lease_until=clock_timestamp()-interval '1 minute' where kind='review' and fact like 'pending:%'`,
    );
    await sendable();
    expect(
      (await mails())
        .filter((r) => r.fact.startsWith("pending:"))
        .map((r) => r.status),
    ).toEqual(["review", "review"]);
  });
});

describe("safety", () => {
  it("an error in the queue does not block sending or returning", async () => {
    await db().exec("delete from private.mail_kinds where kind='review'");
    try {
      const m = await fresh();
      expect(await outcome(submit(m))).toBe("ALLOWED");
      expect(await outcome(giveBack(m))).toBe("ALLOWED");
      expect(await mails()).toEqual([]);
      expect((await reviewRow(m)).status).toBe("returned");
    } finally {
      await db().exec(
        "insert into private.mail_kinds(kind,class) values('review','notice')",
      );
    }
  });

  it("the in-app notices are unchanged", async () => {
    const m = await fresh();
    await submit(m);
    await giveBack(m);
    expect(await noticeKinds(admin)).toEqual(["review_pending"]);
    expect(await noticeKinds(publisher)).toEqual(["review_pending"]);
    expect(await noticeKinds(collab)).toEqual(["review_returned"]);
    const returned = (
      await db().query<{ payload_json: Record<string, unknown> }>(
        `select payload_json from public.assignment_notifications where user_id='${id(collab)}' and kind::text='review_returned'`,
      )
    ).rows[0].payload_json;
    expect(returned.reason).toBe(SECRET_REASON);
  });

  it("the public functions keep their permissions", async () => {
    const m = await fresh();
    expect(await outcome(submit(m, U.viewer))).toMatch(/Forbidden/);
    await submit(m);
    expect(await outcome(giveBack(m, collab))).toMatch(/Forbidden/);
    expect(await mails(U.viewer)).toEqual([]);
  });
});

describe("the migration", () => {
  it("can be applied twice without changing anything", async () => {
    const sql = readFileSync(MIGRATION, "utf8");
    const snapshot = async () =>
      (
        await db().query<{ s: string }>(
          `select md5(coalesce((select string_agg(pg_get_functiondef(p.oid),'|' order by p.oid::regprocedure::text) from pg_proc p where p.proname in ('queue_review_mail','review_mail_open','claim_mail_emails')),'')
            ||(select string_agg(kind||class,',' order by kind) from private.mail_kinds)
            ||(select string_agg(tgname,',' order by tgname) from pg_trigger where not tgisinternal)) s`,
        )
      ).rows[0].s;
    const before = await snapshot();
    await db().exec(sql);
    await db().exec(sql);
    expect(await snapshot()).toBe(before);
  });
});

// T5 (S13): whoever sent the draft hears that somebody else published it.
describe("«Se publicó tu borrador»", () => {
  const draftOf = async (m: string) =>
    (
      await db().query<{ d: string }>(
        `select draft_revision_id d from public.meetings where id='${m}'`,
      )
    ).rows[0].d;
  const publish = async (m: string, by: number) =>
    w.as(
      by,
      `select public.publish_revision('${m}','${await draftOf(m)}',${await version(m)})`,
    );
  const published = async () =>
    (
      await db().query<{
        user_id: string;
        meeting_id: string;
        payload_json: Record<string, unknown>;
      }>(
        "select user_id,meeting_id,payload_json from public.assignment_notifications where kind::text='review_published'",
      )
    ).rows;
  const allMail = async () =>
    (
      await db().query<{ n: number }>(
        "select count(*)::int n from private.mail_outbox",
      )
    ).rows[0].n;

  it("tells only the sender, with title, date and time, and mails nothing", async () => {
    const m = await fresh();
    await submit(m);
    const queued = await allMail();
    await publish(m, publisher);
    expect(await published()).toEqual([
      {
        user_id: id(collab),
        meeting_id: m,
        payload_json: {
          title: `Borrador ${seq}`,
          date: "2026-12-27",
          time: "10:00",
        },
      },
    ]);
    expect(await reviewRow(m)).toBeUndefined();
    expect(await allMail()).toBe(queued);
  });

  it("also after the draft was returned and then published by another", async () => {
    const m = await fresh();
    await submit(m);
    await giveBack(m);
    await publish(m, admin);
    expect((await published()).map((n) => n.user_id)).toEqual([id(collab)]);
  });

  it("says nothing when the sender publishes it", async () => {
    const m = await fresh();
    await submit(m, admin);
    await publish(m, admin);
    expect(await published()).toEqual([]);
    expect(await reviewRow(m)).toBeUndefined();
  });

  it("says nothing about a draft nobody sent", async () => {
    const m = await fresh();
    await publish(m, admin);
    expect(await published()).toEqual([]);
  });

  it("says nothing to an account that is no longer approved", async () => {
    const m = await fresh();
    await submit(m);
    await db().exec(
      `update public.memberships set status='suspended' where user_id='${id(collab)}'`,
    );
    await publish(m, admin);
    expect(await published()).toEqual([]);
  });
});
