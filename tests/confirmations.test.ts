import { describe, it, expect } from "vitest";
import {
  confirmationRequest,
  confirmationSnapshot,
  expectedRows,
  groupByPerson,
  needsResponse,
  personStatus,
  summarize,
  type ConfirmationRow,
} from "@/lib/confirmations/model";
import { shortDateLabel } from "@/lib/date-label";
const personId = "10000000-0000-4000-8000-000000000101";
const meetingId = "10000000-0000-4000-8000-000000000001";
const row: ConfirmationRow = {
  id: crypto.randomUUID(),
  personId,
  personName: "Persona ficticia",
  teamName: "Equipo",
  roleName: null,
  activity: "Actividad",
  status: "pending",
  respondedAt: null,
  history: [],
};
describe("contrato de confirmaciones", () => {
  it("conserva el motivo de cada rechazo del historial al validar el snapshot", () => {
    const parsed = confirmationSnapshot.parse({
      meetingId,
      title: "Reunión",
      date: "2026-11-01",
      assignments: [
        {
          ...row,
          history: [
            {
              event: "changed",
              at: "2026-10-27T10:00:00Z",
              status: "unavailable",
              previousStatus: "pending",
              reason: "Viajo ese día",
            },
            {
              event: "changed",
              at: "2026-10-27T11:00:00Z",
              status: "confirmed",
              previousStatus: "unavailable",
            },
          ],
        },
      ],
    });
    expect(parsed.assignments[0].history.map((e) => e.reason)).toEqual([
      "Viajo ese día",
      undefined,
    ]);
  });
  it("proyecta solo la precondición para responder sin enviar notas ni historial", () => {
    expect(expectedRows([row])).toEqual([
      { id: row.id, status: "pending", respondedAt: null },
    ]);
  });
  it("agrupa roles por identidad, no por nombre", () => {
    const second = { ...row, id: crypto.randomUUID() };
    const other = {
      ...row,
      id: crypto.randomUUID(),
      personId: crypto.randomUUID(),
    };
    const groups = groupByPerson([row, second, other]);
    expect(groups).toHaveLength(2);
    expect(groups[0].rows).toHaveLength(2);
  });
  it("acepta solo estados conocidos, UUIDs, timestamp explícito y hasta cien filas únicas", () => {
    const request = {
      meetingId,
      personId,
      status: "confirmed",
      expected: expectedRows([row]),
    };
    expect(confirmationRequest.safeParse(request).success).toBe(true);
    for (const invalid of [
      { ...request, status: "admin" },
      { ...request, expected: [] },
      { ...request, expected: [{ id: row.id, status: "pending" }] },
      { ...request, expected: [...request.expected, ...request.expected] },
      {
        ...request,
        expected: [{ ...request.expected[0], respondedAt: "no-es-fecha" }],
      },
    ])
      expect(confirmationRequest.safeParse(invalid).success).toBe(false);
  });
  it("rechazar exige un motivo de 3 a 300 caracteres; confirmar no lo pide", () => {
    const base = { meetingId, personId, expected: expectedRows([row]) };
    expect(
      confirmationRequest.safeParse({ ...base, status: "confirmed" }).success,
    ).toBe(true);
    expect(
      confirmationRequest.safeParse({ ...base, status: "unavailable" }).success,
    ).toBe(false);
    expect(
      confirmationRequest.safeParse({
        ...base,
        status: "unavailable",
        reason: "  ab ",
      }).success,
    ).toBe(false);
    expect(
      confirmationRequest.safeParse({
        ...base,
        status: "unavailable",
        reason: "x".repeat(301),
      }).success,
    ).toBe(false);
    const ok = confirmationRequest.safeParse({
      ...base,
      status: "unavailable",
      reason: "  Viajo ese día ",
    });
    expect(ok.success && ok.data.reason).toBe("Viajo ese día");
  });
});
describe("resumen de confirmaciones", () => {
  const at = (
    status: ConfirmationRow["status"],
    over: Partial<ConfirmationRow> = {},
  ) => ({ ...row, id: crypto.randomUUID(), status, ...over });
  it("cuenta confirmados, pendientes y quienes no pueden", () => {
    expect(
      summarize([
        at("confirmed"),
        at("pending"),
        at("pending"),
        at("unavailable"),
      ]),
    ).toEqual({ total: 4, confirmed: 1, pending: 2, unavailable: 1 });
    expect(summarize([])).toEqual({
      total: 0,
      confirmed: 0,
      pending: 0,
      unavailable: 0,
    });
  });
  it("el estado de una persona es pendiente si le falta algo, luego no disponible, luego confirmado", () => {
    expect(personStatus([at("confirmed"), at("pending")])).toBe("pending");
    expect(personStatus([at("confirmed"), at("unavailable")])).toBe(
      "unavailable",
    );
    expect(personStatus([at("unavailable"), at("pending")])).toBe("pending");
    expect(personStatus([at("confirmed")])).toBe("confirmed");
  });
  it("«Pendientes» deja a quien tiene algo sin confirmar, incluido quien dijo que no puede", () => {
    expect(needsResponse([at("confirmed")])).toBe(false);
    expect(needsResponse([at("confirmed"), at("unavailable")])).toBe(true);
    expect(needsResponse([at("pending")])).toBe(true);
  });
  it("la pestaña muestra día y mes cortos", () => {
    expect(shortDateLabel("2026-10-25")).toBe("25 oct");
    expect(shortDateLabel("no-es-fecha")).toBe("no-es-fecha");
  });
});
