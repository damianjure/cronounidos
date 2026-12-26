import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// A form (or a server read) built before someone removed or gave Admin must not
// save over that change. Same lock as the area-role check.
let w: World;
const TARGET = U.other;
let music: string;
let sound: string;

const guarded = (
  by: number | null,
  special: string | null,
  expectedSpecial: string | null,
  areas: { team: string; level: string }[],
  expected: Record<string, string>,
) =>
  w.as(
    by,
    `select public.save_member_access_guarded('${org}','${id(TARGET)}',null,${special ? `'${special}'` : "null"},'${JSON.stringify(areas)}'::jsonb,null,'${JSON.stringify(expected)}'::jsonb,${expectedSpecial ? `'${expectedSpecial}'` : "null"})`,
  );
const special = async () =>
  (
    await w.db.query<{ role: string }>(
      `select role from public.special_roles where org_id='${org}' and user_id='${id(TARGET)}'`,
    )
  ).rows[0]?.role ?? null;
const areas = async () =>
  (
    await w.db.query<{ team_id: string; level: string }>(
      `select team_id::text, level from public.area_roles where org_id='${org}' and user_id='${id(TARGET)}'`,
    )
  ).rows;

beforeAll(async () => {
  w = await World.create();
  music = w.teams.music;
  sound = w.teams.sound;
});
beforeEach(async () => {
  await w.save(TARGET, "admin", [{ team: music, level: "collaborator" }]);
});
afterAll(async () => await w.db.close());

const wanted = () => [
  { team: music, level: "collaborator" },
  { team: sound, level: "collaborator" },
];

describe("save_member_access_guarded", () => {
  it("does not bring back an Admin removed after the roles were read", async () => {
    await w.save(TARGET, null, [{ team: music, level: "collaborator" }]);
    await expect(
      guarded(U.admin, "admin", "admin", wanted(), { [music]: "collaborator" }),
    ).rejects.toThrow(/Roles changed/);
    expect(await special()).toBeNull();
    expect(await areas()).toHaveLength(1);
  });

  it("does not remove an Admin given after the roles were read", async () => {
    await expect(
      guarded(U.admin, null, null, wanted(), { [music]: "collaborator" }),
    ).rejects.toThrow(/Roles changed/);
    expect(await special()).toBe("admin");
  });

  it("saves the team role and keeps Admin when nothing changed", async () => {
    await guarded(U.admin, "admin", "admin", wanted(), {
      [music]: "collaborator",
    });
    expect(await special()).toBe("admin");
    expect(await areas()).toHaveLength(2);
  });

  it("still lets the Admin remove Admin from a form that is up to date", async () => {
    await guarded(U.admin, null, "admin", wanted(), {
      [music]: "collaborator",
    });
    expect(await special()).toBeNull();
  });

  it("still refuses stale team roles", async () => {
    await expect(guarded(U.admin, "admin", "admin", [], {})).rejects.toThrow(
      /Roles changed/,
    );
  });

  it("is refused to another organization's Admin, and for an outside account", async () => {
    const same = { [music]: "collaborator" };
    await expect(
      guarded(U.foreignAdmin, "admin", "admin", wanted(), same),
    ).rejects.toThrow(/Forbidden/);
    await expect(
      w.as(
        U.admin,
        `select public.save_member_access_guarded('${org}','${id(U.foreignResp)}',null,null,'[]'::jsonb,null,'{}'::jsonb,null)`,
      ),
    ).rejects.toThrow(/Membership required/);
    expect(await areas()).toHaveLength(1);
  });

  it("is for Administración only", async () => {
    const same = { [music]: "collaborator" };
    await expect(
      guarded(U.musicResp, "admin", "admin", wanted(), same),
    ).rejects.toThrow(/Forbidden/);
    await expect(
      guarded(null, "admin", "admin", wanted(), same),
    ).rejects.toThrow(/permission denied/);
  });
});
