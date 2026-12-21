import { z } from "zod";
// Rows returned by public.my_assignment_calendar(): published plan only.
export const calendarAssignment = z.object({
  assignment_id: z.uuid(),
  meeting_id: z.uuid(),
  title: z.string(),
  starts_at: z.string(),
  ends_at: z.string(),
  team: z.string().nullable(),
  role: z.string().nullable(),
  activity: z.string().nullable(),
  status: z.enum(["pending", "confirmed", "unavailable", "unsure"]),
  // Start of the assigned activity; null when the post hangs from no activity.
  activity_starts_at: z.string().nullable().optional(),
});
export type CalendarAssignment = z.infer<typeof calendarAssignment>;
const stamp = (value: string | Date) =>
  new Date(value)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
// RFC 5545 §3.3.11 text escaping.
const text = (value: string) =>
  value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
// RFC 5545 §3.1: lines over 75 octets continue with CRLF + space.
function fold(line: string) {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  for (const char of line) {
    const limit = parts.length ? 74 : 75;
    if (encoder.encode(current + char).length > limit) {
      parts.push(current);
      current = char;
    } else current += char;
  }
  parts.push(current);
  return parts.join("\r\n ");
}
export const statusText = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  unavailable: "No puede",
  unsure: "Aún no lo sé",
};
// Shared by both feeds so the file keeps one RFC 5545 shape.
function calendarHeader(name: string) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Unidos para Servir//Crono US//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${text(name)}`,
  ];
}
export function buildIcs(
  events: CalendarAssignment[],
  { now = new Date(), origin }: { now?: Date; origin: string },
) {
  const lines = calendarHeader("Mis asignaciones · Crono US");
  for (const event of events) {
    const what = event.role ?? event.activity ?? "Asignación";
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.assignment_id}@crono-unidos`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART:${stamp(event.starts_at)}`,
      `DTEND:${stamp(event.ends_at)}`,
      `SUMMARY:${text(`${what} · ${event.title}`)}`,
      `DESCRIPTION:${text([event.team && `Equipo: ${event.team}`, `Estado: ${statusText[event.status]}`].filter(Boolean).join("\n"))}`,
      `STATUS:${event.status === "confirmed" ? "CONFIRMED" : "TENTATIVE"}`,
      `URL:${origin}/cronograma/${event.meeting_id}/ver`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
// «Calendario de la iglesia»: published meetings only. The event carries the
// meeting title and times; never people, teams, notes or drafts.
export type ChurchCalendarEvent = {
  meeting_id: string;
  title: string;
  starts_at: string;
  ends_at: string;
};
export function buildChurchIcs(
  events: ChurchCalendarEvent[],
  {
    now = new Date(),
    origin,
    org,
  }: { now?: Date; origin: string; org: string },
) {
  const lines = calendarHeader(`Calendario de la iglesia · ${org}`);
  for (const event of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.meeting_id}@crono-unidos`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART:${stamp(event.starts_at)}`,
      `DTEND:${stamp(event.ends_at)}`,
      `SUMMARY:${text(event.title)}`,
      "STATUS:CONFIRMED",
      `URL:${origin}/reuniones/${event.meeting_id}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
