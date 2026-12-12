import { createElement } from "react";
import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("@/app/(interno)/personas/create-actions", () => ({
  createPerson: vi.fn(),
}));
vi.mock("@/app/(interno)/team-person-request-actions", () => ({
  requestTeamPerson: vi.fn(),
  cancelTeamPersonRequest: vi.fn(),
  resolveTeamPersonRequest: vi.fn(),
}));
import { PersonCreateForm } from "../src/components/directory/person-create-panel";
import { PedidosDeAlta } from "../src/components/personas/pedidos-de-alta";
import { PersonRequestInbox } from "../src/components/personas/person-request-inbox";
import {
  requestStateText,
  type TeamPersonRequestRow,
} from "@/lib/team-person-requests";
import { noticeLink } from "@/lib/notifications/model";

const props = {
  teams: [
    { id: "t-son", name: "Sonido", active: true },
    { id: "t-lib", name: "Libre", active: true },
  ],
  roles: [{ id: "r1", name: "Consola", team_id: "t-son", active: true }],
  canContact: true,
  canAdmin: false,
  requestTeams: { "t-son": "Ana Ficticia" },
  onDirty: () => {},
  onBusy: () => {},
  onCancel: () => {},
  onAnother: () => {},
};
const render = (teamIds: string[]) =>
  renderToStaticMarkup(
    createElement(PersonCreateForm, {
      ...props,
      initialValues: { firstName: "Luis", lastName: "Ficticio", teamIds },
    }),
  );

it("marks a team with a Responsable in the selector", () => {
  const html = render([]);
  expect(html.match(/Lo habilita su Responsable/g)).toHaveLength(1);
  expect(html).toContain('value="save"');
});
it("asks for the person instead of creating it, with only name and note", () => {
  const html = render(["t-son"]);
  expect(html).toContain("Pedir alta");
  expect(html).toContain('name="requestNote"');
  expect(html).toContain('name="requestTeam" value="t-son"');
  expect(html).not.toContain("Guardar persona");
  expect(html).not.toContain('name="email"');
  expect(html).not.toContain("Funciones en Sonido");
});
it("does not mix a team that needs a request with other teams", () => {
  const html = render(["t-son", "t-lib"]);
  expect(html).toContain("Dejá marcado solo Sonido");
  expect(html).not.toContain('name="requestTeam"');
  expect(html).toMatch(/<button[^>]*disabled[^>]*>Pedir alta/);
});

const row: TeamPersonRequestRow = {
  id: "00000000-0000-4000-8000-000000000001",
  teamId: "t-son",
  teamName: "Sonido",
  personName: "Luis Ficticio",
  note: null,
  status: "pending",
  void: false,
  requestedByName: "Coordinación",
  mine: true,
  requestedAt: "2026-12-10T12:00:00Z",
  expiresAt: "2026-12-24T12:00:00Z",
  decisionNote: null,
  decidedAt: null,
  waitingDays: 2,
};
it("says who it is waiting for and since when", () => {
  expect(requestStateText(row, "Ana Ficticia")).toBe(
    "Esperando a Ana Ficticia · hace 2 días",
  );
  expect(requestStateText({ ...row, waitingDays: 1 })).toBe(
    "Esperando respuesta · hace 1 día",
  );
  expect(requestStateText({ ...row, waitingDays: 0 })).toBe(
    "Esperando respuesta · hoy",
  );
});
it("counts the pending ones and shows nothing when there is no request", () => {
  const list = (rows: TeamPersonRequestRow[]) =>
    renderToStaticMarkup(
      createElement(PedidosDeAlta, {
        rows,
        error: null,
        responsibles: { "t-son": "Ana Ficticia" },
      }),
    );
  expect(list([])).toBe("");
  const html = list([row]);
  expect(html).toContain("1 pendiente");
  expect(html).toContain("Retirar");
  expect(html).not.toContain("<select");
});
it("links each request notice to where it is handled", () => {
  expect(noticeLink("team_person_requested", null)?.href).toBe(
    "/mi-area/equipo",
  );
  for (const kind of [
    "team_person_accepted",
    "team_person_rejected",
    "team_person_expired",
    "team_person_void",
  ] as const)
    expect(noticeLink(kind, null)?.href).toBe("/personas?view=personas");
});

it("asks for a reason only after choosing to reject", () => {
  const html = renderToStaticMarkup(
    createElement(PersonRequestInbox, {
      rows: [{ ...row, mine: false }],
      error: null,
    }),
  );
  expect(html).toContain("Aceptar");
  expect(html).toContain("Rechazar");
  expect(html).not.toContain('name="note"');
});
