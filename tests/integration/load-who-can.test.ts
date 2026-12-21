import { afterEach, beforeEach, expect, it } from "vitest";
import { e18World, U, P, org, id } from "../helpers/e18-world";

// Loading a meeting brings in whoever already said "can" for that day.
const guitar = id(810),
  template = id(811);
let x: Awaited<ReturnType<typeof e18World>>;
let days: { a: string; b: string };

type Snap = { meetingId: string; version: number; blocks: unknown[] };
const meta = (date: string) =>
  JSON.stringify({
    title: "T",
    date,
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  });
const snap = async (sql: string) =>
  ((await x.w.as(U.programResp, sql)).rows[0] as { s: Snap }).s;
const create = async (date: string, from: string | null = template) =>
  (
    await snap(
      `select public.create_editor_meeting('${org}','${meta(date)}'::jsonb,${from ? `'${from}'` : "null"}) s`,
    )
  ).meetingId;
const loaded = async (meeting: string) =>
  (
    await x.w.db.query(
      `select a.person_id as person, a.status::text from public.assignments a
        where a.meeting_id='${meeting}' and a.replaced_by_id is null order by a.person_id`,
    )
  ).rows;
// Asked by the program lead: whoever sends the question is not asked it, and
// the music lead answers below as a member of the team.
const ask = (date: string) =>
  x.w.as(
    U.programResp,
    `select public.request_availability('${x.teams.music}',array['${date}']::date[])`,
  );
const answer = (user: number, date: string, value = "can") =>
  x.w.as(
    user,
    `select public.respond_availability('${x.teams.music}','${date}','${value}')`,
  );
const absence = (person: string, date: string) =>
  x.w.db.exec(
    `insert into public.person_unavailability(org_id,person_id,starts_on,ends_on) values('${org}','${person}','${date}','${date}')`,
  );
const assign = (meeting: string, person: string) =>
  x.w.db.exec(`
    insert into public.assignments(org_id,meeting_id,position_id,person_id,team_id,role_id)
    select org_id,meeting_id,id,'${person}',team_id,role_id from public.meeting_required_positions
     where meeting_id='${meeting}' order by quantity_index limit 1`);
const addPosition = async (meeting: string) => {
  const { version } = (
    await x.w.db.query<{ version: number }>(
      `select version from public.meetings where id='${meeting}'`,
    )
  ).rows[0];
  await x.w.as(
    U.admin,
    `select public.configure_meeting_position('${meeting}',${version},'${x.teams.music}','${guitar}','critical',1)`,
  );
};
const copy = async (meeting: string, date: string) =>
  (
    await snap(
      `select public.duplicate_editor_meeting('${meeting}','${meta(date)}'::jsonb,'{"structure":true,"responsibles":true,"songs":true,"announcements":true,"notes":true,"resources":true}'::jsonb) s`,
    )
  ).meetingId;

beforeEach(async () => {
  x = await e18World();
  await x.w.db.exec(`
    insert into public.roles(id,org_id,team_id,name) values('${guitar}','${org}','${x.teams.music}','Guitarra');
    insert into public.team_member_roles(org_id,team_id,person_id,role_id) values
      ('${org}','${x.teams.music}','${P.musicCollab}','${guitar}'),('${org}','${x.teams.music}','${P.musicResp}','${guitar}');
    insert into public.meeting_templates(id,org_id,name,definition_json) values('${template}','${org}','Domingo','{"blocks":[],"requiredPositions":[{"teamId":"${x.teams.music}","roleId":"${guitar}","priority":"critical","quantity":1}]}');`);
  for (const [user, person] of [
    [U.musicCollab, P.musicCollab],
    [U.musicResp, P.musicResp],
  ] as const)
    await x.w.as(
      user,
      `select public.set_primary_function('${x.teams.music}','${person}','${guitar}')`,
    );
  days = (
    await x.w.db.query<{ a: string; b: string }>(
      `select (current_date+30)::text a,(current_date+37)::text b`,
    )
  ).rows[0];
});
afterEach(() => x.w.db.close());

it("an answer given before the meeting exists loads the person", async () => {
  await ask(days.a);
  await answer(U.musicCollab, days.a);
  expect(await loaded(await create(days.a))).toEqual([
    { person: P.musicCollab, status: "confirmed" },
  ]);
});

it("with two answers for one position the first one wins", async () => {
  await ask(days.a);
  await answer(U.musicResp, days.a);
  // The test database clock ticks in milliseconds; a tie would go by id.
  await new Promise((done) => setTimeout(done, 5));
  await answer(U.musicCollab, days.a);
  expect(await loaded(await create(days.a))).toEqual([
    { person: P.musicResp, status: "confirmed" },
  ]);
});

it("an absent person is skipped and the next one goes in", async () => {
  await ask(days.a);
  await answer(U.musicResp, days.a);
  await answer(U.musicCollab, days.a);
  await absence(P.musicResp, days.a);
  expect(await loaded(await create(days.a))).toEqual([
    { person: P.musicCollab, status: "confirmed" },
  ]);
});

it("a position added later loads the person", async () => {
  await ask(days.a);
  await answer(U.musicCollab, days.a);
  const meeting = await create(days.a, null);
  await addPosition(meeting);
  expect(await loaded(meeting)).toEqual([
    { person: P.musicCollab, status: "confirmed" },
  ]);
});

it("someone who declined the meeting is not loaded again", async () => {
  await ask(days.a);
  await answer(U.musicCollab, days.a);
  const meeting = await create(days.a);
  await x.w.db.exec(
    `update public.assignments set status='unavailable' where meeting_id='${meeting}'`,
  );
  await addPosition(meeting);
  expect(await loaded(meeting)).toEqual([
    { person: P.musicCollab, status: "unavailable" },
  ]);
});

const offer = (user: number, person: string, date: string) =>
  x.w.as(
    user,
    `select public.offer_days('${person}',array['${date}']::date[])`,
  );

it("a day offered on their own loads the person as pending", async () => {
  await offer(U.musicCollab, P.musicCollab, days.a);
  expect(await loaded(await create(days.a))).toEqual([
    { person: P.musicCollab, status: "pending" },
  ]);
});

it("a yes to the question goes before a day offered", async () => {
  await offer(U.musicCollab, P.musicCollab, days.a);
  await ask(days.a);
  await answer(U.musicResp, days.a);
  expect(await loaded(await create(days.a))).toEqual([
    { person: P.musicResp, status: "confirmed" },
  ]);
});

it("an offered day does not override a later no", async () => {
  await offer(U.musicCollab, P.musicCollab, days.a);
  await ask(days.a);
  await answer(U.musicCollab, days.a, "cannot");
  expect(await loaded(await create(days.a))).toEqual([]);
});

it("in a copy, a day offered does not replace the copied person", async () => {
  const source = await create(days.a);
  await assign(source, P.musicResp);
  await offer(U.musicCollab, P.musicCollab, days.b);
  expect(await loaded(await copy(source, days.b))).toEqual([
    { person: P.musicResp, status: "pending" },
  ]);
});

it("in a copy, a day offered fills a position left free", async () => {
  const source = await create(days.a);
  await offer(U.musicCollab, P.musicCollab, days.b);
  expect(await loaded(await copy(source, days.b))).toEqual([
    { person: P.musicCollab, status: "pending" },
  ]);
});

it("retrying the load picks up whoever became free", async () => {
  await ask(days.a);
  await answer(U.musicCollab, days.a);
  await absence(P.musicCollab, days.a);
  const meeting = await create(days.a);
  expect(await loaded(meeting)).toEqual([]);
  await x.w.db.exec(`delete from public.person_unavailability`);
  await x.w.as(
    U.programResp,
    `select public.retry_availability_link('${meeting}')`,
  );
  expect(await loaded(meeting)).toEqual([
    { person: P.musicCollab, status: "confirmed" },
  ]);
});

it("moving a meeting loads whoever can on the new day", async () => {
  await ask(days.b);
  await answer(U.musicCollab, days.b);
  const meeting = await create(days.a);
  const { version } = (
    await x.w.db.query<{ version: number }>(
      `select version from public.meetings where id='${meeting}'`,
    )
  ).rows[0];
  await snap(
    `select public.publish_editor_snapshot('${meeting}',${version},'${meta(days.b)}'::jsonb,'[]'::jsonb) s`,
  );
  expect(await loaded(meeting)).toEqual([
    { person: P.musicCollab, status: "confirmed" },
  ]);
});

it("a copy brings the previous people as pending", async () => {
  const source = await create(days.a);
  await assign(source, P.musicResp);
  expect(await loaded(await copy(source, days.b))).toEqual([
    { person: P.musicResp, status: "pending" },
  ]);
});

it("in a copy, a yes for the new day replaces a copied person who did not answer", async () => {
  const source = await create(days.a);
  await assign(source, P.musicResp);
  await ask(days.b);
  await answer(U.musicCollab, days.b);
  expect(await loaded(await copy(source, days.b))).toEqual([
    { person: P.musicCollab, status: "confirmed" },
  ]);
});

it("in a copy, the copied person who said yes keeps the position", async () => {
  const source = await create(days.a);
  await assign(source, P.musicResp);
  await ask(days.b);
  await answer(U.musicCollab, days.b);
  await answer(U.musicResp, days.b);
  expect(await loaded(await copy(source, days.b))).toEqual([
    { person: P.musicResp, status: "confirmed" },
  ]);
});

it("in a copy, a copied person who cannot that day is left out", async () => {
  const source = await create(days.a);
  await assign(source, P.musicResp);
  await ask(days.b);
  await answer(U.musicResp, days.b, "cannot");
  expect(await loaded(await copy(source, days.b))).toEqual([]);
});

it("a copy of an absent person still gets made", async () => {
  const source = await create(days.a);
  await assign(source, P.musicResp);
  await absence(P.musicResp, days.b);
  expect(await loaded(await copy(source, days.b))).toEqual([]);
});

const oneHourBlock = (meeting: string) =>
  x.w.db.exec(
    `insert into public.meeting_blocks(org_id,revision_id,name,sort_order,duration_seconds)
     select org_id,draft_revision_id,'Alabanza',1,3600 from public.meetings where id='${meeting}'`,
  );

it("a copy does not load someone busy at that time in another team", async () => {
  const mic = id(812);
  await x.w.db.exec(`
    insert into public.roles(id,org_id,team_id,name) values('${mic}','${org}','${x.teams.sound}','Micrófono');
    insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${x.teams.sound}','${P.musicCollab}') on conflict do nothing;
    insert into public.team_member_roles(org_id,team_id,person_id,role_id) values('${org}','${x.teams.sound}','${P.musicCollab}','${mic}');`);
  const source = await create(days.a);
  await oneHourBlock(source);
  const other = await create(days.b, null);
  await oneHourBlock(other);
  await x.w.db.exec(`
    with p as (insert into public.meeting_required_positions(org_id,meeting_id,team_id,role_id,priority,quantity_index)
      values('${org}','${other}','${x.teams.sound}','${mic}','critical',1) returning id)
    insert into public.assignments(org_id,meeting_id,position_id,person_id,team_id,role_id)
    select '${org}','${other}',id,'${P.musicCollab}','${x.teams.sound}','${mic}' from p`);
  await ask(days.b);
  await answer(U.musicCollab, days.b);
  expect(await loaded(await copy(source, days.b))).toEqual([]);
});

it("a cancelled meeting does not keep the person busy", async () => {
  await ask(days.a);
  await answer(U.musicCollab, days.a);
  const first = await create(days.a);
  await x.w.db.exec(
    `update public.meetings set status='cancelled' where id='${first}'`,
  );
  expect(await loaded(await create(days.a))).toEqual([
    { person: P.musicCollab, status: "confirmed" },
  ]);
});

it("a team rehearsal does not take the yes given for that day", async () => {
  await ask(days.a);
  await answer(U.musicCollab, days.a);
  const rehearsal = await create(days.a, null);
  await x.w.db.exec(
    `update public.meetings set owner_team_id='${x.teams.music}' where id='${rehearsal}'`,
  );
  await addPosition(rehearsal);
  expect(await loaded(rehearsal)).toEqual([]);
});

it("app roles cannot call the loading functions", async () => {
  const { rows } = await x.w.db.query<{ open: boolean }>(
    `select bool_or(has_function_privilege(r, f::regprocedure, 'execute')) as open
       from unnest(array['anon','authenticated']) r,
            unnest(array['private.load_position(uuid,uuid,boolean,uuid)','private.load_available(uuid,boolean)',
                         'private.copy_meeting_staffing(uuid,uuid,boolean)']) f`,
  );
  expect(rows).toEqual([{ open: false }]);
});
