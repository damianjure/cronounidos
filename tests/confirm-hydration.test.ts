import { createElement, type ComponentType } from "react";
import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ConfirmForm } from "../src/components/confirm-form";

// Before the page hydrates, a tap would submit the form without asking: the
// server render must ship the controls disabled until the client takes over.
it("ships the form controls disabled until hydration", () => {
  const Form = ConfirmForm as ComponentType<Record<string, unknown>>;
  const html = renderToStaticMarkup(
    createElement(
      Form,
      {
        action: vi.fn(),
        confirm: { title: "¿Seguro?", confirmLabel: "Sí" },
      },
      createElement("button", null, "Eliminar"),
    ),
  );
  expect(html).toMatch(/<fieldset[^>]*disabled/);
  expect(html).toContain("Eliminar");
});
