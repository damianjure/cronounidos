import { expect, it } from "vitest";
import { prerender } from "react-dom/static";
import { createElement } from "react";
import { TeamCoverageHead } from "@/components/meeting/personas-summary";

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

// 08/12/2026: the content line lives in the folded head of each team.
const render = async (
  content?: Map<string, { songs: number; material: string }>,
) => {
  const { prelude } = await prerender(
    createElement(
      "div",
      null,
      [team("t1", "Música"), team("t2", "Sonido")].map((t, i) =>
        createElement(TeamCoverageHead, {
          key: t.id,
          team: t,
          tone: i,
          content: content?.get(t.id),
        } as never),
      ),
    ),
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
