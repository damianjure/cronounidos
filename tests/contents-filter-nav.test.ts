import { createElement } from "react";
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ContentsByMeeting } from "@/components/contents/by-meeting-view";

// The global rule that colours action links skips anything inside a <nav>.
// The current filter chip sets its own text colour, so its links must live in
// one; otherwise the text takes the accent colour and vanishes on the fill.
it("keeps the upcoming-meetings filter links inside a nav", () => {
  const html = renderToStaticMarkup(
    createElement(ContentsByMeeting, {
      upcoming: [],
      past: [],
      period: "proximas",
      onlyMissing: false,
    }),
  );
  const filter = html.match(/<nav class="filter-pills"[^>]*>(.*?)<\/nav>/s);
  expect(filter).not.toBeNull();
  // One row: Próximas · Con faltantes N · Pasadas, the current one marked.
  expect(filter![1]).toContain('aria-current="page"');
  const labels = [...filter![1].matchAll(/<a [^>]*>([^<]+)</g)].map(
    (x) => x[1],
  );
  expect(labels).toEqual(["Próximas", "Con faltantes 0", "Pasadas"]);
});

it("draws each upcoming meeting with its state and what is there, missing and optional", () => {
  const meeting = {
    id: "m1",
    title: "Reunión dominical",
    date: "2026-11-22",
    status: "draft",
    series: null,
    message: null,
    songs: 4,
    songsWithoutLyrics: 1,
    announcements: 0,
    resources: 0,
    blocks: [],
    missing: ["Falta mensaje", "1 canción sin letra"],
  };
  const html = renderToStaticMarkup(
    createElement(ContentsByMeeting, {
      upcoming: [meeting, { ...meeting, id: "m2", missing: [] }],
      past: [],
      period: "proximas",
      onlyMissing: false,
    }),
  );
  expect(html).toContain("Faltan 2");
  expect(html).toContain("Completo");
  expect(html).toContain("Falta mensaje");
  expect(html).toContain("Canciones (4)");
  expect(html).toContain("Anuncios (0)");
  expect(html).toContain("Recursos (0)");
  expect(html).toContain("(opcional)");
  expect(html).toContain("Borrador");
});

// Audit 29/12/2026: a meeting with nothing loaded read «Completo».
it("«Completo» needs contents: with nothing loaded it says «Sin contenidos»", () => {
  const empty = {
    id: "m1",
    title: "Reunión ficticia",
    date: "2026-11-22",
    status: "draft",
    series: "Raíces",
    message: null,
    songs: 0,
    songsWithoutLyrics: 0,
    announcements: 0,
    resources: 0,
    blocks: [],
    missing: [] as string[],
  };
  const draw = (over: Partial<typeof empty> = {}) =>
    renderToStaticMarkup(
      createElement(ContentsByMeeting, {
        upcoming: [{ ...empty, ...over }],
        past: [],
        period: "proximas",
        onlyMissing: false,
      }),
    );
  expect(draw()).toContain("Sin contenidos");
  expect(draw()).not.toContain("Completo");
  // It is not a gap: the filter counts the same as always.
  expect(draw()).toContain("Con faltantes 0");
  for (const over of [{ songs: 1 }, { announcements: 1 }, { resources: 1 }]) {
    expect(draw(over)).toContain("Completo");
    expect(draw(over)).not.toContain("Sin contenidos");
  }
  const missing = draw({ missing: ["Sin canciones"] });
  expect(missing).toContain("Falta 1");
  expect(missing).not.toContain("Sin contenidos");
});
