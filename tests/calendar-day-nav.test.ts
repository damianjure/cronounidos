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
      today: "2026-10-01",
      initialDay: "2026-10-18",
    }),
  ).replaceAll("<!-- -->", "");

it("month navigation shows Hoy before the chevrons and keeps its accessible names", () => {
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

// It only leads somewhere from another month. First in the row, so the arrows
// stay still under the finger when it shows up.
it("«Hoy» is only there from another month, before both arrows", () => {
  const nav = (isCurrent: boolean) =>
    renderToStaticMarkup(
      h(MonthNav, { previous: "2026-09", next: "2026-11", isCurrent }),
    );
  expect(nav(true)).not.toContain("Hoy");
  expect(nav(true)).toContain('aria-label="Mes siguiente"');
  const away = nav(false);
  expect(away.indexOf("Hoy")).toBeGreaterThan(0);
  expect(away.indexOf("Hoy")).toBeLessThan(away.indexOf("Mes anterior"));
});

it("a day without meetings says so and offers to create one for that date", () => {
  const html = day(true);
  // Said once, under the date.
  expect(html.match(/>Sin reuniones<\/p>/g)).toHaveLength(1);
  expect(html).not.toContain("No hay reuniones este día");
  expect(html).toContain("+ Crear reunión para el 18 de octubre");
  expect(html).toContain(
    'href="/cronograma/nueva?date=2026-10-18&amp;volver=calendario"',
  );
});

it("someone who cannot create sees the empty day but no create button", () => {
  const html = day(false);
  expect(html).toMatch(/>Sin reuniones<\/p>/);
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
