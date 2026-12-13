import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, org, id } from "../helpers/e18-world";

// Armar la reunión, tanda 4 (design approved 12/12/2026): a usual meeting keeps
// title, type, template and teams; a copy and a weekly series keep the teams and
// the usual meeting.
type World = Awaited<ReturnType<typeof e18World>>;
let t: World;
const otherOrg = id(900),
  otherTeam = id(901),
  otherTemplate = id(902),
  otherType = id(903),
  otherBase = id(904),
  template = id(905),
  type = id(906),
  idle = id(907);
beforeAll(async () => {
  t = await e18World();
  await t.w.db.exec(`
    insert into public.organizations(id,name,slug) values('${otherOrg}','Otra iglesia','otra-iglesia');
    insert into public.teams(id,org_id,name) values('${otherTeam}','${otherOrg}','Ajeno');
    insert into public.teams(id,org_id,name,active) values('${idle}','${org}','Inactivo',false);
    insert into public.meeting_templates(id,org_id,name) values('${template}','${org}','Domingo completo'),('${otherTemplate}','${otherOrg}','Ajena');
    insert into public.meeting_types(id,org_id,name,color) values('${type}','${org}','Culto','#112233'),('${otherType}','${otherOrg}','Ajeno','#112233');
    insert into public.meeting_bases(id,org_id,name,weekdays,start_local_time) values('${otherBase}','${otherOrg}','Ajena','{0}','10:00');
    insert into public.meeting_base_teams(org_id,base_id,team_id) values('${otherOrg}','${otherBase}','${otherTeam}');`);
});
afterAll(async () => t.w.db.close());

const day = (weeks: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + ((7 - d.getUTCDay()) % 7) + 7 * weeks + 7);
  return d.toISOString().slice(0, 10);
};
const array = (ids: string[]) => `'{${ids.join(",")}}'::uuid[]`;
const save = (
  who: number | null,
  {
    baseId = null as string | null,
    name = "Culto dominical",
    team = null as string | null,
    title = "",
    typeId = null as string | null,
    templateId = null as string | null,
    teams = [] as string[],
  } = {},
) => {
  const q = (v: string | null) => (v ? `'${v}'` : "null");
  return t.w.as<{ id: string }>(
    who,
    `select public.save_usual_meeting('${org}',${q(baseId)},${q(team)},'${name}','{0}'::smallint[],'10:00',${q(title)},${q(typeId)},${q(templateId)},${array(teams)}) id`,
  );
};
const failure = (p: Promise<unknown>) =>
  p.then(
    () => "ALLOWED",
    (e: Error) => e.message,
  );
const meta = (date: string, title = "Culto dominical") =>
  JSON.stringify({
    title,
    date,
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  });
const teamsOf = async (meetingId: string) =>
  (
    await t.w.db.query<{ team_id: string }>(
      `select team_id from public.meeting_teams where meeting_id='${meetingId}' order by team_id`,
    )
  ).rows.map((r) => r.team_id);
const baseOf = async (meetingId: string) =>
  (
    await t.w.db.query<{ base_id: string | null }>(
      `select base_id from public.meetings where id='${meetingId}'`,
    )
  ).rows[0].base_id;

describe("usual meeting defaults", () => {
  it("stores and replaces title, type, template and teams", async () => {
    const base = (
      await save(U.programResp, {
        title: "Celebración",
        typeId: type,
        templateId: template,
        teams: [t.teams.music, t.teams.sound],
      })
    ).rows[0].id;
    const read = async () =>
      (
        await t.w.db.query(
          `select b.title,b.meeting_type_id,b.template_id,(select count(*)::int from public.meeting_base_teams x where x.base_id=b.id) teams from public.meeting_bases b where b.id='${base}'`,
        )
      ).rows[0];
    expect(await read()).toEqual({
      title: "Celebración",
      meeting_type_id: type,
      template_id: template,
      teams: 2,
    });
    await save(U.programResp, { baseId: base, teams: [t.teams.music] });
    expect(await read()).toEqual({
      title: null,
      meeting_type_id: null,
      template_id: null,
      teams: 1,
    });
    // The older save (team page) leaves the defaults alone.
    await t.w.as(
      U.programResp,
      `select public.save_meeting_base('${org}','${base}',null,'Otro nombre','{0}'::smallint[],'11:00')`,
    );
    expect(await read()).toMatchObject({ teams: 1 });
  });

  it("refuses another church's template, type or team, and an inactive team", async () => {
    for (const bad of [
      { templateId: otherTemplate },
      { typeId: otherType },
      { teams: [otherTeam] },
      { teams: [idle] },
    ])
      expect(await failure(save(U.programResp, bad))).toMatch(/Invalid base/);
    expect(await failure(save(U.programResp, { baseId: otherBase }))).toMatch(
      /Forbidden/,
    );
  });

  it("follows who may edit the usual meeting", async () => {
    const own = (
      await save(U.musicResp, {
        name: "Ensayo",
        team: t.teams.music,
        teams: [t.teams.music],
      })
    ).rows[0].id;
    for (const who of [U.soundResp, U.plain, null])
      expect(await failure(save(who, { baseId: own }))).toMatch(
        /Forbidden|permission denied/,
      );
  });

  it("reads the teams with the same audience as the usual meeting", async () => {
    const seen = async (who: number | null) =>
      (await t.rows(who, "select base_id from public.meeting_base_teams")).map(
        (r) => (r as { base_id: string }).base_id,
      );
    expect((await seen(U.programResp)).length).toBeGreaterThan(0);
    expect(await seen(U.programResp)).not.toContain(otherBase);
    const music = (
      await save(U.musicResp, {
        name: "De música",
        team: t.teams.music,
        teams: [t.teams.music],
      })
    ).rows[0].id;
    expect(await seen(U.musicResp)).toContain(music);
    expect(await seen(U.soundResp)).not.toContain(music);
    expect(await seen(U.plain)).toEqual([]);
    expect(await failure(seen(null))).toMatch(/permission denied/);
    expect(
      await t.outcome(
        U.programResp,
        `insert into public.meeting_base_teams(org_id,base_id,team_id) select org_id,id,'${t.teams.sound}' from public.meeting_bases where org_id='${org}' limit 1`,
      ),
    ).toMatch(/permission denied/);
  });

  it("forgets a deleted template instead of blocking it", async () => {
    await t.w.db.exec(
      `insert into public.meeting_templates(id,org_id,name) values('${id(908)}','${org}','Efímera')`,
    );
    const base = (
      await save(U.programResp, { name: "Con plantilla", templateId: id(908) })
    ).rows[0].id;
    await t.w.db.exec(
      `delete from public.meeting_templates where id='${id(908)}'`,
    );
    expect(
      (
        await t.w.db.query(
          `select template_id from public.meeting_bases where id='${base}'`,
        )
      ).rows,
    ).toEqual([{ template_id: null }]);
  });
});

describe("copy previous keeps teams and usual meeting", () => {
  const options = `'{"structure":true,"responsibles":true,"songs":true,"announcements":true,"notes":true,"resources":true}'::jsonb`;
  it("copies them, without inactive teams, and links the asked answers", async () => {
    const base = (await save(U.programResp, { name: "Para copiar" })).rows[0]
      .id;
    const source = (
      await t.w.as<{ r: { meetingId: string } }>(
        U.programResp,
        `select public.create_meeting_from_base('${org}','${base}','${meta(day(20))}'::jsonb,null,false) r`,
      )
    ).rows[0].r.meetingId;
    await t.w.db.exec(
      `insert into public.meeting_teams(org_id,meeting_id,team_id) values('${org}','${source}','${t.teams.music}'),('${org}','${source}','${idle}')`,
    );
    await t.w.as(
      U.musicResp,
      `select public.request_availability_for_base('${base}','${t.teams.music}',array['${day(21)}']::date[])`,
    );
    const copy = (
      await t.w.as<{ r: { meetingId: string } }>(
        U.programResp,
        `select public.duplicate_editor_meeting('${source}','${meta(day(21))}'::jsonb,${options}) r`,
      )
    ).rows[0].r.meetingId;
    expect(await teamsOf(copy)).toEqual([t.teams.music]);
    expect(await baseOf(copy)).toBe(base);
    expect(
      (
        await t.w.db.query(
          `select distinct meeting_id from private.availability_requests where base_id='${base}' and date='${day(21)}'`,
        )
      ).rows,
    ).toEqual([{ meeting_id: copy }]);
    for (const who of [U.musicResp, U.plain, null])
      expect(
        await t.outcome(
          who,
          `select public.duplicate_editor_meeting('${source}','${meta(day(22))}'::jsonb,${options})`,
        ),
      ).toMatch(/Forbidden|permission denied/);
  });

  it("does not link the copy to an archived usual meeting", async () => {
    const base = (await save(U.programResp, { name: "Archivada" })).rows[0].id;
    const source = (
      await t.w.as<{ r: { meetingId: string } }>(
        U.programResp,
        `select public.create_meeting_from_base('${org}','${base}','${meta(day(50))}'::jsonb,null,false) r`,
      )
    ).rows[0].r.meetingId;
    await t.w.db.exec(
      `update public.meeting_bases set archived_at=now() where id='${base}'`,
    );
    const copy = (
      await t.w.as<{ r: { meetingId: string } }>(
        U.programResp,
        `select public.duplicate_editor_meeting('${source}','${meta(day(51))}'::jsonb,${options}) r`,
      )
    ).rows[0].r.meetingId;
    expect(await baseOf(copy)).toBeNull();
  });

  it("still refuses to duplicate a team rehearsal", async () => {
    const rehearsal = (
      await t.w.as<{ id: string }>(
        U.musicResp,
        `select (public.create_team_rehearsal('${t.teams.music}','${meta(day(52))}'::jsonb)->>'id') id`,
      )
    ).rows[0].id;
    expect(
      await failure(
        t.w.as(
          U.programResp,
          `select public.duplicate_editor_meeting('${rehearsal}','${meta(day(53))}'::jsonb,${options})`,
        ),
      ),
    ).not.toBe("");
  });
});

describe("weekly series with teams and usual meeting", () => {
  const series = (
    who: number | null,
    dates: string[],
    base: string | null,
    teams: string[],
  ) =>
    t.w.as<{ ids: string[] }>(
      who,
      `select public.create_usual_meeting_series('${org}','${meta(dates[0])}'::jsonb,null,'{${dates.join(",")}}'::date[],true,${base ? `'${base}'` : "null"},${array(teams)}) ids`,
    );

  it("gives every date the teams and the usual meeting", async () => {
    const base = (await save(U.programResp, { name: "Para serie" })).rows[0].id;
    const made = (
      await series(U.programResp, [day(30), day(31)], base, [
        t.teams.music,
        t.teams.sound,
      ])
    ).rows[0].ids;
    expect(made).toHaveLength(2);
    for (const meetingId of made) {
      expect(await teamsOf(meetingId)).toEqual(
        [t.teams.music, t.teams.sound].sort(),
      );
      expect(await baseOf(meetingId)).toBe(base);
    }
  });

  it("refuses another church's data and who cannot create meetings, creating nothing", async () => {
    const count = async () =>
      (
        await t.w.db.query<{ n: number }>(
          "select count(*)::int n from public.meetings",
        )
      ).rows[0].n;
    const before = await count();
    const dates = [day(40), day(41)];
    expect(await failure(series(U.programResp, dates, otherBase, []))).toMatch(
      /Invalid base/,
    );
    expect(
      await failure(series(U.programResp, dates, null, [otherTeam])),
    ).toMatch(/Invalid team/);
    for (const who of [U.musicResp, U.plain, null])
      expect(await failure(series(who, dates, null, []))).toMatch(
        /Forbidden|permission denied/,
      );
    expect(await count()).toBe(before);
  });
});
