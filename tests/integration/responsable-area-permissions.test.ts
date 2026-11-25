import { PRODUCTION_CLEANUP } from "../helpers/legacy-production";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import {
  Db,
  U,
  as,
  createWorld,
  id,
  meeting,
  music,
  org,
  rev,
  block,
  sound,
} from "../helpers/music-fixture";

// UX audit, owner decisions 1, 6 and 7 (04/11/2026): the Responsable de equipo
// edits their team's content, shares a meeting and sees their team's coverage.
// Colabora, Solo ve and Consulta get none of it; one Responsable never reaches
// another team.
let db: Db;
const guitar = id(7001),
  drums = id(7002);
const one = async (u: number, sql: string) =>
  (await as(db, u, sql)).rows[0] as Record<string, unknown>;
const flag = async (u: number, fn: string) =>
  (await one(u, `select public.${fn}('${org}') as v`)).v as boolean;
const forbidden = async (u: number, sql: string) => {
  await expect(as(db, u, sql)).rejects.toThrow(/Forbidden/);
};

beforeAll(async () => {
  db = await createWorld(PRODUCTION_CLEANUP);
  await db.exec(`
    update public.meeting_blocks set team_id = '${music}' where id = '${block}';
    insert into public.roles(id, org_id, team_id, name) values
      ('${guitar}', '${org}', '${music}', 'Guitarra'), ('${drums}', '${org}', '${sound}', 'Batería');
    update public.meeting_revisions set published_at = now() where id = '${rev}';
    update public.meetings set published_revision_id = '${rev}', draft_revision_id = null where id = '${meeting}';
    insert into public.meeting_required_positions(org_id, meeting_id, team_id, role_id, priority) values
      ('${org}', '${meeting}', '${music}', '${guitar}', 'required'),
      ('${org}', '${meeting}', '${sound}', '${drums}', 'required');
    insert into public.team_memberships(org_id, team_id, person_id) values
      ('${org}', '${music}', '${id(U.musicResp + 1000)}'),
      ('${org}', '${sound}', '${id(U.soundResp + 1000)}');`);
});
afterAll(async () => await db.close());

describe("predicates", () => {
  it("share, coverage and people reach the Responsable, Producción and Admin", async () => {
    for (const fn of ["can_share_program", "can_view_coverage"])
      for (const u of [U.musicResp, U.production, U.admin])
        expect(await flag(u, fn), `${fn} ${u}`).toBe(true);
    for (const u of [U.musicResp, U.production, U.admin])
      expect(await flag(u, "can_view_people"), `people ${u}`).toBe(true);
  });
  it("never reach Colabora, Solo ve, Consulta or an unassigned member", async () => {
    for (const fn of ["can_share_program", "can_view_coverage"])
      for (const u of [U.musicCollab, U.musicViewer, U.pastor, U.plain])
        expect(await flag(u, fn), `${fn} ${u}`).toBe(false);
    expect(await flag(U.musicCollab, "can_view_people")).toBe(true);
    for (const u of [U.musicViewer, U.pastor, U.plain])
      expect(await flag(u, "can_view_people")).toBe(false);
  });
});

describe("team content", () => {
  const notes = (u: number, team: string) =>
    `select public.get_team_block_notes('${meeting}', '${team}') as v`;
  it("opens for the Responsable of that team only", async () => {
    const v = (await one(U.musicResp, notes(U.musicResp, music))).v as {
      blocks: { id: string }[];
    };
    expect(v.blocks.map((b) => b.id)).toEqual([block]);
    await forbidden(U.musicResp, notes(U.musicResp, sound));
    await forbidden(U.soundResp, notes(U.soundResp, music));
  });
  it("stays closed for Colabora, Solo ve and Consulta", async () => {
    for (const u of [U.musicCollab, U.musicViewer, U.pastor, U.plain])
      await forbidden(u, notes(u, music));
  });
  it("still opens for Producción and Admin", async () => {
    for (const u of [U.production, U.admin])
      expect(
        ((await one(u, notes(u, music))).v as { blocks: unknown[] }).blocks,
      ).toHaveLength(1);
  });
  it("lets the Responsable save a note on their own block, not on another team's", async () => {
    const m = (
      await db.query<{ version: number }>(
        `select version from public.meetings where id = '${meeting}'`,
      )
    ).rows[0];
    await as(
      db,
      U.musicResp,
      `select public.save_team_block_notes('${meeting}', '${music}', '${block}', ${m.version}, 'Ensayo a las 9')`,
    );
    await forbidden(
      U.musicResp,
      `select public.save_team_block_notes('${meeting}', '${sound}', '${block}', ${m.version + 1}, 'x')`,
    );
  });
});

describe("coverage of the led team", () => {
  const range = `'${org}', current_date - 10, current_date + 20`;
  const matrix = async (u: number) =>
    (
      (await one(u, `select public.coverage_matrix(${range}) as v`)).v as {
        teamName: string;
      }[]
    ).map((r) => r.teamName);
  it("shows the Responsable only their own team", async () => {
    expect(await matrix(U.musicResp)).toEqual(["Música"]);
    expect(await matrix(U.soundResp)).toEqual(["Sonido"]);
  });
  it("keeps Producción and Admin on every team", async () => {
    for (const u of [U.production, U.admin])
      expect((await matrix(u)).sort()).toEqual(["Música", "Sonido"]);
  });
  it("denies Colabora, Solo ve and Consulta", async () => {
    for (const u of [U.musicCollab, U.musicViewer, U.pastor, U.plain])
      await forbidden(u, `select public.coverage_matrix(${range})`);
  });
  it("keeps the people matrix and participant coverage with Producción", async () => {
    await forbidden(U.musicResp, `select public.people_matrix('${meeting}')`);
    await forbidden(
      U.musicResp,
      `select public.participant_coverage(${range})`,
    );
  });
  it("shows the published meeting in the calendar to the Responsable, not to a plain member", async () => {
    const ids = async (u: number) =>
      (
        (await one(u, `select public.calendar_overview(${range}) as v`)).v as {
          meetings: { id: string }[];
        }
      ).meetings.map((m) => m.id);
    expect(await ids(U.musicResp)).toContain(meeting);
    // The documented rule stays: the rest only see meetings they take part in.
    expect(await ids(U.plain)).not.toContain(meeting);
  });
});
