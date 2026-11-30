import { expect, it } from "vitest";
import { prerender } from "react-dom/static";
import { createElement } from "react";
import { PersonasSummary } from "@/components/meeting/personas-summary";

// Opción C (30/11/2026): dos estados simples por equipo, sin conteos ni «falta».
const team = (id: string, name: string) => ({
  id,
  name,
  confirmed: 1,
  total: 2,
  percent: 50,
  color: "amber" as const,
  criticalMissing: 0,
});

const render = async (
  content?: Map<string, { songs: number; material: string }>,
) => {
  const { prelude } = await prerender(
    createElement(PersonasSummary, {
      summary: null as never,
      critical: 0,
      tally: { confirmed: 1, pending: 1, unavailable: 0 },
      selected: null,
      hrefs: { confirmed: "#", pending: "#", unavailable: "#", vacant: "#" },
      teams: [team("t1", "Música"), team("t2", "Sonido")],
      content,
    } as never),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};

it("cada equipo dice si tiene canciones y cómo está su material", async () => {
  const html = await render(
    new Map([
      ["t1", { songs: 3, material: "prepared" }],
      ["t2", { songs: 0, material: "pending" }],
    ]),
  );
  expect(html).toContain("Con canciones · Material preparado");
  expect(html).toContain("Sin canciones · Material pendiente");
  // No cuenta canciones: la decisión fue no mostrar números.
  expect(html).not.toContain("3 canciones");
});

it("sin permiso de contenido el equipo no dice nada de canciones ni material", async () => {
  const html = await render(undefined);
  expect(html).toContain("Música");
  expect(html).not.toContain("canciones");
  expect(html).not.toContain("Material");
});
