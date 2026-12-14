import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { PositionsReplacements } from "../src/components/meeting/positions-replacements";
import { assignList } from "../src/lib/staffing/assign-list";
import type { PositionsBoard } from "../src/lib/staffing/board";

vi.mock("@/lib/staffing-actions", () => ({ liveReplacement: async () => {} }));

it("offers replacements with the same grouped list as assigning", () => {
  const people = [
    { id: "p2", name: "Bruno Ficticio" },
    { id: "p3", name: "Carla Ficticia" },
  ];
  const board = {
    view: {
      closed: false,
      teams: [{ id: "t1", name: "Música", positions: [] }],
    },
    replacements: [
      {
        id: "r1",
        team_id: "t1",
        position_id: "s1",
        assignment_id: "a1",
        original_person_id: "p1",
        status: "needed",
        reason: null,
        proposed_person_id: null,
        manual: false,
        requested_at: "2099-10-20T12:00:00Z",
      },
    ],
    positionLabel: new Map([["s1", "Guitarra 1"]]),
    staffNames: new Map(),
    unchecked: () => false,
    assignGroups: () =>
      assignList(people, {
        asked: true,
        canSaid: new Set(["p3"]),
        offered: new Set(),
        cannot: new Set(),
        unsure: new Set(),
        away: new Set(),
        otherRoles: new Map(),
        lastServed: new Map([["p3", "2099-10-11"]]),
      }),
  } as unknown as PositionsBoard;
  const html = renderToStaticMarkup(
    createElement(PositionsReplacements, { id: "m1", board }),
  );
  expect(html).toContain("Pueden");
  expect(html).toContain("Sin respuesta");
  expect(html).toContain("Última vez: 11 oct");
  expect(html.indexOf("Carla Ficticia")).toBeLessThan(
    html.indexOf("Bruno Ficticio"),
  );
  expect(html).not.toContain("Proponer a</span>");
});
