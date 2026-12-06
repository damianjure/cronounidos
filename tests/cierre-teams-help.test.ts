import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/app/(interno)/cronograma/[id]/cierre/attendance-actions", () => ({
  setCierreParticipation: vi.fn(),
  setNonTeamParticipation: vi.fn(),
}));
import { CierreTeams } from "../src/components/cierre/teams";
import type { CierreTeamsData } from "../src/lib/cierre-teams";

const meeting = "9b5bd0f0-6b78-4bca-b96a-39fedb95e8d5";
const person = "20000000-0000-4000-8000-000000000001";

function data(attendance: unknown): CierreTeamsData {
  return {
    directoryFailed: false,
    positionsFailed: false,
    teams: [
      {
        id: "30000000-0000-4000-8000-000000000001",
        name: "Música",
        positions: [],
        tasks: null,
        attendance,
      },
    ],
  } as unknown as CierreTeamsData;
}
const row = {
  personId: person,
  name: "Carla Domínguez",
  state: null,
  effective: "unconfirmed",
  note: null,
  setBy: null,
  setAt: null,
  history: [],
};

it("con asistencia cargada, Cierre explica cómo funciona en un pliegue cerrado", () => {
  const html = renderToStaticMarkup(
    createElement(CierreTeams, {
      id: meeting,
      team: false,
      data: data({ kind: "loaded", data: [row] }),
    }),
  );
  expect(html).toContain('<details class="page-help"><summary>Cómo funciona');
  expect(html).not.toContain("<details open");
  expect(html).toContain(`value="${meeting}"`);
  expect(html).toContain("Carla Domínguez");
});

it("sin filas de asistencia no se ofrece la ayuda", () => {
  const html = renderToStaticMarkup(
    createElement(CierreTeams, {
      id: meeting,
      team: false,
      data: data({ kind: "loaded", data: [] }),
    }),
  );
  expect(html).not.toContain("Cómo funciona");
});
