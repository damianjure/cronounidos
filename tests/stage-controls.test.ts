import { expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StageControls } from "@/components/live/stage-controls";

const render = () =>
  renderToStaticMarkup(
    h(
      StageControls,
      null,
      h("button", { type: "button" }, "Finalizar y avanzar"),
    ),
  );

it("el escenario arranca con los controles cerrados: un toque no cierra la actividad", () => {
  const html = render();
  expect(html).toContain("Controles");
  expect(html).toContain('aria-expanded="false"');
  expect(html).not.toContain("Finalizar y avanzar");
});

it("el botón dice qué abre y es un botón común, no envía nada", () => {
  const html = render();
  expect(html).toMatch(/<button[^>]*type="button"[^>]*aria-expanded="false"/);
  expect(html).toContain('aria-controls="');
});
