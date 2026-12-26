import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { assignmentNoticeList, noticeText } from "@/lib/notifications/model";
import {
  type InvitationOffer,
  levelLabel,
  offerAnswerMessage,
  offerList,
  offerResultMessage,
} from "@/lib/invitation-offers";

vi.mock("server-only", () => ({}));
vi.mock("@/app/(interno)/invitation-offer-actions", () => ({
  respondOffer: async () => undefined,
}));
import { InvitationOffers } from "@/components/invitation-offers";

const offer = (extra: Partial<InvitationOffer> = {}): InvitationOffer => ({
  id: "00000000-0000-4000-8000-000000000001",
  team_id: "00000000-0000-4000-8000-000000000002",
  team: "Sonido",
  level: "collaborator" as const,
  expires_at: "2099-12-01T12:00:00+00:00",
  invited_by: "Ana Pérez",
  ...extra,
});
const notice = (kind: string, extra: Record<string, string> = {}) =>
  assignmentNoticeList.parse([
    {
      id: "00000000-0000-4000-8000-000000000001",
      kind,
      assignment_id: null,
      meeting_id: null,
      payload_json: {
        title: "Invitación a Sonido",
        date: "2099-10-25",
        team: "Sonido",
        person: "Ana Pérez",
        ...extra,
      },
      created_at: "2099-10-20T12:00:00+00:00",
      read_at: null,
    },
  ])[0];

describe("invitation offers", () => {
  it("names the level in the team's words", () => {
    expect(levelLabel("collaborator")).toBe("Integrante");
    expect(levelLabel("responsible")).toBe("Responsable");
  });
  it("reads the offers the database lists and drops malformed rows", () => {
    expect(offerList.safeParse([offer()]).success).toBe(true);
    expect(offerList.safeParse([{ ...offer(), level: "admin" }]).success).toBe(
      false,
    );
  });
  it("explains why an answer did not apply", () => {
    expect(offerAnswerMessage("expired")).toMatch(/venció/);
    expect(offerAnswerMessage("cancelled")).toMatch(/canceló/);
    expect(offerAnswerMessage("unverified")).toMatch(/correo/);
    expect(offerAnswerMessage(undefined)).toMatch(/No pudimos/);
  });
  it("shows ONE notification with each team answered apart, and no reason field", () => {
    const html = renderToStaticMarkup(
      InvitationOffers({
        offers: [
          offer(),
          offer({
            id: "00000000-0000-4000-8000-000000000003",
            team: "Música",
            level: "responsible",
          }),
        ],
        accepted: 0,
      }),
    );
    expect(html.match(/<section/g)).toHaveLength(1);
    expect(html).toContain("Sonido");
    expect(html).toContain("Música");
    expect(html.match(/>Aceptar</g)).toHaveLength(2);
    expect(html.match(/>Rechazar</g)).toHaveLength(2);
    expect(html).not.toMatch(/<textarea|motivo/i);
    expect(html).toContain("Ana Pérez");
    expect(html).toContain("Todavía no aceptaste ningún equipo");
  });
  it("is one request card per team: who invited, the team in the title, the level and the expiry, and only the first with the main button", () => {
    const html = renderToStaticMarkup(
      InvitationOffers({
        offers: [
          offer(),
          offer({
            id: "00000000-0000-4000-8000-000000000003",
            team: "Música",
          }),
        ],
        accepted: 1,
      }),
    );
    expect(html).toContain("Tenés 2 invitaciones");
    expect(html).toContain("Ana Pérez te invitó a Sonido");
    expect(html).toContain("Ana Pérez te invitó a Música");
    expect(html).toContain("Como Integrante · vence 01/12");
    expect(html.match(/button-primary/g)).toHaveLength(1);
    expect(html).toContain("Podés dejarlas para después.");
    expect(html).not.toContain("Todavía no aceptaste");
    expect(
      renderToStaticMarkup(
        InvitationOffers({
          offers: [offer({ invited_by: null })],
          accepted: 0,
        }),
      ),
    ).toContain("Te invitaron a Sonido");
  });
  it("renders nothing without offers", () => {
    expect(
      renderToStaticMarkup(InvitationOffers({ offers: [], accepted: 0 })),
    ).toBe("");
  });
});

describe("invitation notices", () => {
  it("tell who invited about the answer", () => {
    expect(noticeText(notice("invitation_accepted"))).toMatchObject({
      title: "Ana Pérez aceptó la invitación a Sonido",
    });
    expect(noticeText(notice("invitation_rejected"))).toMatchObject({
      title: "Ana Pérez no aceptó la invitación a Sonido",
    });
  });
  it("tell who invited that their duplicate offer was closed, and how the person answered", () => {
    expect(
      noticeText(notice("invitation_superseded", { outcome: "closed" })),
    ).toEqual({
      title: "Se cerró tu invitación repetida a Sonido",
      detail: "Ana Pérez ya respondió otra igual.",
    });
    expect(
      noticeText(notice("invitation_superseded", { outcome: "rejected" })),
    ).toMatchObject({ detail: "Ana Pérez no aceptó otra igual." });
  });
  it("tell the person that a team was cancelled, without email", () => {
    expect(noticeText(notice("invitation_cancelled"))).toMatchObject({
      title: "Se canceló tu invitación a Sonido",
    });
  });
  it("tell the person that a level was lowered or a team left", () => {
    expect(noticeText(notice("access_reduced"))).toMatchObject({
      title: "Cambió tu acceso a Sonido",
    });
  });
  it("tell who invited that the account was activated", () => {
    expect(noticeText(notice("invitation_activated"))).toMatchObject({
      title: "Ana Pérez completó su cuenta",
    });
  });
});

describe("offerResultMessage (aviso en Inicio tras responder)", () => {
  it("dice lo que se hizo al aceptar o rechazar", () => {
    expect(offerResultMessage("aceptada")).toBe("Aceptaste la invitación.");
    expect(offerResultMessage("rechazada")).toBe("Rechazaste la invitación.");
  });
  it("explica los motivos de rechazo y no muestra nada sin parámetro", () => {
    expect(offerResultMessage("cancelled")).toMatch(/se canceló/);
    expect(offerResultMessage("expired")).toMatch(/venció/);
    expect(offerResultMessage("error")).toMatch(/No pudimos/);
    expect(offerResultMessage(undefined)).toBeNull();
    expect(offerResultMessage("")).toBeNull();
  });
});

import { rehearsalResultMessage } from "../src/lib/invitation-offers";
it("el resultado de responder un ensayo se dice, también el error (CONF-2)", () => {
  expect(rehearsalResultMessage("aceptado")).toMatchObject({ ok: true });
  expect(rehearsalResultMessage("rechazado")).toMatchObject({ ok: true });
  expect(rehearsalResultMessage("error")?.ok).toBe(false);
  // The day changed while they were answering: nothing was saved, look again.
  expect(rehearsalResultMessage("fecha")).toEqual({
    ok: false,
    text: "El ensayo cambió de fecha mientras respondías. Mirá la fecha nueva y respondé de nuevo.",
  });
  expect(rehearsalResultMessage("otro")).toBeNull();
  expect(rehearsalResultMessage(undefined)).toBeNull();
});

import { responsibleResultMessage } from "../src/lib/invitation-offers";
it("aceptar con el equipo lleno dice por qué (tope de 4 Responsables)", () => {
  const result = responsibleResultMessage("limite");
  expect(result?.ok).toBe(false);
  expect(result?.text).toMatch(/4 Responsables/);
});
