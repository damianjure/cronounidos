import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { e18World, U, P, meeting } from "../helpers/e18-world";
import { id, org } from "../helpers/access-world";

// Tanda 3 of docs/PLAN-CORREOS.md: mail 02 (day-before reminder) and mail 11
// (no answer after 3 days), both queued in private.mail_outbox as class notice.
const MIGRATION =
  "supabase/migrations/20270218122400_mail_reminder_and_no_answer.sql";

let x: Awaited<ReturnType<typeof e18World>>;
const db = () => x.w.db;
const role = id(800),
  pos1 = id(810),
  pos2 = id(811),
  pos3 = id(812),
  asg1 = id(820),
  asg2 = id(821),
  asg3 = id(822);

type Row = {
  kind: string;
  class: string;
  fact: string;
  payload: Record<string, unknown>;
};
const queued = async (user: number, kind?: string) =>
  (
    await db().query<Row>(
      `select kind,class,fact,payload from private.mail_outbox where user_id='${id(user)}' ${kind ? `and kind='${kind}'` : ""} order by fact`,
    )
  ).rows;
// Buenos Aires is UTC-3: the meeting is on current_date+14, so its eve is +13.
const at = (day: number, utcHour: number) =>
  `(((current_date+${day})::timestamp + interval '${utcHour} hours') at time zone 'UTC')`;
const EVE = at(13, 20); // 17:00 in Buenos Aires
const eve = async (when = EVE) =>
  (
    await db().query<{ n: number }>(
      `select private.dispatch_meeting_reminders(${when}) n`,
    )
  ).rows[0].n;
const noAnswer = async (now = "now()") =>
  (
    await db().query<{ n: number }>(
      `select private.dispatch_no_answer_mails(${now}) n`,
    )
  ).rows[0].n;
// The assigned notice, created `age` ago.
const noticeAge = (asg: string, user: number, age: string) =>
  db().exec(
    `delete from public.assignment_notifications where assignment_id='${asg}' and kind='assigned';
     insert into public.assignment_notifications(org_id,user_id,meeting_id,assignment_id,kind,payload_json,created_at)
     values('${org}','${id(user)}','${meeting}','${asg}','assigned','{}', now()-interval '${age}')`,
  );
const setStatus = (asg: string, status: string) =>
  db().exec(
    `update public.assignments set status='${status}' where id='${asg}'`,
  );

beforeAll(async () => {
  x = await e18World();
  await db().exec(`
    update public.profiles set display_name='Laura' where user_id='${id(U.admin)}';
    update auth.users set email='u'||right(id::text,3)||'@example.invalid',email_confirmed_at=now();
    insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${x.teams.music}','Guitarra');
    insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values
      ('${pos1}','${org}','${meeting}','${x.teams.music}','${role}','required',1),
      ('${pos2}','${org}','${meeting}','${x.teams.music}','${role}','required',2),
      ('${pos3}','${org}','${meeting}','${x.teams.music}','${role}','required',3);
    insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values
      ('${asg1}','${org}','${meeting}','${pos1}','${P.musicCollab}'),
      ('${asg2}','${org}','${meeting}','${pos2}','${P.musicResp}'),
      ('${asg3}','${org}','${meeting}','${pos3}','${P.noAccount}')`);
}, 120_000);
afterAll(async () => await db().close());
beforeEach(async () => {
  await db().exec(
    `delete from private.mail_outbox; delete from private.mail_preferences;
     delete from public.assignment_notifications where assignment_id in ('${asg1}','${asg2}','${asg3}') and kind='assigned';
     update public.assignments set status='pending' where id in ('${asg1}','${asg2}','${asg3}')`,
  );
});

describe("registration", () => {
  it("both kinds are notice mail", async () => {
    const { rows } = await db().query(
      "select kind,class from private.mail_kinds where kind in ('meeting_reminder','assignment_no_answer') order by kind",
    );
    expect(rows).toEqual([
      { kind: "assignment_no_answer", class: "notice" },
      { kind: "meeting_reminder", class: "notice" },
    ]);
  });

  it("a person can mute both, and anon or a signed-in user cannot call the new functions", async () => {
    await x.w.as(
      U.musicCollab,
      "select public.set_my_mail_muted(array['meeting_reminder','assignment_no_answer'])",
    );
    expect(
      (
        await x.w.as<{ m: string[] }>(
          U.musicCollab,
          "select public.my_mail_muted() m",
        )
      ).rows[0].m,
    ).toEqual(["assignment_no_answer", "meeting_reminder"]);
    for (const who of [null, U.musicCollab]) {
      expect(
        await x.outcome(who, "select private.dispatch_no_answer_mails(now())"),
      ).toMatch(/permission denied|does not exist/i);
      expect(
        await x.outcome(
          who,
          "select private.dispatch_meeting_reminders(now())",
        ),
      ).toMatch(/permission denied|does not exist/i);
    }
  });
});

describe("02 meeting_reminder", () => {
  const task = async (title: string, people: string[], due = "null") => {
    const t = await x.task(x.teams.music, title, people);
    await db().exec(
      `update public.area_tasks set due_date=${due} where id='${t}'`,
    );
    return t;
  };
  const status = (asg: string, st: string) =>
    db().exec(`update public.assignments set status='${st}' where id='${asg}'`);
  const meetingDate = async () =>
    (await db().query<{ d: string }>("select (current_date+14)::text d"))
      .rows[0].d;

  beforeEach(async () => {
    await db().exec(`
      delete from public.area_task_assignees; delete from public.area_tasks;
      update public.assignments set status='pending' where meeting_id='${meeting}';
      update public.people set active=true;
      update public.profiles set task_reminder_hour=null`);
    await status(asg2, "confirmed");
    await status(asg3, "confirmed");
  });

  it("goes out on the eve of the meeting at the chosen hour, once, with the right payload", async () => {
    await task("Cargar las letras", [P.musicCollab]);
    await task("Afinar la guitarra", [P.musicCollab], "current_date+5");
    expect(await eve(at(13, 19) + " + interval '59 minutes'")).toBe(0);
    expect(await queued(U.musicCollab)).toEqual([]);
    expect(await eve()).toBe(2); // Sofía and Marta
    const rows = await queued(U.musicCollab, "meeting_reminder");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      class: "notice",
      fact: `meeting:${meeting}`,
    });
    expect(rows[0].payload).toEqual({
      meetingId: meeting,
      title: "Domingo 1",
      date: await meetingDate(),
      time: "10:00",
      place: ["Música · Guitarra"],
      with: ["Marta", "Pedro"],
      missing: ["Afinar la guitarra", "Cargar las letras"],
      hour: 17,
      planner: "Laura",
    });
    // The job runs again every 15 minutes: nothing new.
    expect(await eve(at(13, 21))).toBe(0);
    expect(await queued(U.musicCollab, "meeting_reminder")).toHaveLength(1);
    expect(JSON.stringify(rows[0].payload)).not.toMatch(/@|note/);
  });

  it("a task falling due earlier than the meeting does not trigger it", async () => {
    await task("Cargar las letras", [P.musicCollab], "current_date+5");
    // The eve of the task: nothing. The eve of the meeting: yes.
    expect(await eve(at(4, 20))).toBe(0);
    expect(await queued(U.musicCollab)).toEqual([]);
    expect(await eve()).toBe(2);
    // The day after the meeting is not an eve any more.
    await db().exec("delete from private.mail_outbox");
    expect(await eve(at(14, 20))).toBe(0);
  });

  it("a person with no tasks gets it, without «Te falta»", async () => {
    await eve();
    const rows = await queued(U.musicCollab, "meeting_reminder");
    expect(rows).toHaveLength(1);
    expect(rows[0].payload.missing).toBeUndefined();
    expect(rows[0].payload.place).toEqual(["Música · Guitarra"]);
  });

  it("waits for the hour each person chose", async () => {
    await x.w.as(U.musicCollab, "select public.set_task_reminder_hour(9)");
    expect(await eve(at(13, 12))).toBe(1); // 09:00 in Buenos Aires: only Sofía
    expect(
      (await queued(U.musicCollab, "meeting_reminder"))[0].payload.hour,
    ).toBe(9);
    expect(await queued(U.musicResp)).toEqual([]);
    expect(await eve()).toBe(1); // 17:00: Marta
  });

  it("«Con vos» names only confirmed, active teammates", async () => {
    await status(asg3, "pending"); // Pedro has not answered
    await eve();
    expect((await queued(U.musicCollab))[0].payload.with).toEqual(["Marta"]);
    await db().exec("delete from private.mail_outbox");
    await status(asg3, "confirmed");
    await db().exec(
      `update public.people set active=false where id='${P.musicResp}'`,
    );
    await eve();
    expect((await queued(U.musicCollab))[0].payload.with).toEqual(["Pedro"]);
    // Marta is inactive: she gets no mail either.
    expect(await queued(U.musicResp)).toEqual([]);
  });

  it("someone who said «no puedo» gets nothing and is not named", async () => {
    await status(asg2, "unavailable");
    await eve();
    expect(await queued(U.musicResp)).toEqual([]);
    expect((await queued(U.musicCollab))[0].payload.with).toEqual(["Pedro"]);
  });

  it("an assignment that only a draft block holds gets nothing and leaks no team or name", async () => {
    await db().exec(`
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
       values('${id(702)}','${org}','${meeting}',2,'${id(U.admin)}',now()+interval '14 days','Domingo 1',current_date+14,'10:00');
      insert into public.meeting_blocks(id,org_id,revision_id,team_id,sort_order,name,duration_seconds)
       values('${id(830)}','${org}','${id(702)}','${x.teams.sound}',0,'Prueba de sonido',600);
      insert into public.assignments(id,org_id,meeting_id,block_id,person_id)
       values('${id(823)}','${org}','${meeting}','${id(830)}','${P.soundCollab}'),
        ('${id(824)}','${org}','${meeting}','${id(830)}','${P.musicCollab}')`);
    try {
      await eve();
      expect(await queued(U.soundCollab)).toEqual([]);
      const sofia = (await queued(U.musicCollab))[0].payload;
      expect(sofia.with).not.toContain("Luis");
      expect(sofia.place).toEqual(["Música · Guitarra"]);
      expect(JSON.stringify(sofia)).not.toMatch(/Sonido|Prueba de sonido/);
    } finally {
      await db().exec(`
        delete from public.assignment_events where assignment_id in ('${id(823)}','${id(824)}');
        delete from public.assignment_notifications where assignment_id in ('${id(823)}','${id(824)}');
        delete from public.assignments where id in ('${id(823)}','${id(824)}');
        delete from public.meeting_blocks where id='${id(830)}';
        delete from public.meeting_revisions where id='${id(702)}'`);
    }
  });

  it("two meetings the same day give two mails", async () => {
    const m2 = id(900),
      r2 = id(901),
      p4 = id(902);
    await db().exec(`
      insert into public.meetings(id,org_id,title,date,start_local_time) values('${m2}','${org}','Domingo 2',current_date+14,'12:00');
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at)
       values('${r2}','${org}','${m2}',1,'${id(U.admin)}',now()+interval '14 days','Domingo 2',current_date+14,'12:00',now());
      update public.meetings set published_revision_id='${r2}',status='published' where id='${m2}';
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index)
       values('${p4}','${org}','${m2}','${x.teams.music}','${role}','required',1);
      insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${id(903)}','${org}','${m2}','${p4}','${P.musicCollab}')`);
    try {
      await eve();
      const rows = await queued(U.musicCollab, "meeting_reminder");
      expect(rows.map((r) => r.fact).sort()).toEqual(
        [`meeting:${meeting}`, `meeting:${m2}`].sort(),
      );
    } finally {
      await db().exec(`
        delete from public.assignment_events where assignment_id='${id(903)}';
        delete from public.assignment_notifications where meeting_id='${m2}';
        delete from public.assignments where id='${id(903)}';
        delete from public.meeting_required_positions where id='${p4}';
        update public.meetings set published_revision_id=null,status='draft' where id='${m2}'`);
    }
  });

  it("a muted person is queued but the worker never claims it", async () => {
    await x.w.as(
      U.musicCollab,
      "select public.set_my_mail_muted(array['meeting_reminder'])",
    );
    await eve();
    const jobs = (
      await db().query<{ j: unknown[] }>(
        `select public.claim_mail_emails('crono@example.invalid','https://crono.example.invalid',5) j`,
      )
    ).rows[0].j;
    expect(
      jobs.filter((j) =>
        (j as { recipient: string }).recipient.endsWith(
          id(U.musicCollab).slice(-3) + "@example.invalid",
        ),
      ),
    ).toEqual([]);
    expect(
      (
        await db().query<{ s: string; e: string }>(
          `select status s,last_error e from private.mail_outbox where kind='meeting_reminder' and user_id='${id(U.musicCollab)}'`,
        )
      ).rows,
    ).toEqual([{ s: "cancelled", e: "muted_by_user" }]);
  });
});

describe("11 assignment_no_answer", () => {
  it("is queued once, 3 days after assigning, for an assignment still pending", async () => {
    await noticeAge(asg1, U.musicCollab, "3 days");
    expect(await noAnswer()).toBe(1);
    const rows = await queued(U.musicCollab, "assignment_no_answer");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ class: "notice", fact: asg1 });
    expect(rows[0].payload).toMatchObject({
      meetingId: meeting,
      title: "Domingo 1",
      time: "10:00",
      place: "Música · Guitarra",
      planner: "Laura",
      days: 3,
    });
    expect(JSON.stringify(rows[0].payload)).not.toMatch(/@|note/);
    // The job runs again every day: nothing new.
    expect(await noAnswer()).toBe(0);
    expect(await queued(U.musicCollab, "assignment_no_answer")).toHaveLength(1);
  });

  it("not before the third day", async () => {
    await noticeAge(asg1, U.musicCollab, "2 days 23 hours");
    expect(await noAnswer()).toBe(0);
    expect(await queued(U.musicCollab)).toEqual([]);
  });

  it("not after the person answered, whichever way", async () => {
    await noticeAge(asg1, U.musicCollab, "3 days");
    await setStatus(asg1, "confirmed");
    expect(await noAnswer()).toBe(0);
    await setStatus(asg1, "unavailable");
    expect(await noAnswer()).toBe(0);
    await setStatus(asg1, "pending");
    expect(await noAnswer()).toBe(1);
  });

  it("not for a person with no account", async () => {
    // Someone has a notice row for an assignment whose person has no profile.
    await noticeAge(asg3, U.musicResp, "3 days");
    expect(await noAnswer()).toBe(0);
  });

  it("not for an inactive person", async () => {
    await noticeAge(asg1, U.musicCollab, "3 days");
    await db().exec(
      `update public.people set active=false where id='${P.musicCollab}'`,
    );
    try {
      expect(await noAnswer()).toBe(0);
    } finally {
      await db().exec(
        `update public.people set active=true where id='${P.musicCollab}'`,
      );
    }
  });

  it("not for a meeting that already passed or starts within 24 hours", async () => {
    const start = `(((current_date+14)::timestamp + time '10:00') at time zone 'America/Argentina/Buenos_Aires')`;
    await noticeAge(asg1, U.musicCollab, "3 days");
    // Written relative to «now» so move the clock instead: the job takes it.
    const age = (hours: number) => `${start} + interval '${hours} hours'`;
    await db().exec(
      `update public.assignment_notifications set created_at=${age(-10)} - interval '3 days' where assignment_id='${asg1}'`,
    );
    expect(await noAnswer(age(-10))).toBe(0); // starts in 10 hours
    expect(await noAnswer(age(-24 + 1))).toBe(0); // 23 hours
    expect(await noAnswer(age(24))).toBe(0); // it was yesterday
    await db().exec(
      `update public.assignment_notifications set created_at=${age(-25)} - interval '3 days' where assignment_id='${asg1}'`,
    );
    expect(await noAnswer(age(-25))).toBe(1); // 25 hours ahead is fine
  });

  it("a missed day is made up the next one, a stale assignment is not mailed", async () => {
    await noticeAge(asg1, U.musicCollab, "5 days");
    expect(await noAnswer()).toBe(1);
    expect(
      (await queued(U.musicCollab, "assignment_no_answer"))[0].payload.days,
    ).toBe(5);
    await db().exec("delete from private.mail_outbox");
    await noticeAge(asg1, U.musicCollab, "9 days");
    expect(await noAnswer()).toBe(0);
  });

  it("a muted person is queued but the worker never claims it", async () => {
    await noticeAge(asg1, U.musicCollab, "3 days");
    await x.w.as(
      U.musicCollab,
      "select public.set_my_mail_muted(array['assignment_no_answer'])",
    );
    await noAnswer();
    const jobs = (
      await db().query<{ j: unknown[] }>(
        "select public.claim_mail_emails('crono@example.invalid','https://crono.example.invalid',5) j",
      )
    ).rows[0].j;
    expect(jobs).toEqual([]);
  });
});

describe("the migration", () => {
  it("can be applied twice without changing anything", async () => {
    const sql = readFileSync(MIGRATION, "utf8");
    const snapshot = async () =>
      (
        await db().query<{ s: string }>(
          `select md5(coalesce((select string_agg(pg_get_functiondef(p.oid),'|' order by p.oid::regprocedure::text) from pg_proc p where p.proname in ('dispatch_no_answer_mails','dispatch_meeting_reminders','meeting_people_places')),'')
            ||(select string_agg(kind||class,',' order by kind) from private.mail_kinds)
            ||(select string_agg(tgname,',' order by tgname) from pg_trigger where tgrelid='public.assignment_notifications'::regclass and not tgisinternal)) s`,
        )
      ).rows[0].s;
    const before = await snapshot();
    await db().exec(sql);
    await db().exec(sql);
    expect(await snapshot()).toBe(before);
  });
});
