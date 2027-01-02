import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import {
  CalendarLegend,
  CalendarMonth,
} from "@/components/calendar/calendar-month";
import { monthRange, type CalendarMeeting } from "@/lib/calendar/model";
import { cssValue } from "./helpers/css-rules";

const range = monthRange("2026-10");
const meeting = (
  n: number,
  date: string,
  confirmed: number,
  total: number,
  color: string,
) =>
  ({
    id: `70000000-0000-4000-8000-00000000000${n}`,
    title: `Encuentro ficticio ${n}`,
    date,
    typeName: "Dominical",
    typeColor: color,
    confirmed,
    total,
    criticalMissing: false,
    draft: false,
    pending: 0,
    unavailable: 0,
    vacant: 0,
    hasDraftChanges: false,
  }) as unknown as CalendarMeeting;
const html = (meetings: CalendarMeeting[]) =>
  renderToStaticMarkup(
    h(CalendarMonth, {
      meetings,
      range,
      canCreate: false,
      today: "2026-10-01",
      initialDay: "2026-10-18",
    }),
  ).replaceAll("<!-- -->", "");
const cell = (out: string, day: string) =>
  out.split("<section").find((s) => s.includes(`aria-label="${day}"`)) ?? "";

// Owner, 02/01/2027: the day itself is painted and a badge says how many people
// are missing. Neither the type nor the coverage color goes on them.
it("a day with meetings is painted, once, however many it has", () => {
  const out = html([
    meeting(1, "2026-10-18", 10, 10, "#336699"),
    meeting(2, "2026-10-18", 10, 10, "#336699"),
  ]);
  expect(cell(out, "2026-10-18")).toContain('data-busy="true"');
  expect(cell(out, "2026-10-18")).not.toContain("calendar-day-missing");
  expect(cell(out, "2026-10-19")).not.toContain("data-busy");
});

it("the badge adds up who is missing in all the day's meetings", () => {
  const out = cell(
    html([
      meeting(1, "2026-10-18", 9, 10, "#336699"),
      meeting(2, "2026-10-18", 4, 6, "#336699"),
    ]),
    "2026-10-18",
  );
  // Decorative: the day's button already says it in words.
  expect(out).toContain(
    '<span class="calendar-day-missing" aria-hidden="true">3</span>',
  );
});

it("the marks are for the phone grid only, and big enough to read", () => {
  const phone = /max-width:\s*700px/;
  expect(cssValue(".calendar-day-missing", "display")).toBe("none");
  expect(cssValue(".calendar-day-missing", "display", phone)).toBe(
    "inline-grid",
  );
  expect(cssValue(".calendar-grid", "--calendar-day", phone)).toBe(
    "min(2.125rem, 40px)",
  );
  // A chosen day keeps its edge only: a fill would hide the painted number.
  expect(
    cssValue('.calendar-day-select[aria-pressed="true"]', "background", phone),
  ).toBe("transparent");
});

it("the color legend and the type key show from tablet up only", () => {
  const out = renderToStaticMarkup(h(CalendarLegend));
  expect(out).toMatch(/<p class="muted calendar-legend">[^<]*verde 90%/);
  expect(out).not.toContain("<details");
  const phone = /max-width:\s*700px/;
  expect(cssValue(".calendar-legend", "display", phone)).toBe("none");
  expect(cssValue(".calendar-types", "display", phone)).toBe("none");
  expect(cssValue(".calendar-day-count", "display", phone)).toBe("none");
});

it("phone cells are 44px or more, with the number under the badge", () => {
  const phone = /max-width:\s*700px/;
  expect(cssValue(".calendar-day", "min-height", phone)).toBe("44px");
  expect(
    cssValue(".calendar-day h3 .calendar-day-select", "align-items", phone),
  ).toBe("flex-end");
});

it("the in-cell create link no longer stretches phone cells", () => {
  const phone = /max-width:\s*700px/;
  expect(cssValue(".calendar-day .calendar-add", "position", phone)).toBe(
    "absolute",
  );
  expect(
    cssValue(".calendar-day .calendar-add:focus-visible", "width", phone),
  ).toBe("44px");
});
