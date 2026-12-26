import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { CalendarMonth } from "@/components/calendar/calendar-month";
import { MobileLayoutContext } from "@/components/use-mobile-layout";
import { monthRange } from "@/lib/calendar/model";

// WCAG 2.5.3 (cierre V2): el nombre accesible del enlace de una reunión
// contiene el texto visible («10:00 · Título») tal como se lee, en orden.
const meeting = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Reunión de domingo",
  date: "2026-11-15",
  startLocalTime: "10:00",
  status: "published",
  typeName: "Culto",
  typeColor: "#000000",
  total: 5,
  confirmed: 5,
  criticalMissing: false,
  draft: false,
};
it("el enlace de la reunión empieza por la hora y el título visibles", () => {
  const html = renderToStaticMarkup(
    h(
      MobileLayoutContext.Provider,
      { value: false },
      h(CalendarMonth, {
        meetings: [meeting as never],
        range: monthRange("2026-11"),
        canCreate: false,
        today: "2026-11-01",
        initialDay: "2026-11-15",
      }),
    ),
  );
  const labels = [
    ...html.matchAll(/class="calendar-meeting"[^>]*aria-label="([^"]+)"/g),
  ].map((m) => m[1]);
  expect(labels.length).toBeGreaterThan(0);
  for (const label of labels)
    expect(label.startsWith("10:00 · Reunión de domingo")).toBe(true);
});
