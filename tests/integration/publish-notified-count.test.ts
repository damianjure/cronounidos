import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { e18World, P, U } from "../helpers/e18-world";
import { id, org } from "../helpers/access-world";

// Avisos tanda 3 (S8 of odd/tasks/avisos-tanda-3.md): «Se avisó a N personas».
let x: Awaited<ReturnType<typeof e18World>>;
const db = () => x.w.db;
const guitar = id(910),
  template = id(913);
const meta = (date: string, title = "Domingo") =>
  JSON.stringify({
    title,
    date,
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  });
const day = async (n: number) =>
  (await db().query<{ d: string }>(`select (current_date+${n})::text d`))
    .rows[0].d;
const draft = async (date: string) =>
  (
    await x.w.as<{ s: { meetingId: string } }>(
      U.admin,
      `select public.create_editor_meeting('${org}','${meta(date)}'::jsonb,'${template}') s`,
    )
  ).rows[0].s.meetingId;
let seq = 0;
const place = async (m: string, person: string, index: number) =>
  db().exec(
    `insert into public.assignments(id,org_id,meeting_id,position_id,person_id,status)
     select '${id(5000 + seq++)}','${org}','${m}',p.id,'${person}','pending' from public.meeting_required_positions p
      where p.meeting_id='${m}' order by p.quantity_index offset ${index} limit 1`,
  );
const publish = async (m: string, date: string) => {
  const { version, blocks } = (
    await db().query<{ version: number; blocks: unknown }>(
      `select m.version,coalesce(private.editor_snapshot(m.id)->'blocks','[]') blocks from public.meetings m where m.id='${m}'`,
    )
  ).rows[0];
  await x.w.as(
    U.admin,
    `select public.publish_editor_snapshot('${m}',${version},'${meta(date)}'::jsonb,'${JSON.stringify(blocks)}'::jsonb)`,
  );
};
type Count = { people: number; mailFrom8: boolean } | null;
const count = async (m: string, by: number | null = U.admin) =>
  (
    await x.w.as<{ c: Count }>(
      by,
      `select public.publish_notified_count('${m}') c`,
    )
  ).rows[0].c;
const quiet = (on: boolean) =>
  db().exec(
    `create or replace function private.mail_quiet_now() returns boolean language sql volatile security definer set search_path='' as 'select ${on}'`,
  );

beforeAll(async () => {
  x = await e18World();
  await db().exec(`
    insert into public.roles(id,org_id,team_id,name) values('${guitar}','${org}','${x.teams.music}','Guitarra');
    insert into public.meeting_templates(id,org_id,name,definition_json) values('${template}','${org}','Domingo',
     '{"blocks":[],"requiredPositions":[{"teamId":"${x.teams.music}","roleId":"${guitar}","priority":"required","quantity":3}]}');`);
}, 120_000);
afterAll(async () => await db().close());
beforeEach(() => quiet(false));

it("counts each person once, the assigned and the Responsable", async () => {
  const date = await day(20);
  const m = await draft(date);
  expect(await count(m)).toBeNull(); // nothing published yet
  await place(m, P.musicCollab, 0);
  await place(m, P.musicResp, 1); // assigned and Responsable: two notices
  await place(m, P.noAccount, 2);
  await publish(m, date);
  expect(await count(m)).toEqual({ people: 2, mailFrom8: false });
});

it("after a republish counts only who was told this time", async () => {
  const date = await day(21);
  const m = await draft(date);
  await place(m, P.musicCollab, 0);
  await publish(m, date);
  expect((await count(m))!.people).toBe(2);
  await publish(m, date);
  expect(await count(m)).toEqual({ people: 0, mailFrom8: false });
  await publish(m, await day(22));
  expect((await count(m))!.people).toBe(2);
});

it("does not count other notices of the meeting", async () => {
  const date = await day(23);
  const m = await draft(date);
  await publish(m, date);
  const before = (await count(m))!.people;
  await db().exec(
    `insert into public.assignment_notifications(org_id,user_id,meeting_id,kind,payload_json)
     values('${org}','${id(U.plain)}','${m}','material_new','{"title":"x","date":"${date}"}')`,
  );
  expect((await count(m))!.people).toBe(before);
});

it("says the mails wait during quiet hours, only if somebody was told", async () => {
  const date = await day(24);
  const m = await draft(date);
  await place(m, P.musicCollab, 0);
  await publish(m, date);
  await quiet(true);
  expect(await count(m)).toEqual({ people: 2, mailFrom8: true });
  await publish(m, date);
  expect(await count(m)).toEqual({ people: 0, mailFrom8: false });
});

it("a private rehearsal answers to its team's Responsable, not to who cannot read it", async () => {
  const date = await day(26);
  const m = await draft(date);
  await publish(m, date);
  await db().exec(
    `update public.meetings set owner_team_id='${x.teams.music}' where id='${m}'`,
  );
  expect((await count(m, U.musicResp))!.people).toBeGreaterThanOrEqual(0);
  // Programa's Responsable plans and publishes, but not this rehearsal.
  await expect(count(m, U.programResp)).rejects.toThrow(/Forbidden/);
});

it("answers only to whoever can publish that meeting", async () => {
  const date = await day(25);
  const m = await draft(date);
  await publish(m, date);
  for (const who of [U.musicResp, U.musicCollab, U.plain, U.programCollab])
    await expect(count(m, who)).rejects.toThrow(/Forbidden/);
  await expect(count(m, null)).rejects.toThrow(/permission denied/);
  await expect(count(id(999))).rejects.toThrow(/Forbidden/);
});
