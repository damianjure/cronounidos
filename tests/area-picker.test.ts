import { expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AreaPicker } from "@/components/area/area-picker";

const meetings = [
  { id: "m1", date: "2026-11-20", title: "Domingo" },
  { id: "m2", date: "2026-11-27", title: "Encuentro" },
];
const render = (meeting?: string) =>
  renderToStaticMarkup(
    h(AreaPicker, {
      areas: [{ id: "a", name: "Sonido" }],
      area: "a",
      meetings,
      meeting,
    }),
  );

it("puts a placeholder first, so no other meeting looks chosen, when none could be opened", () => {
  const html = render(undefined);
  expect(html).toContain('<option value="">Elegí una reunión</option>');
  expect(html.indexOf("Elegí una reunión")).toBeLessThan(
    html.indexOf("Domingo"),
  );
});
it("has no placeholder when a meeting is open", () => {
  expect(render("m2")).not.toContain("Elegí una reunión");
});
