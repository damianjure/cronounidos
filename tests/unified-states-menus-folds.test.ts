import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import postcss from "postcss";
import { describe, expect, it, vi } from "vitest";
import {
  MeetingHeading,
  MeetingStatePill,
} from "@/components/meeting/meeting-heading";
import { editorSaveState } from "@/lib/editor/presentation";
import { CATALOGUE_ROWS, SUMMARY_ROWS } from "@/lib/list-cuts";
import { cssValue } from "./helpers/css-rules";
import { readAppCss } from "./helpers/app-css";
import { readEditorSource } from "./helpers/editor-sources";

vi.mock("server-only", () => ({}));

const css = readAppCss();

describe("«Publicada» has one form inside a meeting (rule 6)", () => {
  it("is a green pill, without a dot", () => {
    expect(
      renderToStaticMarkup(
        h(MeetingStatePill, { tone: "ok", label: "Publicada" }),
      ),
    ).toBe('<span class="st" data-tone="ok">Publicada</span>');
    const heading = renderToStaticMarkup(
      h(MeetingHeading, {
        nav: {
          title: "Culto",
          date: "2026-12-13",
          time: "10:00",
          status: "published",
          published: true,
          liveRunning: false,
        },
      }),
    );
    expect(heading).toContain(
      '<span class="st" data-tone="ok">Publicada</span>',
    );
    expect(css).not.toContain(".meeting-state");
  });

  const saved = {
    published: true,
    unpublishedChanges: false,
    busy: false,
    dirty: false,
  };

  it("keeps the editor's save state out of the pill", () => {
    const state = editorSaveState(saved);
    expect(state.publication.label).toBe("Publicada");
    expect(state.save.label).toBe("Guardado");
    expect(state.note).toBeNull();
    const demo = editorSaveState({ ...saved, dirty: true, autosave: false });
    expect(demo.publication.label).toBe("Publicada");
    expect(demo.note).toBe("Cambios sin guardar");
    const busy = editorSaveState({ ...saved, busy: true, dirty: true });
    expect(busy.publication.label).toBe("Publicada");
    expect(busy.save.label).toBe("Guardando…");
  });
});

it("«Ver las N» cuts at 5 in summaries and 10 in catalogues", () => {
  expect([SUMMARY_ROWS, CATALOGUE_ROWS]).toEqual([5, 10]);
});

describe("«···» menus hold only rows (rule 2)", () => {
  it("draws «Cancelar reunión» as a plain row: no box, danger text", () => {
    const row = ".overflow-menu-panel .button-danger";
    expect(cssValue(row, "border-color")).toBe("transparent");
    expect(cssValue(row, "background")).toBe("transparent");
    expect(cssValue(row, "color")).toBeUndefined();
  });
});

describe("one fold chevron (rule 8)", () => {
  const GENERAL =
    "details:not(.overflow-menu, .live-more, .block-menu, .schedule-more-filters) > summary::after";

  it("is drawn by a single CSS rule", () => {
    const drawn: string[] = [];
    postcss.parse(css).walkRules((rule) => {
      if (!/summary::after|fold-chevron/.test(rule.selector)) return;
      rule.walkDecls("border-right", () => {
        drawn.push(...rule.selectors.map((s) => s.trim()));
      });
    });
    expect(drawn).toEqual([GENERAL, ".fold-chevron"]);
  });

  it("is not placed by hand", () => {
    for (const file of [
      "src/components/inicio/assignment-card.tsx",
      "src/components/meeting/positions-missing.tsx",
      "src/components/share-program/share-program.tsx",
    ])
      expect(readFileSync(file, "utf8")).not.toContain("ChevronDown");
  });

  it("draws «Preguntar por más días» like the other folds", () => {
    expect(cssValue(".main .ask-fold > summary", "background")).toBeUndefined();
    expect(cssValue(".main .ask-fold > summary", "color")).toBeUndefined();
  });
});

describe("the measuring scripts follow the current rules", () => {
  it("medir-aire expects 16 when tabs or filters follow the heading", () => {
    const script = readFileSync("scripts/medir-aire.mjs", "utf8");
    expect(script).toContain(".schedule-views");
    expect(script).toContain("opensWithTabs(b)");
  });
});

describe("the state pill reaches the browser without server code", () => {
  it("lives in a file with no imports, and the editor takes it from there", () => {
    const pill = readFileSync(
      "src/components/meeting/meeting-state-pill.tsx",
      "utf8",
    );
    expect(pill).not.toMatch(/^import /m);
    expect(readEditorSource()).not.toContain(
      "@/components/meeting/meeting-heading",
    );
  });
});
