import { afterEach, beforeEach, expect, it } from "vitest";
import { e18World, U, P, org, id } from "../helpers/e18-world";

// «Deshacer» takes out what a draft loaded on its own, only that, and the same
// people are not loaded again.
const guitar = id(810),
  template = id(811);
let x: Awaited<ReturnType<typeof e18World>>;
let day: string;
let meeting: string;

const meta = () =>
  JSON.stringify({
    title: "T",
    date: day,
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  });
const call = async <T>(user: (typeof U)[keyof typeof U], sql: string) =>
  ((await x.w.as(user, sql)).rows[0] as { s: T }).s;
const count = (user: (typeof U)[keyof typeof U]) =>
  call<number>(user, `select public.auto_loaded_count('${meeting}') s`);
const undo = (user: (typeof U)[keyof typeof U]) =>
  call<number>(user, `select public.undo_auto_load('${meeting}') s`);
const assigned = async () =>
  (
    await x.w.db.query(
      `select person_id from public.assignments where meeting_id='${meeting}' and replaced_by_id is null`,
    )
  ).rows;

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
  day = (await x.w.db.query<{ d: string }>(`select (current_date+30)::text d`))
    .rows[0].d;
  await x.w.as(
    U.musicResp,
    `select public.request_availability('${x.teams.music}',array['${day}']::date[])`,
  );
  await x.w.as(
    U.musicCollab,
    `select public.respond_availability('${x.teams.music}','${day}','can')`,
  );
  meeting = (
    await call<{ meetingId: string }>(
      U.programResp,
      `select public.create_editor_meeting('${org}','${meta()}'::jsonb,'${template}') s`,
    )
  ).meetingId;
});
afterEach(() => x.w.db.close());

it("counts what was loaded and takes it out without loading it again", async () => {
  expect(await count(U.programResp)).toBe(1);
  expect(await count(U.musicResp)).toBe(1);
  expect(await undo(U.musicResp)).toBe(1);
  expect(await assigned()).toEqual([]);
  expect(await count(U.programResp)).toBe(0);
  await x.w.as(
    U.programResp,
    `select public.retry_availability_link('${meeting}')`,
  );
  expect(await assigned()).toEqual([]);
});

it("is not offered to someone who cannot staff that team", async () => {
  expect(await count(U.musicCollab)).toBe(0);
  expect(await undo(U.musicCollab)).toBe(0);
  expect(await assigned()).toHaveLength(1);
});

it("is over once the meeting is published", async () => {
  const version = (
    await x.w.db.query<{ version: number }>(
      `select version from public.meetings where id='${meeting}'`,
    )
  ).rows[0].version;
  await x.w.as(
    U.programResp,
    `select public.publish_editor_snapshot('${meeting}',${version},'${meta()}'::jsonb,'[]'::jsonb)`,
  );
  expect(await count(U.programResp)).toBe(0);
  expect(await undo(U.programResp)).toBe(0);
  expect(await assigned()).toHaveLength(1);
});

it("survives moving the draft to another date, but not a manual change", async () => {
  await x.w.db.exec(
    `update public.meetings set date=date+1 where id='${meeting}'`,
  );
  expect(await count(U.programResp)).toBe(1);
  await x.w.db.exec(
    `update public.assignments set status='unavailable' where meeting_id='${meeting}'`,
  );
  expect(await count(U.programResp)).toBe(0);
});

// Another church, another team and no session: refused, and nothing moves,
// the history included.
const everything = async () =>
  (
    await x.w.db.query(
      `select
        (select json_agg(a order by a.id) from public.assignments a) assignments,
        (select json_agg(e order by e.id) from public.assignment_events e) events,
        (select json_agg(l order by l.assignment_id) from private.auto_loaded l) marks,
        (select json_agg(k) from private.auto_load_skips k) skips,
        (select version from public.meetings where id='${meeting}') version`,
    )
  ).rows[0];

it.each([
  ["another church's administrator", U.foreignAdmin],
  ["another church's Responsable", U.foreignResp],
  ["another team's Responsable", U.soundResp],
  ["another team's collaborator", U.soundCollab],
])("changes nothing for %s", async (_who, user) => {
  const before = await everything();
  expect(await count(user)).toBe(0);
  expect(await undo(user)).toBe(0);
  expect(await everything()).toEqual(before);
});

it("is closed to someone without a session, and so are its tables", async () => {
  const before = await everything();
  for (const sql of [
    `select public.auto_loaded_count('${meeting}')`,
    `select public.undo_auto_load('${meeting}')`,
  ])
    await expect(x.w.as(null, sql)).rejects.toThrow(/permission denied/);
  for (const user of [null, U.admin])
    for (const sql of [
      "select * from private.auto_loaded",
      "delete from private.auto_load_skips",
    ])
      await expect(x.w.as(user, sql)).rejects.toThrow(/permission denied/);
  expect(await everything()).toEqual(before);
});
