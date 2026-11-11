import { expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";
import { createElement } from "react";

const m = vi.hoisted(() => ({ scope: "all" as string }));
// Only the filter state (initial value «all») is pinned; other hooks stay real.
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

const block = {
  id: "b1",
  name: "Alabanza",
  start: "10:00",
  durationSeconds: 600,
  people: [],
  teams: [],
  relevance: null,
} as never;
const html = async (scope: string) => {
  m.scope = scope;
  const { prelude } = await prerender(
    createElement(ScopedAgenda, { blocks: [block], personalized: true }),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};

it("a filter with no results shows only its own message", async () => {
  for (const scope of ["mine", "team"]) {
    const out = await html(scope);
    expect(out).toMatch(/No tenés actividades|Tu equipo no tiene/);
    expect(out).not.toContain("Todavía no hay actividades en este cronograma");
  }
});
it("«Todo» with a really empty schedule keeps the general message", async () => {
  m.scope = "all";
  const { prelude } = await prerender(
    createElement(ScopedAgenda, { blocks: [], personalized: true }),
  );
  expect(await new Response(prelude).text()).toContain(
    "Todavía no hay actividades en este cronograma",
  );
});
