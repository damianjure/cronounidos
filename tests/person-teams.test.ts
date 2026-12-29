import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/components/directory/team-functions-form", () => ({
  TeamFunctionsForm: () => "[FUNCIONES]",
}));
vi.mock("@/app/(interno)/personas/[id]/actions", () => ({
  addPersonToTeam: vi.fn(),
  removePersonFromTeam: vi.fn(),
  setPersonTeamRole: vi.fn(),
}));
vi.mock("@/components/directory/person-sheet-rows", async () => {
  const React = await import("react");
  return {
    PersonSheetRows: ({
      rows,
    }: {
      rows: {
        label: string;
        detail?: string;
        badge?: string;
        content?: import("react").ReactNode;
      }[];
    }) =>
      rows.map((r) =>
        React.createElement(
          React.Fragment,
          { key: r.label },
          `[${r.label}|${r.detail}|${r.badge}]`,
          r.content,
        ),
      ),
  };
});
vi.mock("@/components/confirm-form", async () => {
  const React = await import("react");
  return {
    ConfirmForm: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("form", null, children),
  };
});
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import { PersonTeams } from "@/components/personas/person-teams";

it("still shows a role in an archived team, even without participation", () => {
  const html = renderToStaticMarkup(
    createElement(PersonTeams, {
      personId: "p",
      teams: [{ id: "t", name: "Archivado", active: false }],
      roles: [],
      memberships: [],
      functions: [],
      canAssign: () => true,
      canEditList: () => true,
      account: { userId: "u", editable: true, roles: { t: "responsible" } },
    }),
  );
  expect(html).toContain("[Archivado|Equipo archivado|Responsable]");
});

// F3.3: «Sumar al equipo» / «Quitar del equipo» follow the roster rule
// (`canEditList`), the «Funciones» form follows «asignar» (`canAssign`).
const withRule = (
  canAssign: boolean,
  canEditList: boolean,
  member: boolean,
  locked = false,
) =>
  renderToStaticMarkup(
    createElement(PersonTeams, {
      personId: "p",
      teams: [{ id: "t", name: "Música", active: true }],
      roles: [],
      memberships: member ? [{ id: "m", team_id: "t" }] : [],
      functions: [],
      canAssign: () => canAssign,
      canEditList: () => canEditList,
      functionsLocked: () => locked,
      account: null,
    }),
  );

it("«Asignar puestos» alone: no add, no remove, still edits functions", () => {
  const out = withRule(true, false, true);
  expect(out).not.toContain("Quitar del equipo");
  expect(out).toContain("[FUNCIONES]");
  expect(withRule(true, false, false)).not.toContain("Sumar al equipo");
  expect(withRule(true, false, false)).not.toContain("Agregar equipo");
});

it("«Manejar integrantes» alone: add and remove, no functions", () => {
  const out = withRule(false, true, true);
  expect(out).toContain("Quitar del equipo");
  expect(out).not.toContain("[FUNCIONES]");
  expect(withRule(false, true, false)).toContain("Agregar equipo");
});

it("a Responsable's functions are not offered to who only assigns", () => {
  const out = withRule(true, false, true, true);
  expect(out).not.toContain("[FUNCIONES]");
  expect(out).toContain(
    "Solo esta persona o Admin puede cambiar sus funciones.",
  );
});

it("«Sin funciones» only shows to who may read the functions", () => {
  expect(withRule(true, false, true)).toContain("Sin funciones");
  expect(withRule(false, false, true)).not.toContain("Sin funciones");
});
