import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Audit 2026-11-03 (M10): green meant both «done» and «waiting», and the
// «no positions» coverage state (gray by rule) rendered green because the
// default surface of this palette is a green wash.
const css = readFileSync("src/app/globals.css", "utf8");
const read = (path: string) => readFileSync(path, "utf8");
const rule = (selector: string) =>
  css.match(new RegExp(`${selector}\\s*\\{([^}]*)\\}`))?.[1] ?? "";

describe("status colours", () => {
  it("renders the gray coverage state with neutral tokens, not the green wash", () => {
    const gray = css.match(
      /\.coverage-dot\[data-coverage="gray"\],\s*\.coverage-badge\[data-coverage="gray"\]\s*\{([^}]*)\}/,
    )?.[1];
    expect(gray).toContain("background: var(--bg)");
    expect(gray).toContain("color: var(--muted)");
    expect(gray).not.toContain("--wash");
  });

  // 03/12/2026: a pill with no tone said «done» (green) for «Pendiente» or
  // «Inactiva». Gray is the default; colour has to be asked for.
  it("renders a pill with no tone in neutral gray", () => {
    const base = css.match(/^\.pill \{([^}]*)\}/m)?.[1] ?? "";
    expect(base).toContain("background: var(--status-neutral-bg)");
    expect(base).toContain("color: var(--status-neutral-fg)");
  });

  // Approved 03/12/2026: fill = something to attend to; green outline = fine,
  // informative only; gray = plain data.
  it("draws every green status as an outline, never a fill", () => {
    const outline = css.match(
      /\.pill\[data-tone="success"\],[^{]*\.st\[data-tone="ok"\][^{]*\{([^}]*)\}/,
    )?.[1];
    expect(outline).toContain("background: transparent");
    expect(outline).toContain("color: var(--coverage-green-fg)");
    expect(outline).toContain("box-shadow: inset 0 0 0 1px currentColor");
    expect(css).not.toMatch(
      /background: var\(--coverage-green-bg\);\s*color: var\(--coverage-green-fg\)[^}]*\}\s*\.st/,
    );
  });

  it("marks Crítico and Requerido as urgency in the meeting summary", () => {
    // 08/12/2026: the mapping moved to the attention helper of the summary.
    const page = read("src/lib/meeting-summary-attention.ts");
    expect(page).toMatch(/tone: critical \? "alert" : "pending"/);
  });

  it("gives pending pills the warning pair and declines the danger pair", () => {
    expect(rule('\\.pill\\[data-tone="pending"\\]')).toContain(
      "--coverage-yellow-bg",
    );
    expect(rule('\\.pill\\[data-tone="alert"\\]')).toContain(
      "--coverage-red-bg",
    );
  });

  it("marks a person's pending and declined answers in Personas", () => {
    // The row is a shared component; Personas draws it.
    expect(read("src/components/meeting/personas-confirmations.tsx")).toContain(
      "<PersonResponseRow",
    );
    const row = read("src/components/confirmations/person-response-row.tsx");
    expect(row).toContain('"pending"');
    expect(row).toMatch(/data-tone=\{[\s\S]*"alert"/);
  });

  it("marks the «Para atender» tags on Inicio with an icon status pill", () => {
    expect(read("src/app/(interno)/inicio/page.tsx")).toMatch(
      /<StatusPill \{\.\.\.issuePill\(entry\.tag\)\}>/,
    );
  });

  it("does not add a second top margin to the answers row", () => {
    expect(css).toMatch(
      /\.member-list \.editor-toolbar > form \{\s*margin-top: 0;/,
    );
  });

  it("separates two toolbars that follow each other", () => {
    expect(css).toMatch(
      /\.editor-toolbar \+ \.editor-toolbar \{\s*margin-top: var\(--space-3\);/,
    );
  });

  it("uses arrows for the month buttons of Cobertura, like the calendar", () => {
    const page = read("src/components/coverage-tabs.tsx");
    expect(page).toMatch(/aria-label="Mes anterior"[\s\S]*?<ChevronLeft/);
    expect(page).toMatch(/aria-label="Mes siguiente"[\s\S]*?<ChevronRight/);
    expect(page).not.toMatch(/>\s*Mes (anterior|siguiente)\s*</);
  });
});
