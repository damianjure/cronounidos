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
vi.mock("../src/app/(interno)/cronograma/[id]/ver/actions", () => ({
  claimTask: vi.fn(),
  releaseTask: vi.fn(),
  finishTask: vi.fn(),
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

it("las tres vistas se llaman Todo, Mi equipo y Lo mío, en ese orden", async () => {
  const out = await html("all");
  const labels = [
    ...out.matchAll(/<button type="button" aria-pressed="[^"]*">([^<(]+)/g),
  ].map((x) => x[1].trim());
  expect(labels).toEqual(["Todo", "Mi equipo", "Lo mío"]);
  expect(out).not.toContain("Todo (");
});
it("las tareas están siempre a la vista: Todo y Mi equipo las del equipo, Lo mío las propias", async () => {
  for (const scope of ["all", "team"]) {
    const out = await html(scope, { tasks });
    expect(out).toContain("Tus tareas · 1 pendiente");
    expect(out).toContain("Revisar micrófonos");
    expect(out).not.toContain("Probar transmisión");
    expect(out).toMatch(/<details class="view-tasks" open="">/);
  }
  const mine = await html("mine", { tasks });
  expect(mine).toContain("Tus tareas · todo hecho");
  expect(mine).toContain("Probar transmisión");
  expect(mine).not.toContain("Revisar micrófonos");
  expect(mine).toContain('<details class="view-tasks">');
});
it("una lectura fallida de tareas se dice, nunca parece «sin tareas»", async () => {
  const out = await html("mine", {
    tasks: { failed: true, team: [], mine: [] },
  });
  expect(out).toContain("No se pudieron cargar las tareas");
  expect(out).not.toContain("No tenés tareas");
});
it("sin tareas no se dibuja el pliegue, ni el aviso de filtro", async () => {
  const out = await html("team", {
    tasks: { failed: false, team: [], mine: [] },
  });
  expect(out).not.toContain("Tus tareas");
  expect(out).not.toContain("Filtro activo");
});

it("en Mi equipo y Lo mío lo ajeno se pliega en una línea y no se pierde el orden", async () => {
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
it("un puesto de toda la reunión: Lo mío muestra todas las actividades y lo dice", async () => {
  const mine = await html("mine", { wholeMeeting: true });
  expect(mine).toContain("Tu puesto es de toda la reunión.");
  expect(mine).not.toContain("no participás");
  expect(mine).not.toContain("No tenés actividades asignadas");
  // Mi equipo sigue filtrando.
  const team = await html("team", { wholeMeeting: true });
  expect(team).toContain("fuera de tu equipo");
  expect(team).not.toContain("Tu puesto es de toda la reunión.");
});
it("la etiqueta de una actividad propia dice «Participás»", async () => {
  const out = await html("all");
  expect(out).toContain("Participás");
  expect(out).not.toContain(">Mío<");
});

it("«Me encargo» es la única acción de una tarea libre; la tomada por otra persona no la ofrece", async () => {
  const t = (over: object) => ({
    id: "t",
    title: "Tarea",
    required: true,
    done: false,
    responsibleName: null,
    mine: false,
    claimable: true,
    ...over,
  });
  const free = await html("team", {
    tasks: { failed: false, team: [t({})], mine: [] },
    meetingId: "m1",
  });
  expect(free).toContain("Me encargo");
  const taken = await html("team", {
    tasks: {
      failed: false,
      team: [t({ claimable: false, responsibleName: "Ana Ficticia" })],
      mine: [],
    },
    meetingId: "m1",
  });
  expect(taken).not.toContain("Me encargo");
  expect(taken).toContain("Ana Ficticia se encarga");
  const own = await html("mine", {
    tasks: {
      failed: false,
      team: [],
      mine: [t({ claimable: false, mine: true, responsibleName: "Yo" })],
    },
    meetingId: "m1",
  });
  expect(own).toContain("Vos te encargás");
  expect(own).toContain("Soltar");
  expect(own).toContain("Terminar");
  const done = await html("mine", {
    tasks: {
      failed: false,
      team: [],
      mine: [t({ done: true, claimable: false, mine: true })],
    },
    meetingId: "m1",
  });
  expect(done).toContain("Hecha");
});
