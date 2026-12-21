import { z } from "zod";
import { sendMail, type MailRpc, type mailConfig } from "@/lib/feedback/email";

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

export function assignmentMail(m: AssignmentMessage, origin: string) {
  const title = (m.title ?? "").replace(/[\r\n]+/g, " ").trim();
  const meeting = `«${title}», ${when(m.date, m.time)}`;
  const roles = m.roles.filter(Boolean).join(", ");
  const task = roles ? `\nTu tarea: ${roles}.` : "";
  if (m.kind === "availability_asked")
    return {
      subject: `¿Podés el ${when(m.date)}?`,
      text: `¿Podés el ${when(m.date)}?${roles ? `\nEs por: ${roles}.` : ""}\n\nContestá acá: ${origin}/bandeja?tab=responder#disponibilidad\n\n${footer}\n${choose(origin)}`,
    };
  const [subject, body] = {
    assigned: [
      "Te asignaron",
      `Te asignaron en ${meeting}.${task}\n\nEntrá a responder si podés: ${origin}/bandeja?tab=responder`,
    ],
    schedule_changed: [
      "Cambió la fecha u hora",
      `«${title}» ahora es el ${when(m.date, m.time)}.${m.previousDate ? `\nAntes: ${when(m.previousDate, m.previousTime)}.` : ""}${task}\n\nRevisá si podés: ${origin}/bandeja?tab=responder`,
    ],
    removed: [
      "Cambio en tu participación",
      `Ya no estás${roles ? ` como ${roles}` : ""} en ${meeting}.\n\nPodés verlo en tu Bandeja: ${origin}/bandeja?tab=leer`,
    ],
    planner_unavailable_response: [
      "Alguien se bajó",
      `${m.person ?? "Una persona"} no puede en ${meeting}.${roles ? `\nPuesto: ${roles}.` : ""}\n\nMiralo para buscar reemplazo: ${origin}/bandeja?tab=responder`,
    ],
    meeting_cancelled: [
      "Se canceló",
      `Se canceló ${meeting}.${roles ? `\nTu tarea era: ${roles}.` : ""}\n\nNo hace falta que respondas. Podés verlo en tu Bandeja: ${origin}/bandeja?tab=leer`,
    ],
  }[m.kind];
  return {
    subject: `${subject}: ${title}`,
    text: `${body}\n\n${footer}\n${choose(origin)}`,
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
  const summary = { processed: 0, accepted: 0, deferred: 0, failed: 0 };
  for (const item of jobs) {
    // Frozen retries never cross a sender/origin or environment cutover.
    const result =
      item.sender.toLowerCase() !== config.sender.toLowerCase() ||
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
    summary.processed++;
    if (["accepted", "duplicate"].includes(result.outcome)) summary.accepted++;
    else if (["rejected", "invalid_recipient"].includes(result.outcome))
      summary.failed++;
    else summary.deferred++;
  }
  return summary;
}
