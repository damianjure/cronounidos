import { afterAll, beforeAll, expect, it } from "vitest";
import {
  as,
  createWorld,
  Db,
  id,
  music,
  org,
  U,
} from "../helpers/music-fixture";

// Recorrido 18/11/2026 (decisión del propietario): en Personas el Responsable
// de un equipo ve a su equipo y a los Responsables de otros equipos (con su
// equipo y rol), más a quien comparte reuniones o tareas autorizadas. No se
// agregó acceso: es la regla de 20261123130000 (can_view_directory_person).
let db: Db;
beforeAll(async () => {
  db = await createWorld();
  await db.exec(`update public.profiles set org_id='${org}', person_id='${id(U.admin + 1000)}' where user_id='${id(U.admin)}';
    insert into public.team_memberships(org_id,team_id,person_id) values
    ('${org}','${music}','${id(U.musicResp + 1000)}'),
    ('${org}','${music}','${id(U.musicCollab + 1000)}'),
    ('${org}','${music}','${id(U.musicViewer + 1000)}') on conflict (team_id,person_id) do nothing`);
});
afterAll(async () => db.close());

it("el Responsable ve a su equipo y a los Responsables de otros equipos, no a personas ajenas", async () => {
  const visible = (
    await as(
      db,
      U.musicResp,
      `select first_name||' '||last_name as name from public.people where org_id='${org}'`,
    )
  ).rows.map((r) => r.name);
  expect(visible).toContain("Persona N3"); // su equipo (Música)
  expect(visible).toContain("Persona N4");
  expect(visible).toContain("Persona N2"); // Responsable de otro equipo
  expect(visible).toContain("Persona N1"); // Admin
  expect(visible).not.toContain("Persona N10"); // sin equipo ni reunión en común
});

it("los Responsables de otros equipos llegan con su equipo y rol", async () => {
  const labels = (
    await as(
      db,
      U.musicResp,
      `select label from public.directory_team_references('${org}')`,
    )
  ).rows.map((row) => row.label);
  expect(labels).toEqual(
    expect.arrayContaining([
      "Responsable · Sonido",
      "Responsable · Multimedia",
    ]),
  );
});
