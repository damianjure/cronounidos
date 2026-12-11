// Design sweep 08/12/2026 (owner approved «Dale directo»): three failures of
// scripts/auditar-diseno.mjs against «Reglas medibles del Estándar».
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PublicAgenda } from "@/components/public-agenda";

const css = readFileSync("src/app/globals.css", "utf8");

describe("A. «No encontramos…» card title", () => {
  it("is an h1 sized 28 px, 36 from 768 px, after the 20 px card rules", () => {
    const card = css.lastIndexOf("\n.main.estandar .empty-state-page h1 {");
    const rule = css.lastIndexOf(
      ".main .empty-state-page h1, .main.estandar .empty-state-page h1 { font-size: var(--text-xl); }",
    );
    expect(rule).toBeGreaterThan(card);
    expect(css.slice(rule)).toContain(
      "@media (min-width: 768px) { .main .empty-state-page h1, .main.estandar .empty-state-page h1 { font-size: var(--text-2xl); } }",
    );
  });
});

describe("B. public agenda day title", () => {
  it("stays an h2 (a section title per day) and is sized 20 px", () => {
    const html = renderToStaticMarkup(
      createElement(PublicAgenda, {
        rows: [
          {
            meeting_id: "m1",
            starts_at: "2026-12-20T13:00:00Z",
            timezone: "America/Argentina/Buenos_Aires",
            activity: "Bienvenida",
            duration_seconds: 600,
            sort_order: 1,
          },
        ],
        individual: true,
      }),
    );
    expect(html).toContain("<h2>");
    const block = css.match(/\.public-agenda h2 \{[^}]*\}/)?.[0] ?? "";
    expect(block).toContain("font-size: var(--text-lg)");
  });
});

describe("C. /mi-area without a team", () => {
  it("shows its empty text inside EmptyState, not as a loose paragraph", () => {
    const src = readFileSync("src/app/(interno)/mi-area/page.tsx", "utf8");
    expect(src).not.toContain('<p className="muted">Sin equipo asignado.</p>');
    expect(src).toMatch(/<EmptyState[^>]*title="Sin equipo asignado"/);
  });
});
