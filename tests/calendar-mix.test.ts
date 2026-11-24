import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import {
  CalendarMonth,
  CalendarTypeKey,
  calendarTypeKey,
} from "@/components/calendar/calendar-month";
import { monthRange, type CalendarMeeting } from "@/lib/calendar/model";

const meeting = (id: string, typeName: string | null, typeColor: string) =>
  ({
    id,
    title: id,
    date: "2026-11-22",
    typeName,
    typeColor,
    draft: false,
    hasDraftChanges: false,
    total: 0,
    confirmed: 0,
    pending: 0,
    unavailable: 0,
    vacant: 0,
    criticalMissing: false,
  }) as unknown as CalendarMeeting;

it("the type key lists each type once, in order, with its dot color", () => {
  const list = [
    meeting("a", "Culto", "#112233"),
    meeting("b", "Ensayo", "#445566"),
    meeting("c", "Culto", "#112233"),
    meeting("d", null, "#778899"),
  ];
  expect(calendarTypeKey(list)).toEqual([
    { name: "Culto", color: "#112233" },
    { name: "Ensayo", color: "#445566" },
    { name: "Sin tipo", color: "#778899" },
  ]);
  const html = renderToStaticMarkup(h(CalendarTypeKey, { meetings: list }));
  expect(html).toContain("Tipos de reunión");
  expect(html).toContain("background:#112233");
});

it("with no meetings there is no type key", () => {
  expect(renderToStaticMarkup(h(CalendarTypeKey, { meetings: [] }))).toBe("");
});

it("the chosen day is a card with its date tile and count; the empty hint shows only if the month has meetings", () => {
  const range = monthRange("2026-11");
  const render = (meetings: CalendarMeeting[]) =>
    renderToStaticMarkup(
      h(CalendarMonth, {
        meetings,
        range,
        canCreate: false,
        initialDay: "2026-11-18",
      }),
    );
  const withMeetings = render([meeting("a", "Culto", "#112233")]);
  expect(withMeetings).toContain("calendar-day-head");
  expect(withMeetings).toContain("Miércoles, 18 de noviembre");
  expect(withMeetings).toContain("Sin reuniones");
  expect(withMeetings).toContain("Tocá un día con punto para ver su agenda");
  expect(render([])).not.toContain("Tocá un día con punto");
});
