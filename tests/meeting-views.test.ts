import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { MeetingViews } from "@/components/meeting-views";

// DECISIONS 10/12/2026: «Una sola entrada «Reuniones» con la elección
// «Calendario / Lista» visible arriba.»
const render = (current: "calendario" | "lista", month?: string) =>
  renderToStaticMarkup(createElement(MeetingViews, { current, month }));

it("offers Calendario and Lista, in that order, marking the current one", () => {
  const html = render("calendario");
  expect(html).toContain('aria-label="Vista de reuniones"');
  expect(html.indexOf(">Calendario<")).toBeLessThan(html.indexOf(">Lista<"));
  expect(html).toMatch(/aria-current="page" href="\/calendario">Calendario</);
  expect(html).toMatch(/href="\/cronograma">Lista</);
  expect(html).not.toMatch(/aria-current="page" href="\/cronograma"/);
});

it("marks Lista on the list and keeps the month when going to the calendar", () => {
  const html = render("lista", "2029-11");
  expect(html).toMatch(
    /aria-current="page" href="\/cronograma\?month=2029-11">Lista</,
  );
  expect(html).toMatch(/href="\/calendario\?month=2029-11">Calendario</);
  expect(render("calendario", "2029-11")).toContain(
    'href="/cronograma?month=2029-11">Lista</a>',
  );
});
