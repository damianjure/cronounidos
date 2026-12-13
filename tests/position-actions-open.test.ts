import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { PositionActions } from "../src/components/editor/position-actions";

vi.mock("@/components/overflow-menu", () => ({ OverflowMenu: () => null }));

const render = (open?: boolean) =>
  renderToStaticMarkup(
    createElement(PositionActions, {
      title: "Guitarra #1",
      assignLabel: "Reemplazar",
      assign: createElement("p", null, "lista de personas"),
      open,
    }),
  );

it("draws the assignment sheet already open when asked to", () => {
  expect(render(true)).toContain("lista de personas");
  expect(render()).not.toContain("lista de personas");
});
