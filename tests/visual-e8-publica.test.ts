import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { UpcomingMeetings } from "../src/components/upcoming-meetings";

// E8 · option 16: the public agenda opens with a navy header (the emphasis
// card) and shows the public program of the next meeting right away. It uses
// only the public rows the page already reads: no people, no internal notes.
const zone = "America/Argentina/Buenos_Aires";
const next = {
  id: "m1",
  startsAt: "2026-12-13T13:00:00Z",
  endsAt: Date.parse("2026-12-13T14:30:00Z"),
  timezone: zone,
  durationSeconds: 5400,
  running: null,
};
const row = (i: number, activity: string, startsAt: string, free = false) => ({
  meeting_id: "m1",
  activity,
  starts_at: startsAt,
  duration_seconds: 600,
  timezone: zone,
  sort_order: i,
  is_free: free,
});
const html = renderToStaticMarkup(
  createElement(UpcomingMeetings, {
    next,
    later: [],
    program: [
      row(1, "Bienvenida", "2026-12-13T13:00:00Z"),
      row(2, "Alabanza", "2026-12-13T13:05:00Z"),
      row(3, "Prédica", "2026-12-13T13:37:00Z"),
    ],
  }),
);

it("opens with the next meeting in the emphasis header", () => {
  expect(html).toMatch(/<section class="panel upcoming-next">/);
  expect(html).toContain('<p class="upcoming-kicker">Próxima reunión</p>');
  expect(html).toContain("Domingo 13 de diciembre");
});

it("shows the public program with each start time, in order", () => {
  expect(html).toContain('<h2 id="upcoming-program-title">El programa</h2>');
  const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  expect(text).toContain("10:00 Bienvenida 10:05 Alabanza 10:37 Prédica");
});

it("still never says how long the meeting is", () => {
  expect(html).not.toMatch(/Duración|1 h 30|min</);
});

it("keeps the full schedule one tap away as a text link", () => {
  expect(html).toContain('class="button-text" href="/reuniones/m1"');
});

it("paints the header with the emphasis tokens", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  expect(css).toContain(
    ".upcoming-next { background: var(--emphasis-bg); color: var(--emphasis-fg); border-color: var(--emphasis-edge); }",
  );
});
