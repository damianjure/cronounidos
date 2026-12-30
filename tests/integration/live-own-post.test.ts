import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { e18World, U, P, org, id, meeting } from "../helpers/e18-world";

// Spec 9: «No puedo seguir» in the middle of a meeting. The person opens and
// undoes a request on their own post only; who staffs the team sees it.
describe("own post of a running meeting", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const role = id(950);
  const foreignMeeting = id(710);
  let n = 0;
  async function position(person: string = P.musicCollab) {
    n += 1;
    const pos = id(960 + n),
      asg = id(980 + n);
    await x.w.db.exec(`
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index)
        values('${pos}','${org}','${meeting}','${x.teams.music}','${role}','critical',${n});
      insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,role_id,status,responded_at)
        values('${asg}','${org}','${meeting}','${pos}','${person}','${x.teams.music}','${role}','confirmed',now())`);
    return { pos, asg };
  }
  type Post = {
    assignment_id: string;
    request_id: string | null;
    told: string[];
    has_lead: boolean;
    only_me: boolean;
  };
  type Step = { id: string; assignment_id: string; person_name: string };
  const posts = async (who: number, of = meeting) =>
    (await x.rows(
      who,
      `select * from public.my_live_posts('${of}')`,
    )) as Post[];
  const steps = async (who: number, of: string = org) =>
    (await x.rows(
      who,
      `select * from public.live_replacements_to_choose('${of}')`,
    )) as Step[];
  const call = (who: number | null, sql: string) =>
    x.outcome(who, `select ${sql}`);
  const ask = (who: number | null, asg: string) =>
    call(who, `public.request_live_replacement('${asg}',null)`);
  const undo = (who: number | null, rq: string) =>
    call(who, `public.return_live_replacement('${rq}')`);
  const live = (status: string) =>
    x.w.db.exec(`update public.meeting_live_state set status='${status}'`);
  // The database closes a live meeting only through its own transition: here the
  // state is what matters, not how it got there.
  const meetingStatus = (status: string) =>
    x.w.db.exec(`
      alter table public.meetings disable trigger user;
      update public.meetings set status='${status}' where id='${meeting}';
      alter table public.meetings enable trigger user;`);
  const own = async (asg: string, who: number = U.musicCollab) =>
    (await posts(who)).find((p) => p.assignment_id === asg);
  const assignment = async (asg: string) =>
    (
      await x.w.db.query<{ status: string; replaced_by_id: string | null }>(
        `select status::text, replaced_by_id from public.assignments where id='${asg}'`,
      )
    ).rows[0];

  beforeAll(async () => {
    x = await e18World();
    await x.w.db.exec(`
      insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${x.teams.music}','Guitarra');
      insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${x.teams.music}','${P.plain}');
      update public.profiles set display_name='Carla Suárez' where user_id='${id(U.musicResp)}';
      insert into public.meeting_live_state(meeting_id,org_id,revision_id,status,started_at,version)
        values('${meeting}','${org}','${id(701)}','running',now(),1);`);
  });
  beforeEach(async () => {
    await meetingStatus("published");
    await live("running");
  });
  afterAll(async () => await x.w.db.close());

  it("the person reads their own post and who is told, nobody else does", async () => {
    const t = await position();
    expect(await own(t.asg)).toMatchObject({
      request_id: null,
      told: ["Carla Suárez"],
      has_lead: true,
      only_me: false,
    });
    for (const who of [U.musicResp, U.soundCollab, U.plain, U.admin])
      expect(await own(t.asg, who)).toBeUndefined();
    expect(
      await x.outcome(null, `select * from public.my_live_posts('${meeting}')`),
    ).toMatch(/denied|permission/i);
  });

  it("asking keeps the person on the post and shows it to who chooses", async () => {
    const t = await position();
    expect(await ask(U.musicCollab, t.asg)).toBe("ALLOWED");
    expect(await assignment(t.asg)).toEqual({
      status: "unavailable",
      replaced_by_id: null,
    });
    const request = (await own(t.asg))!.request_id;
    expect(request).toBeTruthy();
    expect(
      (await steps(U.musicResp)).find((s) => s.assignment_id === t.asg),
    ).toMatchObject({ id: request, person_name: "Sofía Demo" });
    // The team has its Responsable: neither Admin nor others are asked.
    for (const who of [
      U.admin,
      U.musicCollab,
      U.soundResp,
      U.plain,
      U.programResp,
      U.foreignAdmin,
    ])
      expect(await steps(who)).toEqual([]);
    expect(
      await x.outcome(
        null,
        `select * from public.live_replacements_to_choose('${org}')`,
      ),
    ).toMatch(/denied|permission/i);
  });

  it("«Ya puedo seguir» undoes it, also with a proposal waiting", async () => {
    for (const proposed of [false, true]) {
      const t = await position();
      await ask(U.musicCollab, t.asg);
      const rq = (await own(t.asg))!.request_id!;
      if (proposed) {
        expect(
          await call(
            U.musicResp,
            `public.propose_live_replacement('${rq}','${P.plain}')`,
          ),
        ).toBe("ALLOWED");
        expect((await steps(U.musicResp)).map((s) => s.id)).not.toContain(rq);
      }
      expect(await undo(U.musicCollab, rq)).toBe("ALLOWED");
      expect((await assignment(t.asg)).status).toBe("confirmed");
      expect((await own(t.asg))!.request_id).toBeNull();
      expect((await steps(U.musicResp)).map((s) => s.id)).not.toContain(rq);
      const unread = await x.w.db.query(
        `select 1 from public.assignment_notifications where assignment_id='${t.asg}' and read_at is null and kind::text in ('live_replacement_needed','live_replacement_proposed')`,
      );
      expect(unread.rows).toHaveLength(0);
    }
  });

  it("once somebody accepted, only who staffs the team gives the post back", async () => {
    const t = await position();
    await ask(U.musicCollab, t.asg);
    const rq = (await own(t.asg))!.request_id!;
    await call(
      U.musicResp,
      `public.propose_live_replacement('${rq}','${P.plain}')`,
    );
    expect(
      await call(U.plain, `public.respond_live_replacement('${rq}',true)`),
    ).toBe("ALLOWED");
    expect(await undo(U.musicCollab, rq)).toMatch(/Replacement changed/);
    expect(await own(t.asg)).toBeUndefined();
    expect(await undo(U.musicResp, rq)).toBe("ALLOWED");
  });

  it("someone else's post is refused, also to a teammate and to another church", async () => {
    const t = await position();
    for (const who of [U.plain, U.soundCollab, U.foreignAdmin, null])
      expect(await ask(who, t.asg)).toMatch(/Forbidden|denied/i);
    expect((await assignment(t.asg)).status).toBe("confirmed");
    await ask(U.musicCollab, t.asg);
    const rq = (await own(t.asg))!.request_id!;
    for (const who of [U.plain, U.soundCollab, U.foreignAdmin, null])
      expect(await undo(who, rq)).toMatch(/Forbidden|denied/i);
    expect((await assignment(t.asg)).status).toBe("unavailable");
  });

  it("nothing of a meeting of another church is read", async () => {
    expect(await posts(U.foreignAdmin)).toEqual([]);
    expect(await posts(U.musicCollab, foreignMeeting)).toEqual([]);
    expect(await steps(U.foreignAdmin, org)).toEqual([]);
  });

  it("a meeting that has not started, is interrupted or is closed refuses it", async () => {
    const t = await position();
    const open = await position();
    await ask(U.musicCollab, open.asg);
    const rq = (await own(open.asg))!.request_id!;
    const refused = async (why: RegExp) => {
      expect(await ask(U.musicCollab, t.asg)).toMatch(why);
      expect(await undo(U.musicCollab, rq)).toMatch(why);
      expect(await posts(U.musicCollab)).toEqual([]);
      expect(await steps(U.musicResp)).toEqual([]);
    };
    await live("interrupted");
    await refused(/Not live/);
    await live("running");
    for (const status of ["finished", "cancelled"]) {
      await meetingStatus(status);
      await refused(/Meeting closed/);
    }
    await meetingStatus("published");
    const state = await x.w.db.query<Record<string, unknown>>(
      "select revision_id from public.meeting_live_state",
    );
    await x.w.db.exec("delete from public.meeting_live_state");
    await refused(/Not live/);
    await x.w.db.exec(
      `insert into public.meeting_live_state(meeting_id,org_id,revision_id,status,started_at,version) values('${meeting}','${org}','${state.rows[0].revision_id}','running',now(),1)`,
    );
  });

  it("a suspended Responsable is not named: nobody is told", async () => {
    const t = await position();
    const mark = (status: string) =>
      x.w.db.exec(
        `update public.memberships set status='${status}' where user_id='${id(U.musicResp)}'`,
      );
    await mark("suspended");
    expect(await own(t.asg)).toMatchObject({ told: [], only_me: false });
    await mark("approved");
  });

  it("a second Responsable is told when the first one steps down", async () => {
    const t = await position(P.musicResp);
    await x.w.db.exec(
      `insert into public.area_roles(org_id,team_id,user_id,level) values('${org}','${x.teams.music}','${id(U.soundResp)}','responsible')`,
    );
    const mine = (await own(t.asg, U.musicResp))!;
    expect(mine.only_me).toBe(false);
    expect(mine.told).toHaveLength(1);
    await x.w.db.exec(
      `delete from public.area_roles where user_id='${id(U.soundResp)}' and team_id='${x.teams.music}'`,
    );
  });

  it("the only Responsable of the team is told to choose themself", async () => {
    const t = await position(P.musicResp);
    expect(await own(t.asg, U.musicResp)).toMatchObject({
      told: [],
      only_me: true,
    });
  });

  it("a team without Responsable goes to who covers it", async () => {
    const t = await position();
    await ask(U.musicCollab, t.asg);
    await x.w.db.exec(
      `update public.area_roles set level='collaborator' where team_id='${x.teams.music}' and level='responsible'`,
    );
    const mine = (await own(t.asg))!;
    expect(mine.has_lead).toBe(false);
    expect(mine.told.length).toBeGreaterThan(0);
    expect((await steps(U.admin)).map((s) => s.assignment_id)).toContain(t.asg);
    expect(await steps(U.musicResp)).toEqual([]);
  });
});
