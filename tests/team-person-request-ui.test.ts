import { createElement } from "react";
import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("@/app/(interno)/team-person-request-actions", () => ({
  cancelTeamPersonRequest: vi.fn(),
  resolveTeamPersonRequest: vi.fn(),
}));
import { PedidosDeAlta } from "../src/components/personas/pedidos-de-alta";
import { PersonRequestInbox } from "../src/components/personas/person-request-inbox";
import {
  requestStateText,
  type TeamPersonRequestRow,
} from "@/lib/team-person-requests";
import { noticeLink } from "@/lib/notifications/model";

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
  email: null,
  existing: false,
  confirmer: "Ana Ficticia",
  invitationRetry: false,
};
it("says who it is waiting for and since when", () => {
  expect(requestStateText(row)).toBe("Esperando a Ana Ficticia · hace 2 días");
  expect(requestStateText({ ...row, confirmer: null, waitingDays: 1 })).toBe(
    "Esperando a Admin · hace 1 día",
  );
  const dropped = { ...row, status: "cancelled" as const, void: true };
  expect(requestStateText(dropped)).toBe(
    "Sin efecto: ya no hacía falta confirmarlo.",
  );
  expect(requestStateText({ ...dropped, confirmer: null })).toMatch(
    /ya no tiene Responsable/,
  );
  expect(requestStateText({ ...row, confirmer: null, waitingDays: 0 })).toBe(
    "Esperando a Admin · hoy",
  );
});

it("shows a retry after confirmation only when the database offers it", () => {
  const accepted = {
    ...row,
    status: "accepted" as const,
    email: "luis@example.invalid",
    invitationRetry: true,
    mine: false,
  };
  const render = (request: TeamPersonRequestRow) =>
    renderToStaticMarkup(
      createElement(PersonRequestInbox, { rows: [request], error: null }),
    );
  expect(render(accepted)).toContain("Reintentar invitación");
  expect(render(accepted)).toContain("Ya está en el equipo.");
  expect(render(accepted)).not.toContain("Rechazar");
  expect(render({ ...accepted, invitationRetry: false })).toBe("");
  expect(render({ ...accepted, mine: true })).toBe("");
});
it("counts the pending ones and shows nothing when there is no request", () => {
  const list = (rows: TeamPersonRequestRow[]) =>
    renderToStaticMarkup(
      createElement(PedidosDeAlta, {
        rows,
        error: null,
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
  // Admin confirms where nobody leads: the notice names the team to open.
  expect(
    noticeLink("team_person_requested", null, null, { teamId: "t-1" })?.href,
  ).toBe("/mi-area/equipo?area=t-1&tab=personas");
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

it("tells who confirms that it already exists and where the invitation goes", () => {
  const html = renderToStaticMarkup(
    createElement(PersonRequestInbox, {
      rows: [
        { ...row, mine: false, existing: true, email: "luis@example.invalid" },
      ],
      error: null,
    }),
  );
  expect(html).toContain("Ya está en el directorio.");
  expect(html).toContain("Al aceptar, se invita a luis@example.invalid.");
});
