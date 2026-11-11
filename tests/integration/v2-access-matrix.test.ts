import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// V2 stage 2, T1: the V1 access matrix (plan section 3) as it works today.
// These cases must stay green through every later unit of the stage.
let w: World;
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
  await w.save(U.soundResp, null, [{ team: t.sound, level: "responsible" }]);
  await w.save(U.soundCollab, null, [{ team: t.sound, level: "collaborator" }]);
  await w.save(U.pastor, "consulta");
  await w.save(U.plain, null);
});
afterAll(async () => await w.db.close());

describe("matrix V1: effective permissions", () => {
  it("Administración: administer global; passes every permission anywhere", async () => {
    for (const p of ["administer", "assign", "confirm", "plan", "publish"])
      expect(await w.can(U.admin, p)).toBe(true);
    expect(await w.can(U.admin, "assign", w.teams.music)).toBe(true);
  });

  it("Responsable de Programa: plan/assign/edit_roles/confirm/read_*/operate_live/publish, global; no administer", async () => {
    for (const p of [
      "plan",
      "assign",
      "edit_roles",
      "confirm",
      "read_people",
      "read_content",
      "operate_live",
      "publish",
    ])
      expect(await w.can(U.programResp, p)).toBe(true);
    expect(await w.can(U.programResp, "administer")).toBe(false);
  });

  it("Integrante de Programa: plan, edit_schedule, read_people, read_content global; nothing else", async () => {
    for (const p of ["plan", "edit_schedule", "read_people", "read_content"])
      expect(await w.can(U.programCollab, p)).toBe(true);
    for (const p of [
      "assign",
      "confirm",
      "edit_roles",
      "operate_live",
      "publish",
      "administer",
    ])
      expect(await w.can(U.programCollab, p)).toBe(false);
  });

  it("Responsable de equipo: assign/edit_roles/confirm/read_people/read_content only in own team", async () => {
    for (const p of [
      "assign",
      "edit_roles",
      "confirm",
      "read_people",
      "read_content",
    ]) {
      expect(await w.can(U.musicResp, p, w.teams.music)).toBe(true);
      expect(await w.can(U.musicResp, p, w.teams.sound)).toBe(false);
      expect(await w.can(U.musicResp, p)).toBe(false);
    }
    for (const p of ["plan", "publish", "operate_live", "administer"])
      expect(await w.can(U.musicResp, p, w.teams.music)).toBe(false);
  });

  it("Integrante de equipo: no grants beyond read_agenda by default", async () => {
    expect(await w.grants(U.musicCollab)).toEqual(["read_agenda"]);
  });

  it("Pastor (consulta): only read_agenda", async () => {
    expect(await w.grants(U.pastor)).toEqual(["read_agenda"]);
    expect(await w.can(U.pastor, "plan")).toBe(false);
  });

  it("member without access: only read_agenda", async () => {
    expect(await w.can(U.plain, "read_agenda")).toBe(true);
    expect(await w.can(U.plain, "plan")).toBe(false);
  });

  it("negative: nothing crosses organizations", async () => {
    const r = await w.as<{ ok: boolean }>(
      U.foreignAdmin,
      `select public.has_permission('${org}','assign') ok`,
    );
    expect(r.rows[0].ok).toBe(false);
    expect(await w.can(U.admin, "administer")).toBe(true);
    const other = await w.as<{ ok: boolean }>(
      U.admin,
      `select public.has_permission('${id(101)}','administer') ok`,
    );
    expect(other.rows[0].ok).toBe(false);
  });

  it("negative: only Administración saves member access", async () => {
    for (const who of [
      U.programResp,
      U.musicResp,
      U.pastor,
      U.plain,
      U.foreignAdmin,
    ])
      await expect(
        w.save(
          U.plain,
          null,
          [{ team: w.teams.music, level: "responsible" }],
          who,
        ),
      ).rejects.toThrow(/Forbidden/);
  });

  it("revocation: removing a level removes its grants at once", async () => {
    await w.save(U.other, null, [
      { team: w.teams.music, level: "responsible" },
    ]);
    expect(await w.can(U.other, "assign", w.teams.music)).toBe(true);
    await w.save(U.other, null, []);
    expect(await w.can(U.other, "assign", w.teams.music)).toBe(false);
    expect(await w.grants(U.other)).toEqual(["read_agenda"]);
  });

  it("combined: Responsable of two teams has each scope, not the sum across teams", async () => {
    await w.save(U.other, null, [
      { team: w.teams.music, level: "responsible" },
      { team: w.teams.sound, level: "collaborator" },
    ]);
    expect(await w.can(U.other, "assign", w.teams.music)).toBe(true);
    expect(await w.can(U.other, "assign", w.teams.sound)).toBe(false);
    await w.save(U.other, null, []);
  });
});
