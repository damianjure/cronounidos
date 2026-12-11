import { afterAll, beforeAll, expect, it } from "vitest";
import { World, U, id, org } from "../helpers/access-world";

// Stage 5 of docs/PLAN-PERMISOS.md: approving an account as «Responsable» goes
// through the one access model (area_roles), and the old planner/editor
// presets are gone.
let w: World;
beforeAll(async () => {
  w = await World.create(6);
}, 120_000);
afterAll(async () => {
  await w.db.close();
});

const approve = (user: number, role: string, team?: string) =>
  w.as(
    U.admin,
    `select public.approve_member('${org}','${id(user)}','${role}'${team ? `,'${team}'` : ""})`,
  );
const areaRows = async (user: number) =>
  (
    await w.db.query<{ team_id: string; level: string }>(
      `select team_id::text, level from public.area_roles where org_id='${org}' and user_id='${id(user)}'`,
    )
  ).rows;

it("approving as leader creates the area_roles row and the derived grants", async () => {
  await approve(U.plain, "leader", w.teams.music);
  expect(await areaRows(U.plain)).toEqual([
    { team_id: w.teams.music, level: "responsible" },
  ]);
  // A Program responsible gets the derived Program package, like save_member_access.
  await approve(U.other, "leader", w.teams.program);
  expect(await w.grants(U.other)).toEqual(
    expect.arrayContaining(["read_agenda", "plan"]),
  );
  expect(await w.grants(U.other)).not.toEqual(["read_agenda"]);
});

it("approving as leader respects the cap of 4 responsibles per team", async () => {
  for (const n of [14, 15, 16]) await approve(n, "leader", w.teams.music);
  // plain (9) + 14, 15, 16 = 4 responsibles; the fifth is refused.
  await expect(approve(17, "leader", w.teams.music)).rejects.toThrow(
    /Too many responsibles/,
  );
  expect(await areaRows(17)).toEqual([]);
});

it("approving as leader without a team is refused", async () => {
  await expect(approve(U.viewer, "leader")).rejects.toThrow(/Team required/);
});

it("planner and editor are no longer accepted", async () => {
  await expect(approve(U.viewer, "planner")).rejects.toThrow(/Invalid role/);
  await expect(approve(U.viewer, "editor")).rejects.toThrow(/Invalid role/);
  expect(await w.grants(U.viewer)).toEqual([]);
});

it("approving as leader promotes an existing collaborator of that team", async () => {
  await w.save(U.programCollab, null, [
    { team: w.teams.sound, level: "collaborator" },
  ]);
  await approve(U.programCollab, "leader", w.teams.sound);
  expect(await areaRows(U.programCollab)).toEqual([
    { team_id: w.teams.sound, level: "responsible" },
  ]);
});

it("member leaves only read_agenda and admin adds administer", async () => {
  await approve(U.soundCollab, "member");
  expect(await w.grants(U.soundCollab)).toEqual(["read_agenda"]);
  expect(await areaRows(U.soundCollab)).toEqual([]);
  await approve(U.musicCollab, "admin");
  expect(await w.grants(U.musicCollab)).toEqual(
    expect.arrayContaining(["administer"]),
  );
});
