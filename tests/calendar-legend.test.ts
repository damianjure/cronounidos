import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import {
  CalendarLegend,
  MeetingLink,
} from "@/components/calendar/calendar-month";
import type { CalendarMeeting } from "@/lib/calendar/model";

it("the legend names each color in words, in a line and in a phone fold", () => {
  const html = renderToStaticMarkup(createElement(CalendarLegend));
  const line = html.match(/<p class="muted calendar-legend">([^]*?)<\/p>/)![1];
  for (const text of [
    "Borde = cobertura",
    "verde 90% o más y críticos confirmados",
    "naranja 60–89% o falta un crítico",
    "rojo menos de 60%",
    "gris sin puestos",
    "Punto = hay reuniones",
    "en escritorio, el punto de cada reunión muestra su tipo",
  ])
    expect(line).toContain(text);
  const fold = html.match(
    /<details class="muted calendar-legend-fold">([^]*?)<\/details>/,
  )![1];
  expect(fold).toContain("<summary>¿Qué significan los colores?</summary>");
  expect(fold).not.toContain(" open");
  for (const text of [
    "Verde: 90% o más y críticos confirmados",
    "Naranja: 60–89% o falta un crítico",
    "Rojo: menos de 60%",
    "Gris: sin puestos",
    "Punto = hay reuniones",
    "en escritorio, el punto de cada reunión muestra su tipo",
  ])
    expect(fold).toContain(text);
});

const meeting = (confirmed: number, total: number, criticalMissing = false) =>
  ({
    id: "70000000-0000-4000-8000-000000000001",
    title: "Encuentro ficticio",
    date: "2099-11-01",
    typeName: "Dominical",
    typeColor: "#336699",
    confirmed,
    total,
    criticalMissing,
    draft: false,
    pending: 0,
    unavailable: 0,
    vacant: 0,
    hasDraftChanges: false,
  }) as unknown as CalendarMeeting;
const link = (m: CalendarMeeting) =>
  renderToStaticMarkup(createElement(MeetingLink, { meeting: m }));

it("coverage is the border and the type is a plain dot, not a split circle", () => {
  const html = link(meeting(9, 10));
  expect(html).not.toContain("conic-gradient");
  expect(html).toContain('data-coverage="green"');
  expect(html).toMatch(/class="calendar-indicator"[^>]*background:#336699/);
  expect(link(meeting(9, 10, true))).toContain('data-coverage="yellow"');
  expect(link(meeting(5, 10))).toContain('data-coverage="red"');
  expect(link(meeting(0, 0))).toContain('data-coverage="gray"');
  // The accessible name still carries the state in words.
  expect(html).toContain("90% · 9/10 confirmados");
});
