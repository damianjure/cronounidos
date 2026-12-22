// Visual improvements E4, option 3 (approved 07/12/2026): the programa as a
// timeline. Each row grows with its duration (with a floor and a ceiling), a
// bar says how much is «Armado» (owner: «A», activities with a responsible),
// and the Todo · Mi equipo · Lo mío filter uses the chip style.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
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
import { AgendaView } from "../src/components/agenda/agenda-view";
import { agendaReadiness, blockEditHref } from "../src/lib/agenda/model";

const person = { id: "p1", name: "Ana" };
const block = (id: string, extra: object = {}) =>
  ({
    id,
    name: `Bloque ${id}`,
    start: "10:00",
    durationSeconds: 600,
    people: [],
    teams: [],
    relevance: null,
    ...extra,
  }) as never;
const blocks = [
  block("h", { header: true, durationSeconds: 0 }),
  block("a", { people: [person], relevance: "mine" }),
  block("b", { durationSeconds: 2400 }),
  block("f", { free: true, durationSeconds: 300 }),
];
const text = async (el: ReturnType<typeof createElement>) => {
  const { prelude } = await prerender(el);
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
const css = readFileSync("src/app/globals.css", "utf8");

describe("E4 · option 3, «Editar actividad» keeps the block and the origin", () => {
  it("adds the block with & when the link already carries ?volver=", () => {
    expect(blockEditHref("/cronograma/m1?volver=inicio", "b1")).toBe(
      "/cronograma/m1?volver=inicio&block=b1",
    );
  });
  it("adds it with ? when there is no origin", () => {
    expect(blockEditHref("/cronograma/m1", "b1")).toBe(
      "/cronograma/m1?block=b1",
    );
  });
});

describe("E4 · option 3, the «Armado» bar", () => {
  it("counts activities with a responsible; headers and free time do not count", () => {
    expect(agendaReadiness(blocks)).toEqual({ done: 1, total: 2 });
  });
  it("says «Armado» and «Falta 1 responsable» above the list", async () => {
    const out = await text(
      createElement(AgendaView, { blocks, editHref: "/cronograma/m1" }),
    );
    expect(out).toMatch(/class="agenda-ready"/);
    expect(out).toContain("Armado");
    expect(out).toContain("Falta 1 responsable");
    expect(out).not.toContain("con responsable");
    expect(out.indexOf("agenda-ready")).toBeLessThan(
      out.indexOf("agenda-list"),
    );
  });
  it("says «Todas con responsable» when nothing is missing", async () => {
    const out = await text(
      createElement(AgendaView, {
        blocks: [blocks[0], blocks[1], blocks[3]],
        editHref: "/cronograma/m1",
      }),
    );
    expect(out).toContain("Todas con responsable");
  });
  it("only whoever plans sees it: members cannot see every responsible", async () => {
    const out = await text(createElement(AgendaView, { blocks }));
    expect(out).not.toContain("agenda-ready");
  });
  it("is not drawn when no activity can have a responsible", async () => {
    const out = await text(
      createElement(AgendaView, {
        blocks: [blocks[0], blocks[3]],
        editHref: "/cronograma/m1",
      }),
    );
    expect(out).not.toContain("agenda-ready");
  });
});

describe("E4 · option 3, height follows the duration", () => {
  it("each activity row carries its minutes", async () => {
    const out = await text(createElement(AgendaView, { blocks }));
    expect(out).toContain("--block-minutes:10");
    expect(out).toContain("--block-minutes:40");
  });
  it("the row grows with a floor and a ceiling", () => {
    expect(css).toMatch(
      /\.agenda-row\s*\{\s*min-height:\s*clamp\(56px,\s*calc\(var\(--block-minutes,\s*0\)\s*\*\s*3px\),\s*180px\);/,
    );
  });
});

describe("E4 · option 3, the programa filter as chips", () => {
  it("Todo, Mi equipo and Lo mío are chips, without counts (audit sketch), the current one pressed", async () => {
    m.scope = "team";
    const out = await text(
      createElement(ScopedAgenda, { blocks, personalized: true }),
    );
    expect(out).not.toContain('type="radio"');
    expect(out).toMatch(
      /class="filter-chips agenda-chips" role="group" aria-label="Ver"/,
    );
    const chips = [
      ...out.matchAll(
        /<button type="button" aria-pressed="(true|false)">([^<]+)/g,
      ),
    ].map((x) => [x[1], x[2]]);
    expect(chips).toEqual([
      ["false", "Todo"],
      ["true", "Mi equipo"],
      ["false", "Lo mío"],
    ]);
  });
  it("a pressed chip looks like the selected Personas chip", () => {
    expect(css).toMatch(
      /\.filter-chips a\[aria-current="page"\],\s*\.filter-chips button\[aria-pressed="true"\]/,
    );
  });
});

describe("E4 · option 3, the timeline draws one line and nothing over the time", () => {
  it("rows inside a section do not add a second vertical line", () => {
    expect(css).toMatch(
      /\.agenda-workspace \.agenda-list > li\[data-in-section\] \{ border-left: 0; \}/,
    );
  });
  it("the colour of the kind moves from the dot to the node, so it never covers the time", async () => {
    // No old dot is drawn any more: neither the bar on the row nor the 14 px
    // circle on the item.
    expect(css).not.toMatch(/\.agenda-row\[data-tone\]::before/);
    expect(css).not.toMatch(/\.agenda-list > li[^{]*::after/);
    for (const t of ["music", "speaker", "forum", "rest"])
      expect(css).toMatch(
        new RegExp(`\\.agenda-node\\[data-tone="${t}"\\] \\{ --tone: var\\(--`),
      );
    const out = await text(
      createElement(AgendaView, {
        blocks: [
          block("m", {
            name: "Alabanza",
            teams: [{ id: "t", name: "Música", people: [] }],
          }),
        ],
      }),
    );
    expect(out).toMatch(/class="agenda-node" data-tone="music"/);
  });
});

describe("E4 · five meeting tabs fit at 360 px", () => {
  it("from the fifth tab on, the row uses 14 px text instead of cutting «Cierre»", () => {
    expect(css).toMatch(
      /\.section-tabs:has\(> :nth-child\(5\)\) > :is\(a, button\) \{ font-size: var\(--text-sm\); \}/,
    );
  });
});
