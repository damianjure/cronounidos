import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Revisión RLS del 10/12/2026 (PENDIENTES): `/personas` mostraba «Agregar» y
// «Quitar» según «asignar» del equipo, pero la base decide con
// `can_edit_team_list`. Una pantalla no puede copiar esa regla: le pregunta a
// la base. `public.can_edit_team_list` responde solo por quien llama, igual
// que `has_permission`, y tiene que coincidir con lo que hace `add_team_members`.
let w: World;
const run = (by: number, sql: string) => w.as(by, sql);
const P = id(750);

const can = async (by: number, team: string) =>
  (await run(by, `select public.can_edit_team_list('${org}','${team}') as ok`))
    .rows[0] as { ok: boolean };
const canAdd = async (by: number, team: string) => {
  try {
    await run(
      by,
      `select public.add_team_members('${org}','${team}',array['${P}']::uuid[])`,
    );
    await w.db.exec(
      `delete from public.team_memberships where person_id='${P}'`,
    );
    return true;
  } catch {
    return false;
  }
};
const faculty = (user: number, f: string, on = true) =>
  run(
    U.musicResp,
    `select public.set_member_faculty('${org}','${w.teams.music}','${id(user)}','${f}',${on})`,
  );

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.db.exec(
    `insert into public.people(id,org_id,first_name,last_name) values('${P}','${org}','Pia','Fake')`,
  );
});
afterAll(async () => await w.db.close());

describe("public.can_edit_team_list coincide con lo que la base deja hacer", () => {
  it("Administración y el Responsable del equipo, sí", async () => {
    expect((await can(U.admin, w.teams.music)).ok).toBe(true);
    expect((await can(U.musicResp, w.teams.music)).ok).toBe(true);
    expect(await canAdd(U.musicResp, w.teams.music)).toBe(true);
  });

  it("un Integrante sin facultades, no", async () => {
    expect((await can(U.musicCollab, w.teams.music)).ok).toBe(false);
    expect(await canAdd(U.musicCollab, w.teams.music)).toBe(false);
  });

  it("«Asignar puestos» sola NO alcanza (hoy /personas muestra los botones y falla)", async () => {
    await faculty(U.musicCollab, "assign");
    expect((await can(U.musicCollab, w.teams.music)).ok).toBe(false);
    expect(await canAdd(U.musicCollab, w.teams.music)).toBe(false);
    await faculty(U.musicCollab, "assign", false);
  });

  it("«Manejar integrantes» alcanza (hoy /personas lo rechaza antes de la base)", async () => {
    await faculty(U.musicCollab, "manage_members");
    expect((await can(U.musicCollab, w.teams.music)).ok).toBe(true);
    expect(await canAdd(U.musicCollab, w.teams.music)).toBe(true);
    await faculty(U.musicCollab, "manage_members", false);
  });

  it("solo en su equipo: en otro equipo no", async () => {
    await faculty(U.musicCollab, "manage_members");
    expect((await can(U.musicCollab, w.teams.multimedia)).ok).toBe(false);
    await faculty(U.musicCollab, "manage_members", false);
  });

  it("sin sesión responde que no y no revela nada de otros", async () => {
    await w.db.exec(`select set_config('request.jwt.claim.sub','',false)`);
    const r = await w.db.query<{ ok: boolean }>(
      `select public.can_edit_team_list('${org}','${w.teams.music}') as ok`,
    );
    expect(r.rows[0].ok).toBe(false);
  });

  it("la función no la ejecuta anon y sí las cuentas autenticadas", async () => {
    const r = await w.db.query<{ anon: boolean; auth: boolean }>(
      `select has_function_privilege('anon','public.can_edit_team_list(uuid,uuid)','execute') as anon,
              has_function_privilege('authenticated','public.can_edit_team_list(uuid,uuid)','execute') as auth`,
    );
    expect(r.rows[0]).toEqual({ anon: false, auth: true });
  });
});
