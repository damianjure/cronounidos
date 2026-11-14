import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, org, id } from "../helpers/e18-world";

// E19 T4 (S4): template tasks keep a team, a suggested person (never assigned)
// and a deadline relative to the meeting date. Moving the meeting moves them.
type World = Awaited<ReturnType<typeof e18World>>;
let t: World;
const template = id(950);
beforeAll(async () => {
  t = await e18World();
  await t.w.db.exec(`
    insert into public.meeting_templates(id,org_id,name,definition_json)
      values('${template}','${org}','Plantilla con tareas','{"blocks":[]}');
    insert into public.template_area_tasks(org_id,template_id,team_id,title,required,suggested_person_id,relative_due_days)
      values('${org}','${template}','${t.teams.music}','Ensayar',true,'${P.musicCollab}',-4),
            ('${org}','${template}','${t.teams.sound}','Revisar equipos',true,null,null);`);
});
afterAll(async () => t.w.db.close());

const meta = (date: string) =>
  JSON.stringify({
    title: "Reunión con plantilla",
    date,
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  });
async function newMeeting(date: string) {
  const r = (
    await t.w.as<{ r: { meetingId: string; version: number } }>(
      U.admin,
      `select public.create_editor_meeting('${org}','${meta(date)}'::jsonb,null) r`,
    )
  ).rows[0].r;
  return r;
}
const copy = (m: string, choice?: string) =>
  t.w.as(
    U.admin,
    `select public.copy_template_area_prep('${m}','${template}',true${choice ? `,'${choice}'::jsonb` : ""})`,
  );
const tasks = async (m: string) =>
  (
    await t.w.db.query<{ title: string; due: string | null; n: number }>(
      `select title, due_date::text due, (select count(*)::int from public.area_task_assignees a where a.task_id=t.id) n from public.area_tasks t where meeting_id='${m}' order by title`,
    )
  ).rows;

describe("template task deadlines", () => {
  it("copies the relative deadline and the suggested person without assigning anyone", async () => {
    const m = await newMeeting("2029-03-15");
    await copy(m.meetingId);
    expect(await tasks(m.meetingId)).toEqual([
      { title: "Ensayar", due: "2029-03-11", n: 0 },
      { title: "Revisar equipos", due: null, n: 0 },
    ]);
    const s = await t.rows(
      U.admin,
      `select title, suggested_person_id from public.list_task_suggestions('${m.meetingId}') order by title`,
    );
    expect(s).toEqual([
      { title: "Ensayar", suggested_person_id: P.musicCollab },
    ]);
    expect(
      await t.outcome(
        U.plain,
        `select * from public.list_task_suggestions('${m.meetingId}')`,
      ),
    ).toMatch(/Forbidden/);
  });

  it("moving the meeting date moves the deadline the same number of days (also a hand-edited one)", async () => {
    const m = await newMeeting("2029-04-15");
    await copy(m.meetingId);
    const hand = (
      await t.rows(
        U.admin,
        `select id from public.area_tasks where meeting_id='${m.meetingId}' and title='Revisar equipos'`,
      )
    )[0].id;
    await t.w.as(
      U.admin,
      `select public.set_area_task_due('${hand}','2029-04-13')`,
    );
    await t.w.as(
      U.admin,
      `select public.publish_editor_snapshot('${m.meetingId}',${m.version},'${meta("2029-04-22")}'::jsonb,'[]'::jsonb)`,
    );
    expect(await tasks(m.meetingId)).toEqual([
      { title: "Ensayar", due: "2029-04-18", n: 0 },
      { title: "Revisar equipos", due: "2029-04-20", n: 0 },
    ]);
  });

  it("a finished task keeps its deadline when the meeting moves", async () => {
    const m = await newMeeting("2029-05-15");
    await copy(m.meetingId);
    const id1 = (
      await t.rows(
        U.admin,
        `select id from public.area_tasks where meeting_id='${m.meetingId}' and title='Ensayar'`,
      )
    )[0].id;
    await t.w.as(U.admin, `select public.set_area_task_done('${id1}',true)`);
    await t.w.as(
      U.admin,
      `select public.publish_editor_snapshot('${m.meetingId}',${m.version},'${meta("2029-05-22")}'::jsonb,'[]'::jsonb)`,
    );
    expect((await tasks(m.meetingId))[0].due).toBe("2029-05-11");
  });

  it("a deadline already past asks to choose another and creates nothing until chosen", async () => {
    const soon = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    const m = await newMeeting(soon);
    await expect(copy(m.meetingId)).rejects.toThrow(/Past deadline/);
    expect(await tasks(m.meetingId)).toHaveLength(0);
    await copy(m.meetingId, '{"mode":"none"}');
    expect((await tasks(m.meetingId)).map((x) => x.due)).toEqual([null, null]);
  });

  it("the chosen replacement date applies to every past deadline", async () => {
    const soon = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    const later = new Date(Date.now() + 1 * 86400000)
      .toISOString()
      .slice(0, 10);
    const m = await newMeeting(soon);
    await copy(m.meetingId, `{"mode":"date","date":"${later}"}`);
    expect((await tasks(m.meetingId))[0].due).toBe(later);
  });

  it("the form can count past deadlines before creating anything", async () => {
    const soon = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    const count = (date: string) =>
      t.rows(
        U.admin,
        `select public.template_past_deadlines('${org}','${template}','${date}') n`,
      );
    expect((await count(soon))[0].n).toBe(1);
    expect((await count("2029-03-15"))[0].n).toBe(0);
    expect(
      await t.outcome(
        U.plain,
        `select public.template_past_deadlines('${org}','${template}','2029-03-15')`,
      ),
    ).toMatch(/Forbidden/);
  });

  it("the three-argument call keeps working for templates without relative deadlines", async () => {
    await t.w.db.exec(
      `delete from public.template_area_tasks where template_id='${template}' and suggested_person_id is not null`,
    );
    const m = await newMeeting("2029-06-10");
    await copy(m.meetingId);
    expect(await tasks(m.meetingId)).toEqual([
      { title: "Revisar equipos", due: null, n: 0 },
    ]);
  });
});
