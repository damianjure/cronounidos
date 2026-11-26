import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Plan 6.1: «Formaciones» y «Equipo listo» viven en «Mi equipo», la consulta a
// una formación reusa la consulta de disponibilidad y hay un solo camino de
// asignación. Estas guardas leen el código porque las pantallas son componentes
// de servidor que necesitan una base para correr.
const read = (path: string) => readFileSync(path, "utf8");
const equipo = "src/app/(interno)/mi-area/equipo/page.tsx";
const acciones = "src/app/(interno)/mi-area/equipo/actions.ts";
const personas = "src/app/(interno)/cronograma/[id]/personas/page.tsx";

it("«Equipo» tiene las pestañas Personas, Formaciones y Disponibilidad", () => {
  const source = read(equipo);
  for (const tab of ["personas", "formaciones", "disponibilidad"])
    expect(source).toContain(`tab=${tab}`);
  expect(source).toContain("Formaciones");
  expect(source).toContain("Disponibilidad");
});

it("la disponibilidad del equipo pasó a ser una pestaña y la ruta vieja redirige", () => {
  const old = read("src/app/(interno)/disponibilidad/equipo/page.tsx");
  expect(old).toMatch(/redirect\(/);
  expect(old).toContain("/mi-area/equipo?");
  expect(old).toContain('"disponibilidad"');
  const tab = read("src/components/team/team-availability.tsx");
  expect(tab).toContain("argentinaDate()");
});

it("consultar a una formación consulta disponibilidad y nunca asigna", () => {
  const source = read(acciones);
  expect(source).toContain("request_availability_from_formation");
  // Un solo camino de asignación: el de siempre, con su consulta.
  for (const forbidden of [
    "staff_meeting_position",
    "configure_meeting_position",
    "insert into public.assignments",
  ])
    expect(source).not.toContain(forbidden);
  const tab = read("src/components/team/team-availability.tsx");
  // La consulta normal sigue saliendo por la acción que ya existía.
  expect(tab).toContain("@/app/(interno)/disponibilidad/actions");
});

it("Puestos muestra el estado de cada equipo arriba del resumen", () => {
  const source = read(personas);
  const strip = source.indexOf("<TeamReadyStrip");
  const summary = source.indexOf("<PersonasSummary");
  expect(strip).toBeGreaterThan(-1);
  expect(summary).toBeGreaterThan(-1);
  expect(strip).toBeLessThan(summary);
});

it("«Mi equipo» guarda formaciones y marca el equipo listo por RPC", () => {
  const source = read(acciones);
  for (const rpc of ["save_team_formation", "delete_team_formation"])
    expect(source).toContain(rpc);
  expect(source).toContain("mark_team_ready");
});
