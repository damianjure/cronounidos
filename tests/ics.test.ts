import { expect, it } from "vitest";
import { buildIcs } from "@/lib/calendar/ics";
const event = {
  assignment_id: "00000000-0000-4000-8000-000000000001",
  meeting_id: "00000000-0000-4000-8000-000000000002",
  title: "Reunión de domingo, especial; con \\ barra",
  starts_at: "2029-12-09T13:30:00+00:00",
  ends_at: "2029-12-09T15:00:00+00:00",
  team: "Media",
  role: "Operador de stream",
  activity: null,
  status: "confirmed" as const,
};
const now = new Date("2029-12-01T10:00:00Z");
it("builds a valid calendar with CRLF lines and one event per assignment", () => {
  // Unfold continuation lines (CRLF + space) before reading values.
  const ics = buildIcs([event], {
    now,
    origin: "https://crono.example",
  }).replace(/\r\n /g, "");
  expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
  expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  expect(ics).toContain(
    "UID:00000000-0000-4000-8000-000000000001@crono-unidos\r\n",
  );
  expect(ics).toContain("DTSTAMP:20291201T100000Z\r\n");
  expect(ics).toContain("DTSTART:20291209T133000Z\r\n");
  expect(ics).toContain("DTEND:20291209T150000Z\r\n");
  expect(ics).toContain("STATUS:CONFIRMED\r\n");
  expect(ics).toContain(
    "URL:https://crono.example/cronograma/00000000-0000-4000-8000-000000000002/ver\r\n",
  );
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
});
it("escapes text and keeps every line within 75 octets", () => {
  const ics = buildIcs(
    [{ ...event, title: `${event.title} ${"á".repeat(80)}` }],
    {
      now,
      origin: "https://crono.example",
    },
  );
  expect(ics).toContain("Reunión de domingo\\, especial\\; con \\\\ barra");
  for (const line of ics.split("\r\n"))
    expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
});
it("pending assignments are tentative and the description has no private data", () => {
  const ics = buildIcs(
    [{ ...event, status: "pending", role: null, activity: "Bienvenida" }],
    {
      now,
      origin: "https://crono.example",
    },
  );
  expect(ics).toContain("STATUS:TENTATIVE\r\n");
  expect(ics).toContain("SUMMARY:Bienvenida · Reunión de domingo");
  expect(ics).toContain(
    "DESCRIPTION:Equipo: Media\\nEstado: Pendiente de confirmar",
  );
});

it("a calendar event for «Aún no lo sé» is tentative and says so", () => {
  const ics = buildIcs([{ ...event, status: "unsure" as const }], {
    now,
    origin: "https://crono.example",
  }).replace(/\r\n /g, "");
  expect(ics).toContain("STATUS:TENTATIVE\r\n");
  expect(ics).toContain("Estado: Aún no lo sé");
});
