import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { readFileSync } from "node:fs";
import { PrintSheet } from "@/components/agenda/print-sheet";
const blocks = [
  {
    id: "b1",
    name: "Alabanza",
    start: "10:00",
    durationSeconds: 1200,
    people: [],
    teams: [
      {
        id: "t1",
        name: "Música",
        people: [{ id: "p1", name: "Ana Ficticia", role: "Voz" }],
      },
    ],
    sections: [
      { title: "Canciones", items: [{ id: "s1", title: "Canción de prueba" }] },
      {
        title: "Notas",
        items: [{ id: "n1", title: "Indicaciones", text: "Entrar suave" }],
      },
    ],
  },
];
it("prints every activity with time, duration, teams and authorized content", () => {
  const html = renderToStaticMarkup(
    createElement(PrintSheet, { title: "Domingo", date: "2029-12-09", blocks }),
  );
  expect(html).toContain('class="print-only print-sheet"');
  expect(html).toContain("Domingo · 9 de diciembre de 2029");
  expect(html).toContain("10:00");
  expect(html).toContain("Alabanza");
  expect(html).toContain("20 min");
  expect(html).toContain("Música: Ana Ficticia (Voz)");
  expect(html).toContain("Canción de prueba");
  expect(html).toContain("Entrar suave");
});
it("print styles hide the app chrome and show only the sheet", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const print = css.slice(css.indexOf("@media print"));
  for (const selector of [".sidebar", ".topbar", ".bottom-nav", ".no-print"])
    expect(print).toContain(selector);
  expect(css).toMatch(/\.print-only\s*\{\s*display:\s*none/);
});
