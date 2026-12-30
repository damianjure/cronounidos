import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { cssValue } from "./helpers/css-rules";

vi.mock("@/app/(interno)/cronograma/[id]/actions", () => ({
  addParallelProgram: vi.fn(),
}));
import { ParallelPrograms } from "@/components/editor/parallel-programs";
import { readAppCss } from "./helpers/app-css";

// DESIGN.md «Estándar de pantalla»: sheet titles, header subtitle, tab text,
// back links and card rhythm (decided 22/12/2026).
const src = (path: string) => readFileSync(path, "utf8");
const css = readAppCss();
const app = "src/app/(interno)";

describe("sheet titles", () => {
  it("speak like a section, 18/800", () => {
    expect(cssValue(".detail-sheet-header h2", "font-size")).toBe(
      "var(--text-section)",
    );
    expect(cssValue(".detail-sheet-header h2", "font-weight")).toBe(
      "var(--weight-heavy)",
    );
  });
});

describe("tab text", () => {
  it("has no smaller variant, however many tabs there are", () => {
    for (const rule of css.match(/[^{}\n]*\.section-tabs[^{}]*\{[^}]*\}/g) ??
      [])
      expect(rule).not.toMatch(/font-size/);
  });

  it("keeps the selected meeting tab in view", () => {
    expect(src("src/components/meeting/meeting-nav.tsx")).toContain(
      "<ScrollCurrentIntoView />",
    );
  });
});

describe("Administración headers", () => {
  it.each(["reportes", "historial", "diagnostico", "iglesia"])(
    "%s puts nothing between the title and the tabs",
    (screen) => {
      const page = src(`${app}/administracion/${screen}/page.tsx`);
      const heading = page.indexOf("<h1>");
      const tabs = page.indexOf("<AdminTabs", heading);
      expect(tabs).toBeGreaterThan(heading);
      expect(page.slice(heading, tabs)).not.toMatch(/<p[\s>]|<details/);
    },
  );
});

describe("back links name their destination", () => {
  it.each([
    "cronograma/[id]/resumen",
    "cronograma/[id]/compartir",
    "cronograma/catalogos",
  ])("%s says «Reuniones»", (screen) => {
    const page = src(`${app}/${screen}/page.tsx`);
    const at = page.indexOf('className="back-link');
    const link = page.slice(at, page.indexOf("</Link>", at));
    expect(link).toContain("Reuniones");
    expect(link).not.toMatch(/Volver al cronograma|"Cronograma"|Crono\s*$/);
  });
});

describe("the share screen back link", () => {
  it("goes to the meetings list it names", () => {
    expect(src(`${app}/cronograma/[id]/compartir/page.tsx`)).toContain(
      '<Link className="back-link no-print" href="/cronograma">',
    );
  });
});

describe("parallel programs", () => {
  it("are rows with an arrow, not status pills", () => {
    const html = renderToStaticMarkup(
      h(ParallelPrograms, {
        parentId: "p",
        canAdd: false,
        data: {
          others: 0,
          programs: [
            {
              id: "c1",
              title: "Niños",
              startLocalTime: "10:00",
              live: null,
              serving: false,
            },
          ],
        },
      }),
    );
    expect(html).toContain('<li class="tap-row"><a href="/cronograma/c1">');
    expect(html).toContain("tap-row-arrow");
    expect(html).not.toMatch(/class="st[ "]/);
  });
});
