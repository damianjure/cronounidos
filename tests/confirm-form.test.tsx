import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ConfirmForm } from "../src/components/confirm-form";

it("renders the form with its action and children (the dialog opens only on submit)", () => {
  const html = renderToStaticMarkup(
    <ConfirmForm
      action={vi.fn()}
      confirm={{ title: "¿Seguro?", confirmLabel: "Sí" }}
    >
      <button>Eliminar</button>
    </ConfirmForm>,
  );
  expect(html).toContain("<form");
  expect(html).toContain("Eliminar");
  expect(html).not.toContain("¿Seguro?");
});
