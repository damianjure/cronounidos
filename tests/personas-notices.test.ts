import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PersonasNotices } from "../src/components/personas/notices";

const html = (error: string) =>
  renderToStaticMarkup(createElement(PersonasNotices, { error }));

it("says why a role save was refused when the roles changed meanwhile", () => {
  expect(html("cambio")).toContain(
    "Los cargos de esta persona cambiaron mientras tenías la ficha abierta.",
  );
  expect(html("cambio")).toContain("No se guardó nada");
});

it("keeps the general message for a refusal with no text of its own", () => {
  expect(html("ficha")).toContain("No se completó la operación.");
});
