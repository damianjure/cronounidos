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
      initialDay: "2026-10-18",
    }),
  ).replaceAll("<!-- -->", "");
const cell = (out: string, day: string) =>
  out.split("<section").find((s) => s.includes(`aria-label="${day}"`)) ?? "";

// DECISIONS 10/12/2026: «En el mes, un punto neutro indica que hay reuniones y
// el azul marca el día elegido; los estados se leen en texto.»
it("a day with a meeting shows one neutral dot, with no type or coverage color", () => {
  const out = cell(
    html([meeting(1, "2026-10-18", 9, 10, "#336699")]),
    "2026-10-18",
  );
  // The phone's dots (the approved canvas); desktop chips keep their own card.
  const dots = out.match(
    /<span class="calendar-day-dots"[^]*?<\/span><\/span>/,
  )![0];
  expect(dots.match(/class="calendar-dot"/g)).toHaveLength(1);
  expect(dots).not.toContain("background:");
  expect(dots).not.toContain("data-coverage");
  // Decorative: the meeting's name and coverage are read from the selected-day card.
  expect(out).toMatch(
    /class="calendar-day-dots"[^>]*aria-hidden="true"|aria-hidden="true"[^>]*class="calendar-day-dots"/,
  );
});

it("a day with several meetings still shows one dot, without a +N count", () => {
  const many = [1, 2, 3, 4, 5].map((n) =>
    meeting(n, "2026-10-18", n, 10, "#336699"),
  );
  const out = cell(html(many), "2026-10-18");
  expect(out.match(/class="calendar-dot"/g)).toHaveLength(1);
  expect(out).not.toContain("+4");
});

it("an empty day has no dots", () => {
  expect(cell(html([]), "2026-10-18")).not.toContain("calendar-dot");
});

it("the legend line shows from tablet up and the fold only on phones", () => {
  const out = renderToStaticMarkup(h(CalendarLegend));
  expect(out).toMatch(/<p class="muted calendar-legend">[^<]*verde 90%/);
  expect(out).toContain("calendar-legend-fold");
  const phone = /max-width:\s*700px/;
  expect(cssValue(".calendar-legend", "display", phone)).toBe("none");
  expect(
    cssValue(".calendar-legend-fold", "display", /min-width:\s*701px/),
  ).toBe("none");
  expect(cssValue(".calendar-day-count", "display", phone)).toBe("none");
});

it("phone cells are 44px: the number sits on top and the dots at the bottom", () => {
  const phone = /max-width:\s*700px/;
  expect(cssValue(".calendar-day", "min-height", phone)).toBe("44px");
  expect(
    cssValue(".calendar-day h3 .calendar-day-select", "align-items", phone),
  ).toBe("flex-start");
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
