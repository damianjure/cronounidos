// Design audit of 08/12/2026: «Tus tareas» repeated a solid «Terminar» or
// «Me encargo» on every task. Only the first task with an action keeps it.
import { expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";
import { createElement } from "react";

vi.mock("@/components/use-mobile-layout", () => ({
  useMobileLayout: () => true,
}));
vi.mock("../src/app/(interno)/cronograma/[id]/ver/actions", () => ({
  claimTask: vi.fn(),
  releaseTask: vi.fn(),
  finishTask: vi.fn(),
}));
const { ScopedAgenda } = await import("../src/components/agenda/scoped-agenda");

const task = (id: string, mine: boolean) => ({
  id,
  title: `Tarea ${id}`,
  required: true,
  done: false,
  responsibleName: null,
  mine,
  claimable: !mine,
});

it("only the first task with an action has a solid button", async () => {
  const list = [task("t1", true), task("t2", true), task("t3", false)];
  const { prelude } = await prerender(
    createElement(ScopedAgenda, {
      blocks: [],
      personalized: true,
      meetingId: "10000000-0000-4000-8000-000000000001",
      tasks: { failed: false, team: list, mine: list },
    } as never),
  );
  const html = (await new Response(prelude).text()).replaceAll("<!-- -->", "");
  const solid = [
    ...html.matchAll(
      /<button[^>]*class="([^"]*)"[^>]*>(Terminar|Me encargo)</g,
    ),
  ].map((m) => [m[2], m[1].includes("button-primary")]);
  expect(solid).toEqual([
    ["Terminar", true],
    ["Terminar", false],
    ["Me encargo", false],
  ]);
});
