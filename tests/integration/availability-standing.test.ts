import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { e18World, U, P, id, org, meeting } from "../helpers/e18-world";

// «¿Podés el…?», migration 20270218134100: who is not asked, when a question
// stops asking, what whoever asks reads about each day, and the one notice.
let x: Awaited<ReturnType<typeof e18World>>;
let music: string;
const VOICE = id(720);
const draft = id(710);
const rehearsal = id(712);
const day = (n: number) => `(current_date+${n})`;
const ask = (n: number | number[], who: number = U.musicResp, people = "") =>
  x.outcome(
    who,
    `select public.request_availability('${music}',array[${[n].flat().map(day).join(",")}]::date[]${people})`,
  );
/** The refusal, leaving the case's transaction usable. */
const refused = async (who: number | null, sql: string) => {
  const { db } = x.w;
  await db.exec(`savepoint s; set role ${who === null ? "anon" : "authenticated"};
    select set_config('request.jwt.claim.sub','${who === null ? "" : id(who)}',false)`);
  const error = await db.query(sql).then(
    () => null,
    (e: { code: string; message: string }) => e,
  );
  await db.exec("rollback to savepoint s; reset role");
  return error && `${error.code} ${error.message}`;
};
const askedOn = async (n: number) =>
  (
    await x.w.db.query<{ person_id: string }>(
      `select person_id from private.availability_requests where team_id='${music}' and date=${day(n)} order by 1`,
    )
  ).rows.map((r) => r.person_id);
/** The offsets of the days this person is still asked for (unanswered). */
const mine = async (who: number) =>
  (
    await x.rows(
      who,
      `select date-current_date n from public.list_my_availability_requests() where answer='pending' order by 1`,
    )
  ).map((r) => r.n);
const answer = (who: number, n: number, response = "can") =>
  x.outcome(
    who,
    `select public.respond_availability('${music}',${day(n)}::date,'${response}')`,
  );
const changes = (who: number = U.musicResp) =>
  x.rows(
    who,
    `select date-current_date n, change, moved_to-current_date "to" from public.team_asked_days('${music}')`,
  );
const posts = (who: number) =>
  x.rows(
    who,
    `select person_id, date-current_date n, role_name from public.team_day_posts('${music}')`,
  );
const notices = async (who: number) =>
  (
    await x.w.db.query<{ p: Record<string, unknown>; unread: boolean }>(
      `select payload_json - 'ask' - 'date' p, read_at is null unread from public.assignment_notifications where user_id='${id(who)}' and kind='availability_answered' order by created_at`,
    )
  ).rows;
/** A never published meeting on that day, with Sofía as Voz of Música. */
const placeInDraft = (n: number, owner: string | null = null, at = draft) =>
  x.w.db.exec(`
    insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id)
      values('${at}','${org}','Título reservado',${day(n)},'10:00',${owner ? `'${owner}'` : "null"});
    insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
      values('${at.slice(0, -4)}9${at.slice(-3)}','${org}','${at}',1,'${id(U.admin)}',now(),'Título reservado',${day(n)},'10:00');
    update public.meetings set draft_revision_id='${at.slice(0, -4)}9${at.slice(-3)}' where id='${at}';
    insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index)
      values('${at.slice(0, -4)}8${at.slice(-3)}','${org}','${at}','${music}','${VOICE}','required',1);
    insert into public.assignments(org_id,meeting_id,position_id,person_id,team_id,role_id)
      values('${org}','${at}','${at.slice(0, -4)}8${at.slice(-3)}','${P.musicCollab}','${music}','${VOICE}');`);
const cancel = (m: string) =>
  x.w.db.exec(`update public.meetings set status='cancelled' where id='${m}'`);
/** Moves the published day, as publishing a change does. */
const move = (n: number) =>
  x.w.db.exec(`
    set session_replication_role = replica;
    update public.meeting_revisions set local_date=${day(n)} where id='${id(701)}';
    update public.meetings set date=${day(n)} where id='${meeting}';
    reset session_replication_role;`);

beforeAll(async () => {
  x = await e18World();
  music = x.teams.music;
  await x.w.db.exec(`
    insert into public.roles(id,org_id,team_id,name) values('${VOICE}','${org}','${music}','Voz');
    update public.profiles set person_id='${P.noAccount}',org_id='${org}' where user_id='${id(U.other)}';`);
});
// Every case starts from the same world.
beforeEach(async () => {
  await x.w.db.exec("rollback; begin").catch(() => x.w.db.exec("begin"));
});
afterAll(async () => await x.w.db.close());

describe("who already has a post", () => {
  it("is not asked, also when it is in a draft", async () => {
    await placeInDraft(20);
    expect(await ask([20, 21])).toBe("ALLOWED");
    expect(await askedOn(20)).toEqual([P.noAccount]);
    expect(await askedOn(21)).toEqual([P.musicCollab, P.noAccount]);
  });

  it("is refused with a stable code when nobody else is left", async () => {
    await placeInDraft(20);
    expect(
      await refused(
        U.musicResp,
        `select public.request_availability('${music}',array[${day(20)}]::date[],array['${P.musicCollab}','${P.musicResp}']::uuid[])`,
      ),
    ).toBe("CU117 Nobody to ask");
  });

  it("does not hold for a cancelled meeting", async () => {
    await placeInDraft(20);
    await cancel(draft);
    expect(await posts(U.musicResp)).toEqual([]);
    expect(await ask(20)).toBe("ALLOWED");
    expect(await askedOn(20)).toEqual([P.musicCollab, P.noAccount]);
    // Nor is the question tied to it: it still asks, and can be answered.
    const linked = await x.w.db.query(
      `select 1 from private.availability_requests where meeting_id is not null`,
    );
    expect(linked.rows).toEqual([]);
    expect(await mine(U.musicCollab)).toEqual([20]);
    expect(await answer(U.musicCollab, 20)).toBe("ALLOWED");
    const [row] = await x.rows(
      U.musicResp,
      `select assigned from public.team_availability('${music}') where person_id='${P.musicCollab}'`,
    );
    expect(row).toEqual({ assigned: false });
  });
});

describe("what each role reads of the posts and the asked days", () => {
  const post = [{ person_id: P.musicCollab, n: 20, role_name: "Voz" }];

  it("the Responsable, Coordinación and Admin; only that team's", async () => {
    await placeInDraft(20);
    for (const who of [U.musicResp, U.programResp, U.admin])
      expect(await posts(who), String(who)).toEqual(post);
    expect(
      await x.rows(
        U.soundResp,
        `select * from public.team_day_posts('${x.teams.sound}')`,
      ),
    ).toEqual([]);
    // The meeting itself stays closed to the Responsable.
    expect(
      await x.rows(
        U.musicResp,
        `select id from public.meetings where id='${draft}'`,
      ),
    ).toEqual([]);
  });

  it("an activity counts without its name; a declined or another team's post does not", async () => {
    await placeInDraft(20);
    const revision = `(select draft_revision_id from public.meetings where id='${draft}')`;
    await x.w.db.exec(`
      update public.assignments set status='unavailable' where meeting_id='${draft}';
      insert into public.meeting_blocks(id,org_id,revision_id,name,kind,visibility,duration_seconds,sort_order,team_id) values
        ('${id(730)}','${org}',${revision},'Actividad reservada','activity','public',600,1,'${music}'),
        ('${id(731)}','${org}',${revision},'De Sonido','activity','public',600,2,'${x.teams.sound}');
      insert into public.assignments(org_id,meeting_id,block_id,person_id) values
        ('${org}','${draft}','${id(730)}','${P.noAccount}'),
        ('${org}','${draft}','${id(731)}','${P.musicResp}');`);
    expect(await posts(U.musicResp)).toEqual([
      { person_id: P.noAccount, n: 20, role_name: null },
    ]);
  });

  it("nobody else: another team, Integrante, Pastor, another church, no session", async () => {
    await x.w.save(U.pastor, "consulta");
    for (const fn of ["team_day_posts", "team_asked_days"]) {
      for (const who of [
        U.soundResp,
        U.musicCollab,
        U.pastor,
        U.plain,
        U.foreignAdmin,
        U.foreignResp,
      ])
        expect(
          await refused(who, `select * from public.${fn}('${music}')`),
          `${fn} ${who}`,
        ).toBe("42501 Forbidden");
      expect(
        await refused(null, `select * from public.${fn}('${music}')`),
      ).toMatch(/^42501 permission denied/);
    }
  });

  it("a private rehearsal says nothing to who may not see it", async () => {
    await placeInDraft(20, music, rehearsal);
    expect(await posts(U.musicResp)).toEqual(post);
    expect(await posts(U.programResp)).toEqual([]);
    // Nor that the day it was asked for fell.
    await ask(20);
    await cancel(rehearsal);
    expect(await changes()).toEqual([{ n: 20, change: "cancelled", to: null }]);
    expect(await changes(U.programResp)).toEqual([]);
  });
});

describe("a question whose meeting is no longer that day", () => {
  it("stops asking when it is cancelled, and keeps the row", async () => {
    await ask(14);
    expect(await mine(U.musicCollab)).toEqual([14]);
    expect(await changes()).toEqual([]);
    await cancel(meeting);
    expect(await mine(U.musicCollab)).toEqual([]);
    expect(await askedOn(14)).toHaveLength(2);
    expect(await changes()).toEqual([{ n: 14, change: "cancelled", to: null }]);
    expect(
      await x.rows(
        U.musicResp,
        `select public.resend_availability('${music}',${day(14)}::date) n`,
      ),
    ).toEqual([{ n: 0 }]);
  });

  it("stops asking when it moves; a «Puedo» given stays", async () => {
    await ask(14);
    await answer(U.musicCollab, 14);
    await move(17);
    expect(await mine(U.other)).toEqual([]);
    expect(await changes()).toEqual([{ n: 14, change: "moved", to: 17 }]);
    expect(
      await x.rows(
        U.musicCollab,
        `select answer from public.list_my_availability_requests()`,
      ),
    ).toEqual([{ answer: "can" }]);
    expect(await ask(17)).toBe("ALLOWED");
    expect(await mine(U.musicCollab)).toEqual([17]);
  });

  it("keeps asking while another meeting is on that day", async () => {
    await placeInDraft(14);
    await ask(14);
    await cancel(meeting);
    await cancel(draft);
    expect(await mine(U.other)).toEqual([]);
    await x.w.db.exec(
      `insert into public.meetings(id,org_id,title,date,start_local_time) values('${id(711)}','${org}','Otra',${day(14)},'19:00')`,
    );
    expect(await mine(U.other)).toEqual([14]);
    expect(await changes()).toEqual([]);
  });

  it("another team's rehearsal does not keep it, the own one does", async () => {
    await ask(14);
    await cancel(meeting);
    await placeInDraft(14, x.teams.sound, rehearsal);
    expect(await mine(U.other)).toEqual([]);
    await x.w.db.exec(
      `update public.meetings set owner_team_id='${music}' where id='${rehearsal}'`,
    );
    expect(await mine(U.other)).toEqual([14]);
  });

  it("a day asked without any meeting always asks", async () => {
    await ask(30);
    expect(await mine(U.musicCollab)).toEqual([30]);
    expect(await changes()).toEqual([]);
  });

  it("a draft that moves does not close the published day", async () => {
    await ask(14);
    await x.w.db.exec(`
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
        values('${id(702)}','${org}','${meeting}',2,'${id(U.admin)}',now(),'Domingo 1',${day(17)},'10:00');
      update public.meetings set draft_revision_id='${id(702)}' where id='${meeting}';`);
    expect(await mine(U.musicCollab)).toEqual([14]);
    expect(await changes()).toEqual([]);
    // Still the same question: asking again does not start another one.
    expect(
      await x.rows(
        U.musicResp,
        `select public.request_availability('${music}',array[${day(14)}]::date[]) n`,
      ),
    ).toEqual([{ n: 0 }]);
  });

  it("asking again for that day brings it back, answers untouched", async () => {
    await ask(14);
    await answer(U.musicCollab, 14, "cannot");
    await cancel(meeting);
    expect(await ask(14)).toBe("ALLOWED");
    expect(await mine(U.other)).toEqual([14]);
    expect(
      await x.rows(
        U.musicCollab,
        `select answer from public.list_my_availability_requests()`,
      ),
    ).toEqual([{ answer: "cannot" }]);
  });

  it("tells the new day of a draft the Responsable cannot open", async () => {
    await placeInDraft(20);
    await ask(20);
    await x.w.db.exec(`
      update public.meeting_revisions set local_date=${day(22)} where meeting_id='${draft}';
      update public.meetings set date=${day(22)} where id='${draft}';`);
    expect(await changes()).toEqual([{ n: 20, change: "moved", to: 22 }]);
  });
});

describe("«Respondieron N de M»", () => {
  const told = (over: Record<string, unknown>) => ({
    days: 1,
    team: "Música",
    teamId: music,
    ...over,
  });

  it("is one notice per consultation, updated and unread again", async () => {
    await ask(30);
    expect(await notices(U.musicResp)).toEqual([]);
    await answer(U.musicCollab, 30);
    expect(await notices(U.musicResp)).toEqual([
      { p: told({ answered: 1, asked: 2, missing: 1 }), unread: true },
    ]);
    await x.w.db.exec(
      `update public.assignment_notifications set read_at=now() where kind='availability_answered'`,
    );
    await answer(U.other, 30, "cannot");
    expect(await notices(U.musicResp)).toEqual([
      { p: told({ answered: 2, asked: 2, missing: 0 }), unread: true },
    ]);
  });

  it("several days asked at once are one; asked apart, two", async () => {
    await ask([30, 31]);
    await ask(32);
    await answer(U.musicCollab, 30);
    await answer(U.musicCollab, 31);
    expect(await notices(U.musicResp)).toEqual([
      { p: told({ days: 2, answered: 1, asked: 2, missing: 2 }), unread: true },
    ]);
    await answer(U.musicCollab, 32);
    expect(await notices(U.musicResp)).toHaveLength(2);
  });

  it("does not wait for who is away or got a post", async () => {
    await ask(30);
    await x.w.db.exec(
      `insert into public.person_unavailability(org_id,person_id,starts_on,ends_on) values('${org}','${P.noAccount}',${day(30)},${day(30)})`,
    );
    await answer(U.musicCollab, 30);
    expect((await notices(U.musicResp))[0].p).toMatchObject({
      answered: 1,
      asked: 1,
    });
  });

  it("goes only to who asked, while they may still ask that team", async () => {
    await ask(30, U.programResp);
    await answer(U.musicCollab, 30);
    expect(await notices(U.programResp)).toHaveLength(1);
    expect(await notices(U.musicResp)).toEqual([]);
    await ask(31);
    await x.w.db.exec(
      `delete from public.permission_grants where subject_user_id='${id(U.musicResp)}'`,
    );
    await answer(U.musicCollab, 31);
    expect(await notices(U.musicResp)).toEqual([]);
  });

  it("sends no mail and only its owner reads it", async () => {
    const queued = () =>
      x.w.db
        .query(
          `select (select count(*)::int from private.mail_outbox) + (select count(*)::int from private.assignment_email_outbox) n`,
        )
        .then((r) => r.rows);
    const before = await queued();
    await ask(30);
    await answer(U.musicCollab, 30);
    expect(await queued()).toEqual(before);
    const read = `select 1 from public.assignment_notifications where kind='availability_answered'`;
    expect(await x.rows(U.musicResp, read)).toHaveLength(1);
    for (const who of [U.musicCollab, U.admin, U.foreignAdmin])
      expect(await x.rows(who, read)).toEqual([]);
  });

  it("a question from before this change counts by day", async () => {
    await ask([30, 31]);
    await x.w.db.exec(`update private.availability_requests set batch=null`);
    await answer(U.musicCollab, 30);
    await answer(U.other, 30);
    await answer(U.musicCollab, 31);
    expect((await notices(U.musicResp)).map((n) => n.p)).toEqual([
      told({ answered: 2, asked: 2, missing: 0 }),
      told({ answered: 1, asked: 2, missing: 1 }),
    ]);
  });
});

it("another church's admin cannot ask or remind this team", async () => {
  for (const call of [
    `select public.request_availability('${music}',array[${day(30)}]::date[])`,
    `select public.resend_availability('${music}',${day(14)}::date)`,
  ])
    expect(await refused(U.foreignAdmin, call)).toBe("42501 Forbidden");
});
