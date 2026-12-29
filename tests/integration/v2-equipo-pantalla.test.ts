import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// V2 stage 2, S8: the data the «Equipo» screen reads. The screen shows
// the faculties of each Integrante and lets Programa open the teams it runs.
let w: World;
type Team = {
  members: { userId: string; level: string; faculties: string[] }[];
  candidates: { userId: string }[];
  canManageMembers: boolean;
  canNameResponsible: boolean;
  isProgramTeam: boolean;
};
const listTeam = async (by: number, team: string) =>
  (await w.as<{ r: Team }>(by, `select public.list_area_team('${team}') as r`))
    .rows[0].r;
const manageable = async (by: number) =>
  (
    await w.as<{ r: { teamId: string; programManaged: boolean }[] }>(
      by,
      `select public.list_manageable_teams('${org}') as r`,
    )
  ).rows[0].r;

let jovenes = "";
beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
  await w.save(U.programCollab, null, [
    { team: t.program, level: "collaborator" },
  ]);
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  jovenes = (
    await w.as<{ id: string }>(
      U.programResp,
      `select public.create_team('${org}','Jóvenes') as id`,
    )
  ).rows[0].id;
  await w.as(
    U.admin,
    `select public.set_team_responsible('${jovenes}','${id(U.musicCollab)}',true)`,
  );
  await w.as(
    U.admin,
    `select public.set_team_responsible('${jovenes}','${id(U.musicCollab)}',false)`,
  );
  await w.as(
    U.musicResp,
    `select public.set_member_faculty('${org}','${t.music}','${id(U.musicCollab)}','assign',true)`,
  );
});
afterAll(async () => await w.db.close());

describe("list_area_team", () => {
  it("returns each member's faculties to the team Responsable", async () => {
    const r = await listTeam(U.musicResp, w.teams.music);
    const m = r.members.find((x) => x.userId === id(U.musicCollab));
    expect(m?.faculties).toEqual(["assign"]);
    expect(r.canManageMembers).toBe(true);
    expect(r.canNameResponsible).toBe(false);
    expect(r.isProgramTeam).toBe(false);
  });

  // Tanda 6: the row asks that person, so it needs their directory id, and only
  // while the database would accept the request (on the list and active).
  it("returns a member's directory id only while they can be asked", async () => {
    const person = "95000000-0000-4000-8000-000000000001";
    const personId = async () =>
      (await listTeam(U.musicResp, w.teams.music)).members.find(
        (x) => x.userId === id(U.musicCollab),
      );
    await w.db.exec("begin");
    try {
      await w.db.exec(
        `insert into public.people(id,org_id,first_name,last_name) values('${person}','${org}','Persona','Ficticia');
       update public.profiles set org_id='${org}',person_id='${person}' where user_id='${id(U.musicCollab)}';
       insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${w.teams.music}','${person}')
         on conflict (team_id,person_id) do nothing;`,
      );
      expect(await personId()).toHaveProperty("personId", person);
      await w.db.exec(
        `update public.people set active=false where id='${person}'`,
      );
      expect(await personId()).toHaveProperty("personId", null);
      await w.db.exec(
        `update public.people set active=true where id='${person}';
       delete from public.team_memberships where person_id='${person}'`,
      );
      expect(await personId()).toHaveProperty("personId", null);
    } finally {
      await w.db.exec("rollback");
    }
  });

  it("opens a Programa-run team without Responsable to Programa, faculties only", async () => {
    const r = await listTeam(U.programResp, jovenes);
    expect(r.canManageMembers).toBe(false);
    // Only Admin names who leads a team (29/12/2026).
    expect(r.canNameResponsible).toBe(false);
    expect(r.candidates).toEqual([]);
    expect((await listTeam(U.admin, jovenes)).canNameResponsible).toBe(true);
  });

  it("stays closed to who cannot manage faculties of that team", async () => {
    await expect(listTeam(U.programCollab, jovenes)).rejects.toThrow(
      /Forbidden/,
    );
    await expect(listTeam(U.musicResp, jovenes)).rejects.toThrow(/Forbidden/);
    await expect(listTeam(U.musicCollab, w.teams.music)).rejects.toThrow(
      /Forbidden/,
    );
  });

  it("flags the Programa team", async () => {
    const r = await listTeam(U.programResp, w.teams.program);
    expect(r.isProgramTeam).toBe(true);
    expect(r.canManageMembers).toBe(true);
  });
});

describe("list_manageable_teams", () => {
  it("lists the own team of a Responsable and nothing else", async () => {
    const r = await manageable(U.musicResp);
    expect(r.map((t) => t.teamId)).toEqual([w.teams.music]);
  });

  it("adds the Programa-run teams without Responsable for Programa", async () => {
    const ids = (await manageable(U.programResp)).map((t) => t.teamId);
    expect(ids).toContain(w.teams.program);
    expect(ids).toContain(jovenes);
    expect(ids).not.toContain(w.teams.music);
  });

  it("lists every active team for Administración and none for an Integrante", async () => {
    expect((await manageable(U.admin)).length).toBeGreaterThanOrEqual(7);
    expect(await manageable(U.musicCollab)).toEqual([]);
  });
});

describe("account names are not handed to who cannot use them", () => {
  it("returns no candidates to a Programa that only manages faculties of an authorized base team", async () => {
    await w.as(
      U.admin,
      `select public.authorize_program_team('${w.teams.sound}', true)`,
    );
    const r = await listTeam(U.programResp, w.teams.sound);
    expect(r.canManageMembers).toBe(false);
    expect(r.canNameResponsible).toBe(false);
    expect(r.candidates).toEqual([]);
  });

  it("still returns them to a Responsable and to who can name Responsables", async () => {
    expect(
      (await listTeam(U.musicResp, w.teams.music)).candidates.length,
    ).toBeGreaterThan(0);
    expect(
      (await listTeam(U.admin, jovenes)).candidates.length,
    ).toBeGreaterThan(0);
  });
});
