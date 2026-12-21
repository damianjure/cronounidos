import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { e18World, U, P, meeting } from "../helpers/e18-world";
import { id, org } from "../helpers/access-world";

// Tanda 6 of docs/PLAN-CORREOS.md: mail 04 «Tu semana», kind 'week' (bulk),
// queued on Monday only for whoever has something that week.
const MIGRATION = "supabase/migrations/20270218122800_mail_week.sql";

let x: Awaited<ReturnType<typeof e18World>>;
const db = () => x.w.db;
const role = id(850),
  role2 = id(851),
  pos1 = id(860),
  pos2 = id(861),
  pos3 = id(862),
  pos4 = id(863),
  asg1 = id(870),
  asg2 = id(871),
  asg3 = id(872);

type Row = {
  kind: string;
  class: string;
  fact: string;
  payload: Record<string, unknown>;
};
const queued = async (user: number) =>
  (
    await db().query<Row>(
      `select kind,class,fact,payload from private.mail_outbox where user_id='${id(user)}' order by fact`,
    )
  ).rows;
// The meeting is on current_date+14: its Monday, at 12:00 UTC (09:00 in Buenos Aires).
const MONDAY = "date_trunc('week',current_date+14)::date";
const at = (weeks = 0) =>
  `((${MONDAY}+${7 * weeks})::timestamp + interval '12 hours') at time zone 'UTC'`;
const week = async (when = at()) =>
  (
    await db().query<{ n: number }>(
      `select private.dispatch_week_mails(${when}) n`,
    )
  ).rows[0].n;
const text = async (sql: string) =>
  (await db().query<{ v: string }>(`select (${sql})::text v`)).rows[0].v;

beforeAll(async () => {
  x = await e18World();
  await db().exec(`
    update auth.users set email='u'||right(id::text,3)||'@example.invalid',email_confirmed_at=now();
    insert into public.roles(id,org_id,team_id,name) values
      ('${role}','${org}','${x.teams.music}','Guitarra'),('${role2}','${org}','${x.teams.music}','Bajo');
    insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values
      ('${pos1}','${org}','${meeting}','${x.teams.music}','${role}','required',1),
      ('${pos2}','${org}','${meeting}','${x.teams.music}','${role}','required',2),
      ('${pos3}','${org}','${meeting}','${x.teams.music}','${role}','required',3),
      ('${pos4}','${org}','${meeting}','${x.teams.music}','${role2}','critical',1);
    insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values
      ('${asg1}','${org}','${meeting}','${pos1}','${P.musicCollab}'),
      ('${asg2}','${org}','${meeting}','${pos2}','${P.musicResp}'),
      ('${asg3}','${org}','${meeting}','${pos3}','${P.noAccount}');
    update public.assignments set status='confirmed' where id='${asg2}'`);
}, 120_000);
afterAll(async () => await db().close());
beforeEach(async () => {
  await db().exec(
    `delete from private.mail_outbox; delete from private.mail_preferences;
     delete from public.area_task_assignees; delete from public.area_tasks;
     update public.people set active=true;
     update public.assignments set status='pending' where id in ('${asg1}','${asg3}');
     update public.assignments set status='confirmed' where id='${asg2}'`,
  );
});

describe("registration", () => {
  it("week is bulk mail and a person can mute it", async () => {
    expect(
      (
        await db().query(
          "select kind,class from private.mail_kinds where kind='week'",
        )
      ).rows,
    ).toEqual([{ kind: "week", class: "bulk" }]);
    await x.w.as(
      U.musicCollab,
      "select public.set_my_mail_muted(array['week'])",
    );
    expect(
      (
        await x.w.as<{ m: string[] }>(
          U.musicCollab,
          "select public.my_mail_muted() m",
        )
      ).rows[0].m,
    ).toEqual(["week"]);
  });

  it("anon and a signed-in user cannot call the job", async () => {
    for (const who of [null, U.musicCollab])
      expect(
        await x.outcome(who, "select private.dispatch_week_mails(now())"),
      ).toMatch(/permission denied|does not exist/i);
  });
});

describe("04 week", () => {
  it("sends nothing for a week with nothing", async () => {
    expect(await week(at(-3))).toBe(0);
    expect(await week(at(3))).toBe(0);
    expect(
      (await db().query("select 1 from private.mail_outbox")).rows,
    ).toEqual([]);
  });

  it("a member with places gets «Te toca» and nothing about the team", async () => {
    expect(await week()).toBe(2); // Sofía and Marta: Pedro has no account
    const rows = await queued(U.musicCollab);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      kind: "week",
      class: "bulk",
      fact: await text(MONDAY),
    });
    expect(rows[0].payload).toEqual({
      from: await text(MONDAY),
      turns: [
        {
          meetingId: meeting,
          title: "Domingo 1",
          date: await text("current_date+14"),
          time: "10:00",
          place: ["Música · Guitarra"],
          state: "pending",
        },
      ],
    });
    expect(JSON.stringify(rows[0].payload)).not.toMatch(/@|note/);
  });

  it("a Responsable also gets the unfilled places and only the people of their team who have not answered", async () => {
    await week();
    const [mail] = await queued(U.musicResp);
    expect(mail.payload).toMatchObject({
      turns: [{ meetingId: meeting, state: "confirmed" }],
      open: [
        {
          meetingId: meeting,
          role: "Bajo",
          date: await text("current_date+14"),
        },
      ],
      // Pedro has no account and Marta is the Responsable: only Sofía.
      waiting: { names: ["Sofía"], more: 0 },
    });
    // Another team's Responsable has no place and nothing pending in their team.
    expect(await queued(U.soundResp)).toEqual([]);
  });

  it("names up to three people, then counts the rest", async () => {
    const extra = [id(880), id(881), id(882)];
    const users = [U.plain, U.soundCollab, U.soundResp];
    await db().exec(`
      insert into public.people(id,org_id,first_name,last_name) values
       ('${extra[0]}','${org}','Bea','Demo'),('${extra[1]}','${org}','Carlos','Demo'),('${extra[2]}','${org}','Dora','Demo');
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values
       ('${id(883)}','${org}','${meeting}','${x.teams.music}','${role}','required',4),
       ('${id(884)}','${org}','${meeting}','${x.teams.music}','${role}','required',5),
       ('${id(885)}','${org}','${meeting}','${x.teams.music}','${role}','required',6);
      insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values
       ('${id(886)}','${org}','${meeting}','${id(883)}','${extra[0]}'),
       ('${id(887)}','${org}','${meeting}','${id(884)}','${extra[1]}'),
       ('${id(888)}','${org}','${meeting}','${id(885)}','${extra[2]}');
      ${users.map((u, i) => `update public.profiles set person_id='${extra[i]}',org_id='${org}' where user_id='${id(u)}';`).join("\n")}`);
    try {
      await week();
      expect((await queued(U.musicResp))[0].payload.waiting).toEqual({
        names: ["Bea", "Carlos", "Dora"],
        more: 1,
      });
    } finally {
      await db().exec(`
        update public.profiles set person_id='${P.plain}' where user_id='${id(U.plain)}';
        update public.profiles set person_id='${P.soundCollab}' where user_id='${id(U.soundCollab)}';
        update public.profiles set person_id=null where user_id='${id(U.soundResp)}';
        delete from public.assignment_events where assignment_id in ('${id(886)}','${id(887)}','${id(888)}');
        delete from public.assignments where id in ('${id(886)}','${id(887)}','${id(888)}');
        delete from public.meeting_required_positions where id in ('${id(883)}','${id(884)}','${id(885)}');
        delete from public.team_memberships where person_id in ('${extra.join("','")}');
        delete from public.people where id in ('${extra.join("','")}')`);
    }
  });

  it("a person with only a task due that week gets the mail with just that block", async () => {
    const t = await x.task(x.teams.sound, "Preparar cables", [P.soundCollab]);
    await db().exec(
      `update public.area_tasks set due_date=(${MONDAY})+2 where id='${t}'`,
    );
    const late = await x.task(x.teams.sound, "Revisar micrófonos", [
      P.soundCollab,
    ]);
    await db().exec(
      `update public.area_tasks set due_date=(${MONDAY})+9 where id='${late}'`,
    );
    await week();
    const [mail] = await queued(U.soundCollab);
    expect(mail.payload).toEqual({
      from: await text(MONDAY),
      tasks: [{ title: "Preparar cables", date: await text(`(${MONDAY})+2`) }],
    });
  });

  it("a finished task does not count", async () => {
    const t = await x.task(x.teams.sound, "Preparar cables", [P.soundCollab]);
    await db().exec(
      `update public.area_tasks set due_date=(${MONDAY})+2,done=true where id='${t}'`,
    );
    expect(await week()).toBe(2);
    expect(await queued(U.soundCollab)).toEqual([]);
  });

  it("ignores a draft meeting and a draft block", async () => {
    const m2 = id(900);
    await db().exec(`
      insert into public.meetings(id,org_id,title,date,start_local_time) values('${m2}','${org}','Borrador',current_date+14,'12:00');
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index)
       values('${id(901)}','${org}','${m2}','${x.teams.music}','${role}','required',1);
      insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${id(902)}','${org}','${m2}','${id(901)}','${P.soundCollab}');
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
       values('${id(903)}','${org}','${meeting}',2,'${id(U.admin)}',now()+interval '14 days','Domingo 1',current_date+14,'10:00');
      insert into public.meeting_blocks(id,org_id,revision_id,team_id,sort_order,name,duration_seconds)
       values('${id(904)}','${org}','${id(903)}','${x.teams.sound}',0,'Prueba de sonido',600);
      insert into public.assignments(id,org_id,meeting_id,block_id,person_id)
       values('${id(905)}','${org}','${meeting}','${id(904)}','${P.soundCollab}')`);
    try {
      await week();
      // Luis is only in a draft meeting and a draft block: nothing.
      expect(await queued(U.soundCollab)).toEqual([]);
      const open = (await queued(U.musicResp))[0].payload.open as unknown[];
      // The draft meeting's unfilled place is not counted either.
      expect(open).toHaveLength(1);
      expect(
        JSON.stringify((await queued(U.musicCollab))[0].payload),
      ).not.toMatch(/Borrador|Prueba de sonido/);
    } finally {
      await db().exec(`
        delete from public.assignment_events where assignment_id in ('${id(902)}','${id(905)}');
        delete from public.assignments where id in ('${id(902)}','${id(905)}');
        delete from public.meeting_blocks where id='${id(904)}';
        delete from public.meeting_revisions where id='${id(903)}';
        delete from public.meeting_required_positions where id='${id(901)}';
        delete from public.meetings where id='${m2}'`);
    }
  });

  it("someone who said «no puedo» gets nothing for that place, and it counts as unfilled", async () => {
    await db().exec(
      `update public.assignments set status='unavailable' where id='${asg1}'`,
    );
    await week();
    expect(await queued(U.musicCollab)).toEqual([]);
    const open = (await queued(U.musicResp))[0].payload.open as {
      role: string;
    }[];
    expect(open.map((o) => o.role).sort()).toEqual(["Bajo", "Guitarra"]);
  });

  it("an inactive person gets nothing", async () => {
    await db().exec(
      `update public.people set active=false where id='${P.musicCollab}'`,
    );
    expect(await week()).toBe(1);
    expect(await queued(U.musicCollab)).toEqual([]);
    // And is not named as someone who has not answered.
    expect((await queued(U.musicResp))[0].payload.waiting).toBeUndefined();
  });

  it("goes out once per person and week, and the next week is a new mail", async () => {
    expect(await week()).toBe(2);
    expect(await week(`${at()} + interval '3 hours'`)).toBe(0);
    expect(await queued(U.musicCollab)).toHaveLength(1);
  });

  it("a later run in the week leaves out what already happened", async () => {
    // The Sunday evening after the meeting: it is past.
    expect(await week(`${at()} + interval '6 days 12 hours'`)).toBe(0);
    expect(await queued(U.musicCollab)).toEqual([]);
  });

  it("a muted person is queued but the worker never claims it", async () => {
    await x.w.as(
      U.musicCollab,
      "select public.set_my_mail_muted(array['week'])",
    );
    await week();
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
          `select status s,last_error e from private.mail_outbox where kind='week' and user_id='${id(U.musicCollab)}'`,
        )
      ).rows,
    ).toEqual([{ s: "cancelled", e: "muted_by_user" }]);
  });
});

describe("the migration", () => {
  it("can be applied twice without changing anything", async () => {
    const sql = readFileSync(MIGRATION, "utf8");
    const state = async () =>
      (
        await db().query<{ s: string }>(
          `select md5(coalesce((select string_agg(pg_get_functiondef(p.oid),'|' order by p.oid::regprocedure::text) from pg_proc p where p.proname in ('dispatch_week_mails','claim_mail_emails','mutable_mail_kinds')),'')
            ||(select string_agg(kind||class,',' order by kind) from private.mail_kinds)) s`,
        )
      ).rows[0].s;
    const before = await state();
    await db().exec(sql);
    await db().exec(sql);
    expect(await state()).toBe(before);
  });
});
