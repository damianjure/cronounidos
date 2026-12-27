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

  it("names up to three people, then counts the rest by person, not by first name", async () => {
    const extra = [id(880), id(881), id(882), id(889)];
    const users = [U.plain, U.soundCollab, U.soundResp, U.programResp];
    await db().exec(`
      insert into public.people(id,org_id,first_name,last_name) values
       ('${extra[0]}','${org}','Bea','Demo'),('${extra[1]}','${org}','Bea','Otra'),
       ('${extra[2]}','${org}','Carlos','Demo'),('${extra[3]}','${org}','Dora','Demo');
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values
       ('${id(883)}','${org}','${meeting}','${x.teams.music}','${role}','required',4),
       ('${id(884)}','${org}','${meeting}','${x.teams.music}','${role}','required',5),
       ('${id(885)}','${org}','${meeting}','${x.teams.music}','${role}','required',6),
       ('${id(890)}','${org}','${meeting}','${x.teams.music}','${role}','required',7);
      insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values
       ('${id(886)}','${org}','${meeting}','${id(883)}','${extra[0]}'),
       ('${id(887)}','${org}','${meeting}','${id(884)}','${extra[1]}'),
       ('${id(888)}','${org}','${meeting}','${id(885)}','${extra[2]}'),
       ('${id(891)}','${org}','${meeting}','${id(890)}','${extra[3]}');
      ${users.map((u, i) => `update public.profiles set person_id='${extra[i]}',org_id='${org}' where user_id='${id(u)}';`).join("\n")}`);
    try {
      await week();
      // Sofía, Bea, Bea, Carlos and Dora: five people, two with the same name.
      expect((await queued(U.musicResp))[0].payload.waiting).toEqual({
        names: ["Bea", "Bea", "Carlos"],
        more: 2,
      });
    } finally {
      await db().exec(`
        update public.profiles set person_id='${P.plain}' where user_id='${id(U.plain)}';
        update public.profiles set person_id='${P.soundCollab}' where user_id='${id(U.soundCollab)}';
        update public.profiles set person_id=null where user_id in ('${id(U.soundResp)}','${id(U.programResp)}');
        delete from public.assignment_events where assignment_id in ('${id(886)}','${id(887)}','${id(888)}','${id(891)}');
        delete from public.assignments where id in ('${id(886)}','${id(887)}','${id(888)}','${id(891)}');
        delete from public.meeting_required_positions where id in ('${id(883)}','${id(884)}','${id(885)}','${id(890)}');
        delete from public.team_memberships where person_id in ('${extra.join("','")}');
        delete from public.people where id in ('${extra.join("','")}')`);
    }
  });

  it("sends the real total of unfilled places apart from the capped list", async () => {
    const ids = [0, 1, 2, 3, 4, 5].map((i) => id(920 + i));
    await db()
      .exec(`insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values
      ${ids.map((p, i) => `('${p}','${org}','${meeting}','${x.teams.music}','${role2}','required',${i + 2})`).join(",")}`);
    try {
      await week();
      const { payload } = (await queued(U.musicResp))[0];
      expect(payload.open).toHaveLength(5);
      expect(payload.openTotal).toBe(7); // Bajo and six more
    } finally {
      await db().exec(
        `delete from public.meeting_required_positions where id in ('${ids.join("','")}')`,
      );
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

describe("04 week: what the app also decides", () => {
  const set = (asg: string, status: string) =>
    db().exec(
      `update public.assignments set status='${status}' where id='${asg}'`,
    );
  const who = id(940);

  it("«no sé» shows in «Te toca» as pending, counts as not answered, and the place is not unfilled", async () => {
    await set(asg1, "unsure");
    await week();
    expect((await queued(U.musicCollab))[0].payload.turns).toMatchObject([
      { state: "pending" },
    ]);
    const marta = (await queued(U.musicResp))[0].payload;
    expect(marta.waiting).toEqual({ names: ["Sofía"], more: 0 });
    expect((marta.open as { role: string }[]).map((o) => o.role)).toEqual([
      "Bajo",
    ]);
  });

  it("a draft revision that changes the date or the title does not leak", async () => {
    await db().exec(`
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
       values('${who}','${org}','${meeting}',2,'${id(U.admin)}',now()+interval '30 days','Título secreto',current_date+30,'18:30');
      update public.meetings set draft_revision_id='${who}' where id='${meeting}'`);
    try {
      await week();
      const turn = (
        (await queued(U.musicCollab))[0].payload.turns as Record<
          string,
          unknown
        >[]
      )[0];
      expect(turn).toMatchObject({ title: "Domingo 1", time: "10:00" });
      expect(
        JSON.stringify((await queued(U.musicResp))[0].payload),
      ).not.toMatch(/secreto|18:30/);
    } finally {
      await db().exec(`
        update public.meetings set draft_revision_id=null where id='${meeting}';
        delete from public.meeting_revisions where id='${who}'`);
    }
  });

  it("the Responsable of one team does not see another team's places or people", async () => {
    await db().exec(`
      insert into public.roles(id,org_id,team_id,name) values('${id(941)}','${org}','${x.teams.sound}','Consola');
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index)
       values('${id(942)}','${org}','${meeting}','${x.teams.sound}','${id(941)}','required',1);
      insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${id(943)}','${org}','${meeting}','${id(942)}','${P.soundCollab}');
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index)
       values('${id(944)}','${org}','${meeting}','${x.teams.sound}','${id(941)}','required',2)`);
    try {
      await week();
      const marta = (await queued(U.musicResp))[0].payload;
      expect(JSON.stringify(marta)).not.toMatch(/Consola|Luis/);
      const sound = (await queued(U.soundResp))[0].payload;
      expect(sound).toMatchObject({
        open: [{ role: "Consola" }],
        waiting: { names: ["Luis"], more: 0 },
      });
      expect(JSON.stringify(sound)).not.toMatch(/Bajo|Sofía/);
    } finally {
      await db().exec(`
        delete from public.assignment_events where assignment_id='${id(943)}';
        delete from public.assignments where id='${id(943)}';
        delete from public.meeting_required_positions where id in ('${id(942)}','${id(944)}');
        delete from public.roles where id='${id(941)}'`);
    }
  });

  it("a suspended membership or an account not approved yet gets nothing", async () => {
    await db().exec(
      `update public.memberships set status='suspended' where user_id='${id(U.musicCollab)}';
       update public.profiles set approved_at=null where user_id='${id(U.musicResp)}'`,
    );
    try {
      expect(await week()).toBe(0);
    } finally {
      await db().exec(
        `update public.memberships set status='approved' where user_id='${id(U.musicCollab)}';
         update public.profiles set approved_at=now() where user_id='${id(U.musicResp)}'`,
      );
    }
  });

  it("a task of a meeting that is only a draft is not mailed", async () => {
    const draft = id(945);
    await db().exec(
      `insert into public.meetings(id,org_id,title,date,start_local_time) values('${draft}','${org}','Borrador',current_date+14,'12:00')`,
    );
    try {
      const t = await db().query<{ id: string }>(
        `insert into public.area_tasks(org_id,meeting_id,team_id,title,due_date) values('${org}','${draft}','${x.teams.sound}','Tarea del borrador',(${MONDAY})+2) returning id`,
      );
      await db().exec(
        `insert into public.area_task_assignees(task_id,org_id,person_id) values('${t.rows[0].id}','${org}','${P.soundCollab}')`,
      );
      await week();
      expect(await queued(U.soundCollab)).toEqual([]);
    } finally {
      await db().exec(`
        delete from public.area_task_assignees; delete from public.area_tasks;
        delete from public.meetings where id='${draft}'`);
    }
  });

  // A published meeting of its own on a given day, with Ana (no other place) in it.
  // The undo leaves the meeting as a draft: each test needs its own first id.
  const meetingOn = async (day: string, first: number) => {
    const m = id(first),
      r = id(first + 1),
      p = id(first + 2),
      a = id(first + 3);
    await db().exec(`
      insert into public.meetings(id,org_id,title,date,start_local_time) values('${m}','${org}','Domingo de borde',${day},'10:00');
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at)
       values('${r}','${org}','${m}',1,'${id(U.admin)}',now()+interval '14 days','Domingo de borde',${day},'10:00',now());
      update public.meetings set published_revision_id='${r}',status='published' where id='${m}';
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index)
       values('${p}','${org}','${m}','${x.teams.music}','${role}','required',1);
      insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${a}','${org}','${m}','${p}','${P.plain}')`);
    return async () => {
      await db().exec(`
        delete from public.assignment_events where assignment_id='${a}';
        delete from public.assignment_notifications where meeting_id='${m}';
        delete from public.assignments where id='${a}';
        delete from public.meeting_required_positions where id='${p}';
        update public.meetings set published_revision_id=null,status='draft' where id='${m}'`);
    };
  };
  const bsas = (day: string, time: string) =>
    `((${day})::timestamp + time '${time}') at time zone 'America/Argentina/Buenos_Aires'`;

  it("the Sunday is part of the week, up to 23:59 in Buenos Aires; Monday 00:00 starts the next one", async () => {
    const undo = await meetingOn(`(${MONDAY})+6`, 950);
    try {
      // Monday 00:00 (still this week) and Sunday 23:59 both mail Ana for this Monday.
      expect(await week(bsas(MONDAY, "00:00"))).toBeGreaterThanOrEqual(1);
      expect((await queued(U.plain))[0].fact).toBe(await text(MONDAY));
      await db().exec("delete from private.mail_outbox");
      expect(await week(bsas(`(${MONDAY})+6`, "23:59"))).toBeGreaterThanOrEqual(
        1,
      );
      expect((await queued(U.plain))[0]).toMatchObject({
        fact: await text(MONDAY),
        payload: { turns: [{ title: "Domingo de borde" }] },
      });
      // Monday 00:00 of the next week: that Sunday is over.
      await db().exec("delete from private.mail_outbox");
      await week(bsas(`(${MONDAY})+7`, "00:00"));
      expect(await queued(U.plain)).toEqual([]);
    } finally {
      await undo();
    }
  });

  it("a later run in the week leaves out what already happened", async () => {
    // A Wednesday, whatever day the suite runs: the shared meeting falls on
    // current_date+14, which is the last day of its week on a Sunday.
    const undo = await meetingOn(`(${MONDAY})+2`, 990);
    try {
      // Late that same Wednesday it still counts.
      await week(bsas(`(${MONDAY})+2`, "23:59"));
      expect(await queued(U.plain)).toHaveLength(1);
      // On Thursday it is past.
      await db().exec("delete from private.mail_outbox");
      await week(bsas(`(${MONDAY})+3`, "00:00"));
      expect(await queued(U.plain)).toEqual([]);
    } finally {
      await undo();
    }
  });

  it("a child program of the same week appears with its own title", async () => {
    const m = id(960),
      r = id(961),
      p = id(962),
      a = id(963);
    await db().exec(`
      insert into public.meetings(id,org_id,title,date,start_local_time,parent_meeting_id)
       values('${m}','${org}','Programa hijo',current_date+14,'11:00','${meeting}');
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at)
       values('${r}','${org}','${m}',1,'${id(U.admin)}',now()+interval '14 days','Programa hijo',current_date+14,'11:00',now());
      update public.meetings set published_revision_id='${r}',status='published' where id='${m}';
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index)
       values('${p}','${org}','${m}','${x.teams.music}','${role}','required',1);
      insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${a}','${org}','${m}','${p}','${P.musicCollab}')`);
    try {
      await week();
      const turns = (await queued(U.musicCollab))[0].payload.turns as {
        title: string;
        meetingId: string;
      }[];
      expect(turns.map((t) => t.title).sort()).toEqual([
        "Domingo 1",
        "Programa hijo",
      ]);
    } finally {
      await db().exec(`
        delete from public.assignment_events where assignment_id='${a}';
        delete from public.assignment_notifications where meeting_id='${m}';
        delete from public.assignments where id='${a}';
        delete from public.meeting_required_positions where id='${p}';
        update public.meetings set published_revision_id=null,status='draft' where id='${m}'`);
    }
  });

  it("a team that withdrew from a team rehearsal sees nothing of it", async () => {
    const m = id(970),
      r = id(971),
      p = id(972),
      p2 = id(973),
      a = id(974);
    await db().exec(`
      insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id)
       values('${m}','${org}','Ensayo de sonido',current_date+14,'09:00','${x.teams.sound}');
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at)
       values('${r}','${org}','${m}',1,'${id(U.admin)}',now()+interval '14 days','Ensayo de sonido',current_date+14,'09:00',now());
      update public.meetings set published_revision_id='${r}',status='published' where id='${m}';
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values
       ('${p}','${org}','${m}','${x.teams.music}','${role}','required',1),
       ('${p2}','${org}','${m}','${x.teams.music}','${role2}','required',1);
      insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${a}','${org}','${m}','${p}','${P.musicCollab}');
      insert into public.rehearsal_invitations(org_id,meeting_id,team_id,status,invited_by)
       values('${org}','${m}','${x.teams.music}','withdrawn','${id(U.admin)}')`);
    try {
      await week();
      expect(
        JSON.stringify((await queued(U.musicCollab))[0].payload),
      ).not.toMatch(/Ensayo/);
      expect(
        JSON.stringify((await queued(U.musicResp))[0].payload),
      ).not.toMatch(/Ensayo/);
    } finally {
      await db().exec(`
        delete from public.rehearsal_invitations where meeting_id='${m}';
        delete from public.assignment_events where assignment_id='${a}';
        delete from public.assignment_notifications where meeting_id='${m}';
        delete from public.assignments where id='${a}';
        delete from public.meeting_required_positions where id in ('${p}','${p2}');
        update public.meetings set published_revision_id=null,status='draft' where id='${m}'`);
    }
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
