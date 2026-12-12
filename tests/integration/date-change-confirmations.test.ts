import { afterEach, beforeEach, expect, it } from "vitest";
import { e18World, U, P, org, id } from "../helpers/e18-world";

// A "can" answer is given for one date: moving a meeting, or copying it, must
// not carry the confirmation over.
type Snap = {
  meetingId: string;
  version: number;
  metadata: Record<string, unknown>;
  blocks: unknown[];
};

const guitar = id(810),
  template = id(811);
let x: Awaited<ReturnType<typeof e18World>>;
let days: { a: string; b: string };
let meetingId: string;

const meta = (date: string, startLocalTime = "10:00") =>
  JSON.stringify({
    title: "T",
    date,
    startLocalTime,
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  });
const snap = async (sql: string) =>
  ((await x.w.as(U.programResp, sql)).rows[0] as { s: Snap }).s;
const assignments = async (meeting: string) =>
  (
    await x.w.db.query(
      `select a.status::text, a.review_prev_status::text as restores, m.date::text
         from public.assignments a join public.meetings m on m.id=a.meeting_id
        where a.meeting_id='${meeting}' and a.replaced_by_id is null`,
    )
  ).rows;
const publish = async (meeting: string, date: string, time?: string) => {
  const { version, blocks } = (
    await x.w.db.query<Snap>(
      `select m.version, coalesce((select jsonb_agg(b) from jsonb_array_elements(private.editor_snapshot(m.id)->'blocks') b),'[]') as blocks
         from public.meetings m where m.id='${meeting}'`,
    )
  ).rows[0];
  await snap(
    `select public.publish_editor_snapshot('${meeting}',${version},'${meta(date, time)}'::jsonb,'${JSON.stringify(blocks)}'::jsonb) s`,
  );
};
const answer = (value: string) =>
  x.w.as(
    U.musicCollab,
    `select public.respond_availability('${x.teams.music}','${days.a}','${value}')`,
  );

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
  meetingId = (
    await snap(
      `select public.create_editor_meeting('${org}','${meta(days.a)}'::jsonb,'${template}') s`,
    )
  ).meetingId;
  await x.w.as(
    U.musicResp,
    `select public.request_availability('${x.teams.music}',array['${days.a}']::date[])`,
  );
  await answer("can");
  expect(await assignments(meetingId)).toMatchObject([{ status: "confirmed" }]);
});
afterEach(() => x.w.db.close());

it("publishing a new date sends confirmations back to pending", async () => {
  await publish(meetingId, days.b);
  expect(await assignments(meetingId)).toMatchObject([
    { status: "pending", date: days.b },
  ]);
});

it("publishing a new time on the same day keeps the confirmation", async () => {
  await publish(meetingId, days.a, "18:00");
  expect(await assignments(meetingId)).toMatchObject([{ status: "confirmed" }]);
});

it("a suspended account does not get the old date's yes back", async () => {
  await x.w.db.exec(
    `update public.memberships set status='suspended' where user_id='${id(U.musicCollab)}'`,
  );
  await publish(meetingId, days.b);
  await x.w.db.exec(
    `update public.memberships set status='approved' where user_id='${id(U.musicCollab)}'`,
  );
  expect(await assignments(meetingId)).toMatchObject([
    { status: "pending", date: days.b },
  ]);
});

it("a declined assignment stays declined", async () => {
  await x.w.db.exec(
    `update public.assignments set status='unavailable' where meeting_id='${meetingId}'`,
  );
  await publish(meetingId, days.b);
  expect(await assignments(meetingId)).toMatchObject([
    { status: "unavailable" },
  ]);
});

it("a copy on the same date keeps the yes the person gave for that day", async () => {
  const options = `'{"structure":true,"responsibles":true,"songs":true,"announcements":true,"notes":true,"resources":true}'::jsonb`;
  const copy = await snap(
    `select public.duplicate_editor_meeting('${meetingId}','${meta(days.a)}'::jsonb,${options}) s`,
  );
  expect(await assignments(copy.meetingId)).toMatchObject([
    { status: "confirmed" },
  ]);
});

const confirmParticipant = () =>
  x.w.db.exec(`
    insert into public.block_participants(org_id,meeting_id,block_key,person_id,function,status,responded_at,confirmed_by,confirmed_by_kind)
    values('${org}','${meetingId}','${id(820)}','${P.musicCollab}','Lectura','confirmed',now(),'${id(U.musicCollab)}','self')`);
const participants = async () =>
  (
    await x.w.db.query(
      `select status::text, responded_at, confirmed_by, confirmed_by_kind from public.block_participants where meeting_id='${meetingId}'`,
    )
  ).rows;

it("publishing a new date sends participants back to pending", async () => {
  await confirmParticipant();
  await publish(meetingId, days.b);
  expect(await participants()).toEqual([
    {
      status: "pending",
      responded_at: null,
      confirmed_by: null,
      confirmed_by_kind: null,
    },
  ]);
});

it("an absence on the new date does not block publishing the move", async () => {
  await confirmParticipant();
  await x.w.db.exec(
    `insert into public.person_unavailability(org_id,person_id,starts_on,ends_on) values('${org}','${P.musicCollab}','${days.b}','${days.b}')`,
  );
  await publish(meetingId, days.b);
  expect(await participants()).toMatchObject([{ status: "pending" }]);
});

it("correcting the date while the meeting is live keeps confirmations", async () => {
  await publish(meetingId, days.a);
  await x.w.db.exec(`
    insert into public.meeting_live_state(meeting_id,org_id,revision_id,status,started_at,version)
    select id,org_id,published_revision_id,'running',now(),1 from public.meetings where id='${meetingId}';
    update public.meetings set date='${days.b}' where id='${meetingId}';`);
  expect(await assignments(meetingId)).toMatchObject([{ status: "confirmed" }]);
});

it("app roles cannot call the reset function", async () => {
  const { rows } = await x.w.db.query(
    `select has_function_privilege('anon', f, 'execute') as anon, has_function_privilege('authenticated', f, 'execute') as authenticated
       from (select 'private.reset_confirmations_on_date_change()'::regprocedure as f) q`,
  );
  expect(rows).toEqual([{ anon: false, authenticated: false }]);
});
