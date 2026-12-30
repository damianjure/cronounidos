import { z } from "zod";
import type { MailHtmlInput } from "@/lib/notifications/mail-html";
import { fichaPath } from "@/lib/personas-tabs";

// Mail kinds of the second outbox (`private.mail_outbox`), the ones with no
// meeting. A kind is one entry here plus one row in `private.mail_kinds` (its
// class), added by the migration that queues it. A kind that a person can
// switch off also names its switch in `private.mail_topic`; account and
// security mail never does.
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

const reminderPayload = z.strictObject({
  meetingId: z.uuid(),
  title: z.string().min(1),
  date: z.iso.date(),
  time: z.string().min(1).optional(),
  place: z.array(z.string().min(1)).optional(),
  with: z.array(z.string().min(1)).optional(),
  missing: z.array(z.string().min(1)).optional(),
  hour: z.number().int().min(0).max(23),
  planner: z.string().min(1).optional(),
});

const noAnswerPayload = z.strictObject({
  meetingId: z.uuid(),
  title: z.string().min(1),
  date: z.iso.date(),
  time: z.string().min(1).optional(),
  place: z.string().min(1).optional(),
  planner: z.string().min(1).optional(),
  days: z.number().int().min(1),
});

const expiringPayload = z.strictObject({
  person: z.string().min(1).optional(),
  inviter: z.string().min(1).optional(),
  teams: z.array(z.string().min(1)).optional(),
  expires: z.iso.date(),
  days: z.number().int().min(0),
});

const expiredPayload = z.strictObject({
  person: z.string().min(1).optional(),
  teams: z.array(z.string().min(1)).optional(),
  days: z.number().int().min(1),
});

// Mail 07: one kind for the four requests that wait for an answer. The
// database writes `type`; the rest is names, titles and dates (never an address
// or a note).
const requestPayload = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("responsible"),
    person: z.string().min(1).optional(),
    team: z.string().min(1),
  }),
  z.strictObject({
    type: z.literal("task"),
    person: z.string().min(1).optional(),
    activity: z.string().min(1),
    team: z.string().min(1),
    teamId: z.uuid().optional(),
    meetingId: z.uuid(),
    title: z.string().min(1),
    date: z.iso.date(),
  }),
  z.strictObject({
    type: z.literal("account"),
    person: z.string().min(1).optional(),
    // Missing in mails queued before cuenta_no_aprobada.
    userId: z.uuid().optional(),
    /** Refused by Admin, never had access; missing when it was suspended. */
    rejectedOn: z.iso.date().optional(),
  }),
  z.strictObject({
    type: z.literal("lyrics"),
    meetingId: z.uuid(),
    title: z.string().min(1),
    date: z.iso.date(),
    songs: z.number().int().min(1),
  }),
]);

// Mail 12: the month asked about, the dates of the person's own meetings in it
// and the deadline, when it is still ahead.
const daysPayload = z.strictObject({
  month: z.iso.date(),
  days: z.array(z.iso.date()).min(1).optional(),
  deadline: z.iso.date().optional(),
});

// Mail 04: what the Monday job found for one person that week. Names, titles
// and dates only. A week with nothing is never queued, so an empty one is bad.
const weekPayload = z
  .strictObject({
    from: z.iso.date(),
    turns: z
      .array(
        z.strictObject({
          meetingId: z.uuid(),
          title: z.string().min(1),
          date: z.iso.date(),
          time: z.string().min(1).optional(),
          place: z.array(z.string().min(1)).optional(),
          state: z.enum(["pending", "confirmed"]),
        }),
      )
      .min(1)
      .optional(),
    tasks: z
      .array(z.strictObject({ title: z.string().min(1), date: z.iso.date() }))
      .min(1)
      .optional(),
    open: z
      .array(
        z.strictObject({
          meetingId: z.uuid(),
          role: z.string().min(1),
          date: z.iso.date(),
        }),
      )
      .min(1)
      .optional(),
    // The real totals when a list was cut short.
    turnsTotal: z.number().int().min(1).optional(),
    tasksTotal: z.number().int().min(1).optional(),
    openTotal: z.number().int().min(1).optional(),
    waiting: z
      .strictObject({
        names: z.array(z.string().min(1)).min(1),
        more: z.number().int().min(0),
      })
      .optional(),
  })
  .refine((p) => p.turns || p.tasks || p.open || p.waiting, {
    message: "An empty week is never mailed",
  });

// Avisos tanda 1: «Se publicó una reunión con tu equipo», one mail per team and
// Responsable. Names (first names), role names, titles and dates only; the
// lists are cut short and the real totals travel apart.
const teamPublishedPayload = z.strictObject({
  meetingId: z.uuid(),
  teamId: z.uuid(),
  title: z.string().min(1),
  date: z.iso.date(),
  time: z.string().min(1).optional(),
  team: z.string().min(1),
  people: z.array(z.string().min(1)),
  peopleTotal: z.number().int().min(0),
  open: z.array(z.string().min(1)),
  openTotal: z.number().int().min(0),
  update: z.boolean().optional(),
  teamChanged: z.boolean().optional(),
  previousDate: z.iso.date().optional(),
  previousTime: z.string().min(1).optional(),
});

// Avisos tanda 2: «Un programa para revisar». `type` says if the draft was sent
// to review or returned. Title, date and a first name only: the reason of a
// return and the draft itself never travel by mail.
const reviewPayload = z.strictObject({
  type: z.enum(["pending", "returned"]),
  meetingId: z.uuid(),
  title: z.string().min(1),
  date: z.iso.date(),
  person: z.string().min(1).optional(),
});

// Avisos tanda 3: «Faltan responder», two days before, to the Responsable of the
// team (or to whoever stands in for it). First names, the title and dates only.
const teamPendingPayload = z.strictObject({
  meetingId: z.uuid(),
  teamId: z.uuid(),
  title: z.string().min(1),
  date: z.iso.date(),
  time: z.string().min(1).optional(),
  team: z.string().min(1),
  people: z.array(z.string().min(1)).min(1),
  peopleTotal: z.number().int().min(1),
  standIn: z.boolean().optional(),
});

// Avisos tanda 3: «Se canceló» to the Responsable of each team of the meeting.
const teamCancelledPayload = z.strictObject({
  meetingId: z.uuid(),
  title: z.string().min(1),
  date: z.iso.date(),
  time: z.string().min(1).optional(),
  teams: z.array(z.string().min(1)).min(1),
});

// «Dejó el equipo»: one mail with every post the person left, to the Responsable
// of the team (or to whoever stands in for it). The database writes it when it
// is sent, with the posts still open that the recipient may read. No reasons.
const teamLeftPayload = z.strictObject({
  person: z.string().min(1),
  team: z.string().min(1),
  posts: z
    .array(
      z.strictObject({
        assignmentId: z.uuid(),
        meetingId: z.uuid(),
        title: z.string().min(1),
        date: z.iso.date(),
        time: z.string().min(1).optional(),
        role: z.string().min(1).optional(),
      }),
    )
    .min(1),
  standIn: z.boolean().optional(),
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
    text: "El teléfono lo ve solo Admin. Vos elegís si los demás ven tu foto.",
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

// «Domingo 27 de diciembre»: every date carries its month (DESIGN.md › Correos).
function dateLine(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return `${DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} de ${MONTHS[m - 1]}`;
}

// Whole days from today (Buenos Aires) to a date.
function daysFrom(now: Date, date: string) {
  const c = local(now);
  const [y, m, d] = date.split("-").map(Number);
  return Math.round(
    (Date.UTC(y, m - 1, d) - Date.UTC(c.y, c.m - 1, c.d)) / 864e5,
  );
}

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
// The subject of a mail about a meeting: what happened, which one and the day.
const about = (what: string, name: string, date: string) =>
  `${what}: ${name.replace(/\s+/g, " ").trim()}, ${lower(dateLine(date))}`;
const hhmm = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

// Mail 02, queued from the in-app task reminder: once per person and meeting.
const meetingReminder: MailKind = {
  class: "notice",
  render(payload, origin, _recipient, now = new Date()) {
    const p = reminderPayload.parse(payload);
    const away = daysFrom(now, p.date);
    const title =
      away === 1
        ? "Mañana te toca"
        : away === 0
          ? "Hoy te toca"
          : "Se acerca tu turno";
    const date = dateLine(p.date);
    const meeting = `${p.title}${p.time ? ` · ${p.time}` : ""}`;
    const place = p.place?.join(", ");
    const mates = p.with ? listed(p.with) : undefined;
    const rows = [
      ...(place ? [{ label: "Tu lugar", value: place }] : []),
      ...(mates ? [{ label: "Con vos", value: mates }] : []),
    ];
    const missing = p.missing ?? [];
    const before = `ANTES DEL ${date.split(" ")[0].toUpperCase()}`;
    const preheader =
      missing.length === 1
        ? `Te falta una cosa: ${lower(missing[0]).replace(/\.$/, "")}.`
        : missing.length > 1
          ? `Te faltan ${missing.length} cosas antes del ${lower(date.split(" ")[0])}.`
          : `${meeting}, ${lower(date)}.`;
    const program = `${origin}/cronograma/${p.meetingId}/ver`;
    const tasks = `${origin}/mi-area`;
    const answer = `${origin}/bandeja?tab=responder&meeting=${p.meetingId}`;
    const notSure = "¿Surgió algo y no vas a poder?";
    const reach = `y le llega a ${p.planner ?? "quien arma la reunión"} al instante.`;
    const footer = `Recordatorio del día anterior, a las ${hhmm(p.hour)}.`;
    const prefs = `${origin}/cuenta?abrir=notificaciones`;
    return {
      subject: `${title}: ${p.title}, ${lower(date)}`,
      text: [
        title,
        date,
        meeting,
        ...rows.map((r) => `${r.label}: ${r.value}`),
        ...(missing.length
          ? [
              "",
              `TE FALTA ${before}`,
              ...missing.map((t, i) => `${i + 1}. ${t}`),
            ]
          : []),
        "",
        `Ver el programa: ${program}`,
        ...(missing.length ? [`Ver mis tareas: ${tasks}`] : []),
        "",
        `${notSure} Avisá acá ${reach}`,
        answer,
        "",
        footer,
        `Cambiar el horario del aviso: ${prefs}`,
      ].join("\n"),
      page: {
        preheader,
        kicker: "Recordatorio",
        title,
        subtitle: date,
        blocks: [
          { kind: "p", text: meeting, soft: true },
          ...(rows.length ? [{ kind: "rows" as const, rows }] : []),
          ...(missing.length
            ? [
                {
                  kind: "steps" as const,
                  label: `TE FALTA ${before}`,
                  items: missing.map((t) => ({ title: t, text: "" })),
                },
              ]
            : []),
          {
            kind: "p",
            text: notSure,
            soft: true,
            link: { label: "Avisá acá", href: answer },
            after: reach,
          },
        ],
        action: { kind: "button", label: "Ver el programa", href: program },
        ...(missing.length
          ? { secondary: { label: "Ver mis tareas", href: tasks } }
          : {}),
        footer,
        footerLink: { label: "Cambiar el horario del aviso", href: prefs },
      },
    };
  },
};

// Mail 11, queued by the daily job 3 days after an assignment nobody answered.
const assignmentNoAnswer: MailKind = {
  class: "notice",
  render(payload, origin) {
    const p = noAnswerPayload.parse(payload);
    const date = dateLine(p.date);
    const since = `desde hace ${p.days} ${p.days === 1 ? "día" : "días"}`;
    const waiting = `${p.planner ? `${p.planner} espera` : "Esperan"} tu respuesta ${since}`;
    const rows = [
      ...(p.place ? [{ label: "Tu lugar", value: p.place }] : []),
      ...(p.time ? [{ label: "Empieza", value: p.time }] : []),
    ];
    const answer = `${origin}/bandeja?tab=responder&meeting=${p.meetingId}`;
    const once = "Es el único recordatorio: no te vamos a insistir de nuevo.";
    const footer =
      "Llega una sola vez, 3 días después de asignarte, si no respondiste.";
    return {
      subject: `¿Podés el ${lower(date)}?`,
      text: [
        "¿Podés?",
        `${date} · ${p.title}`,
        waiting,
        ...rows.map((r) => `${r.label}: ${r.value}`),
        "",
        `Sí, puedo: ${answer}`,
        `No puedo: ${answer}`,
        "",
        once,
        footer,
      ].join("\n"),
      page: {
        preheader: `Te asignaron hace ${p.days} ${p.days === 1 ? "día" : "días"} en ${p.place ?? p.title}.`,
        kicker: "Sin respuesta",
        title: "¿Podés?",
        subtitle: date,
        blocks: [
          { kind: "p", text: waiting, strong: true },
          ...(rows.length ? [{ kind: "rows" as const, rows }] : []),
        ],
        action: { kind: "button", label: "Sí, puedo", href: answer },
        secondary: { label: "No puedo", href: answer },
        footnote: once,
        footer,
      },
    };
  },
};

// Mail 13, to the invited person, 3 days before the invitation expires. It
// never shows the inviter's address; «Aceptar invitación» opens the sign-up
// page (password or Google), because the invite link of the first email
// expires long before.
const invitationExpiring: MailKind = {
  class: "account",
  render(payload, origin, recipient, now = new Date()) {
    const p = expiringPayload.parse(payload);
    const to = need(recipient);
    const away = daysFrom(now, p.expires);
    const title =
      away <= 0
        ? "Vence hoy"
        : away === 1
          ? "Vence mañana"
          : `Vence en ${away} días`;
    const date = lower(dateLine(p.expires));
    const until = `Hasta el ${date}`;
    const weekday = date.split(" ")[0];
    const kicker = p.teams?.length
      ? `Tu invitación a ${listed(p.teams)}`
      : "Tu invitación";
    const first = p.inviter?.split(" ")[0];
    const who = p.inviter ? `${p.inviter} te invitó` : "Te invitaron";
    const body = `Hola${p.person ? `, ${p.person}` : ""}. ${who} y todavía no entraste. Después del ${weekday} el enlace deja de andar.`;
    const enter = `Entrá con ${to}: con una contraseña nueva o con «Continuar con Google».`;
    const decline = `¿No vas a sumarte? Avisale a ${first ?? "quien te invitó"} y no te llegan más correos.`;
    const href = `${origin}/registro`;
    const footer =
      "Un solo recordatorio por invitación, 3 días antes de que venza.";
    return {
      subject: `Tu invitación vence el ${date}`,
      text: [
        kicker,
        title,
        until,
        "",
        body,
        "",
        `Aceptar invitación: ${href}`,
        enter,
        "",
        decline,
        "",
        footer,
      ].join("\n"),
      page: {
        preheader: `${first ? `${first} te invitó` : "Te invitaron"} hace ${p.days} ${p.days === 1 ? "día" : "días"}. Aceptala con este mismo correo.`,
        kicker,
        title,
        subtitle: until,
        blocks: [
          { kind: "p", text: body },
          { kind: "p", text: enter },
          { kind: "p", text: decline, soft: true },
        ],
        action: { kind: "button", label: "Aceptar invitación", href },
        footer,
      },
    };
  },
};

// Mail 13, to whoever invited, when it expired without an answer.
const invitationExpired: MailKind = {
  class: "notice",
  render(payload, origin) {
    const p = expiredPayload.parse(payload);
    const team = p.teams?.length ? listed(p.teams) : null;
    const title = p.person
      ? `Venció la invitación de ${p.person}`
      : "Venció una invitación";
    const body = `Pasaron ${p.days} días y no entró. Podés reenviársela o sacarlo de la lista.`;
    const label = team ? `Ver invitaciones de ${team}` : "Ver invitaciones";
    const href = `${origin}${team ? "/mi-area/equipo" : "/personas"}`;
    const kicker = team ? `Invitaciones de ${team}` : "Invitaciones";
    return {
      subject: title,
      text: [kicker, title, "", body, "", `${label}: ${href}`].join("\n"),
      page: {
        preheader: body,
        kicker,
        title,
        blocks: [{ kind: "p", text: body }],
        action: { kind: "link", label, href },
      },
    };
  },
};

// Mail 07, queued from the in-app notice of a request that waits for an answer.
// The buttons open the place where the app answers that request today.
const request: MailKind = {
  class: "notice",
  render(payload, origin) {
    const p = requestPayload.parse(payload);
    const first = (name?: string) => name?.split(" ")[0];
    let title: string;
    // What the subject adds to the title: the meeting or the task, and the day.
    let detail: [string, string] | undefined;
    let kicker = "Pedido";
    let subtitle: string | undefined;
    let preheader: string;
    let blocks: MailHtmlInput["blocks"];
    let yes: { label: string; href: string };
    let no: { label: string; href: string } | undefined;
    let sees: string | undefined;
    let footer: string;
    if (p.type === "responsible") {
      const answer = `${origin}/bandeja?tab=responder`;
      title = p.person
        ? `${p.person} te propone de responsable`
        : "Te proponen de responsable";
      subtitle = `Responsable de ${p.team}`;
      preheader = `Podés aceptar o decir que no por ahora.`;
      blocks = [
        {
          kind: "p",
          text: `${p.person ?? "Alguien"} te propone como responsable de ${p.team}. Podés aceptar o decir que no por ahora.`,
        },
      ];
      yes = { label: "Aceptar", href: answer };
      no = { label: "No por ahora", href: answer };
      sees = `${first(p.person) ?? "Quien te propuso"} ve tu respuesta.`;
      footer = `Te llega porque ${p.person ? `${p.person} te eligió` : "te eligieron"} como responsable de ${p.team}.`;
    } else if (p.type === "task") {
      const answer = `${origin}/mi-area?${p.teamId ? `area=${p.teamId}&` : ""}meeting=${p.meetingId}`;
      title = p.person
        ? `${p.person} te ofrece una tarea`
        : "Te ofrecen una tarea";
      detail = [p.activity, p.date];
      subtitle = dateLine(p.date);
      preheader = `${p.activity} · ${p.team}. Respondé cuando puedas.`;
      blocks = [
        {
          kind: "rows",
          rows: [
            { label: "Tarea", value: p.activity },
            { label: "Equipo", value: p.team },
            { label: "Reunión", value: p.title },
          ],
        },
      ];
      yes = { label: "La tomo", href: answer };
      no = { label: "No puedo", href: answer };
      sees = `${first(p.person) ?? "Quien te la ofreció"} ve tu respuesta.`;
      footer = `Te llega porque ${p.person ? `${p.person} te eligió` : "te eligieron"} para esta tarea.`;
    } else if (p.type === "account") {
      title = p.person
        ? `${p.person} pidió que revisen su cuenta`
        : "Pidieron revisar una cuenta";
      kicker = "Cuenta";
      subtitle = p.rejectedOn
        ? `No aprobada el ${lower(dateLine(p.rejectedOn))}`
        : "Cuenta suspendida";
      const how = p.rejectedOn
        ? "Si corresponde, aprobala desde su ficha."
        : "Si corresponde, reactivala desde Personas.";
      preheader = how;
      blocks = [
        {
          kind: "p",
          text: `${p.rejectedOn ? "Su cuenta no fue aprobada." : "Su cuenta está suspendida."} ${how}`,
        },
      ];
      yes = {
        label: "Revisar",
        href: `${origin}${p.userId ? fichaPath(null, p.userId) : "/personas?view=personas"}`,
      };
      sees = "Solo ven este pedido quienes pueden aprobar cuentas.";
      footer = "Te llega porque podés aprobar cuentas en Crono US.";
    } else {
      title = "Letras para revisar";
      detail = [p.title, p.date];
      kicker = "Letras";
      subtitle = dateLine(p.date);
      const changed = `${p.songs} ${p.songs === 1 ? "letra cambió" : "letras cambiaron"} en ${p.title}.`;
      preheader = changed;
      blocks = [
        { kind: "p", text: `${changed} Revisalas antes de la reunión.` },
      ];
      yes = { label: "Revisar", href: `${origin}/material/${p.meetingId}` };
      sees = "Marcá «Revisé la letra» o «Actualicé en ProPresenter».";
      footer = "Te llega porque Multimedia tiene que revisar estas letras.";
    }
    const links = [
      `${yes.label}: ${yes.href}`,
      ...(no ? [`${no.label}: ${no.href}`] : []),
    ];
    return {
      subject: detail ? about(title, ...detail) : title,
      text: [
        kicker,
        title,
        ...(subtitle ? [subtitle] : []),
        "",
        ...blocks.flatMap((b) =>
          b.kind === "p"
            ? [b.text]
            : b.kind === "rows"
              ? b.rows.map((r) => `${r.label}: ${r.value}`)
              : [],
        ),
        "",
        ...links,
        ...(sees ? ["", sees] : []),
        "",
        footer,
      ].join("\n"),
      page: {
        preheader,
        kicker,
        title,
        ...(subtitle ? { subtitle } : {}),
        blocks,
        action: { kind: "button", label: yes.label, href: yes.href },
        ...(no ? { secondary: no } : {}),
        ...(sees ? { footnote: sees } : {}),
        footer,
      },
    };
  },
};

const WEEKDAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

// Mail 12, «Días»: asks which days of a month the person can serve; the button
// opens «Días que puedo servir» in Mi servicio › Disponibilidad. It never asks
// for the days someone cannot.
const daysMail: MailKind = {
  class: "bulk",
  render(payload, origin) {
    const p = daysPayload.parse(payload);
    const month = MONTHS[Number(p.month.split("-")[1]) - 1];
    const title = `¿Qué días de ${month} podés servir?`;
    const subtitle = p.deadline
      ? `Marcalos antes del ${lower(dateLine(p.deadline))}`
      : undefined;
    const label = `REUNIONES DE ${month.toUpperCase()}`;
    const chips = (p.days ?? []).map((d) => {
      const [y, m, n] = d.split("-").map(Number);
      return {
        top: WEEKDAYS[new Date(Date.UTC(y, m - 1, n)).getUTCDay()],
        bottom: String(n),
      };
    });
    const href = `${origin}/mi-servicio?tab=disponibilidad`;
    const note = "Si ya los marcaste, no hace falta hacer nada.";
    const footer =
      "Llega una vez por mes, el día 20, y cuando tu Responsable lo pide.";
    return {
      subject: title,
      text: [
        "Antes de que se arme el mes",
        title,
        ...(subtitle ? [subtitle] : []),
        ...(chips.length
          ? ["", label, chips.map((c) => `${c.top} ${c.bottom}`).join(", ")]
          : []),
        "",
        `Marcar mis días: ${href}`,
        "",
        note,
        "",
        footer,
      ].join("\n"),
      page: {
        preheader: `Marcá los días de ${month} que podés servir. Lleva menos de un minuto.`,
        kicker: "Antes de que se arme el mes",
        title,
        ...(subtitle ? { subtitle } : {}),
        blocks: chips.length ? [{ kind: "chips", label, items: chips }] : [],
        action: { kind: "button", label: "Marcar mis días", href },
        footnote: note,
        footer,
      },
    };
  },
};

const SHORT_DAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const SHORT_MONTHS = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

// «Jue 24 dic»: short, and still with its month.
function shortDate(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return `${SHORT_DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} ${SHORT_MONTHS[m - 1]}`;
}

// «21 al 27 de diciembre», or «28 de diciembre al 3 de enero» across months.
function weekRange(from: string) {
  const [y, m, d] = from.split("-").map(Number);
  const end = new Date(Date.UTC(y, m - 1, d + 6));
  const [m2, d2] = [end.getUTCMonth(), end.getUTCDate()];
  return m2 === m - 1
    ? `${d} al ${d2} de ${MONTHS[m2]}`
    : `${d} de ${MONTHS[m - 1]} al ${d2} de ${MONTHS[m2]}`;
}

const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

// Mail 04, queued by the Monday job only for a person with something that week.
const week: MailKind = {
  class: "bulk",
  render(payload, origin) {
    const p = weekPayload.parse(payload);
    const turns = p.turns ?? [];
    const tasks = p.tasks ?? [];
    const open = p.open ?? [];
    const turnsCount = Math.max(p.turnsTotal ?? 0, turns.length);
    const tasksCount = Math.max(p.tasksTotal ?? 0, tasks.length);
    const openCount = Math.max(p.openTotal ?? 0, open.length);
    const waiting = p.waiting;
    const people = waiting ? waiting.names.length + waiting.more : 0;
    const range = weekRange(p.from);
    const line = [
      ...(turnsCount ? [count(turnsCount, "reunión", "reuniones")] : []),
      ...(openCount
        ? [count(openCount, "lugar sin cubrir", "lugares sin cubrir")]
        : []),
      ...(people
        ? [count(people, "persona sin responder", "personas sin responder")]
        : []),
      ...(tasksCount ? [count(tasksCount, "tarea", "tareas")] : []),
    ].join(" · ");
    const weekday = (date: string) => lower(dateLine(date).split(" ")[0]);
    const days = [...new Set(turns.map((t) => weekday(t.date)))];
    const who = waiting
      ? waiting.more
        ? `${waiting.names.join(", ")} y ${waiting.more} más`
        : listed(waiting.names)
      : "";
    const didNot = `${who} todavía no ${people === 1 ? "respondió" : "respondieron"}.`;
    const sentences = [
      ...(days.length
        ? [`${listed(days).charAt(0).toUpperCase()}${listed(days).slice(1)}.`]
        : []),
      ...(open.length
        ? [
            openCount === 1
              ? `Falta quién haga ${open[0].role} el ${weekday(open[0].date)}.`
              : `Faltan ${openCount} lugares por cubrir.`,
          ]
        : []),
      ...(waiting ? [didNot] : []),
      ...(tasks.length
        ? [`Tenés ${count(tasksCount, "tarea", "tareas")} para esta semana.`]
        : []),
    ];
    const answer = (id: string) =>
      `${origin}/bandeja?tab=responder&meeting=${id}`;
    const turnRows = turns.map((t) => ({
      label: `${shortDate(t.date)} · ${t.title}`,
      value:
        [t.time, t.place?.join(", ")].filter(Boolean).join(" · ") ||
        "Sin hora definida",
      ...(t.state === "confirmed"
        ? { state: "Confirmado" }
        : { link: { label: "Confirmar", href: answer(t.meetingId) } }),
    }));
    const team = [
      ...open.map((o) => `Sin cubrir: ${o.role}, ${lower(dateLine(o.date))}.`),
      ...(waiting ? [didNot] : []),
    ];
    const taskItems = tasks.map((t) => ({
      title: t.title,
      text: `Para el ${lower(dateLine(t.date))}`,
    }));
    const cover = open[0]
      ? {
          label: `Cubrir ${open[0].role}`,
          href: `${origin}/cronograma/${open[0].meetingId}/personas`,
        }
      : null;
    const mine = { label: "Ver mi semana", href: `${origin}/mi-servicio` };
    const footer =
      "Resumen de los lunes. Una semana sin nada para vos no manda correo.";
    const prefs = `${origin}/cuenta?abrir=notificaciones`;
    const TURNS = "TE TOCA";
    const TEAM = "EN TU EQUIPO (SOS RESPONSABLE)";
    const TASKS = "TUS TAREAS";
    return {
      subject: `Tu semana: ${range}`,
      text: [
        "Tu semana",
        range,
        line,
        ...(turnRows.length
          ? [
              "",
              TURNS,
              ...turnRows.map(
                (r, i) =>
                  `${r.label}: ${r.value} · ${"state" in r ? r.state : `Confirmar: ${answer(turns[i].meetingId)}`}`,
              ),
            ]
          : []),
        ...(team.length
          ? ["", TEAM, ...team.map((t, i) => `${i + 1}. ${t}`)]
          : []),
        ...(taskItems.length
          ? [
              "",
              TASKS,
              ...taskItems.map(
                (t, i) => `${i + 1}. ${t.title} (${lower(t.text)})`,
              ),
            ]
          : []),
        "",
        ...(cover ? [`${cover.label}: ${cover.href}`] : []),
        `${mine.label}: ${mine.href}`,
        "",
        footer,
        `Dejar de recibir el resumen: ${prefs}`,
      ].join("\n"),
      page: {
        preheader: sentences.slice(0, 2).join(" "),
        kicker: "Resumen semanal",
        title: "Tu semana",
        subtitle: range,
        blocks: [
          { kind: "p", text: line, strong: true },
          ...(turnRows.length
            ? [{ kind: "rows" as const, label: TURNS, rows: turnRows }]
            : []),
          ...(team.length
            ? [
                {
                  kind: "steps" as const,
                  label: TEAM,
                  items: team.map((t) => ({ title: t, text: "" })),
                },
              ]
            : []),
          ...(taskItems.length
            ? [{ kind: "steps" as const, label: TASKS, items: taskItems }]
            : []),
        ],
        action: cover
          ? { kind: "button", ...cover }
          : { kind: "button", ...mine },
        ...(cover ? { secondary: mine } : {}),
        footer,
        footerLink: { label: "Dejar de recibir el resumen", href: prefs },
        footerLinkLast: true,
      },
    };
  },
};

// Avisos tanda 1: queued from the in-app notice `team_published`. Says who is
// placed in the team and which places are open; the button opens the screen
// where a Responsable sees the places of the team.
const teamPublished: MailKind = {
  class: "notice",
  render(payload, origin) {
    const p = teamPublishedPayload.parse(payload);
    const people = Math.max(p.peopleTotal, p.people.length);
    const open = Math.max(p.openTotal, p.open.length);
    const more = (names: string[], left: number) =>
      left > 0 ? `${names.join(", ")} y ${left} más` : listed(names);
    // «Guitarra ×2» when the same role is open twice: one name, two places.
    const seen = new Map<string, number>();
    for (const n of p.open) seen.set(n, (seen.get(n) ?? 0) + 1);
    const roles = [...seen].map(([n, c]) => (c > 1 ? `${n} ×${c}` : n));
    const when = (date: string, time?: string) =>
      [dateLine(date), time].filter(Boolean).join(" · ");
    const dayChanged = !!p.previousDate && p.previousDate !== p.date;
    const [what, title] = !p.update
      ? ["Se publicó", `Se publicó ${p.title}`]
      : p.teamChanged
        ? ["Cambió tu equipo", `Cambió tu equipo en ${p.title}`]
        : dayChanged
          ? ["Cambió el día", `Cambió el día de ${p.title}`]
          : ["Cambió el horario", `Cambió el horario de ${p.title}`];
    const subtitle = when(p.date, p.time);
    const before = when(p.previousDate ?? p.date, p.previousTime ?? p.time);
    const rows = [
      { label: "Equipo", value: p.team },
      ...(p.update && before !== subtitle
        ? [{ label: "Antes", value: before }]
        : []),
      {
        label: "Quiénes quedaron",
        value: people
          ? more(p.people, people - p.people.length)
          : open
            ? "Todavía nadie"
            : "Nadie",
      },
      open
        ? { label: "Sin cubrir", value: more(roles, open - p.open.length) }
        : { label: "Lugares", value: people ? "equipo completo" : "Ninguno" },
    ];
    const summary =
      people || open
        ? [
            count(people, "persona", "personas"),
            open
              ? count(open, "lugar sin cubrir", "lugares sin cubrir")
              : "equipo completo",
          ].join(" · ")
        : "sin personas ni puestos";
    const action = {
      label: open ? "Cubrir los lugares" : "Ver el equipo",
      href: `${origin}/cronograma/${p.meetingId}/personas`,
    };
    const footer = `Te llega porque sos Responsable de ${p.team}.`;
    return {
      subject: about(what, p.title, p.date),
      text: [
        "Tu equipo",
        title,
        subtitle,
        "",
        ...rows.map((r) => `${r.label}: ${r.value}`),
        "",
        `${action.label}: ${action.href}`,
        "",
        footer,
      ].join("\n"),
      page: {
        preheader: `${p.team} · ${summary}`,
        kicker: "Tu equipo",
        title,
        subtitle,
        blocks: [{ kind: "rows", rows }],
        action: { kind: "button", ...action },
        footer,
      },
    };
  },
};

// Avisos tanda 2: queued when a draft is sent to review (to whoever can
// publish) and when it is returned (to whoever sent it). Both buttons open the
// draft, where the sender reads the reason.
const review: MailKind = {
  class: "notice",
  render(payload, origin) {
    const p = reviewPayload.parse(payload);
    const sent = p.type === "pending";
    const title = sent
      ? "Hay un programa para revisar"
      : "Te devolvieron un programa";
    const subtitle = `${p.title} · ${dateLine(p.date)}`;
    const body = sent
      ? p.person
        ? `${p.person} te lo mandó para que lo revises.`
        : "Te lo mandaron para que lo revises."
      : p.person
        ? `${p.person} te dejó el motivo. Abrilo para leerlo y corregirlo.`
        : "Te dejaron el motivo. Abrilo para leerlo y corregirlo.";
    const action = {
      label: sent ? "Revisar el programa" : "Ver el motivo",
      href: `${origin}/cronograma/${p.meetingId}`,
    };
    const footer = sent
      ? "Te llega porque podés publicar programas."
      : "Te llega porque lo mandaste a revisar.";
    return {
      subject: about(sent ? "Programa para revisar" : title, p.title, p.date),
      text: [
        title,
        subtitle,
        "",
        body,
        "",
        `${action.label}: ${action.href}`,
        "",
        footer,
      ].join("\n"),
      page: {
        preheader: `${p.title} · ${body}`,
        kicker: "Programa",
        title,
        subtitle,
        blocks: [{ kind: "p", text: body }],
        action: { kind: "button", ...action },
        footer,
      },
    };
  },
};

// Avisos tanda 3: queued from the in-app notice `team_pending`. Names who has not
// answered; the button opens the screen where the places of the team are.
const teamPending: MailKind = {
  class: "notice",
  render(payload, origin) {
    const p = teamPendingPayload.parse(payload);
    const total = Math.max(p.peopleTotal, p.people.length);
    const left = total - p.people.length;
    const names =
      left > 0 ? `${p.people.join(", ")} y ${left} más` : listed(p.people);
    const missing = `${total === 1 ? "Falta" : "Faltan"} responder`;
    const title = `${missing} ${count(total, "persona", "personas")} de ${p.team}`;
    const subtitle = `${p.title} · ${dateLine(p.date)}`;
    const action = {
      label: "Ver los puestos",
      href: `${origin}/cronograma/${p.meetingId}/personas`,
    };
    const footer = p.standIn
      ? `Te llega porque ${p.team} no tiene Responsable disponible.`
      : `Te llega porque sos Responsable de ${p.team}.`;
    const rows = [{ label: "Faltan responder", value: names }];
    return {
      subject: about(`${missing} ${total} de ${p.team}`, p.title, p.date),
      text: [
        "Tu equipo",
        title,
        subtitle,
        "",
        ...rows.map((r) => `${r.label}: ${r.value}`),
        "",
        `${action.label}: ${action.href}`,
        "",
        footer,
      ].join("\n"),
      page: {
        preheader: `${p.team} · ${names}`,
        kicker: "Tu equipo",
        title,
        subtitle,
        blocks: [{ kind: "rows", rows }],
        action: { kind: "button", ...action },
        footer,
      },
    };
  },
};

// Avisos tanda 3: queued from the in-app notice `team_cancelled`. Nothing is
// asked of the person: the link only leads to their Bandeja, as the mail of a
// cancelled place does.
const teamCancelled: MailKind = {
  class: "notice",
  render(payload, origin) {
    const p = teamCancelledPayload.parse(payload);
    const title = `Se canceló ${p.title}`;
    const subtitle = [dateLine(p.date), p.time].filter(Boolean).join(" · ");
    const sentence = `${listed(p.teams)} ${p.teams.length === 1 ? "ya no tiene" : "ya no tienen"} que prepararse.`;
    const nothing = "No hace falta que hagas nada.";
    const action = {
      label: "Ver en tu Bandeja",
      href: `${origin}/bandeja?tab=leer`,
    };
    const footer = `Te llega porque sos Responsable de ${listed(p.teams)}.`;
    return {
      subject: about("Se canceló", p.title, p.date),
      text: [
        title,
        subtitle,
        "",
        sentence,
        nothing,
        "",
        `${action.label}: ${action.href}`,
        "",
        footer,
      ].join("\n"),
      page: {
        preheader: sentence,
        kicker: "Reunión cancelada",
        title,
        subtitle,
        blocks: [
          { kind: "p", text: sentence },
          { kind: "p", text: nothing },
        ],
        action: { kind: "link", ...action },
        footer,
      },
    };
  },
};

// Queued when someone is taken out of a team and leaves posts of published
// meetings open. Each post leads to its own assignment sheet.
const teamLeftPosts: MailKind = {
  class: "notice",
  render(payload, origin) {
    const p = teamLeftPayload.parse(payload);
    const n = p.posts.length;
    const left = count(n, "puesto", "puestos");
    const subject = `${p.person} dejó ${p.team}: ${left} sin cubrir`;
    const title = `${n === 1 ? "Quedó" : "Quedaron"} ${left} sin cubrir`;
    const subtitle = `${p.person} dejó el equipo ${p.team}`;
    const rows = p.posts.map((post) => ({
      label: [dateLine(post.date), post.time, post.title]
        .filter(Boolean)
        .join(" · "),
      value: post.role ?? "Un puesto",
      link: {
        label: "Buscar reemplazo",
        href: `${origin}/cronograma/${post.meetingId}/personas?asignar=${post.assignmentId}`,
      },
    }));
    const action = {
      label: "Ver en tu Bandeja",
      href: `${origin}/bandeja?tab=responder`,
    };
    const footer = p.standIn
      ? `Te llega porque ${p.team} no tiene Responsable disponible.`
      : `Te llega porque sos Responsable de ${p.team}.`;
    return {
      subject,
      text: [
        "Tu equipo",
        title,
        subtitle,
        ...rows.flatMap((r) => [
          "",
          `${r.value}: ${r.label}`,
          `${r.link.label}: ${r.link.href}`,
        ]),
        "",
        `${action.label}: ${action.href}`,
        "",
        footer,
      ].join("\n"),
      page: {
        preheader: `${subtitle}.`,
        kicker: "Tu equipo",
        title,
        subtitle,
        blocks: [{ kind: "rows", rows }],
        action: { kind: "link", ...action },
        footer,
      },
    };
  },
};

export const MAIL_KINDS: Record<string, MailKind> = {
  account_approved: accountApproved,
  google_identity: googleIdentity,
  meeting_reminder: meetingReminder,
  assignment_no_answer: assignmentNoAnswer,
  invitation_expiring: invitationExpiring,
  invitation_expired: invitationExpired,
  request,
  days: daysMail,
  week,
  team_published: teamPublished,
  review,
  team_pending: teamPending,
  team_cancelled: teamCancelled,
  team_left_posts: teamLeftPosts,
};
