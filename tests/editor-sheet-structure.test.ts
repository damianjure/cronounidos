import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { cssValue } from "./helpers/css-rules";

vi.mock("@/components/ui/detail-sheet", () => ({
  DetailSheet: ({ children, footer }: { children: unknown; footer: unknown }) =>
    h(
      "div",
      { "data-sheet": true },
      children as never,
      h("footer", null, footer as never),
    ),
}));
import { EditorDetail } from "@/components/editor/editor-detail";

const render = (error = "") =>
  renderToStaticMarkup(
    h(EditorDetail, {
      mobile: true,
      open: true,
      busy: false,
      error,
      title: "Prueba de sonido",
      onClose: () => {},
      onSave: async () => {},
      children: h("p", null, "campos"),
    }),
  );

it("Cancelar and Guardar actividad live in the fixed sheet footer", () => {
  const html = render();
  const footer = html.slice(html.indexOf("<footer"));
  expect(footer).toContain("Cancelar");
  expect(footer).toContain("Guardar actividad");
  expect(cssValue(".detail-sheet-footer", "flex-shrink")).toBe("0");
});
it("an error still shows above the fixed footer", () => {
  const html = render("No se pudo guardar");
  expect(html.indexOf("No se pudo guardar")).toBeLessThan(
    html.indexOf("<footer"),
  );
});
it("the sheet starts at its content, without the section gap above the first block", () => {
  expect(
    cssValue(".detail-sheet-body > section:first-child", "margin-top"),
  ).toBe("0");
  expect(cssValue(".detail-sheet-body", "flex")).toBe("1");
});
it("the duplicate «Detalle de actividad» title is not shown inside the sheet", () => {
  expect(
    cssValue(".detail-sheet .block-detail > .section-title > h2", "clip-path"),
  ).toBe("inset(50%)");
  expect(
    cssValue(".detail-sheet .block-detail > .section-title", "justify-content"),
  ).toBe("flex-end");
});
