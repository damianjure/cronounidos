import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  groupHistory,
  historyRows,
  offerStatusLabel,
} from "@/lib/invitation-history";
import { InvitationHistory } from "@/components/invitation-history";

const row = (extra: Record<string, unknown> = {}) => ({
  request_id: "00000000-0000-4000-8000-000000000001",
  offer_id: "00000000-0000-4000-8000-000000000010",
  person: "Luz Gómez",
  invited_by: "Ana Pérez",
  created_by: "00000000-0000-4000-8000-000000000099",
  request_status: "approved",
  special_role: null,
  team: "Sonido",
  level: "collaborator",
  offer_status: "pending",
  invited_at: "2026-11-01T10:00:00+00:00",
  activated_at: "2026-11-02T10:00:00+00:00",
  responded_at: null,
  expires_at: "2026-12-01T10:00:00+00:00",
  ...extra,
});

describe("invitation history", () => {
  it("names each state the way the acta does", () => {
    expect(offerStatusLabel("rejected")).toBe("No aceptada");
    expect(offerStatusLabel("cancelled")).toBe("Cancelada");
    expect(offerStatusLabel("pending")).toBe("Pendiente");
    expect(offerStatusLabel("accepted")).toBe("Aceptada");
    expect(offerStatusLabel("expired")).toBe("Vencida");
  });
  it("groups the teams of one invitation under the person", () => {
    const rows = historyRows.parse([
      row(),
      row({
        offer_id: "00000000-0000-4000-8000-000000000011",
        team: "Música",
        offer_status: "accepted",
        responded_at: "2026-11-03T10:00:00+00:00",
      }),
      row({
        request_id: "00000000-0000-4000-8000-000000000002",
        offer_id: null,
        person: "Beto Ruiz",
        team: null,
        level: null,
        offer_status: null,
        special_role: "admin",
      }),
    ]);
    const groups = groupHistory(rows);
    expect(groups).toHaveLength(2);
    expect(groups[0].access.map((a) => [a.team, a.status])).toEqual([
      ["Sonido", "Pendiente"],
      ["Música", "Aceptada"],
    ]);
    expect(groups[1].direct).toBe("Administración");
  });
  it("renders who invited, the access and when it was activated, with no delivery promise", () => {
    const html = renderToStaticMarkup(
      InvitationHistory({ rows: historyRows.parse([row()]) }),
    );
    expect(html).toContain("Luz Gómez");
    expect(html).toContain("Ana Pérez");
    expect(html).toContain("Sonido");
    expect(html).toContain("Integrante");
    expect(html).toContain("Pendiente");
    expect(html).not.toMatch(/entreg|llegó/i);
  });
  it("says so when there is nothing yet", () => {
    expect(renderToStaticMarkup(InvitationHistory({ rows: [] }))).toContain(
      "Todavía no hay invitaciones",
    );
  });
});
