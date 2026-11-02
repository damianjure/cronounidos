import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { cssValue } from "./helpers/css-rules";

vi.mock("@/components/ui/detail-sheet", () => ({
  DetailSheet: ({ children }: { children: unknown }) =>
    h("div", { "data-sheet": true }, children as never),
}));
import { EditorDetail } from "@/components/editor/editor-detail";

const render = (error = "") =>
  renderToStaticMarkup(
    h(EditorDetail, {
      mobile: true,
      open: true,
      busy: false,
      error,
      onClose: () => {},
      onSave: async () => {},
      children: h("p", null, "campos"),
    }),
  );

it("Cancelar and Guardar actividad live in one pinned actions bar", () => {
  const html = render();
  expect(html).toMatch(/class="[^"]*editor-detail-actions[^"]*"/);
  expect(html).toContain("Cancelar");
  expect(html).toContain("Guardar actividad");
});
it("the actions bar is sticky to the bottom of the sheet body", () => {
  expect(cssValue(".editor-detail-actions", "position")).toBe("sticky");
  // Cancels the body's bottom padding so no form content shows under the bar.
  expect(cssValue(".editor-detail-actions", "bottom")).toBe(
    "calc(-1 * max(24px, env(safe-area-inset-bottom)))",
  );
  expect(cssValue(".editor-detail-actions", "background")).toBe("var(--panel)");
});
it("an error still shows above the pinned bar", () => {
  const html = render("No se pudo guardar");
  expect(html.indexOf("No se pudo guardar")).toBeLessThan(
    html.indexOf("editor-detail-actions"),
  );
});
it("the sheet starts at its content, without the section gap above the first block", () => {
  expect(cssValue(".detail-sheet-body > section:first-child", "margin-top")).toBe("0");
  expect(cssValue(".detail-sheet-body", "padding-top")).toBe("var(--space-4)");
});
it("the duplicate «Detalle de actividad» title is not shown inside the sheet", () => {
  expect(
    cssValue(".detail-sheet .block-detail > .section-title > h2", "clip-path"),
  ).toBe("inset(50%)");
  expect(
    cssValue(".detail-sheet .block-detail > .section-title", "justify-content"),
  ).toBe("flex-end");
});
