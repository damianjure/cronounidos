import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { assignmentNoticeList, noticeText } from "@/lib/notifications/model";

const m = vi.hoisted(() => ({
  calls: [] as { name: string; args: Record<string, unknown> }[],
  error: false,
  status: "accepted" as string | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    client: {
      from: () => {
        const chain = {
          select: () => chain,
          eq: () => chain,
          maybeSingle: async () => ({
            data: m.status === null ? null : { status: m.status },
            error: null,
          }),
        };
        return chain;
      },
      rpc: async (name: string, args: Record<string, unknown>) => {
        m.calls.push({ name, args });
        return { data: null, error: m.error ? { message: "x" } : null };
      },
    },
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
import { respondResponsible } from "@/app/(interno)/responsible-proposal-actions";
import { ResponsibleProposals } from "@/components/responsible-proposals";

const proposal = "00000000-0000-4000-8000-000000000009";
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const notice = (kind: string, extra: Record<string, string> = {}) =>
  assignmentNoticeList.parse([
    {
      id: "00000000-0000-4000-8000-000000000001",
      kind,
      assignment_id: null,
      meeting_id: null,
      payload_json: { title: "Título de base", date: "2026-11-13", ...extra },
      created_at: "2026-11-13T12:00:00Z",
      read_at: null,
    },
  ])[0];

beforeEach(() => {
  m.calls.length = 0;
  m.error = false;
  m.status = "accepted";
});

describe("propuesta de Responsable (E17 T3)", () => {
  it("explica que hay que aceptar antes de que el equipo sea autónomo", () => {
    const html = renderToStaticMarkup(
      ResponsibleProposals({
        proposals: [{ id: proposal, team: "Jóvenes", proposedBy: "Ana Pérez" }],
      }),
    );
    expect(html).toContain("Jóvenes");
    expect(html).toContain("Ana Pérez");
    expect(html).toMatch(/hasta que aceptes/i);
    expect(html).toContain("Aceptar");
    expect(html).toContain("Rechazar");
    expect(ResponsibleProposals({ proposals: [] })).toBeNull();
  });

  it("acepta y rechaza por la función de la base, sin regla propia", async () => {
    await expect(
      respondResponsible(form({ proposal, accept: "si" })),
    ).rejects.toThrow("REDIRECT /inicio?responsable=aceptada");
    await expect(
      respondResponsible(form({ proposal, accept: "no" })),
    ).rejects.toThrow("REDIRECT /inicio?responsable=rechazada");
    expect(m.calls.map((c) => [c.name, c.args.p_accept])).toEqual([
      ["respond_team_responsible", true],
      ["respond_team_responsible", false],
    ]);
  });

  it("un error de la base vuelve a Inicio sin decir que se aceptó", async () => {
    m.error = true;
    await expect(
      respondResponsible(form({ proposal, accept: "si" })),
    ).rejects.toThrow("REDIRECT /inicio?responsable=error");
  });

  it("si la base canceló la propuesta sin error, no dice que ya sos Responsable", async () => {
    m.status = "cancelled";
    await expect(
      respondResponsible(form({ proposal, accept: "si" })),
    ).rejects.toThrow("REDIRECT /inicio?responsable=sin-efecto");
    m.status = null;
    await expect(
      respondResponsible(form({ proposal, accept: "si" })),
    ).rejects.toThrow("REDIRECT /inicio?responsable=sin-confirmar");
  });

  it("respondida desde la Bandeja, vuelve a la Bandeja", async () => {
    await expect(
      respondResponsible(form({ proposal, accept: "no", volver: "avisos" })),
    ).rejects.toThrow("REDIRECT /bandeja?tab=responder&responsable=rechazada");
  });

  it("una propuesta con datos mal formados no llama a la base", async () => {
    await expect(
      respondResponsible(form({ proposal: "x", accept: "si" })),
    ).rejects.toThrow("REDIRECT /inicio");
    expect(m.calls).toHaveLength(0);
  });

  it("los avisos nuevos se leen con su título y el detalle", () => {
    const kinds = [
      "responsible_proposed",
      "responsible_accepted",
      "responsible_declined",
      "team_manager_changed",
      "faculties_summary",
      "program_teams_managed",
      "member_removed",
      "replacement_needed",
      "suspension_review",
      "team_lead_suspended",
      "account_review_requested",
      "team_person_requested",
      "team_person_accepted",
      "team_person_rejected",
      "team_person_expired",
      "team_person_void",
    ];
    for (const k of kinds)
      expect(noticeText(notice(k, { message: "Detalle" }))).toEqual({
        title: "Título de base",
        detail: "Detalle",
      });
  });
});

describe("R-12: respuesta a la propuesta de Responsable", () => {
  it("aceptar confirma y lleva al resumen de facultades", async () => {
    const { responsibleResultMessage } =
      await import("@/lib/invitation-offers");
    const done = responsibleResultMessage("aceptada")!;
    expect(done.ok).toBe(true);
    expect(done.text).toContain("ahora sos Responsable");
    expect(done.links.map((l) => l.href)).toEqual([
      "/bandeja?tab=leer",
      "/mi-area/equipo",
    ]);
    expect(responsibleResultMessage("rechazada")!.text).toContain("Rechazaste");
    expect(responsibleResultMessage("error")!.ok).toBe(false);
    expect(responsibleResultMessage(undefined)).toBeNull();
    expect(responsibleResultMessage("otra")).toBeNull();
  });
});
