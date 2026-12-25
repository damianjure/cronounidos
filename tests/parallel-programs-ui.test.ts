import { describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/app/(interno)/cronograma/[id]/actions", () => ({
  addParallelProgram: vi.fn(),
}));
import { ParallelPrograms } from "@/components/editor/parallel-programs";

const render = (props: Parameters<typeof ParallelPrograms>[0]) =>
  renderToStaticMarkup(h(ParallelPrograms, props));

describe("ParallelPrograms", () => {
  it("who only sees others reads «Otra actividad en curso» with no title or time", () => {
    const html = render({
      parentId: "p",
      data: { programs: [], others: 2 },
      canAdd: false,
    });
    expect(html).toContain("Otra actividad en curso");
    expect(html).not.toContain("<form");
  });
  it("a participant gets a link to the program; a planner gets the add form", () => {
    const html = render({
      parentId: "p",
      data: {
        programs: [
          {
            id: "c1",
            title: "Niños",
            startLocalTime: "10:00",
            status: "published",
          },
        ],
        others: 0,
      },
      canAdd: true,
    });
    expect(html).toContain('href="/cronograma/c1"');
    // The form waits folded behind its own row.
    expect(html).toContain("<summary>+ Agregar programa paralelo</summary>");
  });
  it("renders nothing when there is nothing to show or add", () => {
    expect(
      render({
        parentId: "p",
        data: { programs: [], others: 0 },
        canAdd: false,
      }),
    ).toBe("");
  });
});
