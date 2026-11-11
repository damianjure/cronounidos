import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// V2 stage 2, S2: «Observa» (viewer) is retired. Existing viewer rows become
// Integrante (collaborator) and the value is refused everywhere.
const PERSON = id(300);
const MIGRATION = "20261111110000_retiro_observa.sql";

describe("data migration of viewer rows", () => {
  let w: World;
  beforeAll(async () => {
    w = await World.create(0, MIGRATION);
    const t = w.teams;
    await w.db.exec(
      `
      insert into public.area_roles(org_id,user_id,team_id,level,granted_by) values
        ('${org}','${id(U.viewer)}','${t.music}','viewer','${id(U.admin)}'),
        ('${org}','${id(U.viewer)}','${t.program}','viewer','${id(U.admin)}'),
        ('${org}','${id(U.musicCollab)}','${t.music}','collaborator','${id(U.admin)}'),
        ('${org}','${id(U.musicResp)}','${t.music}','responsible','${id(U.admin)}');
      insert into public.people(id,org_id,first_name,last_name) values('${PERSON}','${org}','Ana','Demo');
      insert into public.directory_access_requests(org_id,person_id,email,area_levels,created_by)
        values('${org}','${PERSON}','ana@example.test',
          jsonb_build_array(jsonb_build_object('team','${t.music}','level','viewer'),
                            jsonb_build_object('team','${t.sound}','level','responsible')), '${id(U.admin)}');`,
    );
    await w.applyFrom(MIGRATION);
  });
  afterAll(async () => await w.db.close());

  it("viewer rows become collaborator; the other levels and who granted stay", async () => {
    const r = await w.db.query<{
      user_id: string;
      team_id: string;
      level: string;
      granted_by: string;
    }>(
      `select user_id,team_id,level,granted_by from public.area_roles where org_id='${org}' order by user_id,team_id`,
    );
    expect(r.rows.some((x) => x.level === "viewer")).toBe(false);
    const by = (u: number) => r.rows.filter((x) => x.user_id === id(u));
    // Música viewer -> Integrante; Programa viewer -> removed (would gain plan).
    expect(by(U.viewer).map((x) => [x.team_id, x.level])).toEqual([
      [w.teams.music, "collaborator"],
    ]);
    expect(by(U.viewer).every((x) => x.granted_by === id(U.admin))).toBe(true);
    expect(by(U.musicResp)[0].level).toBe("responsible");
    expect(by(U.musicCollab)[0].level).toBe("collaborator");
  });

  it("a pending invitation request keeps its levels with viewer turned into collaborator", async () => {
    const r = await w.db.query<{
      area_levels: { team: string; level: string }[];
    }>(
      `select area_levels from public.directory_access_requests where person_id='${PERSON}'`,
    );
    expect(r.rows[0].area_levels.map((e) => e.level)).toEqual([
      "collaborator",
      "responsible",
    ]);
  });

  it("nobody gains permissions by being converted (Integrante starts with none)", async () => {
    expect(await w.grants(U.viewer)).toEqual([]);
    for (const p of [
      "assign",
      "confirm",
      "edit_roles",
      "plan",
      "publish",
      "operate_live",
    ])
      expect(await w.can(U.viewer, p, w.teams.music)).toBe(false);
  });
});

describe("viewer is refused after the migration", () => {
  let w: World;
  beforeAll(async () => {
    w = await World.create();
  });
  afterAll(async () => await w.db.close());

  it("save_member_access rejects it", async () => {
    await expect(
      w.save(U.plain, null, [{ team: w.teams.music, level: "viewer" }]),
    ).rejects.toThrow(/Invalid level/);
  });
  it("save_area_member (Responsable adds a member) rejects it, accepts collaborator", async () => {
    await w.save(U.musicResp, null, [
      { team: w.teams.music, level: "responsible" },
    ]);
    await expect(
      w.as(
        U.musicResp,
        `select public.save_area_member('${w.teams.music}','${id(U.plain)}','viewer')`,
      ),
    ).rejects.toThrow(/Invalid level/);
    await w.as(
      U.musicResp,
      `select public.save_area_member('${w.teams.music}','${id(U.plain)}','collaborator')`,
    );
  });
  it("the table refuses the value even for service writes", async () => {
    await expect(
      w.db.exec(
        `insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(U.other)}','${w.teams.sound}','viewer')`,
      ),
    ).rejects.toThrow(/area_roles_level_check|violates check/);
  });
  it("invitation requests refuse it in area_levels", async () => {
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${id(301)}','${org}','Bea','Demo')`,
    );
    await expect(
      w.db
        .exec(`insert into public.directory_access_requests(org_id,person_id,email,area_levels,created_by)
        values('${org}','${id(301)}','x@example.test','[{"team":"${w.teams.music}","level":"viewer"}]','${id(U.admin)}')`),
    ).rejects.toThrow();
  });
});
