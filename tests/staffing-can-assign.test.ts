import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: vi.fn() }));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn() }),
}));

import { PositionsTeam } from "@/components/meeting/positions-team";
import type { PositionsBoard } from "@/lib/staffing/board";
import { staffing } from "@/lib/staffing/model";

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const meeting = uuid(9);
const teamId = uuid(8);

const payload = (canAssign?: boolean) => ({
  meetingId: meeting,
  title: "Culto",
  version: 1,
  closed: false,
  teams: [
    {
      id: teamId,
      name: "Música",
      configure: false,
      ...(canAssign === undefined ? {} : { canAssign }),
      roles: [],
      people: [],
      positions: [
        {
          id: uuid(20),
          role: "Teclado",
          priority: "required",
          index: 1,
          history: [],
          assignment: null,
        },
      ],
    },
  ],
});
const board = (canAssign?: boolean) =>
  ({
    view: staffing.parse(payload(canAssign)),
    leadByTeam: new Map(),
    overlaps: [],
    blockPeople: [],
    assignGroups: () => [],
    nobodyAsked: () => true,
    ownService: () => undefined,
    unchecked: () => false,
  }) as unknown as PositionsBoard;
const render = (canAssign?: boolean) =>
  renderToStaticMarkup(
    h(PositionsTeam, {
      id: meeting,
      board: board(canAssign),
      teamId,
      back: "personas",
      head: "Música",
      coordination: { responsible: "Carla Domínguez", canAsk: true },
    }),
  );

it("canAssign stays absent for a payload from before the flag", () => {
  expect(staffing.parse(payload()).teams[0].canAssign).toBeUndefined();
  expect(staffing.parse(payload(false)).teams[0].canAssign).toBe(false);
});

it("hides «Asignar» but keeps the Responsable line and the ask button when the caller cannot assign", () => {
  const html = render(false);
  expect(html).not.toContain("Asignar");
  expect(html).not.toContain("Reemplazar");
  expect(html).toContain("Responsable: Carla Domínguez");
  expect(html).toContain("Pedirle que pregunte");
});

it("still offers «Asignar» when the caller can", () => {
  expect(render(true)).toContain("Asignar");
  expect(render(undefined)).toContain("Asignar");
});
