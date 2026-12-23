import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, org, id } from "../helpers/e18-world";

// Walkthrough of 23/12/2026: «Lo mío» was empty for who holds a post of the
// whole meeting or a sequential part, and nothing said that replacing who does
// an activity waits for the meeting to be published.
describe("what «Lo mío» and the staffing screens read", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const meeting = id(1500),
    rev = id(1501),
    sung = id(1502),
    spoken = id(1503),
    role = id(1504),
    post = id(1505),
    postAsg = id(1506),
    actAsg = id(1507);
  beforeAll(async () => {
    x = await e18World();
    await x.w.db.exec(`
      insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Domingo 3',current_date+16,'10:00');
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
        values('${rev}','${org}','${meeting}',1,'${id(U.admin)}',now()+interval '16 days','Domingo 3',current_date+16,'10:00');
      insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${x.teams.sound}','Proyección');
      insert into public.meeting_blocks(id,org_id,revision_id,name,sort_order,duration_seconds,team_id,client_key) values
        ('${sung}','${org}','${rev}','Alabanza',1,600,'${x.teams.music}','${id(1512)}'),
        ('${spoken}','${org}','${rev}','Santa Cena',2,600,null,'${id(1513)}');
      insert into public.block_parts(org_id,block_id,sort_order,title,person_id,duration_seconds)
        values('${org}','${spoken}',0,'Pan','${P.musicResp}',600);
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${post}','${org}','${meeting}','${x.teams.sound}','${role}','required',1);
      insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,role_id,status) values('${postAsg}','${org}','${meeting}','${post}','${P.soundCollab}','${x.teams.sound}','${role}','confirmed');
      insert into public.assignments(id,org_id,meeting_id,block_id,person_id,team_id,status) values('${actAsg}','${org}','${meeting}','${sung}','${P.musicCollab}','${x.teams.music}','unavailable');
      insert into public.block_assignment_links(org_id,block_id,assignment_id) values('${org}','${sung}','${actAsg}');
      update public.meeting_revisions set published_at=now() where id='${rev}';
      update public.meetings set published_revision_id='${rev}',status='published' where id='${meeting}'`);
  });
  afterAll(async () => await x.w.db.close());
  const relevance = async (user: number) =>
    (
      (
        await x.rows(user, `select public.get_agenda_relevance('${meeting}') j`)
      )[0] as { j: { mine: boolean; wholeMeeting: boolean }[] }
    ).j.map((b) => [b.mine, b.wholeMeeting]);
  type Staffed = {
    personId: string;
    replaces: { id: string; personName: string }[];
  };
  const staffing = async (user: number) =>
    (
      (
        await x.rows(user, `select public.get_block_staffing('${meeting}') j`)
      )[0] as { j: Staffed[] }
    ).j;

  it("a post of the whole meeting is told apart from an activity", async () => {
    expect(await relevance(U.soundCollab)).toEqual([
      [false, true],
      [false, true],
    ]);
  });
  it("the person of a sequential part takes part in that activity only", async () => {
    expect(await relevance(U.musicResp)).toEqual([
      [false, false],
      [true, false],
    ]);
  });
  it("who may not read the meeting is refused with the stable code", async () => {
    // Ana is approved but has no reading grant, nor does the anonymous role.
    await expect(relevance(U.plain)).rejects.toMatchObject({ code: "42501" });
    const { rows } = await x.w.db.query(
      `select has_function_privilege('anon','public.get_agenda_relevance(uuid)','execute') a,
              has_function_privilege('anon','public.get_block_staffing(uuid)','execute') b`,
    );
    expect(rows).toEqual([{ a: false, b: false }]);
  });
  it("a declined post does not count, nor does anything in a cancelled meeting", async () => {
    await x.w.db.exec(
      `update public.assignments set status='unavailable' where id='${postAsg}'`,
    );
    expect((await relevance(U.soundCollab))[0]).toEqual([false, false]);
    await x.w.db.exec(
      `update public.assignments set status='confirmed' where id='${postAsg}'; update public.meetings set status='cancelled' where id='${meeting}'`,
    );
    expect((await relevance(U.soundCollab))[0]).toEqual([false, false]);
    expect((await relevance(U.musicResp))[1]).toEqual([false, false]);
    await x.w.db.exec(
      `update public.meetings set status='published' where id='${meeting}'`,
    );
  });

  it("a draft replacement names who it replaces until it is published", async () => {
    expect((await staffing(U.musicResp)).map((a) => a.replaces)).toEqual([[]]);
    const version = (
      await x.w.db.query<{ version: number }>(
        `select version from public.meetings where id='${meeting}'`,
      )
    ).rows[0].version;
    expect(
      await x.outcome(
        U.musicResp,
        `select public.replace_block_person('${meeting}',${version},'${actAsg}','${P.musicResp}')`,
      ),
    ).toBe("ALLOWED");
    const [after] = await staffing(U.musicResp);
    expect(after.personId).toBe(P.musicResp);
    expect(after.replaces).toEqual([{ id: actAsg, personName: "Sofía Demo" }]);
    // Who assigns only for another team reads none of it.
    expect(await staffing(U.soundResp)).toEqual([]);

    await x.w.db.exec(`
      update public.meeting_revisions set published_at=now() where id=(select draft_revision_id from public.meetings where id='${meeting}');
      update public.meetings set published_revision_id=draft_revision_id where id='${meeting}'`);
    expect((await staffing(U.musicResp))[0].replaces).toEqual([]);
  });
});
