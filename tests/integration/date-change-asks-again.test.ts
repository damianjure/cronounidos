import { beforeEach, describe, expect, it } from "vitest";
import { P, U, e18World, id, meeting, org } from "../helpers/e18-world";

// A meeting that changes day asks again (owner, 22/12/2026). Fictitious data.
let x: Awaited<ReturnType<typeof e18World>>;
const day = (n: number) =>
  new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const one = async <T>(sql: string) => (await x.w.db.query<T>(sql)).rows[0];

describe("a rehearsal", () => {
  let rehearsal: string, invitation: string;
  const role = id(860),
    position = id(861),
    assignment = id(862);
  const state = () =>
    one<{ status: string; reconfirm: string | null }>(
      `select status, reconfirm_from::text reconfirm from public.rehearsal_invitations where id='${invitation}'`,
    );
  const move = (date: string) =>
    x.w.db.exec(
      `update public.meetings set date='${date}' where id='${rehearsal}'`,
    );
  const mine = async () =>
    (
      await x.w.as<{ date: string; previous: string | null }>(
        U.soundResp,
        `select date::text, previous_date::text previous from public.my_rehearsal_invitations()`,
      )
    ).rows;
  const sees = async (u: number) =>
    (await x.w.as(u, `select 1 from public.meetings where id='${rehearsal}'`))
      .rows.length === 1;
  const respond = (u: number, yes: boolean) =>
    x.outcome(
      u,
      `select public.respond_rehearsal_invitation('${invitation}',${yes})`,
    );
  beforeEach(async () => {
    x = await e18World();
    await x.w.db.exec(
      `insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${x.teams.sound}','Consola')`,
    );
    rehearsal = (
      await x.w.as<{ id: string }>(
        U.musicResp,
        `select (public.create_team_rehearsal('${x.teams.music}','{"title":"Ensayo","date":"${day(8)}","startLocalTime":"20:00","timezone":"America/Argentina/Buenos_Aires"}'::jsonb)->>'id') id`,
      )
    ).rows[0].id;
    invitation = (
      await x.w.as<{ id: string }>(
        U.musicResp,
        `select public.invite_team_to_rehearsal('${rehearsal}','${x.teams.sound}') id`,
      )
    ).rows[0].id;
    expect(await respond(U.soundResp, true)).toBe("ALLOWED");
    await x.w.db.exec(`
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${position}','${org}','${rehearsal}','${x.teams.sound}','${role}','required',1);
insert into public.assignments(id,org_id,meeting_id,position_id,person_id,status) values('${assignment}','${org}','${rehearsal}','${position}','${P.soundCollab}','confirmed');`);
    return async () => await x.w.db.close();
  });

  it("asks the team that had accepted, with both days, and keeps its access", async () => {
    await move(day(10));
    expect(await state()).toEqual({ status: "accepted", reconfirm: day(8) });
    expect(await mine()).toEqual([{ date: day(10), previous: day(8) }]);
    expect(await sees(U.soundResp)).toBe(true);
    const panel = await x.w.as<{ previous: string }>(
      U.musicResp,
      `select previous_date::text previous from public.rehearsal_invitations_for('${rehearsal}')`,
    );
    expect(panel.rows).toEqual([{ previous: day(8) }]);
  });
  it("does not ask for a new time, nor when it goes back to the accepted day", async () => {
    await x.w.db.exec(
      `update public.meetings set start_local_time='21:00' where id='${rehearsal}'`,
    );
    expect(await mine()).toEqual([]);
    await move(day(10));
    await move(day(11));
    expect((await state()).reconfirm).toBe(day(8));
    await move(day(8));
    expect(await mine()).toEqual([]);
  });
  it("yes closes the question, once and only from that team", async () => {
    await move(day(10));
    expect(await respond(U.musicResp, true)).toMatch(/Forbidden/);
    expect(await respond(U.soundCollab, true)).toMatch(/Forbidden/);
    expect(await respond(U.soundResp, true)).toBe("ALLOWED");
    expect(await state()).toEqual({ status: "accepted", reconfirm: null });
    expect(await respond(U.soundResp, false)).toMatch(/Not pending/);
  });
  it("no takes the team off: people freed and told, access closed", async () => {
    await move(day(10));
    expect(await respond(U.soundResp, false)).toBe("ALLOWED");
    expect(await state()).toEqual({ status: "withdrawn", reconfirm: null });
    expect(await sees(U.soundResp)).toBe(false);
    expect(await sees(U.soundCollab)).toBe(false);
    expect(
      (
        await one<{ status: string }>(
          `select status::text from public.assignments where id='${assignment}'`,
        )
      ).status,
    ).toBe("unavailable");
    const told = await x.w.db.query<{ user_id: string }>(
      `select user_id from public.assignment_notifications where kind::text='rehearsal_team_withdrawn'`,
    );
    expect(told.rows.map((r) => r.user_id).sort()).toEqual(
      [id(U.soundCollab), id(U.musicResp)].sort(),
    );
  });
  it("no, on a published rehearsal, tells the team that invited and nobody else is told they were removed", async () => {
    await x.w.db.exec(`
insert into public.roles(id,org_id,team_id,name) values('${id(863)}','${org}','${x.teams.music}','Guitarra');
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(864)}','${org}','${rehearsal}','${x.teams.music}','${id(863)}','required',1);
insert into public.assignments(id,org_id,meeting_id,position_id,person_id,status) values('${id(865)}','${org}','${rehearsal}','${id(864)}','${P.musicCollab}','confirmed');`);
    const { version } = await one<{ version: number }>(
      `select version from public.meetings where id='${rehearsal}'`,
    );
    await x.w.as(
      U.musicResp,
      `select public.publish_rehearsal_snapshot('${rehearsal}',${version},'${JSON.stringify({ title: "Ensayo", date: day(10), startLocalTime: "20:00", timezone: "America/Argentina/Buenos_Aires", meetingTypeId: null, seriesId: null })}'::jsonb,'[]'::jsonb)`,
    );
    expect((await state()).reconfirm).toBe(day(8));
    const visible = () =>
      one<{ visible: boolean }>(
        `select visible from private.assignment_notice_state where assignment_id='${id(865)}'`,
      );
    expect(await visible()).toEqual({ visible: true });
    await x.w.db.exec(`delete from public.assignment_notifications`);
    expect(await respond(U.soundResp, false)).toBe("ALLOWED");
    expect(await visible()).toEqual({ visible: true });
    const told = await x.w.db.query<{ user_id: string; kind: string }>(
      `select user_id, kind::text, payload_json->'declined' declined from public.assignment_notifications where user_id in ('${id(U.musicCollab)}','${id(U.musicResp)}')`,
    );
    expect(told.rows).toEqual([
      {
        user_id: id(U.musicResp),
        kind: "rehearsal_team_withdrawn",
        declined: true,
      },
    ]);
    // Later changes to the rehearsal do not invent notices either.
    await x.w.db.exec(`delete from public.assignment_notifications`);
    await x.w.db.exec(
      `update public.meetings set version=version+1 where id='${rehearsal}'`,
    );
    expect(await visible()).toEqual({ visible: true });
    expect(
      (
        await x.w.db.query(
          `select 1 from public.assignment_notifications where user_id='${id(U.musicCollab)}'`,
        )
      ).rows,
    ).toEqual([]);
  });
  it("without a session nobody answers, and the withdrawal itself is not callable", async () => {
    const can = await one<{ anon: boolean; signed: boolean; inner: boolean }>(
      `select has_function_privilege('anon','public.respond_rehearsal_invitation(uuid,boolean,date)','execute') anon,
        has_function_privilege('authenticated','public.respond_rehearsal_invitation(uuid,boolean,date)','execute') signed,
        has_function_privilege('authenticated','private.take_team_off_rehearsal(uuid,boolean)','execute') "inner"`,
    );
    expect(can).toEqual({ anon: false, signed: true, inner: false });
  });
  it("an answer to a day that already changed again is refused", async () => {
    await move(day(10));
    await move(day(11));
    for (const yes of [true, false])
      expect(
        await x.outcome(
          U.soundResp,
          `select public.respond_rehearsal_invitation('${invitation}',${yes},'${day(10)}')`,
        ),
      ).toMatch(/Version conflict/);
    expect(await state()).toEqual({ status: "accepted", reconfirm: day(8) });
    expect(
      await x.outcome(
        U.soundResp,
        `select public.respond_rehearsal_invitation('${invitation}',true,'${day(11)}')`,
      ),
    ).toBe("ALLOWED");
  });
  it("a rehearsal that already happened cannot be answered", async () => {
    await move(day(-3));
    expect(await respond(U.soundResp, false)).toMatch(/Meeting closed/);
    expect((await state()).status).toBe("accepted");
    expect(
      await one(
        `select status::text from public.assignments where id='${assignment}'`,
      ),
    ).toEqual({ status: "pending" });
  });
  it("leaves alone an invitation nobody answered", async () => {
    await x.w.db.exec(
      `update public.rehearsal_invitations set status='pending' where id='${invitation}'`,
    );
    await move(day(10));
    expect(await state()).toEqual({ status: "pending", reconfirm: null });
  });
});

describe("parallel programs", () => {
  let child: string, revision: string;
  const child_ = () =>
    one<{ date: string; version: number; local: string; start: string }>(
      `select m.date::text, m.version, r.local_date::text local, to_char(r.scheduled_start at time zone r.timezone,'YYYY-MM-DD HH24:MI') start
       from public.meetings m join public.meeting_revisions r on r.id=m.published_revision_id where m.id='${child}'`,
    );
  const publish = async (date: string, time = "10:00") => {
    const { version } = await one<{ version: number }>(
      `select version from public.meetings where id='${meeting}'`,
    );
    await x.w.as(
      U.programResp,
      `select public.publish_editor_snapshot('${meeting}',${version},'${JSON.stringify({ title: "Domingo 1", date, startLocalTime: time, timezone: "America/Argentina/Buenos_Aires", meetingTypeId: null, seriesId: null })}'::jsonb,'[]'::jsonb)`,
    );
  };
  const main = async () =>
    (
      await one<{ date: string }>(
        `select date::text from public.meetings where id='${meeting}'`,
      )
    ).date;
  beforeEach(async () => {
    x = await e18World();
    child = (
      await x.w.as<{ id: string }>(
        U.programResp,
        `select public.create_parallel_program('${meeting}','Niños','11:00')->>'meetingId' id`,
      )
    ).rows[0].id;
    revision = (
      await one<{ r: string }>(
        `select draft_revision_id r from public.meetings where id='${child}'`,
      )
    ).r;
    await x.w.db.exec(`
insert into public.meeting_blocks(id,org_id,revision_id,name,kind,visibility,duration_seconds,sort_order) values('${id(870)}','${org}','${revision}','Clase','activity','public',600,1);
insert into public.assignments(id,org_id,meeting_id,block_id,person_id,status) values('${id(871)}','${org}','${child}','${id(870)}','${P.plain}','pending');
insert into public.block_assignment_links(org_id,block_id,assignment_id) values('${org}','${id(870)}','${id(871)}');
update public.meeting_revisions set published_at=now() where id='${revision}';
update public.meetings set published_revision_id='${revision}',draft_revision_id=null,status='published' where id='${child}';
update public.assignments set status='confirmed' where id='${id(871)}';`);
    // Apart: the notices of the setup are written when it commits.
    await x.w.db.exec(`delete from public.assignment_notifications`);
    return async () => await x.w.db.close();
  });
  const answer = async () =>
    (
      await one<{ status: string }>(
        `select status::text from public.assignments where id='${id(871)}'`,
      )
    ).status;

  it("move with the main meeting, keep their time, ask again and tell their people", async () => {
    const before = await child_();
    await publish(day(20));
    expect(await main()).toBe(day(20));
    expect(await child_()).toEqual({
      date: day(20),
      version: before.version + 1,
      local: day(20),
      start: `${day(20)} 11:00`,
    });
    expect(await answer()).toBe("pending");
    const notices = await x.w.db.query<{ kind: string; date: string }>(
      `select kind::text, payload_json->>'date' date from public.assignment_notifications where meeting_id='${child}' and user_id='${id(U.plain)}'`,
    );
    expect(notices.rows).toEqual([{ kind: "schedule_changed", date: day(20) }]);
  });
  it("stay put when only the time changes, or when they were on another day", async () => {
    const before = await child_();
    await publish(await main(), "12:00");
    expect(await child_()).toEqual(before);
    expect(await answer()).toBe("confirmed");
    await x.w.db.exec(
      `update public.meetings set date='${day(16)}' where id='${child}'`,
    );
    await publish(day(20));
    expect((await child_()).date).toBe(day(16));
  });
  it("a closed program does not move", async () => {
    await x.w.db.exec(
      `update public.meetings set status='cancelled' where id='${child}'`,
    );
    const before = await child_();
    await publish(day(20));
    expect(await child_()).toEqual(before);
  });
  it("a published version is still frozen for anything else", async () => {
    for (const change of [
      "title='Otro'",
      `local_date='${day(30)}'`,
      "scheduled_start=now()",
      "published_at=now()+interval '1 day'",
    ])
      await expect(
        x.w.db.exec(
          `update public.meeting_revisions set ${change} where id='${revision}'`,
        ),
      ).rejects.toThrow(/immutable/);
    await expect(
      x.w.db.exec(
        `delete from public.meeting_revisions where id='${revision}'`,
      ),
    ).rejects.toThrow(/immutable/);
  });
});
