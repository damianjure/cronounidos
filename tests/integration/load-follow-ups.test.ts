import { afterEach, beforeEach, expect, it } from "vitest";
import { e18World, U, P, org, id } from "../helpers/e18-world";

// Follow-ups of the automatic loading: it only forgives an absence or an
// overlap, a removed absence loads again, nobody busy is copied or confirmed,
// and a "can" for a draft day does not confirm the day still published.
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
const create = async (date: string) =>
  (
    await snap(
      `select public.create_editor_meeting('${org}','${meta(date)}'::jsonb,'${template}') s`,
    )
  ).meetingId;
const version = async (meeting: string) =>
  (
    await x.w.db.query<{ version: number }>(
      `select version from public.meetings where id='${meeting}'`,
    )
  ).rows[0].version;
const save = async (kind: "save" | "publish", meeting: string, date: string) =>
  snap(
    `select public.${kind}_editor_snapshot('${meeting}',${await version(meeting)},'${meta(date)}'::jsonb,'[]'::jsonb) s`,
  );
const loaded = async (meeting: string) =>
  (
    await x.w.db.query(
      `select a.person_id as person, a.status::text from public.assignments a
        where a.meeting_id='${meeting}' and a.replaced_by_id is null`,
    )
  ).rows;
const sayCan = async (date: string) => {
  await x.w.as(
    U.musicResp,
    `select public.request_availability('${x.teams.music}',array['${date}']::date[])`,
  );
  await x.w.as(
    U.musicCollab,
    `select public.respond_availability('${x.teams.music}','${date}','can')`,
  );
};
const breakInserts = () =>
  x.w.db.exec(`
    create function private.test_boom() returns trigger language plpgsql as
      $f$ begin raise exception 'Boom'; end $f$;
    create trigger test_boom before insert on public.assignments
      for each row execute function private.test_boom();`);

beforeEach(async () => {
  x = await e18World();
  await x.w.db.exec(`
    insert into public.roles(id,org_id,team_id,name) values('${guitar}','${org}','${x.teams.music}','Guitarra');
    insert into public.team_member_roles(org_id,team_id,person_id,role_id) values('${org}','${x.teams.music}','${P.musicCollab}','${guitar}');
    insert into public.meeting_templates(id,org_id,name,definition_json) values('${template}','${org}','Domingo','{"blocks":[],"requiredPositions":[{"teamId":"${x.teams.music}","roleId":"${guitar}","priority":"critical","quantity":1}]}');`);
  await x.w.as(
    U.musicCollab,
    `select public.set_primary_function('${x.teams.music}','${P.musicCollab}','${guitar}')`,
  );
  days = (
    await x.w.db.query<{ a: string; b: string }>(
      `select (current_date+30)::text a,(current_date+37)::text b`,
    )
  ).rows[0];
});
afterEach(() => x.w.db.close());

it("a failure that is not an absence or an overlap is not swallowed", async () => {
  await sayCan(days.a);
  await breakInserts();
  await expect(create(days.a)).rejects.toThrow("Boom");
});

it("a copy does not swallow an unexpected failure either", async () => {
  const source = await create(days.a);
  await x.w.db.exec(`
    insert into public.assignments(org_id,meeting_id,position_id,person_id,team_id,role_id)
    select org_id,meeting_id,id,'${P.musicCollab}',team_id,role_id
      from public.meeting_required_positions where meeting_id='${source}'`);
  await breakInserts();
  await expect(
    snap(
      `select public.duplicate_editor_meeting('${source}','${meta(days.b)}'::jsonb,'{"structure":true,"responsibles":true,"songs":true,"announcements":true,"notes":true,"resources":true}'::jsonb) s`,
    ),
  ).rejects.toThrow("Boom");
});

it("a yes for a draft day does not confirm the published day", async () => {
  const meeting = await create(days.a);
  await save("save", meeting, days.b);
  await sayCan(days.b);
  expect(await loaded(meeting)).toEqual([
    { person: P.musicCollab, status: "pending" },
  ]);
  await save("publish", meeting, days.a);
  expect(await loaded(meeting)).toEqual([
    { person: P.musicCollab, status: "pending" },
  ]);
});

it("publishing the draft day confirms the yes given for it", async () => {
  const meeting = await create(days.a);
  await save("save", meeting, days.b);
  await sayCan(days.b);
  await save("publish", meeting, days.b);
  expect(await loaded(meeting)).toEqual([
    { person: P.musicCollab, status: "confirmed" },
  ]);
});

const oneHourBlock = (meeting: string) =>
  x.w.db.exec(
    `insert into public.meeting_blocks(org_id,revision_id,name,sort_order,duration_seconds)
     select org_id,draft_revision_id,'Alabanza',1,3600 from public.meetings where id='${meeting}'`,
  );
const assign = (meeting: string) =>
  x.w.db.exec(`
    insert into public.assignments(org_id,meeting_id,position_id,person_id,team_id,role_id)
    select org_id,meeting_id,id,'${P.musicCollab}',team_id,role_id
      from public.meeting_required_positions where meeting_id='${meeting}'`);
// The same person serving another team at the same time of that day.
const busyElsewhere = async (date: string) => {
  const mic = id(812);
  await x.w.db.exec(`
    insert into public.roles(id,org_id,team_id,name) values('${mic}','${org}','${x.teams.sound}','Micrófono');
    insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${x.teams.sound}','${P.musicCollab}') on conflict do nothing;
    insert into public.team_member_roles(org_id,team_id,person_id,role_id) values('${org}','${x.teams.sound}','${P.musicCollab}','${mic}');`);
  const other = (
    await snap(
      `select public.create_editor_meeting('${org}','${meta(date)}'::jsonb,null) s`,
    )
  ).meetingId;
  await oneHourBlock(other);
  await x.w.db.exec(`
    with p as (insert into public.meeting_required_positions(org_id,meeting_id,team_id,role_id,priority,quantity_index)
      values('${org}','${other}','${x.teams.sound}','${mic}','critical',1) returning id)
    insert into public.assignments(org_id,meeting_id,position_id,person_id,team_id,role_id)
    select '${org}','${other}',id,'${P.musicCollab}','${x.teams.sound}','${mic}' from p`);
};
const copy = async (meeting: string, date: string) =>
  (
    await snap(
      `select public.duplicate_editor_meeting('${meeting}','${meta(date)}'::jsonb,'{"structure":true,"responsibles":true,"songs":true,"announcements":true,"notes":true,"resources":true}'::jsonb) s`,
    )
  ).meetingId;

it("removing an absence loads the person who had said yes", async () => {
  await sayCan(days.a);
  await x.w.db.exec(
    `insert into public.person_unavailability(org_id,person_id,starts_on,ends_on) values('${org}','${P.musicCollab}','${days.a}','${days.a}')`,
  );
  const meeting = await create(days.a);
  expect(await loaded(meeting)).toEqual([]);
  const before = await version(meeting);
  const { id: absence } = (
    await x.w.db.query<{ id: string }>(
      `select id from public.person_unavailability`,
    )
  ).rows[0];
  await x.w.as(
    U.musicCollab,
    `select public.remove_unavailability('${absence}')`,
  );
  expect(await loaded(meeting)).toEqual([
    { person: P.musicCollab, status: "confirmed" },
  ]);
  expect(await version(meeting)).toBe(before + 1);
});

// Mi servicio saves both answers with one function: leaving «no puedo» there
// loads the person just the same, and offering a day alone loads nobody.
it.each(["can", "clear"])(
  "changing «no puedo» in Mi servicio (%s) loads the person who had said yes",
  async (kind) => {
    await sayCan(days.a);
    const answer = (list: string) =>
      x.w.as(
        U.musicCollab,
        `select public.set_day_answers(p_person => '${P.musicCollab}', ${["can", "cannot", "clear"].map((k) => `p_${k} => ${k === list ? `array['${days.a}']::date[]` : "null"}`).join(", ")})`,
      );
    await answer("cannot");
    const meeting = await create(days.a);
    expect(await loaded(meeting)).toEqual([]);
    const before = await version(meeting);
    await answer(kind);
    expect(await loaded(meeting)).toEqual([
      { person: P.musicCollab, status: "confirmed" },
    ]);
    expect(await version(meeting)).toBe(before + 1);
  },
);

it("offering a day in Mi servicio does not load a meeting that already exists", async () => {
  const meeting = await create(days.a);
  const before = await version(meeting);
  for (const list of ["p_cannot", "p_can"])
    await x.w.as(
      U.musicCollab,
      `select public.set_day_answers(p_person => '${P.musicCollab}', ${["p_can", "p_cannot", "p_clear"].map((k) => `${k} => ${k === list ? `array['${days.a}']::date[]` : "null"}`).join(", ")})`,
    );
  expect(await loaded(meeting)).toEqual([]);
  expect(await version(meeting)).toBe(before);
});

it("a copy leaves free the position of someone busy at that time", async () => {
  const source = await create(days.a);
  await oneHourBlock(source);
  await assign(source);
  await busyElsewhere(days.b);
  expect(await loaded(await copy(source, days.b))).toEqual([]);
});

it("a copy on the same day still brings the people of its source", async () => {
  const source = await create(days.a);
  await oneHourBlock(source);
  await assign(source);
  expect(await loaded(await copy(source, days.a))).toEqual([
    { person: P.musicCollab, status: "pending" },
  ]);
});

it("moving a meeting does not confirm someone busy at that time", async () => {
  await sayCan(days.b);
  const meeting = await create(days.a);
  await oneHourBlock(meeting);
  await assign(meeting);
  await busyElsewhere(days.b);
  const { blocks } = (
    await x.w.db.query<{ blocks: unknown[] }>(
      `select private.editor_snapshot('${meeting}')->'blocks' as blocks`,
    )
  ).rows[0];
  await snap(
    `select public.publish_editor_snapshot('${meeting}',${await version(meeting)},'${meta(days.b)}'::jsonb,'${JSON.stringify(blocks)}'::jsonb) s`,
  );
  expect(await loaded(meeting)).toEqual([
    { person: P.musicCollab, status: "pending" },
  ]);
});

it("removing an absence loads nobody else", async () => {
  await sayCan(days.a);
  const absence = (person: string) =>
    x.w.db.query<{ id: string }>(
      `insert into public.person_unavailability(org_id,person_id,starts_on,ends_on) values('${org}','${person}','${days.a}','${days.a}') returning id`,
    );
  await absence(P.musicCollab);
  const meeting = await create(days.a);
  // The other person's position stays free although they could take it now.
  await x.w.db.exec(`delete from public.person_unavailability`);
  const { id: mine } = (await absence(P.musicResp)).rows[0];
  await x.w.as(U.musicResp, `select public.remove_unavailability('${mine}')`);
  expect(await loaded(meeting)).toEqual([]);
});

it("moving a meeting confirms someone who also leads one of its blocks", async () => {
  await sayCan(days.b);
  const meeting = await create(days.a);
  await oneHourBlock(meeting);
  await assign(meeting);
  await x.w.db.exec(
    `insert into public.block_assignment_links(org_id,block_id,assignment_id)
     select a.org_id,b.id,a.id from public.assignments a
       join public.meetings m on m.id=a.meeting_id
       join public.meeting_blocks b on b.revision_id=m.draft_revision_id
      where a.meeting_id='${meeting}'`,
  );
  const { blocks } = (
    await x.w.db.query<{ blocks: unknown[] }>(
      `select private.editor_snapshot('${meeting}')->'blocks' as blocks`,
    )
  ).rows[0];
  await snap(
    `select public.publish_editor_snapshot('${meeting}',${await version(meeting)},'${meta(days.b)}'::jsonb,'${JSON.stringify(blocks)}'::jsonb) s`,
  );
  expect(await loaded(meeting)).toEqual([
    { person: P.musicCollab, status: "confirmed" },
  ]);
});
