import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/components/directory/team-functions-form", () => ({
  TeamFunctionsForm: () => null,
}));
vi.mock("@/app/(interno)/personas/[id]/actions", () => ({
  addPersonToTeam: vi.fn(),
  removePersonFromTeam: vi.fn(),
  setPersonTeamRole: vi.fn(),
}));
vi.mock("@/components/directory/person-sheet-rows", () => ({
  PersonSheetRows: ({
    rows,
  }: {
    rows: { label: string; detail?: string; badge?: string }[];
  }) => rows.map((r) => `[${r.label}|${r.detail}|${r.badge}]`).join(""),
}));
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
      account: { userId: "u", editable: true, roles: { t: "responsible" } },
    }),
  );
  expect(html).toContain("[Archivado|Equipo archivado|Responsable]");
});
