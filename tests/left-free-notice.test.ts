import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { LeftFreeNotice } from "../src/components/editor/left-free-notice";

const render = (data: unknown) =>
  renderToStaticMarkup(createElement(LeftFreeNotice, { data }));

it("says which posts a copy left free and why", () => {
  const html = render([
    { role: "Guitarra", index: 1, person: "Ana Ficticia", reason: "away" },
    { role: "Sonido", index: 1, person: "Juan Ficticio", reason: "busy" },
  ]);
  expect(html).toContain("Quedaron 2 puestos libres.");
  expect(html.replaceAll("<!-- -->", "")).toContain(
    "Guitarra 1: Ana Ficticia no puede ese día",
  );
  expect(html.replaceAll("<!-- -->", "")).toContain(
    "Sonido 1: Juan Ficticio está en otra reunión a esa hora",
  );
  expect(render([])).toBe("");
});
