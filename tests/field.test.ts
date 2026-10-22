import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { Field } from "@/components/ui/field";
// Field has no hooks, so it can be called directly with a typed render prop.
const render = (props: { id: string; hint?: string; error?: string }) =>
  renderToStaticMarkup(
    Field({
      label: "Motivo",
      ...props,
      children: (attrs) => createElement("input", { name: "reason", ...attrs }),
    }),
  );
it("labels the control and links its hint", () => {
  const html = render({ id: "motivo", hint: "Solo si no está disponible." });
  expect(html).toContain('<label class="field" for="motivo">Motivo</label>');
  expect(html).toContain('id="motivo"');
  expect(html).toContain('aria-describedby="motivo-hint"');
  expect(html).toContain(
    '<span class="muted" id="motivo-hint">Solo si no está disponible.</span>',
  );
  expect(html).not.toContain("aria-invalid");
});
it("marks an error as invalid and announces it next to the field", () => {
  const html = render({
    id: "motivo",
    hint: "Ayuda",
    error: "Escribí de 3 a 300 caracteres.",
  });
  expect(html).toContain('aria-invalid="true"');
  expect(html).toContain('aria-describedby="motivo-hint motivo-error"');
  expect(html).toContain(
    '<span class="field-error" id="motivo-error">Escribí de 3 a 300 caracteres.</span>',
  );
});
