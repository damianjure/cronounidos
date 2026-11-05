import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { EditorTabs } from "@/components/editor/editor-tabs";

const id = "11111111-1111-4111-8111-111111111111";
const render = () => renderToStaticMarkup(h(EditorTabs, { id }));

it("pestañas fijas Actividades · Puestos · En vivo, con la actual marcada", () => {
  const html = render();
  const labels = [...html.matchAll(/<a [^>]*>(?:<[^>]+>)*([^<]+)</g)].map((m) =>
    m[1].trim(),
  );
  expect(labels).toEqual(["Actividades", "Puestos", "En vivo"]);
  expect(html).toMatch(
    new RegExp(`<a aria-current="page"[^>]*href="/cronograma/${id}"`),
  );
  expect(html).toContain(`href="/cronograma/${id}/puestos"`);
  expect(html).toContain(`href="/en-vivo/${id}"`);
});

it("la navegación se nombra y «Ver sin editar» ya no flota entre las pestañas", () => {
  const html = render();
  expect(html).toContain('aria-label="Secciones de la reunión"');
  expect(html).not.toContain("Ver sin editar");
});

it("marks a dedicated Participantes tab only when that page is selected", () => {
  const html = renderToStaticMarkup(
    h(EditorTabs, { id, current: "participantes" }),
  );
  expect(html).toMatch(/aria-current="page"[^>]*href="[^"]+\/participantes"/);
  expect(html).not.toMatch(/aria-current="page"[^>]*href="[^"]+\/puestos"/);
});
