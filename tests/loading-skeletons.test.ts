import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Every page outside (interno) that reads data on the server needs its own
// loading state; (interno) already has one in its layout group.
const routes = [
  "src/app",
  "src/app/reuniones/[id]",
  "src/app/mas",
  "src/app/pendiente",
  "src/app/completar-perfil",
  "src/app/cuenta",
  ...[
    "mi-servicio",
    "respuestas",
    "avisos",
    "personas",
    "notas",
    "pedidos",
    "recursos",
    "repertorio",
    "mi-area",
    "calendario",
    "cobertura",
    "confirmaciones",
    "cronograma/[id]",
  ].map((folder) => `src/app/(interno)/${folder}`),
];

it.each(routes)("%s shows a skeleton while it loads", (route) => {
  const file = `${route}/loading.tsx`;
  expect(existsSync(file), file).toBe(true);
  expect(readFileSync(file, "utf8")).toContain("<PageSkeleton");
});

// V2 E13 · S9: «Cargando la agenda» must be announced once while loading and
// leave nothing behind. The decorative placeholders stay out of the
// accessibility tree, so the label is the only text a reader gets. Whether a
// screen reader still announces it after the page loads can only be checked
// with one (E14 T6); this guards the structure, not that observation.
it("the skeleton exposes its label once and hides the placeholders", async () => {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { createElement: h } = await import("react");
  const { PageSkeleton } = await import("@/components/page-skeleton");
  const html = renderToStaticMarkup(
    h(PageSkeleton, { label: "Cargando la agenda", panels: [3, 3] }),
  );
  expect(html.match(/Cargando la agenda/g)).toHaveLength(1);
  expect(html).toMatch(/role="status"[^>]*aria-busy="true"/);
  // Every section and the heading placeholder are decorative.
  expect(html.match(/<section(?![^>]*aria-hidden="true")/g)).toBeNull();
  expect(html).toMatch(/class="page-heading" aria-hidden="true"/);
});
