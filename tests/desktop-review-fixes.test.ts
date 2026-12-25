import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { CalendarMonth } from "@/components/calendar/calendar-month";
import { monthRange } from "@/lib/calendar/model";
import { readAppCss } from "./helpers/app-css";

const css = readAppCss();
// Everything under the block that groups the desktop review fixes.
const desktop = css.slice(css.indexOf("/* Desktop review 08/12/2026"));
const shell = String.raw`\.shell:not\(\[data-preview="mobile"\]\) `;
const rule = (selector: string, declaration: string) =>
  expect(desktop).toMatch(
    new RegExp(`${shell}${selector} \\{[^}]*${declaration}`),
  );

it("a person row is one full-width link with hover feedback", () => {
  rule(String.raw`\.directory-person > a`, "grid-column: 1 / -1;");
  rule(
    String.raw`\.directory-person > a:hover`,
    "background: var\\(--wash\\);",
  );
  rule(
    String.raw`\.directory-person > \.directory-contact`,
    "pointer-events: none;",
  );
});

it("team pills wrap instead of being cut", () => {
  rule(String.raw`\.filter-pills`, "flex-wrap: wrap;");
});

it("«no contact» is only claimed to whoever can read every contact", () => {
  const page = readFileSync("src/app/(interno)/personas/page.tsx", "utf8");
  expect(page).toContain("return contact || mayEditContacts ? (");
});

it("month names break inside the cell instead of being clipped", () => {
  rule(String.raw`\.calendar-day \.calendar-meeting strong`, "hyphens: auto;");
  rule(
    String.raw`\.calendar-day \.calendar-meeting small`,
    "white-space: normal;",
  );
});

it("the legend sits under the month and the selected day stays in view", () => {
  rule(String.raw`\.calendar-panel > \.calendar-legend`, "order: 1;");
  rule(
    String.raw`\.calendar-month-layout \.calendar-selected-day`,
    "position: sticky;",
  );
  rule(
    String.raw`\.calendar-selected-day \.calendar-meeting`,
    "padding: var\\(--space-2\\) var\\(--space-3\\);",
  );
});

it("a day with two meetings lists both without a fold", () => {
  const meetings = ["Uno", "Dos"].map((title, index) => ({
    id: String(index),
    title,
    date: "2026-11-13",
    status: "published",
  })) as unknown as Parameters<typeof CalendarMonth>[0]["meetings"];
  const html = renderToStaticMarkup(
    h(CalendarMonth, {
      meetings,
      range: monthRange("2026-11"),
      canCreate: false,
      initialDay: "2026-11-01",
    }),
  );
  expect(html).toContain('class="calendar-day-pair"');
  expect(html).not.toContain("<details");
  expect(css).toMatch(/\.calendar-day > \.calendar-day-pair/);
});
