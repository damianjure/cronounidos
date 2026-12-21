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
// Buenos Aires is UTC-3: 17:00 there on the day before the meeting.
const EVE = `(((current_date+13)::timestamp + interval '20 hours') at time zone 'UTC')`;
const eve = async () =>
  (
    await db().query<{ n: number }>(
      `select private.dispatch_task_reminders(${EVE}) n`,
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
        await x.outcome(who, "select private.queue_meeting_reminder_mail()"),
      ).toMatch(/permission denied|does not exist/i);
    }
  });
});

describe("02 meeting_reminder", () => {
  const task = async (
    title: string,
    people: string[],
    due = "current_date+14",
  ) => {
    const t = await x.task(x.teams.music, title, people);
    await db().exec(
      `update public.area_tasks set due_date=${due} where id='${t}'`,
    );
    return t;
  };

  it("is queued once with the right payload when the reminder notice is created", async () => {
    await task("Cargar las letras", [P.musicCollab]);
    await task("Afinar la guitarra", [P.musicCollab]);
    await eve();
    const rows = await queued(U.musicCollab, "meeting_reminder");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      class: "notice",
      fact: `meeting:${meeting}`,
    });
    expect(rows[0].payload).toEqual({
      meetingId: meeting,
      title: "Domingo 1",
      date: (
        await db().query<{ d: string }>("select (current_date+14)::text d")
      ).rows[0].d,
      time: "10:00",
      place: ["Música · Guitarra"],
      with: ["Marta", "Pedro"],
      missing: ["Afinar la guitarra", "Cargar las letras"],
      hour: 17,
      planner: "Laura",
    });
    // The job again, or the next quarter of an hour: nothing new.
    await eve();
    expect(await queued(U.musicCollab, "meeting_reminder")).toHaveLength(1);
    // No address, note or person id travels in the payload.
    expect(JSON.stringify(rows[0].payload)).not.toMatch(/@|note/);
  });

  it("carries the hour the person chose", async () => {
    await x.w.as(U.musicCollab, "select public.set_task_reminder_hour(9)");
    await task("Cargar las letras", [P.musicCollab], "current_date+14");
    await db().query(
      `select private.dispatch_task_reminders((((current_date+13)::timestamp + interval '12 hours') at time zone 'UTC'))`,
    );
    const rows = await queued(U.musicCollab, "meeting_reminder");
    expect(rows[0].payload.hour).toBe(9);
    await x.w.as(U.musicCollab, "select public.set_task_reminder_hour(null)");
  });

  it("a person with no assignment still gets the mail, without place or company", async () => {
    await task("Preparar el café", [P.plain]);
    await eve();
    const rows = await queued(U.plain, "meeting_reminder");
    expect(rows).toHaveLength(1);
    expect(rows[0].payload.place).toBeUndefined();
    expect(rows[0].payload.with).toBeUndefined();
    expect(rows[0].payload.missing).toEqual(["Preparar el café"]);
  });

  it("an overdue notice queues no reminder mail", async () => {
    await task("Tarde", [P.musicCollab], "current_date+14");
    await db().query(
      `select private.dispatch_task_reminders(((current_date+16)::timestamp at time zone 'UTC'))`,
    );
    expect(await queued(U.musicCollab, "meeting_reminder")).toEqual([]);
  });

  it("a muted person is queued but the worker never claims it", async () => {
    await task("Cargar las letras", [P.musicCollab]);
    await x.w.as(
      U.musicCollab,
      "select public.set_my_mail_muted(array['meeting_reminder'])",
    );
    await eve();
    const jobs = (
      await db().query<{ j: unknown[] }>(
        "select public.claim_mail_emails('crono@example.invalid','https://crono.example.invalid',5) j",
      )
    ).rows[0].j;
    expect(jobs).toEqual([]);
    expect(
      (
        await db().query<{ s: string; e: string }>(
          "select status s,last_error e from private.mail_outbox where kind='meeting_reminder'",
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
          `select md5(coalesce((select string_agg(pg_get_functiondef(p.oid),'|' order by p.oid::regprocedure::text) from pg_proc p where p.proname in ('dispatch_no_answer_mails','queue_meeting_reminder_mail')),'')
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
