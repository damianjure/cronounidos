import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Owner decision (05/12/2026): removing someone from a team takes them off the
// list and takes away their access to it; adding a person who has an account
// gives them member access. Only who may unname a Responsible may remove one.
let w: World;
let youth: string; // a team Coordinacion runs
const P = { collab: id(700), resp: id(701), loose: id(702), plain: id(703) };

const run = (by: number, sql: string) => w.as(by, sql);
const remove = (by: number, team: string, person: string) =>
  run(by, `select public.remove_team_member('${org}','${team}','${person}')`);
const add = (by: number, team: string, ...people: string[]) =>
  run(
    by,
    `select public.add_team_members('${org}','${team}',array[${people.map((p) => `'${p}'`).join(",")}]::uuid[])`,
  );
const inTeam = async (team: string, person: string) =>
  (
    await w.db.query(
      `select 1 from public.team_memberships where team_id='${team}' and person_id='${person}'`,
    )
  ).rows.length === 1;
const level = async (user: number, team: string) =>
  (
    await w.db.query<{ level: string }>(
      `select level from public.area_roles where team_id='${team}' and user_id='${id(user)}'`,
    )
  ).rows[0]?.level ?? null;
const link = (user: number, person: string) =>
  w.db.exec(
    `update public.profiles set person_id='${person}', org_id='${org}' where user_id='${id(user)}'`,
  );
const join = (team: string, person: string) =>
  w.db.exec(
    `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${person}') on conflict do nothing`,
  );

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
  youth = (
    await w.as<{ id: string }>(
      U.programResp,
      `select public.create_team('${org}','Youth') as id`,
    )
  ).rows[0].id;
  await w.db
    .exec(`insert into public.people(id,org_id,first_name,last_name) values
    ('${P.collab}','${org}','Ana','Fake'),('${P.resp}','${org}','Rita','Fake'),
    ('${P.loose}','${org}','Mora','Fake'),('${P.plain}','${org}','Beto','Fake')`);
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await link(U.musicResp, P.resp);
  await link(U.musicCollab, P.collab);
  await link(U.plain, P.plain);
  for (const p of [P.collab, P.resp, P.loose]) await join(t.music, p);
});
afterAll(async () => await w.db.close());

describe("removing from a team", () => {
  it("Coordinacion cannot remove the Responsible of a team it does not run", async () => {
    // F2.3: Programa has no roster on a team with its own Responsable, so it is
    // refused before the Responsible rule is even reached.
    await expect(remove(U.programResp, w.teams.music, P.resp)).rejects.toThrow(
      /Forbidden/,
    );
    expect(await inTeam(w.teams.music, P.resp)).toBe(true);
    expect(await level(U.musicResp, w.teams.music)).toBe("responsible");
  });

  it("a Responsible cannot remove themself", async () => {
    await expect(remove(U.musicResp, w.teams.music, P.resp)).rejects.toThrow(
      /Responsible/,
    );
    expect(await inTeam(w.teams.music, P.resp)).toBe(true);
  });

  it("removing a member also takes the team access away (Programa no longer reaches Música, F2.3)", async () => {
    await expect(
      remove(U.programResp, w.teams.music, P.collab),
    ).rejects.toThrow(/Forbidden/);
    await remove(U.admin, w.teams.music, P.collab);
    expect(await inTeam(w.teams.music, P.collab)).toBe(false);
    expect(await level(U.musicCollab, w.teams.music)).toBeNull();
  });

  it("Admin removing a Responsible takes the role away too", async () => {
    await remove(U.admin, w.teams.music, P.resp);
    expect(await inTeam(w.teams.music, P.resp)).toBe(false);
    expect(await level(U.musicResp, w.teams.music)).toBeNull();
    const grants = await w.db.query(
      `select 1 from public.permission_grants where team_id='${w.teams.music}' and subject_user_id='${id(U.musicResp)}'`,
    );
    expect(grants.rows).toHaveLength(0);
  });

  it("Coordinacion no longer removes the Responsible of a team it runs (F2.3: the team has its own Responsable)", async () => {
    const person = id(704);
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${person}','${org}','Caro','Fake')`,
    );
    await w.save(U.soundCollab, null, [{ team: youth, level: "responsible" }]);
    await link(U.soundCollab, person);
    await join(youth, person);
    await expect(remove(U.programResp, youth, person)).rejects.toThrow(
      /Forbidden/,
    );
    expect(await inTeam(youth, person)).toBe(true);
    await remove(U.admin, youth, person);
    expect(await inTeam(youth, person)).toBe(false);
    expect(await level(U.soundCollab, youth)).toBeNull();
  });
});

describe("adding to a team", () => {
  it("gives member access to a person with an account", async () => {
    await add(U.admin, w.teams.music, P.collab);
    expect(await inTeam(w.teams.music, P.collab)).toBe(true);
    expect(await level(U.musicCollab, w.teams.music)).toBe("collaborator");
  });

  it("adds a person without an account to the list only", async () => {
    await add(U.admin, youth, P.loose);
    expect(await inTeam(youth, P.loose)).toBe(true);
  });

  it("never lowers a role the account already has", async () => {
    await w.save(U.plain, null, [{ team: youth, level: "responsible" }]);
    // Leading the team already lists the person (23/12/2026); take them off so
    // adding them again is what is tested.
    expect(await inTeam(youth, P.plain)).toBe(true);
    await w.db.exec(
      `delete from public.team_memberships where team_id='${youth}' and person_id='${P.plain}'`,
    );
    await add(U.admin, youth, P.plain);
    expect(await level(U.plain, youth)).toBe("responsible");
  });

  it("rejects the whole selection on a duplicate", async () => {
    await expect(add(U.admin, youth, P.resp, P.loose)).rejects.toThrow();
    expect(await inTeam(youth, P.resp)).toBe(false);
  });

  it("refuses who may not assign, and anon cannot run it", async () => {
    await expect(add(U.soundResp, w.teams.music, P.plain)).rejects.toThrow(
      /Forbidden/,
    );
    const anon = await w.db.query<{ ok: boolean }>(
      `select has_function_privilege('anon','public.add_team_members(uuid,uuid,uuid[])','execute') as ok`,
    );
    expect(anon.rows[0].ok).toBe(false);
  });
});

describe("what assigning alone cannot do", () => {
  it("does not give whoever assigns access by adding themself", async () => {
    const me = id(705);
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${me}','${org}','Dana','Fake')`,
    );
    await w.save(U.soundResp, null, [
      { team: w.teams.program, level: "collaborator" },
    ]);
    await link(U.soundResp, me);
    await run(
      U.programResp,
      `select public.set_member_faculty('${org}','${w.teams.program}','${id(U.soundResp)}','assign',true)`,
    );
    // The faculty alone no longer reaches team lists (stage 3, 10/12/2026).
    await expect(add(U.soundResp, w.teams.music, me)).rejects.toThrow(
      /Forbidden/,
    );
    expect(await inTeam(w.teams.music, me)).toBe(false);
    // A loose «assign» grant on that team does edit its list, without access.
    await w.db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(U.soundResp)}','assign','${w.teams.music}')`,
    );
    await add(U.soundResp, w.teams.music, me);
    expect(await inTeam(w.teams.music, me)).toBe(true);
    expect(await level(U.soundResp, w.teams.music)).toBeNull();
    await w.db.exec(
      `delete from public.permission_grants where subject_user_id='${id(U.soundResp)}' and permission='assign' and team_id='${w.teams.music}' and source is null`,
    );
  });

  it("does not take a Programa member off the list while their access stays", async () => {
    await join(w.teams.program, P.plain);
    await w.save(U.plain, null, [
      { team: w.teams.program, level: "collaborator" },
    ]);
    await expect(remove(U.soundResp, w.teams.program, P.plain)).rejects.toThrow(
      /Forbidden/,
    );
    expect(await inTeam(w.teams.program, P.plain)).toBe(true);
    expect(await level(U.plain, w.teams.program)).toBe("collaborator");
  });
});

describe("the Equipo screen functions", () => {
  it("save_area_member adds the person to the list", async () => {
    await w.db.exec(
      `delete from public.team_memberships where person_id='${P.collab}'`,
    );
    await run(
      U.admin,
      `select public.save_area_member('${w.teams.music}','${id(U.musicCollab)}','collaborator')`,
    );
    expect(await inTeam(w.teams.music, P.collab)).toBe(true);
  });

  it("remove_area_member takes the person off the list too", async () => {
    await run(
      U.admin,
      `select public.remove_area_member('${w.teams.music}','${id(U.musicCollab)}')`,
    );
    expect(await inTeam(w.teams.music, P.collab)).toBe(false);
    expect(await level(U.musicCollab, w.teams.music)).toBeNull();
  });
});
