// Meeting screen review 08/12/2026 (/ver): the program row names a guest
// without the guest's role, so a long role no longer wraps the row onto five
// lines. The role still shows in the activity detail («Invitado · role»).
import { describe, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";
import { createElement } from "react";

vi.mock("@/components/use-mobile-layout", () => ({
  useMobileLayout: () => true,
}));
import { AgendaView } from "../src/components/agenda/agenda-view";

const block = (guests: { name: string; role?: string }[]) =>
  ({
    id: "b1",
    name: "Mensaje",
    start: "11:17",
    durationSeconds: 2400,
    people: [],
    teams: [{ id: "t1", name: "Programa" }],
    relevance: null,
    guests,
  }) as never;
const text = async (el: ReturnType<typeof createElement>) => {
  const { prelude } = await prerender(el);
  return (await new Response(prelude).text())
    .replaceAll("<!-- -->", "")
    .replaceAll("\u00a0", " ");
};

describe("/ver program row: guest without role", () => {
  it("shows the guest name only, then the teams", async () => {
    const out = await text(
      createElement(AgendaView, {
        blocks: [block([{ name: "Ramiro Luque", role: "Predicación" }])],
      }),
    );
    expect(out).toContain("Invitado: Ramiro Luque · Programa");
    expect(out).not.toContain("Ramiro Luque · Predicación");
  });

  it("still folds more than two guests into «y N más»", async () => {
    const out = await text(
      createElement(AgendaView, {
        blocks: [
          block([
            { name: "Ana", role: "Coro" },
            { name: "Beto" },
            { name: "Ceci" },
          ]),
        ],
      }),
    );
    expect(out).toContain("Invitado: Ana, Beto y 1 más");
  });
});
