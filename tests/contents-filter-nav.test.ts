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
