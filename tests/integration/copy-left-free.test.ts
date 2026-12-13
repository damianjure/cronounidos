import { afterEach, beforeEach, expect, it } from "vitest";
import { e18World, U, P, org, id } from "../helpers/e18-world";

// A copy says which posts it left free and why.
const guitar = id(810),
  mic = id(812),
  template = id(811);
let x: Awaited<ReturnType<typeof e18World>>;
let days: { a: string; b: string };

type Snap = { meetingId: string };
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
const copy = async (meeting: string, date: string) =>
  (
    await snap(
      `select public.duplicate_editor_meeting('${meeting}','${meta(date)}'::jsonb,'{"structure":true,"responsibles":true,"songs":true,"announcements":true,"notes":true,"resources":true}'::jsonb) s`,
    )
  ).meetingId;
const leftFree = async (
  source: string,
  target: string,
  who: number | null = U.programResp,
) =>
  (
    await x.w.as(who, `select public.copy_left_free('${source}','${target}') r`)
  ).rows.map((row) => (row as { r: unknown }).r)[0];
const source = async () => {
  const meeting = await create(days.a);
  await oneHourBlock(meeting);
  await assign(meeting);
  return meeting;
};
const row = (reason: string) => ({
  role: "Guitarra",
  index: 1,
  person: expect.any(String),
  reason,
});

beforeEach(async () => {
  x = await e18World();
  await x.w.db.exec(`
    insert into public.roles(id,org_id,team_id,name) values('${guitar}','${org}','${x.teams.music}','Guitarra');
    insert into public.team_member_roles(org_id,team_id,person_id,role_id) values('${org}','${x.teams.music}','${P.musicCollab}','${guitar}');
    insert into public.meeting_templates(id,org_id,name,definition_json) values('${template}','${org}','Culto','{"blocks":[],"requiredPositions":[{"teamId":"${x.teams.music}","roleId":"${guitar}","priority":"critical","quantity":1}]}');`);
  const q = await x.w.db.query<{ a: string; b: string }>(
    `select (current_date+7)::text a, (current_date+14)::text b`,
  );
  days = q.rows[0];
});
afterEach(async () => {
  await x.w.db.close();
});

it("names who cannot that day", async () => {
  const from = await source();
  await x.w.db.exec(
    `insert into public.person_unavailability(org_id,person_id,starts_on,ends_on) values('${org}','${P.musicCollab}','${days.b}','${days.b}')`,
  );
  expect(await leftFree(from, await copy(from, days.b))).toEqual([row("away")]);
});

it("names who said no for that day", async () => {
  const from = await source();
  await x.w.as(
    U.musicResp,
    `select public.request_availability('${x.teams.music}',array['${days.b}']::date[])`,
  );
  await x.w.as(
    U.musicCollab,
    `select public.respond_availability('${x.teams.music}','${days.b}','cannot')`,
  );
  expect(await leftFree(from, await copy(from, days.b))).toEqual([
    row("cannot"),
  ]);
});

it("names who is in another meeting at that time", async () => {
  const from = await source();
  await x.w.db.exec(`
    insert into public.roles(id,org_id,team_id,name) values('${mic}','${org}','${x.teams.sound}','Micrófono');
    insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${x.teams.sound}','${P.musicCollab}') on conflict do nothing;
    insert into public.team_member_roles(org_id,team_id,person_id,role_id) values('${org}','${x.teams.sound}','${P.musicCollab}','${mic}');`);
  const other = await create(days.b, null);
  await oneHourBlock(other);
  await x.w.db.exec(`
    with p as (insert into public.meeting_required_positions(org_id,meeting_id,team_id,role_id,priority,quantity_index)
      values('${org}','${other}','${x.teams.sound}','${mic}','critical',1) returning id)
    insert into public.assignments(org_id,meeting_id,position_id,person_id,team_id,role_id)
    select '${org}','${other}',id,'${P.musicCollab}','${x.teams.sound}','${mic}' from p`);
  expect(await leftFree(from, await copy(from, days.b))).toEqual([row("busy")]);
});

it("says nothing when the person came along, and refuses a plain member", async () => {
  const from = await source();
  const to = await copy(from, days.b);
  expect(await leftFree(from, to)).toEqual([]);
  await expect(leftFree(from, to, U.musicCollab)).rejects.toThrow("Forbidden");
});

it("refuses a visitor and another church's source", async () => {
  const from = await source();
  const to = await copy(from, days.b);
  await expect(leftFree(from, to, null)).rejects.toThrow();
  const foreign = id(900);
  await x.w.db.exec(`
    insert into public.organizations(id,name,slug) values('${id(901)}','Otra','otra-iglesia');
    insert into public.meetings(id,org_id,title,date,start_local_time)
      values('${foreign}','${id(901)}','Ajena','${days.a}','10:00');`);
  await expect(leftFree(foreign, to)).rejects.toThrow("Forbidden");
});
