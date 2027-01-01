import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { SortableBlock } from "@/components/editor/sortable-block";
import { blockSchema } from "@/lib/editor/model";
import { PUBLISH_BLOCKED_REASON } from "@/lib/editor/presentation";
import { cssValue } from "./helpers/css-rules";
import { readEditorSource } from "./helpers/editor-sources";

const squash = (v?: string) => v?.replace(/\s+/g, " ").trim();
const row = ".shell .editor-timeline .editor-block";

const block = blockSchema.parse({
  id: null,
  clientKey: "80000000-0000-4000-8000-000000000100",
  blockTypeId: null,
  teamId: null,
  name: "Alabanza y adoración",
  durationSeconds: 1200,
  visibility: "public",
  notes: "",
  fieldSchema: [],
  customFields: {},
  songIds: [],
  announcementIds: [],
  messageIds: [],
  resourceIds: [],
  responsibles: [],
  subactivities: [],
});
const html = renderToStaticMarkup(
  h(SortableBlock, {
    block,
    people: [],
    time: { label: "10:00", dayOffset: 0 },
    index: 0,
    count: 2,
    selected: false,
    busy: false,
    keyboardActive: false,
    keyboardTarget: false,
    onKeyboardToggle: () => {},
    onKeyboardMove: () => {},
    onKeyboardCancel: () => {},
    onSelect: () => {},
    onMove: () => {},
  }),
);

// A2
it("the bottom nav is 67px (two label lines) and the live bar sits on top of it", () => {
  expect(cssValue(":root", "--bottom-nav-h")).toBe("67px");
  expect(cssValue(".bottom-nav", "padding")).toBe(
    "var(--space-1) var(--space-2) calc(var(--space-1) + env(safe-area-inset-bottom))",
  );
  expect(cssValue(".bottom-nav a", "min-height")).toBe("48px");
  expect(cssValue(".live-actionbar", "bottom")).toBe(
    "calc(var(--bottom-nav-h) + env(safe-area-inset-bottom))",
  );
});

// A4 + B2: the move hint moved into «Cómo funciona» (12/12/2026).
it("the editor explains moving in «Cómo funciona», not in a line above the list", () => {
  const component = readEditorSource();
  expect(component).not.toMatch(/editor-hint/);
  expect(component).toMatch(/<summary>Cómo funciona<\/summary>/);
  expect(component).toMatch(/Arrastrá la manija/);
  expect(component).toContain('<MoveIcon size={16} className="drag-help-icon"');
});

// A12
it("a disabled primary button is readable: muted on wash, dashed, no opacity", () => {
  const sel = '.button-primary:disabled:not([aria-busy="true"])';
  expect(cssValue(sel, "color")).toBe("var(--muted)");
  expect(cssValue(sel, "background")).toBe("var(--wash)");
  expect(cssValue(sel, "border")).toBe("1px dashed var(--control)");
  expect(cssValue(sel, "opacity")).toBe("1");
});
it("says why publishing is blocked, in words", () => {
  expect(PUBLISH_BLOCKED_REASON).toBe("Agregá una actividad para publicar.");
  expect(cssValue(".editor-publish-reason", "font-size")).toBe(
    "var(--text-sm)",
  );
});

// B1 row (12/12/2026: 64px, the second line is pulled under the title)
it("the row's controls are 44px and the name wraps up to two lines", () => {
  expect(cssValue(`${row} .drag-handle`, "min-height")).toBe("44px");
  expect(cssValue(`${row} button.duration-field`, "min-height")).toBe("44px");
  expect(cssValue(`${row} .block-select`, "min-height")).toBe("44px");
  // The duration grows only upwards: below it starts the name.
  expect(cssValue(`${row} button.duration-field`, "margin-block")).toBe(
    "calc(var(--space-2-half) * -2) 0",
  );
  expect(cssValue(`${row} .block-name-line strong`, "-webkit-line-clamp")).toBe(
    "2",
  );
});
it("«Sin responsable» is a warning in words, not muted grey", () => {
  expect(cssValue(".block-people-empty", "color")).toBe("var(--status-yellow)");
  expect(cssValue(".block-people-empty", "font-weight")).toBe(
    "var(--weight-strong)",
  );
});
it("the second line is small text and resources never add a line", () => {
  expect(cssValue(".block-meta small", "font-size")).toBe("var(--text-sm)");
  expect(cssValue(".block-meta", "display")).toBe("flex");
});
it("the full name stays reachable when the title is cut", () => {
  expect(html).toContain('title="Alabanza y adoración"');
});

// dragging (T3): insert rows hide so they do not stack under the card
it("«Agregar aquí» rows are hidden while a block is being dragged", () => {
  expect(
    cssValue(".editor-timeline[data-dragging] .editor-insert-row", "display"),
  ).toBe("none");
});

// focus + touch
it("row controls keep a visible focus ring and tap-friendly touch action", () => {
  expect(cssValue(`${row} .block-select:focus-visible`, "outline")).toBe(
    "2px solid var(--accent)",
  );
  // The handle must own the touch gesture: with `manipulation` Chrome Android
  // takes the drag for a scroll and fires pointercancel (ESTILOS-1).
  expect(cssValue(`${row} .drag-handle`, "touch-action")).toBe("none");
  for (const sel of [
    `${row} .block-select`,
    `${row} .block-move-menu > summary`,
    ".bottom-nav a",
  ]) {
    expect(cssValue(sel, "touch-action"), sel).toBe("manipulation");
  }
});
