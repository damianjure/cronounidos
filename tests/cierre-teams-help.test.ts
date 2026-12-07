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

const render = (rows: unknown[], finished = true) =>
  renderToStaticMarkup(
    createElement(CierreTeams, {
      id: meeting,
      team: false,
      finished,
      data: data({ kind: "loaded", data: rows }),
    }),
  );

it("lists one row per person in a closed fold, with the form in its sheet", () => {
  const html = render([row]);
  expect(html).toContain("1 persona");
  expect(html).toContain("Los confirmados cuentan como presentes.");
  expect(html).not.toMatch(/<details[^>]* open/);
  expect(html).toContain('aria-haspopup="dialog"');
  expect(html).toContain("<dialog");
  expect(html).toContain(`value="${meeting}"`);
  expect(html).toContain("Carla Domínguez");
});

it("says how many were corrected on the closed fold", () => {
  expect(
    render([{ ...row, state: "partial", effective: "partial" }]),
  ).toContain("1 persona · 1 corregida");
});

it("draws nothing without attendance rows, posts or tasks", () => {
  expect(render([])).toBe("");
});
