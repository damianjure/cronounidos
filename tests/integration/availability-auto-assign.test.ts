import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, org, id } from "../helpers/e18-world";

// E18 T6 (S3): saying «puedo» assigns the person to the open position of their
// primary function (confirmed), unless there is no such position or it would
// overlap another assignment; manual choices are kept.
describe("availability «puedo» auto-assigns the primary function", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const guitar = id(810),
    voice = id(811),
    mic = id(812);
  let n = 0;
  /** A draft meeting on its own day with one hour-long block and the given positions. */
  async function meetingOn(
    positions: { team: string; role: string; priority: string }[],
  ) {
    n += 1;
    const m = id(820 + n),
      rev = id(840 + n),
      block = id(860 + n);
    await x.w.db.exec(`
      insert into public.meetings(id,org_id,title,date,start_local_time) values('${m}','${org}','Ensayo ${n}',current_date+${20 + n},'10:00');
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
        values('${rev}','${org}','${m}',1,'${id(U.admin)}',(current_date+${20 + n})::timestamptz + interval '13 hours','Ensayo ${n}',current_date+${20 + n},'10:00');
      insert into public.meeting_blocks(id,org_id,revision_id,name,sort_order,duration_seconds) values('${block}','${org}','${rev}','Alabanza',1,3600);
      update public.meetings set draft_revision_id='${rev}' where id='${m}';
      ${positions
        .map(
          (p, i) =>
            `insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(880 + n * 10 + i)}','${org}','${m}','${p.team}','${p.role}','${p.priority}',1)`,
        )
        .join(";\n")}`);
    const day = (
      await x.w.db.query<{ d: string }>(
        `select (current_date+${20 + n})::text d`,
      )
    ).rows[0].d;
    await x.w.as(
      U.musicResp,
      `select public.request_availability('${x.teams.music}',array['${day}']::date[])`,
    );
    return { m, day, pos: (i: number) => id(880 + n * 10 + i) };
  }
  const respond = (who: number, day: string, answer: string) =>
    x.outcome(
      who,
      `select public.respond_availability('${x.teams.music}','${day}','${answer}')`,
    );
  const heads = async (m: string) =>
    (
      await x.w.db.query<{
        position_id: string;
        person_id: string;
        status: string;
      }>(
        `select position_id, person_id, status::text from public.assignments where meeting_id='${m}' and replaced_by_id is null order by position_id`,
      )
    ).rows;

  beforeAll(async () => {
    x = await e18World();
    await x.w.db.exec(`
      insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${x.teams.sound}','${P.musicCollab}') on conflict do nothing;
      insert into public.roles(id,org_id,team_id,name) values
        ('${guitar}','${org}','${x.teams.music}','Guitarra'),('${voice}','${org}','${x.teams.music}','Voz'),
        ('${mic}','${org}','${x.teams.sound}','Micrófono');
      insert into public.team_member_roles(org_id,team_id,person_id,role_id) values
        ('${org}','${x.teams.music}','${P.musicCollab}','${guitar}'),('${org}','${x.teams.music}','${P.musicCollab}','${voice}'),
        ('${org}','${x.teams.sound}','${P.musicCollab}','${mic}');`);
    await x.w.as(
      U.musicCollab,
      `select public.set_primary_function('${x.teams.music}','${P.musicCollab}','${guitar}')`,
    );
  });
  afterAll(async () => await x.w.db.close());

  it("«puedo» with an open position for the primary function assigns and confirms", async () => {
    const t = await meetingOn([
      { team: x.teams.music, role: voice, priority: "required" },
      { team: x.teams.music, role: guitar, priority: "critical" },
    ]);
    expect(await respond(U.musicCollab, t.day, "can")).toBe("ALLOWED");
    expect(await heads(t.m)).toEqual([
      { position_id: t.pos(1), person_id: P.musicCollab, status: "confirmed" },
    ]);
    // Once assigned the answer cannot change (as before).
    expect(await respond(U.musicCollab, t.day, "can")).toMatch(
      /Already assigned/,
    );
  });

  it("«puedo» does not bring back who was taken off that meeting by hand", async () => {
    const t = await meetingOn([
      { team: x.teams.music, role: guitar, priority: "critical" },
    ]);
    await respond(U.musicCollab, t.day, "can");
    const [held] = (
      await x.w.db.query<{ id: string; status: string; version: number }>(
        `select a.id,a.status::text,m.version from public.assignments a join public.meetings m on m.id=a.meeting_id where a.meeting_id='${t.m}'`,
      )
    ).rows;
    await x.w.as(
      U.musicResp,
      `select public.release_meeting_position('${t.pos(0)}',${held.version},'${held.id}','${held.status}',(select responded_at from public.assignments where id='${held.id}'))`,
    );
    expect(await heads(t.m)).toEqual([]);
    expect(await respond(U.musicCollab, t.day, "can")).toBe("ALLOWED");
    expect(await heads(t.m)).toEqual([]);
  });

  it("without a position for that function the person stays available and unassigned", async () => {
    const t = await meetingOn([
      { team: x.teams.music, role: voice, priority: "required" },
    ]);
    expect(await respond(U.musicCollab, t.day, "can")).toBe("ALLOWED");
    expect(await heads(t.m)).toEqual([]);
    const r = await x.w.db.query<{ response: string }>(
      `select response from private.availability_requests where person_id='${P.musicCollab}' and date='${t.day}'`,
    );
    expect(r.rows[0].response).toBe("can");
  });

  it("an occupied position is not taken from someone else", async () => {
    const t = await meetingOn([
      { team: x.teams.music, role: guitar, priority: "critical" },
    ]);
    await x.w.db.exec(
      `insert into public.assignments(org_id,meeting_id,position_id,person_id,team_id,role_id) values('${org}','${t.m}','${t.pos(0)}','${P.musicResp}','${x.teams.music}','${guitar}')`,
    );
    await respond(U.musicCollab, t.day, "can");
    expect((await heads(t.m)).map((a) => a.person_id)).toEqual([P.musicResp]);
  });

  it("an overlap with another assignment leaves the person unassigned", async () => {
    const t = await meetingOn([
      { team: x.teams.music, role: guitar, priority: "critical" },
      { team: x.teams.sound, role: mic, priority: "critical" },
    ]);
    await x.w.db.exec(
      `insert into public.assignments(org_id,meeting_id,position_id,person_id,team_id,role_id) values('${org}','${t.m}','${t.pos(1)}','${P.musicCollab}','${x.teams.sound}','${mic}')`,
    );
    expect(await respond(U.musicCollab, t.day, "can")).toBe("ALLOWED");
    expect((await heads(t.m)).map((a) => a.position_id)).toEqual([t.pos(1)]);
  });

  it("«no puedo», no primary function or another team's request assign nothing", async () => {
    const t = await meetingOn([
      { team: x.teams.music, role: guitar, priority: "critical" },
    ]);
    expect(await respond(U.musicCollab, t.day, "cannot")).toBe("ALLOWED");
    expect(await heads(t.m)).toEqual([]);
    await x.w.as(
      U.musicCollab,
      `select public.set_primary_function('${x.teams.music}','${P.musicCollab}',null)`,
    );
    const t2 = await meetingOn([
      { team: x.teams.music, role: guitar, priority: "critical" },
    ]);
    await respond(U.musicCollab, t2.day, "can");
    expect(await heads(t2.m)).toEqual([]);
    await x.w.as(
      U.musicCollab,
      `select public.set_primary_function('${x.teams.music}','${P.musicCollab}','${guitar}')`,
    );
  });

  it("a manual assignment made before the answer is kept and the answer is refused as before", async () => {
    const t = await meetingOn([
      { team: x.teams.music, role: voice, priority: "required" },
      { team: x.teams.music, role: guitar, priority: "critical" },
    ]);
    await x.w.db.exec(
      `insert into public.assignments(org_id,meeting_id,position_id,person_id,team_id,role_id) values('${org}','${t.m}','${t.pos(0)}','${P.musicCollab}','${x.teams.music}','${voice}')`,
    );
    expect(await respond(U.musicCollab, t.day, "can")).toMatch(
      /Already assigned/,
    );
    expect((await heads(t.m)).map((a) => a.position_id)).toEqual([t.pos(0)]);
  });
});
