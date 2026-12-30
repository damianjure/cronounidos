import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { e18World, P, U, meeting } from "../helpers/e18-world";
import { id, org } from "../helpers/access-world";

// Tanda 4 of docs/PLAN-CORREOS.md: mail 07, «Pedido». One mail kind, `request`
// (class notice), queued from the in-app notice of each request that waits for
// an answer: «Te proponen de responsable», «Te ofrecen una tarea», «Pidieron
// revisar una cuenta» and «Letras para revisar». The worker does not send it
// once the request is no longer open.
const MIGRATION = "supabase/migrations/20270218122600_mail_requests.sql";
const sender = "crono@example.invalid",
  origin = "https://crono.example.invalid";

let x: Awaited<ReturnType<typeof e18World>>;
const db = () => x.w.db;
const song = id(310);

type Row = {
  user_id: string;
  kind: string;
  class: string;
  fact: string;
  payload: Record<string, unknown>;
};
const queued = async (user?: number) =>
  (
    await db().query<Row>(
      `select user_id,kind,class,fact,payload from private.mail_outbox where kind='request' ${user ? `and user_id='${id(user)}'` : ""} order by fact`,
    )
  ).rows;
type Job = {
  kind: string;
  recipient: string;
  payload: Record<string, unknown>;
};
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
const state = async () =>
  (
    await db().query<{ status: string; last_error: string | null }>(
      "select status,last_error from private.mail_outbox where kind='request' order by created_at,id",
    )
  ).rows;

beforeAll(async () => {
  x = await e18World();
  await db().exec(`
    update public.profiles set display_name='Laura Méndez' where user_id='${id(U.admin)}';
    update auth.users set email='u'||right(id::text,3)||'@example.invalid',email_confirmed_at=now();`);
}, 120_000);
afterAll(async () => await db().close());
beforeEach(async () => {
  await db().exec(
    `delete from private.mail_outbox; delete from private.mail_preferences;
     delete from public.team_responsible_proposals;
     delete from public.assignment_notifications;
     update public.memberships set status='approved' where org_id='${org}';`,
  );
});

const propose = (user: number, on = true) =>
  x.w.as(
    U.admin,
    `select public.set_team_responsible('${x.teams.sound}','${id(user)}',${on})`,
  );
const proposalOf = async (user: number) =>
  (
    await db().query<{ id: string }>(
      `select id from public.team_responsible_proposals where user_id='${id(user)}' and status='pending'`,
    )
  ).rows[0]?.id;

describe("registration", () => {
  it("is one notice kind, so one switch in Mi cuenta", async () => {
    const { rows } = await db().query(
      "select kind,class from private.mail_kinds where kind='request'",
    );
    expect(rows).toEqual([{ kind: "request", class: "notice" }]);
    await x.w.as(U.plain, "select public.set_my_mail_muted(array['request'])");
    expect(
      (
        await x.w.as<{ m: string[] }>(
          U.plain,
          "select public.my_mail_muted() m",
        )
      ).rows[0].m,
    ).toEqual(["request"]);
  });

  it("anon and a signed-in user cannot call the new functions", async () => {
    for (const who of [null, U.admin])
      for (const sql of [
        `select private.request_mail_open('${id(U.plain)}','responsible:${id(1)}')`,
        "select private.queue_request_mail()",
      ])
        expect(await x.outcome(who, sql)).toMatch(
          /permission denied|does not exist/i,
        );
  });
});

describe("«Te proponen de responsable»", () => {
  it("is queued once, to the proposed person, with names only", async () => {
    await propose(U.soundCollab);
    const rows = await queued();
    expect(rows).toHaveLength(1);
    const pid = await proposalOf(U.soundCollab);
    expect(rows[0]).toMatchObject({
      user_id: id(U.soundCollab),
      class: "notice",
      fact: `responsible:${pid}`,
    });
    expect(rows[0].payload).toMatchObject({ type: "responsible" });
    expect(rows[0].payload.team).toBeTruthy();
    expect(JSON.stringify(rows[0].payload)).not.toMatch(/@/);
  });

  it("goes out while the proposal is open", async () => {
    await propose(U.soundCollab);
    const jobs = await claim();
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ kind: "request" });
  });

  it("is not sent once the person answered", async () => {
    await propose(U.soundCollab);
    const pid = await proposalOf(U.soundCollab);
    await x.w.as(
      U.soundCollab,
      `select public.respond_team_responsible('${pid}',false)`,
    );
    expect(await claim()).toEqual([]);
    expect(await state()).toEqual([
      { status: "cancelled", last_error: "no_longer_valid" },
    ]);
  });

  it("is not sent once the proposal was withdrawn", async () => {
    await propose(U.soundCollab);
    await propose(U.soundCollab, false);
    expect(await claim()).toEqual([]);
    expect(await state()).toEqual([
      { status: "cancelled", last_error: "no_longer_valid" },
    ]);
  });

  it("is not sent to a suspended person", async () => {
    await propose(U.soundCollab);
    await db().exec(
      `update public.memberships set status='suspended' where org_id='${org}' and user_id='${id(U.soundCollab)}'`,
    );
    expect(await claim()).toEqual([]);
    expect(await state()).toEqual([
      { status: "cancelled", last_error: "no_longer_valid" },
    ]);
  });

  it("a send that already began goes to review when the request closes", async () => {
    await propose(U.soundCollab);
    expect(await claim()).toHaveLength(1);
    const pid = await proposalOf(U.soundCollab);
    await x.w.as(
      U.soundCollab,
      `select public.respond_team_responsible('${pid}',false)`,
    );
    await db().exec(
      "update private.mail_outbox set lease_until=clock_timestamp()-interval '1 minute' where kind='request'",
    );
    expect(await claim()).toEqual([]);
    expect(await state()).toEqual([
      { status: "review", last_error: "no_longer_valid" },
    ]);
  });

  it("a corrupt fact or an internal error cancels only that mail", async () => {
    await propose(U.soundCollab);
    await db().exec(
      `insert into private.mail_outbox(user_id,kind,class,fact,payload) values('${id(U.plain)}','request','notice','responsible:not-a-uuid','{}')`,
    );
    const jobs = await claim();
    expect(jobs.map((j) => j.recipient).length).toBe(1);
    expect(
      (
        await db().query<{ status: string }>(
          `select status from private.mail_outbox where fact='responsible:not-a-uuid'`,
        )
      ).rows[0].status,
    ).toBe("cancelled");
    // A table that cannot be read stops that one check, not the worker.
    await db().exec(
      `delete from private.mail_outbox;
       alter table public.team_responsible_proposals rename to trp_hidden;`,
    );
    try {
      await db().exec(
        `insert into private.mail_outbox(user_id,kind,class,fact,payload) values
         ('${id(U.plain)}','request','notice','responsible:${id(5)}','{}'),
         ('${id(U.soundCollab)}','google_identity','account','x','{"action":"connected","at":"2026-12-21T10:00:00Z"}')`,
      );
      const got = await claim();
      expect(got.map((j) => j.kind)).toEqual(["google_identity"]);
    } finally {
      await db().exec(
        "alter table public.trp_hidden rename to team_responsible_proposals",
      );
    }
  });

  it("the notice is still created when the mail kind is missing", async () => {
    await db().exec("delete from private.mail_kinds where kind='request'");
    try {
      await propose(U.soundCollab);
      expect(
        (
          await db().query(
            `select 1 from public.assignment_notifications where kind='responsible_proposed' and user_id='${id(U.soundCollab)}'`,
          )
        ).rows,
      ).toHaveLength(1);
      expect(await queued()).toEqual([]);
    } finally {
      await db().exec(
        "insert into private.mail_kinds(kind,class) values('request','notice')",
      );
    }
  });

  it("an unconfirmed address gets the invitation mail but not a request", async () => {
    const person = id(990);
    await db().exec(
      `update auth.users set email_confirmed_at=null where id='${id(U.plain)}';
       insert into public.people(id,org_id,first_name,last_name) values('${person}','${org}','Martín','Demo') on conflict do nothing;
       insert into public.directory_access_requests(id,org_id,person_id,email,requested_role,team_id,area_levels,status,user_id,created_by,invited_at,expires_at)
       values('${id(991)}','${org}','${person}',(select email from auth.users where id='${id(U.plain)}'),'member',null,'[]'::jsonb,'pending','${id(U.plain)}','${id(U.admin)}',now()-interval '27 days',now()+interval '2 days')`,
    );
    try {
      await db().query("select private.dispatch_invitation_mails(now())");
      await propose(U.plain);
      const kinds = (await claim()).map((j) => j.kind);
      expect(kinds).toEqual(["invitation_expiring"]);
    } finally {
      await db().exec(
        `delete from public.directory_access_requests where id='${id(991)}';
         update auth.users set email_confirmed_at=now() where id='${id(U.plain)}'`,
      );
    }
  });

  it("a muted person gets nothing", async () => {
    await x.w.as(
      U.soundCollab,
      "select public.set_my_mail_muted(array['request'])",
    );
    await propose(U.soundCollab);
    expect(await claim()).toEqual([]);
    expect(await state()).toEqual([
      { status: "cancelled", last_error: "muted_by_user" },
    ]);
  });
});

describe("«Te ofrecen una tarea»", () => {
  const offer = async (title: string) => {
    const t = await x.task(
      x.teams.music,
      title,
      [P.musicCollab],
      P.musicCollab,
    );
    await x.w.as(U.musicCollab, `select public.task_cant_do('${t}','Viajo')`);
    await x.w.as(
      U.musicResp,
      `select public.propose_task_responsible('${t}','${P.musicResp}')`,
    );
    const h = (
      await db().query<{ id: string }>(
        `select id from public.area_task_handoffs where task_id='${t}' and status='pending'`,
      )
    ).rows[0].id;
    return { t, h };
  };

  it("is queued once, to the offered person, with the task, team and date", async () => {
    const { h } = await offer("Sonido de sala");
    const rows = await queued();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      user_id: id(U.musicResp),
      fact: `task:${h}`,
    });
    expect(rows[0].payload).toMatchObject({
      type: "task",
      activity: "Sonido de sala",
      meetingId: meeting,
      title: "Domingo 1",
    });
    expect(rows[0].payload).not.toHaveProperty("person");
    expect(rows[0].payload.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(JSON.stringify(rows[0].payload)).not.toMatch(/@/);
    expect(await claim()).toHaveLength(1);
  });

  it("is not sent once the offer was withdrawn", async () => {
    const { h } = await offer("Sonido de sala");
    await x.w.as(
      U.musicResp,
      `select public.cancel_task_responsible_proposal('${h}')`,
    );
    expect(await claim()).toEqual([]);
    expect(await state()).toEqual([
      { status: "cancelled", last_error: "no_longer_valid" },
    ]);
  });

  it("is not sent once the person answered", async () => {
    const { h } = await offer("Sonido de sala");
    await x.w.as(
      U.musicResp,
      `select public.respond_task_responsible('${h}',false)`,
    );
    expect(await claim()).toEqual([]);
  });

  it("is not sent once the task was cancelled", async () => {
    const { t } = await offer("Sonido de sala");
    await db().exec(
      `update public.area_tasks set status='cancelled' where id='${t}'`,
    );
    expect(await claim()).toEqual([]);
  });
});

describe("«Pidieron revisar una cuenta»", () => {
  const ask = async () => {
    await x.w.as(
      U.admin,
      `select public.set_member_status('${org}','${id(U.plain)}','suspended')`,
    );
    await x.w.as(U.plain, "select public.request_account_review()");
  };

  it("goes only to whoever can approve accounts (A1)", async () => {
    await ask();
    const rows = await queued();
    expect(rows.map((r) => r.user_id)).toEqual([id(U.admin)]);
    expect(rows[0].payload).toMatchObject({
      type: "account",
      person: "Ana Demo",
    });
    expect(await queued(U.musicResp)).toEqual([]);
    expect(await queued(U.plain)).toEqual([]);
  });

  it("says which account and, only when it was refused, since when", async () => {
    await ask();
    const [suspended] = await queued();
    expect(suspended.payload).toEqual({
      type: "account",
      person: "Ana Demo",
      userId: id(U.plain),
    });
    await db().exec(`
      delete from private.mail_outbox;
      delete from public.assignment_notifications where kind='account_review_requested';
      update public.memberships set rejected_at='2026-12-29T15:00:00Z' where user_id='${id(U.plain)}'`);
    await x.w.as(U.plain, "select public.request_account_review()");
    expect((await queued())[0].payload).toMatchObject({
      userId: id(U.plain),
      rejectedOn: "2026-12-29",
    });
  });

  it("is not sent once an administrator left the account as it is", async () => {
    await ask();
    await x.w.as(
      U.admin,
      `select public.dismiss_account_review('${org}','${id(U.plain)}')`,
    );
    expect(await claim()).toEqual([]);
  });

  it("is not queued for a notice sent to someone who cannot approve", async () => {
    await db().exec(
      `insert into public.assignment_notifications(org_id,user_id,meeting_id,kind,payload_json)
       values('${org}','${id(U.musicResp)}',null,'account_review_requested','{"title":"x","date":"2027-01-01","person":"Ana Demo","requested_by":"${id(U.plain)}"}')`,
    );
    expect(await queued()).toEqual([]);
  });

  it("is not sent once the account was reactivated (A2)", async () => {
    await ask();
    await x.w.as(
      U.admin,
      `select public.approve_member('${org}','${id(U.plain)}','member')`,
    );
    expect(await claim()).toEqual([]);
    expect(await state()).toEqual([
      { status: "cancelled", last_error: "no_longer_valid" },
    ]);
  });

  it("goes out while the account is still suspended", async () => {
    await ask();
    expect(await claim()).toHaveLength(1);
  });
});

describe("«Letras para revisar»", () => {
  const MM = U.pastor;
  const correct = (t: string) =>
    x.w.as(
      U.musicResp,
      `select public.save_song_lyrics('${org}','${song}','${t}')`,
    );
  beforeAll(async () => {
    await x.w.save(MM, null, [
      { team: x.teams.multimedia, level: "responsible" },
    ]);
    await db().exec(`
      insert into public.songs(id,org_id,title,lyrics) values('${song}','${org}','Canción ficticia','Letra vieja');
      insert into public.repertoire_items(meeting_id,org_id,song_id,position,block_key) values('${meeting}','${org}','${song}',0,'${id(320)}');`);
  });

  it("is queued once per notice, to the Multimedia people who got it", async () => {
    await correct("Letra uno");
    const rows = await queued();
    expect(rows.map((r) => r.user_id)).toEqual([id(MM)]);
    expect(rows[0].payload).toMatchObject({
      type: "lyrics",
      meetingId: meeting,
      title: "Domingo 1",
      songs: 1,
    });
    expect(JSON.stringify(rows[0].payload)).not.toContain("Letra uno");
    expect(rows[0].fact).toBe(`lyrics:${meeting}`);
    // A second correction while the notice is unread makes no new notice, so no new mail.
    await correct("Letra dos");
    expect(await queued()).toHaveLength(1);
  });

  it("a second correction after the notice was read does not queue a second mail", async () => {
    await correct("Letra cinco");
    await db().exec(
      "update public.assignment_notifications set read_at=now() where kind='lyrics_review_pending'",
    );
    await correct("Letra seis");
    const notices = await db().query(
      "select 1 from public.assignment_notifications where kind='lyrics_review_pending' and user_id='" +
        id(MM) +
        "'",
    );
    expect(notices.rows).toHaveLength(2);
    expect(await queued()).toHaveLength(1);
  });

  it("is not sent to a suspended person", async () => {
    await correct("Letra siete");
    await db().exec(
      `update public.memberships set status='suspended' where org_id='${org}' and user_id='${id(MM)}'`,
    );
    expect(await claim()).toEqual([]);
    expect(await state()).toEqual([
      { status: "cancelled", last_error: "no_longer_valid" },
    ]);
  });

  it("is not sent to someone no longer in Multimedia", async () => {
    await correct("Letra ocho");
    await x.w.save(MM, null, []);
    try {
      expect(await claim()).toEqual([]);
      expect(await state()).toEqual([
        { status: "cancelled", last_error: "no_longer_valid" },
      ]);
    } finally {
      await x.w.save(MM, null, [
        { team: x.teams.multimedia, level: "responsible" },
      ]);
    }
  });

  it("is not sent once the meeting is closed", async () => {
    await correct("Letra nueve");
    await db().exec(
      `insert into public.meeting_live_state(meeting_id,org_id,revision_id,status,started_at,closed_at,version)
       values('${meeting}','${org}','${id(701)}','finished',now()-interval '2 hours',now()-interval '1 hour',1)`,
    );
    try {
      expect(await claim()).toEqual([]);
      expect(await state()).toEqual([
        { status: "cancelled", last_error: "no_longer_valid" },
      ]);
    } finally {
      await db().exec(
        `delete from public.meeting_live_state where meeting_id='${meeting}'`,
      );
    }
  });

  it("is not sent once Multimedia reviewed it", async () => {
    await correct("Letra tres");
    await x.w.as(
      MM,
      `select public.mark_lyrics_reviewed('${meeting}','${song}','reviewed')`,
    );
    expect(await claim()).toEqual([]);
    expect(await state()).toEqual([
      { status: "cancelled", last_error: "no_longer_valid" },
    ]);
  });

  it("goes out while the review is pending", async () => {
    await correct("Letra cuatro");
    expect(await claim()).toHaveLength(1);
  });
});

describe("the migration", () => {
  it("can be applied twice without changing anything", async () => {
    const sql = readFileSync(MIGRATION, "utf8");
    const snapshot = async () =>
      (
        await db().query<{ s: string }>(
          `select md5(coalesce((select string_agg(pg_get_functiondef(p.oid),'|' order by p.oid::regprocedure::text) from pg_proc p where p.proname in ('queue_request_mail','request_mail_open','claim_mail_emails')),'')
            ||(select string_agg(kind||class,',' order by kind) from private.mail_kinds)
            ||(select string_agg(tgname,',' order by tgname) from pg_trigger where not tgisinternal)) s`,
        )
      ).rows[0].s;
    // Later migrations patch these functions: compare its first run and its second.
    await db().exec(sql);
    const before = await snapshot();
    await db().exec(sql);
    expect(await snapshot()).toBe(before);
  });
});
