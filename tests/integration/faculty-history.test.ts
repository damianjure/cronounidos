import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// V2 E17 T2 (S2): el historial de facultades registra facultad, autor y fecha
// de cada cambio; solo lo leen quien gestiona las facultades de ese equipo y la
// propia persona.
let w: World;
const set = (by: number, team: string, user: number, f: string, on = true) =>
  w.as(
    by,
    `select public.set_member_faculty('${org}','${team}','${id(user)}','${f}',${on})`,
  );
const history = async (by: number, team: string) =>
  (await w.as(by, `select public.list_faculty_history('${team}') as h`)).rows[0]
    .h as {
    userId: string;
    faculty: string;
    action: string;
    actorId: string | null;
    actorName: string | null;
    at: string;
  }[];

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.save(U.soundResp, null, [{ team: t.sound, level: "responsible" }]);
  await w.save(U.soundCollab, null, [{ team: t.sound, level: "collaborator" }]);
});
afterAll(async () => await w.db.close());

describe("historial de facultades", () => {
  it("activar y desactivar deja dos eventos con autor y fecha", async () => {
    const t = w.teams.music;
    await set(U.musicResp, t, U.musicCollab, "assign", true);
    await set(U.musicResp, t, U.musicCollab, "assign", false);
    const h = await history(U.musicResp, t);
    const mine = h.filter(
      (e) => e.userId === id(U.musicCollab) && e.faculty === "assign",
    );
    expect(mine.map((e) => e.action).sort()).toEqual(["disabled", "enabled"]);
    for (const e of mine) {
      expect(e.actorId).toBe(id(U.musicResp));
      expect(e.at).toBeTruthy();
    }
  });

  it("volver a activar una facultad ya activa no agrega eventos", async () => {
    const t = w.teams.music;
    await set(U.musicResp, t, U.musicCollab, "confirm", true);
    const n1 = (await history(U.musicResp, t)).length;
    await set(U.musicResp, t, U.musicCollab, "confirm", true);
    expect((await history(U.musicResp, t)).length).toBe(n1);
  });

  it("al sacar a la persona del equipo, sus facultades quedan como desactivadas", async () => {
    const t = w.teams.music;
    await set(U.musicResp, t, U.musicCollab, "edit_roles", true);
    await w.as(
      U.musicResp,
      `select public.remove_area_member('${t}','${id(U.musicCollab)}')`,
    );
    const h = (await history(U.musicResp, t)).filter(
      (e) => e.userId === id(U.musicCollab) && e.faculty === "edit_roles",
    );
    expect(h.map((e) => e.action).sort()).toEqual(["disabled", "enabled"]);
  });

  it("un Integrante o un Responsable de otro equipo no lee el historial", async () => {
    const t = w.teams.music;
    await expect(history(U.soundResp, t)).rejects.toThrow(/Forbidden/);
    await expect(history(U.soundCollab, t)).rejects.toThrow(/Forbidden/);
  });

  it("la tabla no se lee ni se escribe directo", async () => {
    await expect(
      w.as(U.musicResp, `select * from private.member_faculty_events`),
    ).rejects.toThrow(/permission denied/);
    await expect(
      w.as(U.musicResp, `select * from public.member_faculty_events`),
    ).rejects.toThrow(/does not exist|permission denied/);
  });

  it("anon no ejecuta la lista", async () => {
    await expect(
      w.db
        .exec("set role anon")
        .then(() =>
          w.db.query(`select public.list_faculty_history('${w.teams.music}')`),
        ),
    ).rejects.toThrow(/permission denied/);
    await w.db.exec("reset role");
  });
});
