import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { UndoCard } from "@/components/music/undo-card";

const offer = {
  entryId: "30000000-0000-4000-8000-000000000001",
  actorName: "Ana R.",
  at: "2026-12-12T11:55:00Z",
};
const now = new Date("2026-12-12T12:00:00Z");
const render = (over: Partial<Parameters<typeof UndoCard>[0]> = {}) =>
  renderToStaticMarkup(
    createElement(UndoCard, {
      offer,
      action: async () => {},
      fields: { songId: "song-1", keep_q: "Camino" },
      note: "Vuelve la letra anterior.",
      now,
      ...over,
    }),
  );

describe("UndoCard", () => {
  it("says who changed it and when, with a Deshacer button and the note", () => {
    const html = render();
    expect(html).toContain('<p class="muted">Ana R. · hace 5 min</p>');
    expect(html).not.toContain("Último cambio");
    expect(html).toContain("Deshacer</button>");
    expect(html).toContain("Vuelve la letra anterior.");
    expect(html).toContain('aria-label="Deshacer el último cambio"');
  });

  it("puts the button and the note in one row under the status line", () => {
    const html = render();
    expect(html).toMatch(
      /<p class="muted">Ana R\.[^<]*<\/p><div class="undo-row"><form[\s\S]*<\/form><p class="muted">Vuelve la letra anterior\.<\/p><\/div>/,
    );
  });

  it("draws no note when there is none", () => {
    const html = render({ note: undefined });
    expect(html).toContain("Deshacer</button>");
    expect(html).not.toContain("Vuelve la letra anterior.");
    expect(html.match(/<p class="muted">/g)).toHaveLength(1);
  });

  it("sends the entry and the extra fields as hidden inputs", () => {
    const html = render();
    expect(html).toContain(`name="entryId" value="${offer.entryId}"`);
    expect(html).toContain('name="songId" value="song-1"');
    expect(html).toContain('name="keep_q" value="Camino"');
  });

  it("falls back to «Alguien» and drops an unreadable date", () => {
    const html = render({ offer: { ...offer, actorName: null, at: "no" } });
    expect(html).toContain('<p class="muted">Alguien</p>');
  });
});
