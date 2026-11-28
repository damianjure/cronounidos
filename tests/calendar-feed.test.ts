import { expect, it } from "vitest";
import { buildChurchIcs, buildIcs } from "@/lib/calendar/ics";
import {
  calendarFeed,
  feedToken,
  feedUrl,
  googleCalendarUrl,
  outlookCalendarUrl,
} from "@/lib/calendar/feed";

const token = "a".repeat(64);
const now = new Date("2029-12-01T10:00:00Z");
const origin = "https://crono.example";
const assignment = {
  assignment_id: "00000000-0000-4000-8000-000000000001",
  meeting_id: "00000000-0000-4000-8000-000000000002",
  title: "Domingo",
  starts_at: "2029-12-09T13:30:00+00:00",
  ends_at: "2029-12-09T15:00:00+00:00",
  team: "Media",
  role: "Cámaras",
  activity: null,
};

it("the subscription URL is the full, untruncated link", () => {
  const url = feedUrl("https://crono.example/crono", token);
  expect(url).toBe(`https://crono.example/crono/api/calendario/feed/${token}`);
  expect(url).not.toContain("…");
  expect(feedToken.safeParse(`${token.slice(0, 8)}…`).success).toBe(false);
  expect(() => feedUrl(origin, "corto")).toThrow();
});

it("Google Calendar receives the whole feed URL, not a shortened one", () => {
  const url = feedUrl(origin, token);
  const google = googleCalendarUrl(url);
  expect(
    google.startsWith("https://calendar.google.com/calendar/render?cid="),
  ).toBe(true);
  const cid = decodeURIComponent(google.split("cid=")[1]);
  expect(cid).toBe(url.replace("https://", "webcal://"));
  expect(cid).toContain(token);
});

it("Outlook u otro recibe el enlace completo con su nombre", () => {
  const url = feedUrl(origin, token);
  const outlook = outlookCalendarUrl(url, "Mi calendario · Crono US");
  const parsed = new URL(outlook);
  expect(parsed.searchParams.get("url")).toBe(url);
  expect(parsed.searchParams.get("name")).toBe("Mi calendario · Crono US");
});

it("unanswered assignments are tentative in «Mi calendario»", () => {
  const ics = buildIcs(
    [
      { ...assignment, status: "pending" },
      { ...assignment, assignment_id: crypto.randomUUID(), status: "unsure" },
      {
        ...assignment,
        assignment_id: crypto.randomUUID(),
        status: "confirmed",
      },
    ],
    { now, origin },
  ).replace(/\r\n /g, "");
  expect(ics.match(/STATUS:TENTATIVE/g)).toHaveLength(2);
  expect(ics.match(/STATUS:CONFIRMED/g)).toHaveLength(1);
});

it("el calendario de la iglesia publica solo el título y las horas", () => {
  const ics = buildChurchIcs(
    [
      {
        meeting_id: "00000000-0000-4000-8000-000000000002",
        title: "Culto ficticio",
        starts_at: "2029-12-09T13:30:00+00:00",
        ends_at: "2029-12-09T15:00:00+00:00",
      },
    ],
    { now, origin, org: "Iglesia Ficticia" },
  ).replace(/\r\n /g, "");
  expect(ics).toContain(
    "X-WR-CALNAME:Calendario de la iglesia · Iglesia Ficticia",
  );
  expect(ics).toContain(
    "UID:00000000-0000-4000-8000-000000000002@crono-unidos",
  );
  expect(ics).toContain("SUMMARY:Culto ficticio");
  expect(ics).toContain("STATUS:CONFIRMED");
  expect(ics).toContain(
    "URL:https://crono.example/reuniones/00000000-0000-4000-8000-000000000002",
  );
  expect(ics).not.toMatch(/DESCRIPTION|Cámaras|Media|Ana/);
  for (const line of ics.split("\r\n"))
    expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
});

it("the feed payload is validated before building either calendar", () => {
  expect(calendarFeed.parse({ found: false })).toEqual({ found: false });
  expect(
    calendarFeed.safeParse({
      found: true,
      kind: "church",
      org: "X",
      events: [],
    }).success,
  ).toBe(true);
  expect(
    calendarFeed.safeParse({
      found: true,
      kind: "personal",
      org: "X",
      events: [assignment],
    }).success,
  ).toBe(false);
});
