import { describe, expect, it } from "vitest";
import { blocksToComplete, sectionTotals } from "@/lib/editor/completion";
import { emptyBlock, freeBlock, headerBlock } from "@/lib/editor/model";

const activity = (name: string, minutes: number, withPerson = false) => ({
  ...emptyBlock(name),
  durationSeconds: minutes * 60,
  responsibles: withPerson
    ? [{ personId: "p1" } as ReturnType<typeof emptyBlock>["responsibles"][0]]
    : [],
});

describe("sectionTotals", () => {
  it("adds the blocks between a header and the next one, free time included", () => {
    const h1 = headerBlock("Alabanza");
    const h2 = headerBlock("Mensaje");
    const free = { ...freeBlock(), durationSeconds: 120 };
    const blocks = [
      activity("Antes", 3),
      h1,
      activity("Canción 1", 5),
      activity("Canción 2", 7),
      free,
      h2,
      activity("Predicación", 30),
    ];
    const totals = sectionTotals(blocks);
    expect(totals.get(h1.clientKey)).toEqual({ seconds: 14 * 60, count: 2 });
    expect(totals.get(h2.clientKey)).toEqual({ seconds: 30 * 60, count: 1 });
    expect(totals.size).toBe(2);
  });

  it("an empty section has no time and no activities", () => {
    const h = headerBlock("Vacía");
    expect(sectionTotals([h]).get(h.clientKey)).toEqual({
      seconds: 0,
      count: 0,
    });
  });
});

describe("blocksToComplete", () => {
  it("lists the activities without anybody in charge, in order, never headers or free time", () => {
    const a = activity("A", 5);
    const b = activity("B", 5, true);
    const c = activity("C", 5);
    const list = blocksToComplete([headerBlock("S"), a, freeBlock(), b, c]);
    expect(list.map((x) => x.clientKey)).toEqual([a.clientKey, c.clientKey]);
  });

  it("a guest counts as somebody", () => {
    const a = {
      ...activity("A", 5),
      guests: [
        { name: "Visita" } as ReturnType<typeof emptyBlock>["guests"][0],
      ],
    };
    expect(blocksToComplete([a])).toEqual([]);
  });

  it("an activity covered some other way (shared leader) is skipped", () => {
    const a = activity("A", 5);
    expect(blocksToComplete([a], (b) => b.clientKey === a.clientKey)).toEqual(
      [],
    );
  });
});
