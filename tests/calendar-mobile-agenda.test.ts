import { resolveDesignTokens } from "./helpers/css-rules";
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { CalendarMonth } from "@/components/calendar/calendar-month";
import { MobileLayoutContext } from "@/components/use-mobile-layout";
import { monthRange } from "@/lib/calendar/model";
import { readAppCss } from "./helpers/app-css";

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
        today: "2026-11-01",
        initialDay: "2026-11-13",
      }),
    ),
  );
const css = readAppCss();

it("the day is chosen from the grid only, on a phone and on desktop", () => {
  for (const mobile of [true, false]) {
    const html = render(mobile);
    expect(html).not.toContain("<select");
    expect(html).not.toContain("Día seleccionado");
    expect(html).toContain("Reuniones del día");
    expect(html).toContain("Ver reuniones del 13 de noviembre");
    expect(html).toContain("+ Crear reunión para el 13 de noviembre");
  }
  expect(css).not.toContain(".calendar-selected-day > .field");
});

it("phone cells are 44px tall and keep the day button at least 44px", () => {
  expect(css).toMatch(
    /\.calendar-day \{ position: relative; min-height: 44px; \}/,
  );
  expect(css).toMatch(/\.calendar-day-select \{[^}]*min-height: 44px/);
});

it("the agenda title keeps room above the bottom navigation when scrolled into view", () => {
  expect(resolveDesignTokens(css)).toMatch(
    /\.calendar-selected-day h3 \{ scroll-margin-bottom: calc\(var\(--bottom-nav-h\) \+ 176px/,
  );
});

it("the selected day's meetings dropdown arrives open", () => {
  const three = [
    { id: "a", title: "Uno", date: "2026-11-13", status: "published" },
    { id: "b", title: "Dos", date: "2026-11-13", status: "published" },
    { id: "c", title: "Tres", date: "2026-11-13", status: "published" },
  ] as unknown as Parameters<typeof CalendarMonth>[0]["meetings"];
  const html = renderToStaticMarkup(
    h(CalendarMonth, {
      meetings: three,
      range,
      canCreate: false,
      today: "2026-11-01",
      initialDay: "2026-11-13",
    }),
  );
  expect(html).toMatch(
    /<details open=""><summary aria-label="3 reuniones el 2026-11-13"/,
  );
});
