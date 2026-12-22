import { z } from "zod";
import { mailHtml, type MailBlock } from "@/lib/notifications/mail-html";
import {
  sendMail,
  type MailRpc,
  type MailSummary,
  type mailConfig,
} from "@/lib/feedback/email";

// The database decides what may be said at send time; this only words it.
const message = z.strictObject({
  kind: z.enum([
    "assigned",
    "schedule_changed",
    "removed",
    "planner_unavailable_response",
    "meeting_cancelled",
    "availability_asked",
  ]),
  meetingId: z.uuid(),
  // Absent only on a question about a date.
  title: z.string().optional(),
  date: z.iso.date(),
  time: z.string().optional(),
  previousDate: z.iso.date().optional(),
  previousTime: z.string().optional(),
  person: z.string().optional(),
  roles: z.array(z.string()),
});
export type AssignmentMessage = z.infer<typeof message>;
const job = z.strictObject({
  id: z.uuid(),
  leaseToken: z.uuid(),
  recipient: z.string(),
  sender: z.string(),
  origin: z.string(),
  message,
});

const day = new Intl.DateTimeFormat("es-AR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
const when = (date: string, time?: string) =>
  `${day.format(new Date(`${date}T00:00:00Z`))}${time ? ` a las ${time}` : ""}`;

const footer = "Recibís este correo porque tenés una cuenta en Crono US.";
const choose = (origin: string) =>
  `Elegir qué avisos recibir: ${origin}/cuenta?abrir=notificaciones`;

// «domingo 4 de enero»: every date names its month (DESIGN.md › Fechas).
const dayName = (date: string) =>
  day.format(new Date(`${date}T00:00:00Z`)).replace(",", "");
const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const shortDay = new Intl.DateTimeFormat("es-AR", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
// «Dom 27 dic · 10:00»
const at = (date: string, time?: string) =>
  `${cap(shortDay.format(new Date(`${date}T00:00:00Z`)).replace(/[,.]/g, ""))}${time ? ` · ${time}` : ""}`;

export function assignmentMail(m: AssignmentMessage, origin: string) {
  const title = (m.title ?? "").replace(/[\r\n]+/g, " ").trim();
  const meeting = `«${title}», ${when(m.date, m.time)}`;
  const roles = m.roles.filter(Boolean).join(", ");
  const task = roles ? `\nTu tarea: ${roles}.` : "";
  const responder = `${origin}/bandeja?tab=responder`;
  const leer = `${origin}/bandeja?tab=leer`;
  const html = (
    kicker: string,
    heading: string,
    preheader: string,
    blocks: MailBlock[],
    act: { label: string; href: string; kind: "button" | "link" } | null,
    band?: "graphite",
    footnote?: string,
  ) =>
    mailHtml({
      preheader,
      band,
      kicker,
      title: heading,
      blocks,
      action: act,
      footnote,
      origin,
    });
  const dateLines: MailBlock[] = [
    { kind: "p", text: cap(dayName(m.date)), strong: true },
    {
      kind: "p",
      text: `${title}${m.time ? ` · ${m.time}` : ""}`,
      soft: true,
      tight: true,
    },
  ];
  const taskBox: MailBlock[] = roles
    ? [{ kind: "box", label: "Tu tarea", value: roles }]
    : [];
  if (m.kind === "availability_asked")
    return {
      subject: `¿Podés el ${when(m.date)}?`,
      text: `¿Podés el ${when(m.date)}?${roles ? `\nEs por: ${roles}.` : ""}\n\nContestá acá: ${origin}/bandeja?tab=responder#disponibilidad\n\n${footer}\n${choose(origin)}`,
      html: html(
        "Pregunta de fecha",
        `¿Podés el ${dayName(m.date)}?`,
        "Contestá si podés ese día.",
        roles ? [{ kind: "p", text: `Es por: ${roles}.` }] : [],
        {
          kind: "button",
          label: "Contestar",
          href: `${origin}/bandeja?tab=responder#disponibilidad`,
        },
      ),
    };
  const [subject, body] = {
    assigned: [
      "Te asignaron",
      `Te asignaron en ${meeting}.${task}\n\nEntrá a responder si podés: ${responder}`,
    ],
    schedule_changed: [
      "Cambió la fecha u hora",
      `«${title}» ahora es el ${when(m.date, m.time)}.${m.previousDate ? `\nAntes: ${when(m.previousDate, m.previousTime)}.` : ""}${task}\n\nRevisá si podés: ${responder}`,
    ],
    removed: [
      "Cambio en tu participación",
      `Ya no estás${roles ? ` como ${roles}` : ""} en ${meeting}.\n\nPodés verlo en tu Bandeja: ${leer}`,
    ],
    planner_unavailable_response: [
      "Alguien se bajó",
      `${m.person ?? "Una persona"} no puede en ${meeting}.${roles ? `\nPuesto: ${roles}.` : ""}\n\nMiralo para buscar reemplazo: ${responder}`,
    ],
    meeting_cancelled: [
      "Se canceló",
      `Se canceló ${meeting}.${roles ? `\nTu tarea era: ${roles}.` : ""}\n\nNo hace falta que respondas. Podés verlo en tu Bandeja: ${leer}`,
    ],
  }[m.kind];
  const viewInbox = {
    kind: "link" as const,
    label: "Ver en tu Bandeja",
    href: leer,
  };
  const sentence = `en «${title}», ${dayName(m.date)}${m.time ? ` a las ${m.time}` : ""}`;
  const rendered = {
    assigned: () =>
      html(
        "Te asignaron",
        "Te toca servir",
        `${title}, ${dayName(m.date)}. Respondé si podés.`,
        [...dateLines, ...taskBox],
        { kind: "button", label: "Responder si podés", href: responder },
      ),
    schedule_changed: () =>
      html(
        "Cambio de horario",
        "Cambió el horario",
        `${title} ahora es el ${dayName(m.date)}.`,
        [
          ...dateLines,
          {
            kind: "change",
            before: m.previousDate
              ? at(m.previousDate, m.previousTime)
              : undefined,
            now: at(m.date, m.time),
          },
          ...taskBox,
        ],
        { kind: "button", label: "Revisar si podés", href: responder },
      ),
    meeting_cancelled: () =>
      html(
        "Reunión cancelada",
        "Se canceló",
        `Se canceló «${title}», ${dayName(m.date)}.`,
        [
          ...dateLines,
          ...(roles
            ? [{ kind: "p" as const, text: `Tu tarea era: ${roles}.` }]
            : []),
          { kind: "p", text: "No hace falta que respondas.", soft: true },
        ],
        viewInbox,
        "graphite",
      ),
    removed: () =>
      html(
        "Cambio en tu participación",
        "Ya no estás en esta tarea",
        `Ya no estás ${sentence}.`,
        [
          {
            kind: "p",
            text: `Ya no estás${roles ? ` como ${roles}` : ""} ${sentence}.`,
          },
        ],
        viewInbox,
      ),
    planner_unavailable_response: () =>
      html(
        "Alguien se bajó",
        `Falta alguien${roles ? ` en ${roles}` : ""}`,
        `${m.person ?? "Una persona"} no puede ${sentence}.`,
        [
          {
            kind: "p",
            text: `${m.person ?? "Una persona"} no puede ${sentence}.`,
          },
        ],
        { kind: "button", label: "Buscar reemplazo", href: responder },
      ),
  }[m.kind];
  return {
    subject: `${subject}: ${title}, ${dayName(m.date)}`,
    text: `${body}\n\n${footer}\n${choose(origin)}`,
    html: rendered(),
  };
}

export async function processAssignmentEmails(
  rpc: MailRpc,
  config: NonNullable<ReturnType<typeof mailConfig>>,
  limit = 5,
  fetcher: typeof fetch = fetch,
) {
  const claimed = await rpc("claim_assignment_emails", {
    p_sender: config.sender,
    p_origin: config.origin,
    p_limit: limit,
  });
  if (claimed.error) throw new Error("Mail queue unavailable");
  const jobs = z.array(job).max(5).parse(claimed.data);
  const summary: MailSummary = {
    processed: 0,
    accepted: 0,
    deferred: 0,
    failed: 0,
  };
  for (const item of jobs) {
    // Frozen retries never cross a sender/origin or environment cutover.
    const result = summary.providerBlocked
      ? { outcome: "provider_blocked" as const, messageId: null }
      : item.sender.toLowerCase() !== config.sender.toLowerCase() ||
          item.origin !== config.origin
        ? { outcome: "configuration_changed" as const, messageId: null }
        : await sendMail(
            { ...item, requestId: item.id },
            assignmentMail(item.message, item.origin),
            config.apiKey,
            fetcher,
          );
    const saved = await rpc("finish_assignment_email", {
      p_id: item.id,
      p_lease: item.leaseToken,
      p_outcome: result.outcome,
      p_message_id: result.messageId,
    });
    if (saved.error) throw new Error("Mail acknowledgement unavailable");
    if (result.outcome === "provider_blocked") summary.providerBlocked = true;
    summary.processed++;
    if (["accepted", "duplicate"].includes(result.outcome)) summary.accepted++;
    else if (["rejected", "invalid_recipient"].includes(result.outcome))
      summary.failed++;
    else summary.deferred++;
  }
  return summary;
}
