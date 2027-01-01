import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { e18World, U, P } from "../helpers/e18-world";
import { id, org } from "../helpers/access-world";

// Tanda 6a of docs/PLAN-CORREOS.md: mail 12, «Días». One kind, `days` (class
// bulk): the job of the 20th of each month asks everybody on a team with a
// published meeting next month, and request_team_days lets whoever can ask a
// team send the same request to that team only.
const MIGRATION = "supabase/migrations/20270218122700_mail_days.sql";
const sender = "crono@example.invalid",
  origin = "https://crono.example.invalid";

let x: Awaited<ReturnType<typeof e18World>>;
const db = () => x.w.db;
// The database counts months in Buenos Aires. `current_date` is UTC here, and
// from 21:00 on the last day of a month it is already in the next one.
const today =
  "(clock_timestamp() at time zone 'America/Argentina/Buenos_Aires')::date";
const role = id(950),
  soundRole = id(951);
const roleOf = (team: string) => (team === x.teams.sound ? soundRole : role);
const meetingId = (n: number) => id(960 + n);

type Row = {
  user_id: string;
  kind: string;
  class: string;
  fact: string;
  payload: Record<string, unknown>;
};
const queued = async () =>
  (
    await db().query<Row>(
      "select user_id,kind,class,fact,payload from private.mail_outbox where kind='days' order by user_id,fact",
    )
  ).rows;
const forUser = async (user: number) =>
  (await queued()).filter((r) => r.user_id === id(user));
const run = async (now: string) =>
  (
    await db().query<{ n: number }>(
      `select private.dispatch_days_mails('${now}'::timestamptz) n`,
    )
  ).rows[0].n;
// 20 January 2031, 10:00 in Buenos Aires: the job asks about February 2031.
const JAN20 = "2031-01-20 13:00:00+00";

// A published meeting of `team` on `day`, with one required position.
let seq = 0;
async function meet(
  day: string,
  team: string,
  o: {
    status?: string;
    parent?: string;
    owner?: string;
    publishedRevision?: boolean;
  } = {},
) {
  seq += 1;
  const m = meetingId(seq),
    rev = id(1000 + seq);
  const published = (o.status ?? "published") === "published";
  await db().exec(
    `insert into public.meetings(id,org_id,title,date,start_local_time)
       values('${m}','${org}','Reunión ${seq}','${day}','10:00');
     insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at)
       values('${rev}','${org}','${m}',1,'${id(U.admin)}','${day} 13:00+00','Reunión ${seq}','${day}','10:00',${published ? "now()" : "null"});
     insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index)
       values('${id(1100 + seq)}','${org}','${m}','${team}','${roleOf(team)}','required',1);
     ${published ? `update public.meetings set published_revision_id='${rev}',draft_revision_id=null,status='published' where id='${m}';` : `update public.meetings set draft_revision_id='${rev}' where id='${m}';`}
     ${o.parent ? `update public.meetings set parent_meeting_id='${o.parent}' where id='${m}';` : ""}
     ${o.owner ? `update public.meetings set owner_team_id='${o.owner}' where id='${m}';` : ""}`,
  );
  return m;
}

beforeAll(async () => {
  x = await e18World();
  await db().exec(`
    update auth.users set email='u'||right(id::text,3)||'@example.invalid',email_confirmed_at=now();
    insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${x.teams.music}','Guitarra'),('${soundRole}','${org}','${x.teams.sound}','Consola');
    -- Ana is on both teams.
    insert into public.team_memberships(org_id,team_id,person_id) values
      ('${org}','${x.teams.music}','${P.plain}'),('${org}','${x.teams.sound}','${P.plain}') on conflict do nothing;`);
  // February 2031: two Music meetings and one Sound meeting.
  await meet("2031-02-02", x.teams.music);
  await meet("2031-02-09", x.teams.music);
  await meet("2031-02-05", x.teams.sound);
}, 120_000);
afterAll(async () => await db().close());
beforeEach(async () => {
  await db().exec(
    `delete from private.mail_outbox; delete from private.mail_preferences;
     update public.people set active=true;
     update public.profiles set approved_at=now();
     update public.memberships set status='approved'`,
  );
});

describe("registration", () => {
  it("is bulk mail the person can mute", async () => {
    const { rows } = await db().query(
      "select kind,class from private.mail_kinds where kind='days'",
    );
    expect(rows).toEqual([{ kind: "days", class: "bulk" }]);
    await x.w.as(U.admin, "select public.set_my_mail_muted(array['days'])");
    expect(
      (
        await x.w.as<{ m: string[] }>(
          U.admin,
          "select public.my_mail_muted() m",
        )
      ).rows[0].m,
    ).toEqual(["days"]);
  });

  it("anon and a signed-in user cannot call the job", async () => {
    for (const who of [null, U.admin])
      expect(
        await x.outcome(who, "select private.dispatch_days_mails(now())"),
      ).toMatch(/permission denied|does not exist/i);
  });
});

describe("the monthly job", () => {
  it("asks each person once for next month, with the dates of their own teams", async () => {
    // Music (collab, responsible), Sound (collab) and Ana (both). Pedro has no account.
    expect(await run(JAN20)).toBe(4);
    const rows = await queued();
    expect(rows).toHaveLength(4);
    for (const r of rows)
      expect(r).toMatchObject({
        kind: "days",
        class: "bulk",
        fact: "month:2031-02",
      });
    expect((await forUser(U.musicCollab))[0].payload).toEqual({
      month: "2031-02-01",
      days: ["2031-02-02", "2031-02-09"],
      deadline: "2031-01-31",
    });
    expect((await forUser(U.soundCollab))[0].payload).toEqual({
      month: "2031-02-01",
      days: ["2031-02-05"],
      deadline: "2031-01-31",
    });
    // Both teams: every date once, in order.
    expect((await forUser(U.plain))[0].payload.days).toEqual([
      "2031-02-02",
      "2031-02-05",
      "2031-02-09",
    ]);
    // Running again, even later that day, queues nothing new.
    expect(await run(JAN20)).toBe(0);
    expect(await run("2031-01-20 21:00:00+00")).toBe(0);
    expect(await queued()).toHaveLength(4);
  });

  it("looks at next month from the clock in Buenos Aires", async () => {
    // 21:00 on 31 January in Buenos Aires is already 1 February in UTC.
    expect(await run("2031-02-01 00:30:00+00")).toBe(4);
    expect((await forUser(U.musicCollab))[0].payload.month).toBe("2031-02-01");
  });

  it("sends nobody when next month has no published meeting", async () => {
    // March has a draft, a child program and a team rehearsal, none of them a published meeting.
    const main = await meet("2031-03-02", x.teams.music, { status: "draft" });
    await meet("2031-03-09", x.teams.music, {
      parent: meetingId(1),
    });
    await meet("2031-03-16", x.teams.music, { owner: x.teams.music });
    expect(await run("2031-02-20 13:00:00+00")).toBe(0);
    expect(await queued()).toEqual([]);
    expect(main).toBeTruthy();
  });

  it("skips inactive, unapproved and suspended people", async () => {
    await db().exec(
      `update public.people set active=false where id='${P.musicCollab}';
       update public.profiles set approved_at=null where user_id='${id(U.soundCollab)}';
       update public.memberships set status='suspended' where user_id='${id(U.musicResp)}'`,
    );
    expect(await run(JAN20)).toBe(1);
    expect((await queued()).map((r) => r.user_id)).toEqual([id(U.plain)]);
  });

  it("a person who muted days never gets the mail", async () => {
    await x.w.as(
      U.musicCollab,
      "select public.set_my_mail_muted(array['days'])",
    );
    await run(JAN20);
    await db().exec(
      "update auth.users set email='u'||right(id::text,3)||'@example.invalid',email_confirmed_at=now()",
    );
    await db().exec("set role service_role");
    const jobs = (
      await db().query<{ jobs: { recipient: string; kind: string }[] }>(
        "select public.claim_mail_emails($1,$2,5) jobs",
        [sender, origin],
      )
    ).rows[0].jobs;
    await db().exec("reset role");
    expect(jobs).toHaveLength(4 - 1);
    expect(jobs.every((j) => j.kind === "days")).toBe(true);
    const muted = await db().query<{ status: string; last_error: string }>(
      `select status,last_error from private.mail_outbox where user_id='${id(U.musicCollab)}'`,
    );
    expect(muted.rows[0]).toEqual({
      status: "cancelled",
      last_error: "muted_by_user",
    });
  });
});

describe("the daily cap", () => {
  it("holds days mail back once the day's bulk limit is reached, and still lets a notice go", async () => {
    // 250 mails already accepted today, over every queue.
    await db().exec(
      `insert into private.mail_outbox(user_id,kind,class,fact,status,attempts,accepted_at)
         select '${id(U.other)}','days','bulk','cap:'||g,'accepted',1,now() from generate_series(1,250) g`,
    );
    await run(JAN20);
    await db().exec(
      `insert into private.mail_outbox(user_id,kind,class,fact,payload)
         values('${id(U.admin)}','request','notice','cap:notice','{}')`,
    );
    await db().exec("set role service_role");
    const jobs = (
      await db().query<{ jobs: { kind: string }[] }>(
        "select public.claim_mail_emails($1,$2,5) jobs",
        [sender, origin],
      )
    ).rows[0].jobs;
    await db().exec("reset role");
    expect(jobs.map((j) => j.kind)).not.toContain("days");
    const waiting = await db().query<{ n: number }>(
      "select count(*)::int n from private.mail_outbox where kind='days' and status='pending'",
    );
    expect(waiting.rows[0].n).toBe(4);
  });
});

describe("request_team_days", () => {
  // The month after this one, as the first of the month.
  const next = `date_trunc('month',${today}+interval '1 month')::date`;
  const call = (who: number | null, team: string, month = next) =>
    x.w.as<{ n: number }>(
      who,
      `select public.request_team_days('${team}',${month}) n`,
    );
  const failure = async (who: number | null, team: string, month = next) => {
    try {
      await call(who, team, month);
      return "ALLOWED";
    } catch (e) {
      return (e as { code?: string; message: string }).code ?? "no-code";
    }
  };
  beforeAll(async () => {
    // A Music meeting and a Sound meeting next month.
    await db().exec(`
      insert into public.meetings(id,org_id,title,date,start_local_time)
        select '${id(980)}','${org}','Días Música',d,'10:00' from (select ${next}+9 d) q;
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at)
        select '${id(981)}','${org}','${id(980)}',1,'${id(U.admin)}',d+time '13:00','Días Música',d,'10:00',now() from (select ${next}+9 d) q;
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index)
        values('${id(982)}','${org}','${id(980)}','${x.teams.music}','${role}','required',1);
      update public.meetings set published_revision_id='${id(981)}',draft_revision_id=null,status='published' where id='${id(980)}';
      insert into public.meetings(id,org_id,title,date,start_local_time)
        select '${id(983)}','${org}','Días Sonido',d,'10:00' from (select ${next}+12 d) q;
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at)
        select '${id(984)}','${org}','${id(983)}',1,'${id(U.admin)}',d+time '13:00','Días Sonido',d,'10:00',now() from (select ${next}+12 d) q;
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index)
        values('${id(985)}','${org}','${id(983)}','${x.teams.sound}','${soundRole}','required',1);
      update public.meetings set published_revision_id='${id(984)}',draft_revision_id=null,status='published' where id='${id(983)}';`);
  });

  it("queues the request for that team's active, approved members only", async () => {
    expect((await call(U.musicResp, x.teams.music)).rows[0].n).toBe(3);
    const rows = await queued();
    expect(rows.map((r) => r.user_id).sort()).toEqual(
      [U.musicCollab, U.musicResp, U.plain].map(id).sort(),
    );
    const month = (await db().query<{ m: string }>(`select ${next}::text m`))
      .rows[0].m;
    for (const r of rows) {
      expect(r).toMatchObject({ kind: "days", class: "bulk" });
      expect(r.fact).toBe(`team:${x.teams.music}:${month.slice(0, 7)}`);
      // Dates, month and deadline only: no title, name or address.
      expect(Object.keys(r.payload).sort()).toEqual([
        "days",
        "deadline",
        "month",
      ]);
      // Only that team's meeting is listed.
      expect(r.payload.month).toBe(month);
      expect(r.payload.days).toHaveLength(1);
    }
  });

  it("leaves out inactive and unapproved members", async () => {
    await db().exec(
      `update public.people set active=false where id='${P.musicCollab}';
       update public.profiles set approved_at=null where user_id='${id(U.plain)}'`,
    );
    expect((await call(U.musicResp, x.teams.music)).rows[0].n).toBe(1);
    expect((await queued()).map((r) => r.user_id)).toEqual([id(U.musicResp)]);
  });

  it("works for Administración, and for the Responsable only on their own team", async () => {
    expect((await call(U.admin, x.teams.sound)).rows[0].n).toBe(2);
    expect(await failure(U.musicResp, x.teams.sound)).toBe("42501");
    expect(await failure(U.soundResp, x.teams.music)).toBe("42501");
  });

  it("is refused to a collaborator, to anyone without a role and to anon", async () => {
    for (const who of [U.musicCollab, U.plain, U.viewer, U.foreignAdmin])
      expect(await failure(who, x.teams.music)).toBe("42501");
    expect(
      await x.outcome(
        null,
        `select public.request_team_days('${x.teams.music}',${next})`,
      ),
    ).toMatch(/permission denied|does not exist/i);
    expect(await queued()).toEqual([]);
  });

  it("refuses the same month for the same team on the same day, and also on a later day", async () => {
    await call(U.musicResp, x.teams.music);
    expect(await failure(U.musicResp, x.teams.music)).toBe("CU005");
    // Another person who can ask that team is told the same.
    expect(await failure(U.admin, x.teams.music)).toBe("CU005");
    expect(await queued()).toHaveLength(3);
  });

  it("refuses it the next day too: one request per team and month", async () => {
    await call(U.musicResp, x.teams.music);
    await db().exec(
      "update private.mail_outbox set created_at=created_at-interval '2 days'",
    );
    expect(await failure(U.musicResp, x.teams.music)).toBe("CU005");
    expect(await queued()).toHaveLength(3);
  });

  it("skips whoever already has a days mail for that month in the last 7 days", async () => {
    const month = (await db().query<{ m: string }>(`select ${next}::text m`))
      .rows[0].m;
    await db().exec(
      `insert into private.mail_outbox(user_id,kind,class,fact,payload,created_at) values
        ('${id(U.musicResp)}','days','bulk','month:old','{"month":"${month}"}',now()-interval '1 day'),
        ('${id(U.musicCollab)}','days','bulk','month:older','{"month":"${month}"}',now()-interval '8 days')`,
    );
    expect((await call(U.admin, x.teams.music)).rows[0].n).toBe(2);
    expect((await forUser(U.musicResp)).map((r) => r.fact)).toEqual([
      "month:old",
    ]);
    expect(await forUser(U.musicCollab)).toHaveLength(2);
  });

  it("lists only published, top-level, non-rehearsal meetings, on their published date", async () => {
    const d = async (n: number) =>
      (await db().query<{ d: string }>(`select (${next}+${n})::text d`)).rows[0]
        .d;
    const music = x.teams.music;
    const published = await meet(await d(15), music);
    await meet(await d(20), music, { status: "draft" });
    await meet(await d(21), music, { parent: id(980) });
    await meet(await d(22), music, { owner: music });
    // The draft of a published meeting moves it; the mail keeps the published date.
    await db().exec(
      `insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
         values('${id(1200)}','${org}','${published}',2,'${id(U.admin)}','${await d(25)} 13:00+00','Movida','${await d(25)}','10:00');
       update public.meetings set draft_revision_id='${id(1200)}' where id='${published}'`,
    );
    await call(U.musicResp, x.teams.music);
    expect((await forUser(U.musicResp))[0].payload.days).toEqual([
      await d(9),
      await d(15),
    ]);
  });

  it("gives one row per user, even with several teams", async () => {
    const { rows } = await db().query<{ n: number; u: number }>(
      `select count(*)::int n,count(distinct user_id)::int u from private.days_mail_people(${next})`,
    );
    expect(rows[0].n).toBe(rows[0].u);
  });

  it("allows another month or another team the same day", async () => {
    await call(U.admin, x.teams.music);
    expect(
      (
        await call(
          U.admin,
          x.teams.music,
          `date_trunc('month',${today}+interval '2 months')::date`,
        )
      ).rows[0].n,
    ).toBe(3);
    // Ana, on both teams, was already asked for that month a moment ago.
    expect((await call(U.admin, x.teams.sound)).rows[0].n).toBe(1);
  });

  it("accepts this month and refuses past, mid-month and far dates", async () => {
    expect(
      await failure(
        U.admin,
        x.teams.music,
        `date_trunc('month',${today})::date`,
      ),
    ).toBe("ALLOWED");
    const bad = [
      `date_trunc('month',${today}-interval '1 month')::date`,
      `date_trunc('month',${today})::date+1`,
      `date_trunc('month',${today}+interval '6 months')::date`,
      `date_trunc('month',${today}+interval '13 months')::date`,
      "null::date",
    ];
    for (const m of bad) {
      await db().exec("delete from private.mail_outbox");
      expect(await failure(U.admin, x.teams.music, m)).toBe("CU107");
    }
  });

  it("is not repeated by the monthly job for people the Responsable already asked", async () => {
    await call(U.musicResp, x.teams.music);
    // The 20th of this month in Buenos Aires: the job asks about next month.
    const sent = (
      await db().query<{ n: number }>(
        `select private.dispatch_days_mails((date_trunc('month',${today})+interval '19 days 16 hours') at time zone 'UTC') n`,
      )
    ).rows[0].n;
    expect(sent).toBe(1);
    expect((await forUser(U.soundCollab)).map((r) => r.fact)).toEqual([
      expect.stringMatching(/^month:\d{4}-\d{2}$/),
    ]);
    expect(await forUser(U.musicCollab)).toHaveLength(1);
  });

  it("is not callable by the job's name or by anon", async () => {
    expect(
      await x.outcome(
        U.admin,
        "select private.enqueue_mail(null,'days','x','{}')",
      ),
    ).toMatch(/permission denied|does not exist/i);
  });
});

describe("the migration", () => {
  it("can be applied twice without changing anything", async () => {
    const sql = readFileSync(MIGRATION, "utf8");
    const snapshot = async () =>
      (
        await db().query<{ s: string }>(
          `select md5(coalesce((select string_agg(pg_get_functiondef(p.oid),'|' order by p.oid::regprocedure::text) from pg_proc p where p.proname in ('dispatch_days_mails','request_team_days')),'')
            ||(select string_agg(kind||class,',' order by kind) from private.mail_kinds)
            ||(select coalesce(string_agg(p.oid::regprocedure::text||coalesce(p.proacl::text,''),',' order by p.oid::regprocedure::text),'') from pg_proc p where p.proname in ('dispatch_days_mails','request_team_days'))) s`,
        )
      ).rows[0].s;
    const before = await snapshot();
    await db().exec(sql);
    await db().exec(sql);
    expect(await snapshot()).toBe(before);
  });
});
