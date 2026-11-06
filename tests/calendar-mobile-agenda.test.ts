import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { CalendarMonth } from "@/components/calendar/calendar-month";
import { MobileLayoutContext } from "@/components/use-mobile-layout";
import { monthRange } from "@/lib/calendar/model";

const range = monthRange("2026-11");
const render = (mobile: boolean) =>
  renderToStaticMarkup(
    h(
      MobileLayoutContext.Provider,
      { value: mobile },
      h(CalendarMonth, {
        meetings: [],
        range,
        canCreate: true,
        initialDay: "2026-11-13",
      }),
    ),
  );
const css = readFileSync("src/app/globals.css", "utf8");

it("on a phone the day is chosen from the grid only, with no duplicate native select", () => {
  const html = render(true);
  expect(html).not.toContain('aria-label="Día seleccionado"');
  expect(html).toContain("Agenda del día seleccionado");
  expect(html).toContain("Ver reuniones del 13 de noviembre");
  expect(html).toContain("+ Crear reunión para el 13 de noviembre");
});

it("on desktop the keyboard-friendly day select stays", () => {
  expect(render(false)).toContain('aria-label="Día seleccionado"');
});

it("phone cells are 44px tall and keep the day button at least 44px", () => {
  expect(css).toMatch(
    /\.calendar-day \{ position: relative; min-height: 44px; \}/,
  );
  expect(css).toMatch(/\.calendar-day-select \{[^}]*min-height: 44px/);
});

it("the agenda title keeps room above the bottom navigation when scrolled into view", () => {
  expect(css).toMatch(
    /\.calendar-selected-day h3 \{ scroll-margin-bottom: calc\(var\(--bottom-nav-h\)/,
  );
});
