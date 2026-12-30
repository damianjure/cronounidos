import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// The database runs in UTC, where the next day starts at 21:00 in Buenos Aires.
// «Today» is the church's day until midnight. Fictitious data.
let w: World;
const today = "2027-03-10",
  yesterday = "2027-03-09";
const person = id(500);
const at = (time: string) =>
  vi.setSystemTime(new Date(`${today}T${time}:00-03:00`));

const publish = (n: number, date: string) =>
  w.db
    .exec(`insert into public.meetings(id,org_id,title,date,start_local_time) values('${id(n)}','${org}','Reunión ${n}','${date}','20:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${id(n + 10)}','${org}','${id(n)}',1,'${id(U.admin)}','${date}T20:00:00-03:00','Reunión ${n}','${date}','20:00');
update public.meeting_revisions set published_at=now() where id='${id(n + 10)}';
update public.meetings set published_revision_id='${id(n + 10)}',status='published' where id='${id(n)}';
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority) select '${id(n + 20)}','${org}','${id(n)}',r.team_id,r.id,'critical' from public.roles r where r.id='${id(490)}';
insert into public.assignments(org_id,meeting_id,position_id,person_id) values('${org}','${id(n)}','${id(n + 20)}','${person}');`);
const mine = async () =>
  (
    await w.as<{ title: string }>(
      U.plain,
      "select title from public.my_assignment_calendar()",
    )
  ).rows.map((r) => r.title);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  at("10:00");
  w = await World.create();
  await w.save(U.musicResp, null, [
    { team: w.teams.music, level: "responsible" },
  ]);
  await w.save(U.soundResp, null, [
    { team: w.teams.sound, level: "responsible" },
  ]);
  await w.db
    .exec(`insert into public.people(id,org_id,first_name,last_name) values('${person}','${org}','Ana','Ficticia');
insert into public.roles(id,org_id,team_id,name) values('${id(490)}','${org}','${w.teams.music}','Cámara de prueba');
update public.profiles set person_id='${person}',org_id='${org}' where user_id='${id(U.plain)}';
insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${w.teams.music}','${person}');`);
}, 60_000);
afterEach(async () => {
  vi.useRealTimers();
  await w.db.close();
});

it("a post of tonight's meeting stays until midnight, and yesterday's does not come back", async () => {
  await publish(600, today);
  await publish(700, yesterday);
  for (const time of ["10:00", "20:59", "21:01", "23:59"]) {
    at(time);
    expect(await mine(), time).toEqual(["Reunión 600"]);
  }
  vi.setSystemTime(new Date("2027-03-11T00:01:00-03:00"));
  expect(await mine()).toEqual([]);
});

it("an invited team still sees, and may still leave, tonight's rehearsal at 23:00", async () => {
  const rehearsal = (
    await w.as<{ id: string }>(
      U.musicResp,
      `select public.create_team_rehearsal('${w.teams.music}',jsonb_build_object('title','Ensayo','date','${today}','startLocalTime','23:30','timezone','America/Argentina/Buenos_Aires'))->>'id' id`,
    )
  ).rows[0].id;
  const invitation = (
    await w.as<{ id: string }>(
      U.musicResp,
      `select public.invite_team_to_rehearsal('${rehearsal}','${w.teams.sound}') id`,
    )
  ).rows[0].id;
  at("23:00");
  expect(
    (await w.as(U.soundResp, "select * from public.my_rehearsal_invitations()"))
      .rows,
  ).not.toEqual([]);
  await w.as(
    U.soundResp,
    `select public.respond_rehearsal_invitation('${invitation}',true)`,
  );
  await w.as(
    U.musicResp,
    `select public.withdraw_rehearsal_team('${invitation}')`,
  );
});

it("a notice written at 23:00 carries that day, not the next one", async () => {
  at("23:00");
  await w.db.exec(
    `insert into public.directory_access_requests(id,org_id,person_id,user_id,created_by) values('${id(800)}','${org}','${person}','${id(U.plain)}','${id(U.admin)}');
     select private.notify_activation('${id(800)}')`,
  );
  const dates = (
    await w.db.query<{ d: string }>(
      "select payload_json->>'date' d from public.assignment_notifications where payload_json->>'title'='Cuenta activada'",
    )
  ).rows.map((r) => r.d);
  expect(dates).toEqual([today]);
});

it("no function reads current_date in the server's time zone", async () => {
  const { rows } = await w.db.query<{ f: string }>(
    `select p.oid::regprocedure::text f from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname in ('public','private') and p.prosrc ~* '\\mcurrent_date\\M'
        and not coalesce('TimeZone=America/Argentina/Buenos_Aires' = any(p.proconfig),false) order by 1`,
  );
  // «create or replace» drops the setting: a new version has to say it again.
  expect(rows.map((r) => r.f)).toEqual([]);
});
