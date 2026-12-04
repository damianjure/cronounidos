import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { CalendarMonth, MonthNav } from "@/components/calendar/calendar-month";
import { monthRange } from "@/lib/calendar/model";

const range = monthRange("2026-10");
const day = (canCreate: boolean) =>
  renderToStaticMarkup(
    h(CalendarMonth, {
      meetings: [],
      range,
      canCreate,
      initialDay: "2026-10-18",
    }),
  ).replaceAll("<!-- -->", "");

it("month navigation shows chevrons around Hoy and keeps its accessible names", () => {
  const html = renderToStaticMarkup(
    h(MonthNav, { previous: "2026-09", next: "2026-11" }),
  );
  expect(html).toContain(">Hoy<");
  expect(html).not.toMatch(/[‹›]/);
  expect(html.match(/lucide-chevron-(left|right)/g)).toEqual([
    "lucide-chevron-left",
    "lucide-chevron-right",
  ]);
  expect(html).toContain('aria-label="Mes anterior"');
  expect(html).toContain('aria-label="Hoy, mes actual"');
  expect(html).toContain('aria-label="Mes siguiente"');
  expect(html).toContain('href="/calendario?month=2026-09"');
  expect(html).toContain('href="/calendario?month=2026-11"');
  expect(html).toContain('href="/calendario"');
});

it("a day without meetings says so and offers to create one for that date", () => {
  const html = day(true);
  // Said once, under the date: the card does not repeat it.
  expect(html.match(/>Sin reuniones<\/small>/g)).toHaveLength(1);
  expect(html).not.toContain("No hay reuniones este día");
  expect(html).toContain("+ Crear reunión para el 18 de octubre");
  expect(html).toContain(
    'href="/cronograma/nueva?date=2026-10-18&amp;volver=calendario"',
  );
});

it("someone who cannot create sees the empty day but no create button", () => {
  const html = day(false);
  expect(html).toMatch(/>Sin reuniones<\/small>/);
  expect(html).not.toContain("+ Crear reunión para el");
});

// V2 E13 · S11 (regression guard, already green): the accessible name of «Hoy»
// contains its visible text (WCAG 2.5.3, label in name).
it("«Hoy» has an accessible name that starts with its visible text", () => {
  const html = renderToStaticMarkup(
    h(MonthNav, { previous: "2026-09", next: "2026-11" }),
  );
  const label = html.match(/aria-label="(Hoy[^"]*)"/)?.[1];
  expect(label).toBeDefined();
  expect(label!.startsWith("Hoy")).toBe(true);
});
