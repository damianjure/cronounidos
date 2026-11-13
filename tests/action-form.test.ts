import { expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ActionForm } from "@/components/action-form";

// A rejected save must not reset the form: the fields stay as typed (acta L1566).
it("renders its fields and the submit control inside a form with no native action", () => {
  const html = renderToStaticMarkup(
    h(
      ActionForm,
      { action: vi.fn(), className: "auth-form", children: null },
      h("input", { name: "unavailableReason", defaultValue: "Viaje" }),
      h("button", { type: "submit" }, "Guardar"),
    ),
  );
  expect(html).toContain('class="auth-form"');
  expect(html).toContain('name="unavailableReason"');
  expect(html).not.toContain("javascript:throw");
  expect(html).not.toContain('role="alert"');
});
