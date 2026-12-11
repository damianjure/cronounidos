import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World } from "../helpers/access-world";

// Review of 10/12/2026 (row 9 of the roles table): the live (operate_live) is not
// reachable from Música or Multimedia by level alone. It belongs to Administración,
// the Programa Responsable and, by individual faculty, a Programa Integrante.
let w: World;
beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.save(U.soundResp, null, [
    { team: t.multimedia, level: "responsible" },
  ]);
  await w.save(U.soundCollab, null, [
    { team: t.multimedia, level: "collaborator" },
  ]);
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
  await w.save(U.programCollab, null, [
    { team: t.program, level: "collaborator" },
  ]);
});
afterAll(async () => await w.db.close());

describe("quién opera el vivo", () => {
  it("Música y Multimedia (Responsable e Integrante) no lo operan, pero sí leen la agenda", async () => {
    for (const u of [U.musicResp, U.musicCollab, U.soundResp, U.soundCollab]) {
      expect(await w.can(u, "operate_live")).toBe(false);
      expect(await w.can(u, "operate_live", w.teams.music)).toBe(false);
      expect(await w.can(u, "read_agenda")).toBe(true);
      expect(await w.grants(u)).not.toContain("operate_live");
    }
  });
  it("lo operan Administración y el Responsable de Programa; el Integrante de Programa, no", async () => {
    expect(await w.can(U.admin, "operate_live")).toBe(true);
    expect(await w.can(U.programResp, "operate_live")).toBe(true);
    expect(await w.can(U.programCollab, "operate_live")).toBe(false);
  });
});
