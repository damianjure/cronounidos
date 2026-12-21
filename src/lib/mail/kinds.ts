import { z } from "zod";
import type { MailHtmlInput } from "@/lib/notifications/mail-html";

// Mail kinds of the second outbox (`private.mail_outbox`), the ones with no
// meeting. A kind is one entry here plus one row in `private.mail_kinds` (its
// class), added by the migration that queues it. A kind that a person can
// switch off is also listed in `src/lib/mail-preferences.ts`; account and
// security mail never is.
//
// - account: account and security. Never muted, no «Elegir qué avisos recibir».
// - notice: a personal or urgent notice.
// - bulk: a summary sent to many people; stops first when the day's cap nears.
export type MailClass = "account" | "notice" | "bulk";

export type MailKind = {
  class: MailClass;
  /** Words the mail from the payload the database froze. Throws if it is bad. */
  render: (
    payload: unknown,
    origin: string,
    // Who gets the mail; account kinds that name the address need it.
    recipient?: string,
    // The clock for «Hoy»; tests inject it.
    now?: Date,
  ) => {
    subject: string;
    text: string;
    page: Omit<MailHtmlInput, "origin" | "prefs">;
  };
};

const approvedPayload = z.strictObject({
  approver: z.string().min(1).optional(),
  teams: z.array(z.string().min(1)),
  role: z.enum(["responsible", "member"]),
});

const googlePayload = z.strictObject({
  action: z.enum(["connected", "disconnected"]),
  at: z.iso.datetime(),
});

function need(recipient: string | undefined) {
  if (!recipient) throw new Error("This mail names the recipient");
  return recipient;
}

// «A», «A y B», «A, B y C».
function listed(names: string[]) {
  return names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`;
}

const DAYS = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];
const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];
const buenosAires = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Argentina/Buenos_Aires",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
});
function local(date: Date) {
  const p = Object.fromEntries(
    buenosAires.formatToParts(date).map((x) => [x.type, Number(x.value)]),
  );
  return { y: p.year, m: p.month, d: p.day, h: p.hour, min: p.minute };
}

// «Hoy, lunes 21 de diciembre, 16:47», or «Lunes 21 de diciembre, 16:47» on
// another day, in Buenos Aires time. DESIGN.md › Correos: every date carries
// its month and «Hoy» always goes with the date.
function when(at: Date, now: Date) {
  const t = local(at);
  const c = local(now);
  const time = `${String(t.h).padStart(2, "0")}:${String(t.min).padStart(2, "0")}`;
  const day = DAYS[new Date(Date.UTC(t.y, t.m - 1, t.d)).getUTCDay()];
  const date = `${day} ${t.d} de ${MONTHS[t.m - 1]}, ${time}`;
  if (t.y === c.y && t.m === c.m && t.d === c.d)
    return `Hoy, ${date.charAt(0).toLowerCase()}${date.slice(1)}`;
  return date;
}

const STEPS = [
  {
    title: "Marcá los días que no podés.",
    text: "Así no te asignan cuando estás de viaje.",
  },
  {
    title: "Sumá tu foto y teléfono.",
    text: "Lo ven solo los líderes de tu equipo.",
  },
  {
    title: "Agregala a la pantalla del celular.",
    text: "Se abre como una app, sin descargar nada.",
  },
];

// Mail 08, queued when another person approves the account.
const accountApproved: MailKind = {
  class: "account",
  render(payload, origin, recipient) {
    const p = approvedPayload.parse(payload);
    const to = need(recipient);
    const title = p.approver
      ? `${p.approver} aprobó tu cuenta`
      : "Aprobaron tu cuenta";
    const teamLine = p.teams.length
      ? `${p.teams.length === 1 ? "Equipo" : "Equipos"} de ${listed(p.teams)} · ${p.role === "responsible" ? "responsable" : "integrante"}`
      : null;
    const footer = "Te llega una sola vez, cuando aprueban tu cuenta.";
    const enter = `Entrá con ${to}, como cuando te registraste.`;
    return {
      subject: title,
      text: [
        title,
        "Ya podés entrar",
        ...(teamLine ? [teamLine] : []),
        "",
        "PARA EMPEZAR",
        ...STEPS.map((s, i) => `${i + 1}. ${s.title} ${s.text}`),
        "",
        `Entrar a Crono US: ${origin}`,
        enter,
        "",
        footer,
      ].join("\n"),
      page: {
        preheader: `${p.approver ? `${p.approver} aprobó` : "Aprobaron"} tu cuenta. Tres cosas para empezar.`,
        kicker: "Cuenta",
        title,
        subtitle: "Ya podés entrar",
        blocks: [
          ...(teamLine
            ? [{ kind: "p" as const, text: teamLine, strong: true }]
            : []),
          { kind: "steps", label: "PARA EMPEZAR", items: STEPS },
        ],
        action: { kind: "button", label: "Entrar a Crono US", href: origin },
        footnote: enter,
        footer,
      },
    };
  },
};

// Mail 14, queued when Google is added to or removed from an account.
const googleIdentity: MailKind = {
  class: "account",
  render(payload, origin, recipient, now = new Date()) {
    const p = googlePayload.parse(payload);
    const to = need(recipient);
    const on = p.action === "connected";
    const title = on
      ? "Se conectó Google a tu cuenta de Crono US"
      : "Se desconectó Google de tu cuenta";
    const rows = [
      { label: "Tu cuenta", value: to },
      { label: on ? "Se sumó" : "Se quitó", value: "Entrar con Google" },
      { label: "Cuándo", value: when(new Date(p.at), now) },
    ];
    const notYou =
      "Cambiá la contraseña ahora y avisale a un líder del equipo para que revise tu cuenta.";
    const href = `${origin}/cuenta`;
    const footer =
      "Los avisos de seguridad llegan siempre: no se pueden apagar.";
    return {
      subject: title,
      text: [
        title,
        "",
        ...rows.map((r) => `${r.label}: ${r.value}`),
        "",
        "Si fuiste vos, no hagas nada.",
        `¿No fuiste vos? ${notYou}`,
        `Cambiar contraseña: ${href}`,
        "",
        footer,
      ].join("\n"),
      page: {
        preheader: on
          ? "Desde ahora podés entrar con «Continuar con Google»."
          : "Ya no podés entrar con «Continuar con Google».",
        band: "graphite",
        kicker: "Aviso de seguridad",
        title,
        blocks: [
          { kind: "rows", rows },
          { kind: "p", text: "Si fuiste vos, no hagas nada." },
          { kind: "note", title: "¿No fuiste vos?", text: notYou },
        ],
        action: { kind: "button", label: "Cambiar contraseña", href },
        footer,
      },
    };
  },
};

export const MAIL_KINDS: Record<string, MailKind> = {
  account_approved: accountApproved,
  google_identity: googleIdentity,
};
