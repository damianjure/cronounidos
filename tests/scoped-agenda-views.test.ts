import { expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";
import { createElement } from "react";

const m = vi.hoisted(() => ({ scope: "all" as string }));
vi.mock("react", async (orig) => {
  const real = await orig<typeof import("react")>();
  return {
    ...real,
    useState: (init: unknown) =>
      init === "all"
        ? [m.scope, () => {}]
        : (real.useState as (i: unknown) => unknown)(init),
  };
});
vi.mock("@/components/use-mobile-layout", () => ({
  useMobileLayout: () => true,
}));
import { ScopedAgenda } from "../src/components/agenda/scoped-agenda";

const block = (id: string, relevance: "mine" | "team" | null) =>
  ({
    id,
    name: `Bloque ${id}`,
    start: "10:00",
    durationSeconds: 600,
    people: [],
    teams: [],
    relevance,
  }) as never;
const tasks = {
  failed: false,
  team: [
    { id: "t1", title: "Revisar micrófonos", required: true, done: false },
  ],
  mine: [
    { id: "t2", title: "Probar transmisión", required: false, done: true },
  ],
};
const html = async (scope: string, extra: object = {}) => {
  m.scope = scope;
  const { prelude } = await prerender(
    createElement(ScopedAgenda, {
      blocks: [block("a", "mine"), block("b", "team"), block("c", null)],
      personalized: true,
      ...extra,
    }),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};

it("las tres vistas se llaman General, Mi equipo y Mi programa, en ese orden", async () => {
  const out = await html("all");
  const labels = [...out.matchAll(/<label><input[^>]*\/>\s*([^<(]+)/g)].map(
    (x) => x[1].trim(),
  );
  expect(labels).toEqual(["General", "Mi equipo", "Mi programa"]);
  expect(out).not.toContain("Todo (");
});
it("Mi equipo muestra las tareas del equipo y Mi programa las propias", async () => {
  const team = await html("team", { tasks });
  expect(team).toContain("Tareas de la reunión");
  expect(team).toContain("Revisar micrófonos");
  expect(team).not.toContain("Probar transmisión");
  const mine = await html("mine", { tasks });
  expect(mine).toContain("Probar transmisión");
  expect(mine).not.toContain("Revisar micrófonos");
  expect(await html("all", { tasks })).not.toContain("Tareas de la reunión");
});
it("una lectura fallida de tareas se dice, nunca parece «sin tareas»", async () => {
  const out = await html("mine", {
    tasks: { failed: true, team: [], mine: [] },
  });
  expect(out).toContain("No se pudieron cargar las tareas");
  expect(out).not.toContain("No tenés tareas");
});
it("sin tareas lo dice claro", async () => {
  const out = await html("team", {
    tasks: { failed: false, team: [], mine: [] },
  });
  expect(out).toContain("No hay tareas para tu equipo");
});

it("en Mi equipo y Mi programa lo ajeno se pliega en una línea y no se pierde el orden", async () => {
  const team = await html("team");
  const rows = [...team.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map((x) => x[1]);
  expect(rows).toHaveLength(3);
  expect(rows[2]).toContain("Bloque c · fuera de tu equipo");
  expect(rows[2]).not.toContain("<button");
  expect(rows[0]).toContain("<button");
  const mine = await html("mine");
  expect(mine).toContain("Bloque b · no participás");
  expect(mine).toContain("Bloque c · no participás");
  expect(mine).not.toContain("Se ocultan");
  // General no pliega nada.
  expect(await html("all")).not.toContain("agenda-folded");
});
it("la etiqueta de una actividad propia dice «Participás»", async () => {
  const out = await html("all");
  expect(out).toContain("Participás");
  expect(out).not.toContain(">Mío<");
});
