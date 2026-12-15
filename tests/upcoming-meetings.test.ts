import { expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { UpcomingMeetings } from "../src/components/upcoming-meetings";
import { meetingDateKey } from "../src/lib/agenda/public-summary";

const meeting = (id: string, startsAt: string) => ({
  id,
  startsAt,
  endsAt: Date.parse(startsAt) + 4_500_000,
  timezone: "America/Argentina/Buenos_Aires",
  durationSeconds: 4500,
  running: null,
});
const html = renderToStaticMarkup(
  createElement(UpcomingMeetings, {
    next: meeting("m1", "2026-11-22T13:00:00Z"),
    later: [meeting("m2", "2026-11-29T13:00:00Z")],
  }),
);

it("gives a visitor the day and the time, never the length of the meeting", () => {
  expect(html).toContain("Domingo 22 de noviembre");
  expect(html).toContain("10:00");
  expect(html).not.toMatch(/Duración|1 h 15|min</);
});

it("lists the following meetings as whole rows with a date tile", () => {
  expect(html).toContain('href="/reuniones/m2"');
  expect(html).toContain("date-tile");
  expect(html).toContain("29");
});

it("keeps the link to the public schedule of the next meeting", () => {
  expect(html).toContain('href="/reuniones/m1"');
});

it("takes the tile day in the meeting's own time zone", () => {
  // 01:30 UTC is still the previous evening in Buenos Aires.
  expect(
    meetingDateKey("2026-11-30T01:30:00Z", "America/Argentina/Buenos_Aires"),
  ).toBe("2026-11-29");
});

it("offers «Agendar» always, and «Cómo llegar» only when the church has an address", () => {
  const withAddress = renderToStaticMarkup(
    createElement(UpcomingMeetings, {
      next: meeting("m1", "2026-11-22T13:00:00Z"),
      later: [],
      address: "Av. Siempre Viva 742",
    }),
  );
  expect(withAddress).toContain("Agendar");
  expect(withAddress).toContain("https://calendar.google.com/calendar/render");
  expect(withAddress).toContain("Cómo llegar");
  expect(withAddress).toContain(
    "https://www.google.com/maps/search/?api=1&amp;query=Av.%20Siempre%20Viva%20742",
  );
  expect(html).toContain("Agendar");
  expect(html).not.toContain("Cómo llegar");
});

it("adds the public title to a following meeting only when it has one", () => {
  const titled = renderToStaticMarkup(
    createElement(UpcomingMeetings, {
      next: meeting("m1", "2026-11-22T13:00:00Z"),
      later: [
        meeting("m2", "2026-11-29T13:00:00Z"),
        meeting("m3", "2026-11-29T22:00:00Z"),
      ],
      laterTitles: { m2: "Culto de Navidad" },
    }),
  );
  expect(titled.replace(/<[^>]+>|<!-- -->/g, "")).toContain(
    "10:00 · Culto de Navidad",
  );
  expect(titled.match(/Culto de Navidad/g)).toHaveLength(1);
  expect(html).not.toContain(" · ");
});
