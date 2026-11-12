import { expect, it } from "vitest";
import { diffBlocks } from "@/lib/editor/block-diff";

const b = (clientKey: string, name: string, durationSeconds: number) => ({
  clientKey,
  name,
  durationSeconds,
});

it("lists changed durations, new blocks and removed blocks", () => {
  const changes = diffBlocks(
    [b("a", "Alabanza", 1200), b("c", "Cierre", 600), b("d", "Aviso", 300)],
    [
      b("a", "Alabanza", 1500),
      b("n", "Testimonio", 300),
      b("c", "Cierre", 600),
    ],
  );
  expect(changes).toEqual([
    { key: "a", name: "Alabanza", before: "20 min", after: "25 min" },
    {
      key: "n",
      name: "Testimonio",
      before: "No existía",
      after: "Nuevo · 5 min",
    },
    { key: "d", name: "Aviso", before: "5 min", after: "Quitado" },
  ]);
});

it("says nothing when nothing changed", () => {
  expect(diffBlocks([b("a", "A", 60)], [b("a", "A", 60)])).toEqual([]);
});
