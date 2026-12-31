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
      "¿No fuiste vos? Cambiá la contraseña ahora y avisá a Admin para que revise tu cuenta.",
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

const reminder = MAIL_KINDS.meeting_reminder;
const noAnswer = MAIL_KINDS.assignment_no_answer;
const meetingId = "97000000-0000-4000-8000-000000000700";
const eve = new Date("2026-12-26T20:00:00Z"); // 26/12 17:00 in Buenos Aires

describe("meeting_reminder", () => {
  const payload = {
    meetingId,
    title: "Reunión general",
    date: "2026-12-27",
    time: "10:00",
    place: ["Sonido · Consola"],
    with: ["Ana", "Diego"],
    missing: ["Cargar las letras", "Afinar la guitarra"],
    hour: 9,
    planner: "Laura",
  };

  it("is a notice, so it can be muted", () =>
    expect(reminder.class).toBe("notice"));

  it("words the day before with the date, the place, the company and what is missing", () => {
    const r = reminder.render(payload, origin, to, eve);
    expect(r.subject).toBe(
      "Mañana te toca: Reunión general, domingo 27 de diciembre",
    );
    expect(r.page.title).toBe("Mañana te toca");
    expect(r.page.subtitle).toBe("Domingo 27 de diciembre");
    expect(r.page.preheader).toBe("Te faltan 2 cosas antes del domingo.");
    expect(r.text).toContain("Reunión general · 10:00");
    expect(r.text).toContain("Tu puesto: Sonido · Consola");
    expect(r.text).toContain("Con vos: Ana y Diego");
    expect(r.text).toContain("TE FALTA ANTES DEL DOMINGO");
    expect(r.text).toContain("1. Cargar las letras");
    expect(r.text).toContain("2. Afinar la guitarra");
    expect(r.text).toContain(
      `Ver el programa: ${origin}/cronograma/${meetingId}/ver`,
    );
    expect(r.text).toContain(
      "¿Surgió algo y no vas a poder? Avisá acá y le llega a Laura al instante.",
    );
    expect(r.text).toContain("Recordatorio del día anterior, a las 09:00.");
    expect(r.page.action).toEqual({
      kind: "button",
      label: "Ver el programa",
      href: `${origin}/cronograma/${meetingId}/ver`,
    });
  });

  it("names the one thing that is missing in the preheader", () => {
    const r = reminder.render(
      { ...payload, missing: ["Cargar las letras."] },
      origin,
      to,
      eve,
    );
    expect(r.page.preheader).toBe("Te falta una cosa: cargar las letras.");
  });

  it("leaves out the blocks it has nothing for", () => {
    const r = reminder.render(
      { meetingId, title: "Reunión general", date: "2026-12-27", hour: 17 },
      origin,
      to,
      eve,
    );
    expect(r.text).not.toContain("TE FALTA");
    expect(r.text).not.toContain("Tu puesto");
    expect(r.text).not.toContain("Con vos");
    expect(r.text).toContain("a quien arma la reunión al instante");
    expect(r.page.secondary).toBeUndefined();
    expect(r.page.preheader).toBe("Reunión general, domingo 27 de diciembre.");
  });

  it("says «Hoy» on the day and keeps the date for later", () => {
    const today = reminder.render(
      payload,
      origin,
      to,
      new Date("2026-12-27T13:00:00Z"),
    );
    expect(today.page.title).toBe("Hoy te toca");
    const later = reminder.render(
      payload,
      origin,
      to,
      new Date("2026-12-20T13:00:00Z"),
    );
    expect(later.page.title).toBe("Se acerca tu turno");
    expect(later.page.subtitle).toBe("Domingo 27 de diciembre");
  });

  it("renders the HTML with the date, the task and both footer links", () => {
    const mail = outboxMail(reminder, payload, origin, "notice", to, eve);
    expect(mail.html).toContain("Mañana te toca");
    expect(mail.html).toContain("Domingo 27 de diciembre");
    expect(mail.html).toContain("TE FALTA ANTES DEL DOMINGO");
    expect(mail.html).toContain("Cargar las letras");
    expect(mail.html).toContain("Ver el programa");
    expect(mail.html).toContain("Ver mis tareas");
    expect(mail.html).toContain("Recordatorio del día anterior, a las 09:00.");
    expect(mail.html).toContain("Cambiar el horario del aviso");
    expect(mail.html).toContain(`${origin}/cuenta?abrir=notificaciones`);
    expect(mail.html).toContain("Elegir qué avisos recibir");
    expect(mail.text).toContain("Elegir qué avisos recibir");
  });

  it.each([
    null,
    {},
    { meetingId, title: "X", date: "27/12/2026", hour: 9 },
    { meetingId, title: "X", date: "2026-12-27", hour: 25 },
    { meetingId, title: "X", date: "2026-12-27", hour: 9, extra: 1 },
    { meetingId, title: "X", date: "2026-12-27", hour: 9, missing: [1] },
  ])("throws on a bad payload: %j", (bad) => {
    expect(() => reminder.render(bad, origin, to, eve)).toThrow();
  });
});

describe("assignment_no_answer", () => {
  const payload = {
    meetingId,
    title: "Reunión general",
    date: "2026-12-27",
    time: "10:00",
    place: "Sonido · Consola",
    planner: "Laura",
    days: 3,
  };

  it("is a notice, so it can be muted", () =>
    expect(noAnswer.class).toBe("notice"));

  it("asks again, once, with both answers", () => {
    const r = noAnswer.render(payload, origin);
    expect(r.subject).toBe("¿Podés?: Reunión general, domingo 27 de diciembre");
    expect(r.page.title).toBe("¿Podés?");
    expect(r.page.subtitle).toBe("Domingo 27 de diciembre");
    expect(r.page.preheader).toBe(
      "Te asignaron hace 3 días en Sonido · Consola.",
    );
    expect(r.text).toContain("Laura espera tu respuesta desde hace 3 días");
    expect(r.text).toContain("Tu puesto: Sonido · Consola");
    expect(r.text).toContain("Reunión: Reunión general");
    expect(r.text).toContain("Empieza: 10:00");
    const answer = `${origin}/bandeja?tab=responder&meeting=${meetingId}`;
    expect(r.text).toContain(`Sí, puedo: ${answer}`);
    expect(r.text).toContain(`No puedo: ${answer}`);
    expect(r.text).toContain(
      "Es el único recordatorio: no te vamos a insistir de nuevo.",
    );
    expect(r.text).toContain(
      "Llega una sola vez, 3 días después de asignarte, si no respondiste.",
    );
    expect(r.page.action).toEqual({
      kind: "button",
      label: "Sí, puedo",
      href: answer,
    });
    expect(r.page.secondary).toEqual({ label: "No puedo", href: answer });
  });

  it("works without the planner, the place and the time", () => {
    const r = noAnswer.render(
      { meetingId, title: "Reunión general", date: "2026-12-27", days: 5 },
      origin,
    );
    expect(r.text).toContain("Esperan tu respuesta desde hace 5 días");
    expect(r.text).toContain("Reunión: Reunión general");
    expect(r.text).not.toContain("Tu puesto");
    expect(r.page.preheader).toBe(
      "Te asignaron hace 5 días en Reunión general.",
    );
  });

  it("renders both buttons and the prefs link in the HTML", () => {
    const mail = outboxMail(noAnswer, payload, origin, "notice", to);
    expect(mail.html).toContain("Reunión general");
    expect(mail.html).toContain("Sí, puedo");
    expect(mail.html).toContain("No puedo");
    expect(mail.html).toContain("Domingo 27 de diciembre");
    expect(mail.html).toContain("Es el único recordatorio");
    expect(mail.html).toContain("Elegir qué avisos recibir");
  });

  it.each([
    null,
    {},
    { meetingId, title: "X", date: "2026-12-27" },
    { meetingId, title: "X", date: "2026-12-27", days: 0 },
    { meetingId, title: "X", date: "2026-12-27", days: 3, extra: 1 },
  ])("throws on a bad payload: %j", (bad) => {
    expect(() => noAnswer.render(bad, origin)).toThrow();
  });
});

const expiring = MAIL_KINDS.invitation_expiring;
const expired = MAIL_KINDS.invitation_expired;

describe("invitation_expiring", () => {
  const payload = {
    person: "Martín",
    inviter: "Laura Méndez",
    teams: ["Sonido"],
    expires: "2026-12-24",
    days: 27,
  };

  it("is account mail: it cannot be muted", () =>
    expect(expiring.class).toBe("account"));

  it("words the approved draft, with the month in every date", () => {
    const r = expiring.render(payload, origin, to, now);
    expect(r.page.preheader).toBe(
      "Laura te invitó hace 27 días. Aceptala con este mismo correo.",
    );
    expect(r.page.kicker).toBe("Tu invitación a Sonido");
    expect(r.page.title).toBe("Vence en 3 días");
    expect(r.page.subtitle).toBe("Hasta el jueves 24 de diciembre");
    expect(r.text).toContain(
      "Hola, Martín. Laura Méndez te invitó y todavía no entraste. Después del jueves el enlace deja de andar.",
    );
    expect(r.text).toContain(
      `Entrá con ${to}: con una contraseña nueva o con «Continuar con Google».`,
    );
    expect(r.text).toContain(
      "¿No vas a sumarte? Avisale a Laura y no te llegan más correos.",
    );
    expect(r.text).toContain(`Aceptar invitación: ${origin}/registro`);
    expect(r.text).toContain(
      "Un solo recordatorio por invitación, 3 días antes de que venza.",
    );
    expect(r.page.action).toEqual({
      kind: "button",
      label: "Aceptar invitación",
      href: `${origin}/registro`,
    });
  });

  it("says «mañana» and «hoy» as the day comes", () => {
    expect(
      expiring.render(payload, origin, to, new Date("2026-12-23T15:00:00Z"))
        .page.title,
    ).toBe("Vence mañana");
    expect(
      expiring.render(payload, origin, to, new Date("2026-12-24T15:00:00Z"))
        .page.title,
    ).toBe("Vence hoy");
  });

  it("works without the inviter, the person and the team, and never needs an address but the recipient's", () => {
    const r = expiring.render(
      { expires: "2026-12-24", days: 27 },
      origin,
      to,
      now,
    );
    expect(r.page.kicker).toBe("Tu invitación");
    expect(r.page.preheader).toBe(
      "Te invitaron hace 27 días. Aceptala con este mismo correo.",
    );
    expect(r.text).toContain("Hola. Te invitaron y todavía no entraste.");
    expect(r.text).toContain("Avisale a quien te invitó");
    expect(() => expiring.render(payload, origin, undefined, now)).toThrow();
  });

  it("is account mail in the HTML: no «Elegir qué avisos recibir», and no inviter address", () => {
    const mail = outboxMail(expiring, payload, origin, "account", to, now);
    expect(mail.html).toContain("Aceptar invitación");
    expect(mail.html).toContain("Hasta el jueves 24 de diciembre");
    expect(mail.html).not.toContain("Elegir qué avisos recibir");
    expect(mail.text).not.toContain("Elegir qué avisos recibir");
  });

  it.each([
    null,
    {},
    { expires: "2026-12-24" },
    { expires: "24 de diciembre", days: 27 },
    { expires: "2026-12-24", days: -1 },
    { expires: "2026-12-24", days: 27, email: "laura@ejemplo.org" },
  ])("throws on a bad payload: %j", (bad) => {
    expect(() => expiring.render(bad, origin, to, now)).toThrow();
  });
});

describe("invitation_expired", () => {
  const payload = { person: "Martín", teams: ["Sonido"], days: 30 };

  it("is a notice, so the inviter can mute it", () =>
    expect(expired.class).toBe("notice"));

  it("words the approved draft", () => {
    const r = expired.render(payload, origin);
    expect(r.subject).toBe("Venció la invitación de Martín");
    expect(r.page.kicker).toBe("Invitaciones de Sonido");
    expect(r.page.title).toBe("Venció la invitación de Martín");
    expect(r.text).toContain(
      "Pasaron 30 días y no entró. Podés reenviarla o quitarla de la lista.",
    );
    expect(r.page.action).toEqual({
      kind: "link",
      label: "Ver invitaciones de Sonido",
      href: `${origin}/mi-area/equipo`,
    });
  });

  it("works without a team: it points to the people list", () => {
    const r = expired.render({ days: 30 }, origin);
    expect(r.page.title).toBe("Venció una invitación");
    expect(r.page.action).toEqual({
      kind: "link",
      label: "Ver invitaciones",
      href: `${origin}/personas`,
    });
  });

  it("offers «Elegir qué avisos recibir» in the HTML", () => {
    const mail = outboxMail(expired, payload, origin, "notice", to);
    expect(mail.html).toContain("Ver invitaciones de Sonido");
    expect(mail.html).toContain("Elegir qué avisos recibir");
  });

  it.each([null, {}, { days: 0 }, { days: 30, extra: 1 }])(
    "throws on a bad payload: %j",
    (bad) => {
      expect(() => expired.render(bad, origin)).toThrow();
    },
  );
});

const request = MAIL_KINDS.request;
const teamId = "97000000-0000-4000-8000-000000000401";

describe("request", () => {
  it("is a notice, so it can be muted", () =>
    expect(request.class).toBe("notice"));

  it("«Te proponen de responsable» names who asks and answers in the Bandeja", () => {
    const r = request.render(
      { type: "responsible", person: "Laura Méndez", team: "Sonido" },
      origin,
    );
    expect(r.subject).toBe("Laura Méndez te propone de responsable");
    expect(r.page.title).toBe("Laura Méndez te propone de responsable");
    expect(r.page.subtitle).toBe("Responsable de Sonido");
    const answer = `${origin}/bandeja?tab=responder`;
    expect(r.text).toContain(`Aceptar: ${answer}`);
    expect(r.text).toContain(`No por ahora: ${answer}`);
    expect(r.text).toContain("Laura ve tu respuesta.");
    expect(r.text).toContain(
      "Te llega porque Laura Méndez te eligió como responsable de Sonido.",
    );
    expect(r.page.action).toEqual({
      kind: "button",
      label: "Aceptar",
      href: answer,
    });
    expect(r.page.secondary).toEqual({ label: "No por ahora", href: answer });
  });

  it("works without the name of who proposes", () => {
    const r = request.render({ type: "responsible", team: "Sonido" }, origin);
    expect(r.subject).toBe("Te proponen de responsable");
    expect(r.text).toContain(
      "Te llega porque te eligieron como responsable de Sonido.",
    );
    expect(r.text).not.toContain("undefined");
  });

  it("«Te ofrecen una tarea» says the task, the team and the date with its month", () => {
    const r = request.render(
      {
        type: "task",
        person: "Marta Demo",
        activity: "Sonido de sala",
        team: "Música",
        meetingId,
        teamId,
        title: "Reunión general",
        date: "2026-12-27",
      },
      origin,
    );
    expect(r.subject).toBe(
      "Marta Demo te ofrece una tarea: Sonido de sala, domingo 27 de diciembre",
    );
    expect(r.page.subtitle).toBe("Domingo 27 de diciembre");
    expect(r.text).toContain("Tarea: Sonido de sala");
    expect(r.text).toContain("Equipo: Música");
    expect(r.text).toContain("Reunión: Reunión general");
    const answer = `${origin}/mi-area?area=${teamId}&meeting=${meetingId}`;
    expect(r.page.action).toEqual({
      kind: "button",
      label: "La tomo",
      href: answer,
    });
    expect(r.page.secondary).toEqual({ label: "No puedo", href: answer });
    expect(r.text).toContain("Marta ve tu respuesta.");
    expect(r.text).toContain(
      "Te llega porque Marta Demo te eligió para esta tarea.",
    );
  });

  it("the task mail works without the person and the team link", () => {
    const r = request.render(
      {
        type: "task",
        activity: "Sonido de sala",
        team: "Música",
        meetingId,
        title: "Reunión general",
        date: "2026-12-27",
      },
      origin,
    );
    expect(r.subject).toBe(
      "Te ofrecen una tarea: Sonido de sala, domingo 27 de diciembre",
    );
    expect(r.page.action).toMatchObject({
      href: `${origin}/mi-area?meeting=${meetingId}`,
    });
  });

  it("«Pidieron revisar una cuenta» opens Personas for whoever approves", () => {
    const r = request.render({ type: "account", person: "Ana Demo" }, origin);
    expect(r.subject).toBe("Ana Demo pidió que revisen su cuenta");
    expect(r.text).toContain(
      "Su cuenta está suspendida. Si corresponde, reactivala desde Personas.",
    );
    expect(r.page.action).toEqual({
      kind: "button",
      label: "Revisar",
      href: `${origin}/personas?view=personas`,
    });
    expect(r.page.secondary).toBeUndefined();
    expect(r.text).toContain("Te llega porque podés aprobar cuentas");
    expect(request.render({ type: "account" }, origin).subject).toBe(
      "Pidieron revisar una cuenta",
    );
  });

  it("«Pidieron revisar una cuenta» says it was not approved and when, and opens that account", () => {
    const userId = "98000000-0000-4000-8000-000000000071";
    const r = request.render(
      {
        type: "account",
        person: "Ana Ríos",
        userId,
        rejectedOn: "2026-12-29",
      },
      origin,
    );
    expect(r.subject).toBe("Ana Ríos pidió que revisen su cuenta");
    expect(r.page.subtitle).toBe("No aprobada el martes 29 de diciembre");
    expect(r.text).toContain(
      "Su cuenta no fue aprobada. Si corresponde, aprobala desde su ficha.",
    );
    expect(r.text).not.toMatch(/suspendida/);
    expect(r.page.action).toMatchObject({
      href: `${origin}/personas/${userId}?cuenta=1`,
    });
    // Suspended for real: same words as before, straight to the account.
    const s = request.render(
      { type: "account", person: "Ana Ríos", userId },
      origin,
    );
    expect(s.page.subtitle).toBe("Cuenta suspendida");
    expect(s.page.action).toMatchObject({
      href: `${origin}/personas/${userId}?cuenta=1`,
    });
  });

  it("«Letras para revisar» counts the songs and opens the material page", () => {
    const one = request.render(
      {
        type: "lyrics",
        meetingId,
        title: "Reunión general",
        date: "2026-12-27",
        songs: 1,
      },
      origin,
    );
    expect(one.subject).toBe(
      "Letras para revisar: Reunión general, domingo 27 de diciembre",
    );
    expect(one.page.subtitle).toBe("Domingo 27 de diciembre");
    expect(one.text).toContain("1 letra cambió en Reunión general.");
    expect(one.page.action).toEqual({
      kind: "button",
      label: "Revisar",
      href: `${origin}/material/${meetingId}`,
    });
    const two = request.render(
      {
        type: "lyrics",
        meetingId,
        title: "Reunión general",
        date: "2026-12-27",
        songs: 2,
      },
      origin,
    );
    expect(two.text).toContain("2 letras cambiaron en Reunión general.");
  });

  it("renders the buttons and the prefs link in the HTML", () => {
    const mail = outboxMail(
      request,
      { type: "responsible", person: "Laura Méndez", team: "Sonido" },
      origin,
      "notice",
      to,
    );
    expect(mail.html).toContain("Aceptar");
    expect(mail.html).toContain("No por ahora");
    expect(mail.html).toContain("Elegir qué avisos recibir");
  });

  it.each([
    null,
    {},
    { type: "other" },
    { type: "responsible" },
    { type: "responsible", team: "Sonido", extra: 1 },
    { type: "account", person: "" },
    { type: "account", person: "Ana", email: "ana@ejemplo.invalid" },
    { type: "lyrics", meetingId, title: "X", date: "2026-12-27", songs: 0 },
    { type: "task", activity: "X", team: "Y", meetingId, title: "Z" },
  ])("throws on a bad payload: %j", (bad) => {
    expect(() => request.render(bad, origin)).toThrow();
  });
});

const weekKind = MAIL_KINDS.week;
const monday = new Date("2026-12-21T12:00:00Z");
const nochebuena = "98000000-0000-4000-8000-000000000001";
const general = "98000000-0000-4000-8000-000000000002";

describe("week", () => {
  const full = {
    from: "2026-12-21",
    turns: [
      {
        meetingId: nochebuena,
        title: "Nochebuena",
        date: "2026-12-24",
        time: "20:00",
        place: ["Sonido · Consola"],
        state: "confirmed",
      },
      {
        meetingId: general,
        title: "Reunión general",
        date: "2026-12-27",
        time: "10:00",
        place: ["Sonido · Consola"],
        state: "pending",
      },
    ],
    open: [{ meetingId: general, role: "Monitores", date: "2026-12-27" }],
    waiting: { names: ["Ana", "Pablo"], more: 0 },
    tasks: [{ title: "Preparar cables", date: "2026-12-23" }],
  };

  it("is bulk mail, so it counts for the day's cap and can be muted", () =>
    expect(weekKind.class).toBe("bulk"));

  it("words the week as the approved mock does", () => {
    const r = weekKind.render(full, origin, to, monday);
    expect(r.subject).toBe("Tu semana: 21 al 27 de diciembre");
    expect(r.page.title).toBe("Tu semana");
    expect(r.page.subtitle).toBe("21 al 27 de diciembre");
    expect(r.page.preheader).toBe(
      "Jueves y domingo. Falta quién haga Monitores el domingo.",
    );
    expect(r.text).toContain(
      "2 reuniones · 1 puesto sin cubrir · 2 personas sin responder · 1 tarea",
    );
    expect(r.text).toContain("TE TOCA");
    expect(r.text).toContain(
      "Jue 24 dic · Nochebuena: 20:00 · Sonido · Consola · Confirmado",
    );
    expect(r.text).toContain(
      `Dom 27 dic · Reunión general: 10:00 · Sonido · Consola · Confirmar: ${origin}/bandeja?tab=responder&meeting=${general}`,
    );
    expect(r.text).toContain("EN TU EQUIPO (SOS RESPONSABLE)");
    expect(r.text).toContain(
      "1. Sin cubrir: Monitores, domingo 27 de diciembre.",
    );
    expect(r.text).toContain("2. Ana y Pablo todavía no respondieron.");
    expect(r.text).toContain("TUS TAREAS");
    expect(r.text).toContain(
      "1. Preparar cables (para el miércoles 23 de diciembre)",
    );
    expect(r.text).toContain(
      `Cubrir Monitores: ${origin}/cronograma/${general}/personas`,
    );
    expect(r.text).toContain(`Ver mi semana: ${origin}/mi-servicio`);
    expect(r.text).toContain(
      "Resumen de los lunes. Una semana sin nada para vos no manda correo.",
    );
    expect(r.page.action).toEqual({
      kind: "button",
      label: "Cubrir Monitores",
      href: `${origin}/cronograma/${general}/personas`,
    });
    expect(r.page.secondary).toEqual({
      label: "Ver mi semana",
      href: `${origin}/mi-servicio`,
    });
    expect(r.page.footerLink).toEqual({
      label: "Dejar de recibir el resumen",
      href: `${origin}/cuenta?abrir=notificaciones`,
    });
  });

  it("puts «Elegir qué avisos recibir» before «Dejar de recibir el resumen» in the HTML", () => {
    const mail = outboxMail(weekKind, full, origin, "bulk", to, monday);
    const choose = mail.html.indexOf("Elegir qué avisos recibir");
    const stop = mail.html.indexOf("Dejar de recibir el resumen");
    expect(choose).toBeGreaterThan(0);
    expect(stop).toBeGreaterThan(choose);
    expect(mail.html).toContain("TE TOCA");
    expect(mail.html).toContain("Jue 24 dic");
    expect(mail.html).toContain("Confirmado");
  });

  it("a member has only «Te toca», and the one button is «Ver mi semana»", () => {
    const r = weekKind.render(
      { from: "2026-12-21", turns: [full.turns[0]] },
      origin,
      to,
      monday,
    );
    expect(r.text).toContain("1 reunión");
    expect(r.text).toContain("TE TOCA");
    expect(r.text).not.toContain("EN TU EQUIPO");
    expect(r.text).not.toContain("TUS TAREAS");
    expect(r.page.preheader).toBe("Jueves.");
    expect(r.page.action).toEqual({
      kind: "button",
      label: "Ver mi semana",
      href: `${origin}/mi-servicio`,
    });
    expect(r.page.secondary).toBeUndefined();
  });

  it("only tasks, or only the team, still make a mail without «Te toca»", () => {
    const tasks = weekKind.render(
      { from: "2026-12-21", tasks: full.tasks },
      origin,
      to,
      monday,
    );
    expect(tasks.text).not.toContain("TE TOCA");
    expect(tasks.text).toContain("TUS TAREAS");
    expect(tasks.page.preheader).toBe("Tenés 1 tarea para esta semana.");
    const team = weekKind.render(
      { from: "2026-12-21", waiting: { names: ["Ana"], more: 0 } },
      origin,
      to,
      monday,
    );
    expect(team.text).toContain("1. Ana todavía no respondió.");
    expect(team.page.preheader).toBe("Ana todavía no respondió.");
  });

  it("counts the rest after three names and several places", () => {
    const r = weekKind.render(
      {
        from: "2026-12-28",
        open: [
          { meetingId: general, role: "Monitores", date: "2027-01-01" },
          { meetingId: nochebuena, role: "Bajo", date: "2027-01-02" },
        ],
        waiting: { names: ["Ana", "Bea", "Carlos"], more: 2 },
      },
      origin,
      to,
      monday,
    );
    expect(r.page.subtitle).toBe("28 de diciembre al 3 de enero");
    expect(r.text).toContain("2 puestos sin cubrir · 5 personas sin responder");
    expect(r.text).toContain(
      "Ana, Bea, Carlos y 2 más todavía no respondieron.",
    );
    expect(r.page.preheader).toBe(
      "Faltan 2 puestos por cubrir. Ana, Bea, Carlos y 2 más todavía no respondieron.",
    );
    expect(r.page.action).toMatchObject({ label: "Cubrir Monitores" });
  });

  it("says the real totals when the lists were cut short", () => {
    const r = weekKind.render(
      {
        from: "2026-12-21",
        turns: [full.turns[0]],
        turnsTotal: 12,
        tasks: full.tasks,
        tasksTotal: 7,
        open: [{ meetingId: general, role: "Monitores", date: "2026-12-27" }],
        openTotal: 9,
      },
      origin,
      to,
      monday,
    );
    expect(r.text).toContain("12 reuniones · 9 puestos sin cubrir · 7 tareas");
    expect(r.page.preheader).toBe("Jueves. Faltan 9 puestos por cubrir.");
  });

  it("every date carries its month", () => {
    const r = weekKind.render(full, origin, to, monday);
    expect(r.text).not.toMatch(
      /\b(lunes|martes|miércoles|jueves|viernes|sábado|domingo) \d{1,2}(?! de)\b/i,
    );
  });

  it.each([
    null,
    {},
    { from: "2026-12-21" },
    { from: "2026-12-21", turns: [] },
    { from: "21/12", tasks: [{ title: "X", date: "2026-12-23" }] },
    { from: "2026-12-21", tasks: [{ title: "X", date: "2026-12-23" }], x: 1 },
    { from: "2026-12-21", waiting: { names: [], more: 0 } },
  ])("throws on a bad or empty payload: %j", (bad) => {
    expect(() => weekKind.render(bad, origin, to, monday)).toThrow();
  });
});
