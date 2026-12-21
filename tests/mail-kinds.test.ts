import { describe, expect, it } from "vitest";
import { MAIL_KINDS } from "@/lib/mail/kinds";
import { outboxMail } from "@/lib/mail/outbox";

const origin = "https://crono.example.invalid";
const to = "martin@ejemplo.org";
// 21/12/2026 19:47 UTC is 16:47 in Buenos Aires.
const now = new Date("2026-12-21T19:47:00Z");

const approved = MAIL_KINDS.account_approved;
const google = MAIL_KINDS.google_identity;

describe("account_approved", () => {
  it("is account mail", () => expect(approved.class).toBe("account"));

  it("words the mail with the approver, one team and the member role", () => {
    const r = approved.render(
      { approver: "Laura", teams: ["Sonido"], role: "member" },
      origin,
      to,
    );
    expect(r.subject).toBe("Laura aprobó tu cuenta");
    expect(r.page.preheader).toBe(
      "Laura aprobó tu cuenta. Tres cosas para empezar.",
    );
    expect(r.page.title).toBe("Laura aprobó tu cuenta");
    expect(r.page.subtitle).toBe("Ya podés entrar");
    expect(r.text).toContain("Equipo de Sonido · integrante");
    expect(r.text).toContain("PARA EMPEZAR");
    expect(r.text).toContain("1. Marcá los días que no podés.");
    expect(r.text).toContain("2. Sumá tu foto y teléfono.");
    expect(r.text).toContain("3. Agregala a la pantalla del celular.");
    expect(r.text).toContain(`Entrar a Crono US: ${origin}`);
    expect(r.text).toContain(
      "Entrá con martin@ejemplo.org, como cuando te registraste.",
    );
    expect(r.text).toContain(
      "Te llega una sola vez, cuando aprueban tu cuenta.",
    );
    expect(r.page.action).toEqual({
      kind: "button",
      label: "Entrar a Crono US",
      href: origin,
    });
  });

  it("names several teams and the responsible role", () => {
    const two = approved.render(
      { approver: "Laura", teams: ["Sonido", "Video"], role: "responsible" },
      origin,
      to,
    );
    expect(two.text).toContain("Equipos de Sonido y Video · responsable");
    const three = approved.render(
      { approver: "Laura", teams: ["A", "B", "C"], role: "member" },
      origin,
      to,
    );
    expect(three.text).toContain("Equipos de A, B y C · integrante");
  });

  it("works without approver and without teams", () => {
    const r = approved.render({ teams: [], role: "member" }, origin, to);
    expect(r.subject).toBe("Aprobaron tu cuenta");
    expect(r.page.preheader).toBe(
      "Aprobaron tu cuenta. Tres cosas para empezar.",
    );
    expect(r.text).not.toContain("integrante");
    expect(JSON.stringify(r.page.blocks)).not.toContain("integrante");
  });

  it("renders the steps and the footer in the HTML, with no prefs link", () => {
    const mail = outboxMail(
      approved,
      { approver: "Laura", teams: ["Sonido"], role: "member" },
      origin,
      "account",
      to,
    );
    expect(mail.html).toContain("Ya podés entrar");
    expect(mail.html).toContain("PARA EMPEZAR");
    expect(mail.html).toContain("Marcá los días que no podés.");
    expect(mail.html).toContain("Equipo de Sonido · integrante");
    expect(mail.html).toContain("Entrar a Crono US");
    expect(mail.html).toContain(
      "Te llega una sola vez, cuando aprueban tu cuenta.",
    );
    expect(mail.html).not.toContain("Elegir qué avisos recibir");
    expect(mail.text).not.toContain("Elegir qué avisos recibir");
  });

  it.each([
    null,
    "x",
    {},
    { teams: "Sonido", role: "member" },
    { teams: [1], role: "member" },
    { teams: [], role: "boss" },
    { teams: [], role: "member", extra: 1 },
    { approver: 3, teams: [], role: "member" },
  ])("throws on a bad payload: %j", (payload) => {
    expect(() => approved.render(payload, origin, to)).toThrow();
  });

  it("throws without a recipient", () => {
    expect(() =>
      approved.render({ teams: [], role: "member" }, origin),
    ).toThrow();
  });
});

describe("google_identity", () => {
  it("is account mail", () => expect(google.class).toBe("account"));

  it("words the connection, today", () => {
    const r = google.render(
      { action: "connected", at: "2026-12-21T19:47:00Z" },
      origin,
      to,
      now,
    );
    expect(r.subject).toBe("Se conectó Google a tu cuenta de Crono US");
    expect(r.page.kicker).toBe("Aviso de seguridad");
    expect(r.page.title).toBe("Se conectó Google a tu cuenta de Crono US");
    expect(r.page.preheader).toBe(
      "Desde ahora podés entrar con «Continuar con Google».",
    );
    expect(r.text).toContain("Tu cuenta: martin@ejemplo.org");
    expect(r.text).toContain("Se sumó: Entrar con Google");
    expect(r.text).toContain("Cuándo: Hoy, lunes 21 de diciembre, 16:47");
    expect(r.text).toContain("Si fuiste vos, no hagas nada.");
    expect(r.text).toContain(
      "¿No fuiste vos? Cambiá la contraseña ahora y avisale a un líder del equipo para que revise tu cuenta.",
    );
    expect(r.text).toContain(`Cambiar contraseña: ${origin}/cuenta`);
    expect(r.text).toContain(
      "Los avisos de seguridad llegan siempre: no se pueden apagar.",
    );
    expect(r.page.action).toEqual({
      kind: "button",
      label: "Cambiar contraseña",
      href: `${origin}/cuenta`,
    });
  });

  it("puts the weekday and the month when it is not today", () => {
    const r = google.render(
      { action: "connected", at: "2026-12-20T14:05:00Z" },
      origin,
      to,
      now,
    );
    // 20/12 11:05 in Buenos Aires.
    expect(r.text).toContain("Cuándo: Domingo 20 de diciembre, 11:05");
    expect(r.text).not.toContain("Hoy");
  });

  it("uses the Buenos Aires day, not the UTC one", () => {
    // 22/12 01:30 UTC is still 21/12 22:30 in Buenos Aires: today.
    const r = google.render(
      { action: "connected", at: "2026-12-22T01:30:00Z" },
      origin,
      to,
      new Date("2026-12-22T01:40:00Z"),
    );
    expect(r.text).toContain("Cuándo: Hoy, lunes 21 de diciembre, 22:30");
  });

  it("words the disconnection", () => {
    const r = google.render(
      { action: "disconnected", at: "2026-12-21T19:47:00Z" },
      origin,
      to,
      now,
    );
    expect(r.subject).toBe("Se desconectó Google de tu cuenta");
    expect(r.page.title).toBe("Se desconectó Google de tu cuenta");
    expect(r.page.preheader).toBe(
      "Ya no podés entrar con «Continuar con Google».",
    );
    expect(r.text).toContain("Se quitó: Entrar con Google");
    expect(r.text).not.toContain("Se sumó");
  });

  it("renders the rows in the HTML, with the security note and no prefs link", () => {
    const mail = outboxMail(
      google,
      { action: "connected", at: "2026-12-21T19:47:00Z" },
      origin,
      "account",
      to,
      now,
    );
    expect(mail.html).toContain("Aviso de seguridad");
    expect(mail.html).toContain("Tu cuenta");
    expect(mail.html).toContain("martin@ejemplo.org");
    expect(mail.html).toContain("Hoy, lunes 21 de diciembre, 16:47");
    expect(mail.html).toContain("¿No fuiste vos?");
    expect(mail.html).toContain("Cambiar contraseña");
    expect(mail.html).toContain(
      "Los avisos de seguridad llegan siempre: no se pueden apagar.",
    );
    expect(mail.html).not.toContain("Elegir qué avisos recibir");
    expect(mail.text).not.toContain("Elegir qué avisos recibir");
  });

  it.each([
    null,
    {},
    { action: "connected" },
    { action: "linked", at: "2026-12-21T19:47:00Z" },
    { action: "connected", at: "yesterday" },
    { action: "connected", at: "2026-12-21T19:47:00Z", extra: 1 },
  ])("throws on a bad payload: %j", (payload) => {
    expect(() => google.render(payload, origin, to, now)).toThrow();
  });
});
