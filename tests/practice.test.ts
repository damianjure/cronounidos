import { expect, it } from "vitest";
import { editorAgenda } from "../src/lib/agenda/model";
import { examplePractice, practiceFocus } from "../src/lib/practice";

const example = () => examplePractice("2026-12-14");
const agenda = () => {
  const { snapshot, catalog } = example();
  return editorAgenda(snapshot, catalog);
};

it("loads the Sunday structure with chained times and no people", () => {
  const { snapshot, catalog } = example();
  expect(snapshot.metadata).toMatchObject({
    date: "2026-12-20",
    startLocalTime: "08:45",
  });
  expect(agenda().at(-1)?.end).toBe("12:15");
  expect(
    snapshot.blocks.map((b) => [b.name, b.durationSeconds / 60]).slice(5),
  ).toEqual([
    ["A&A", 30],
    ["Bienvenida", 5],
    ["Anuncios", 10],
    ["Ofrendas", 5],
    ["Especial", 5],
    ["Mensaje", 45],
    ["Cierre", 5],
  ]);
  expect(snapshot.blocks.filter((b) => b.kind === "header")).toHaveLength(2);
  expect(snapshot.blocks.every((b) => !b.responsibles.length)).toBe(true);
  expect(catalog.people).toEqual([]);
  expect(
    snapshot.blocks.filter(
      (b) => b.visibility === "internal" && b.kind !== "header",
    ),
  ).toHaveLength(3);
});

it("builds the same example on the server and in the browser", () => {
  expect(example()).toEqual(example());
});

it("moves activity by activity, skipping section headers", () => {
  const blocks = example().snapshot.blocks;
  const first = practiceFocus(blocks, 0);
  expect(first.current?.name).toBe("Prueba de sonido · A&A");
  expect(first.next?.name).toBe("Prueba de sonido · Especial");
  const last = practiceFocus(blocks, first.total - 1);
  expect(last.current?.name).toBe("Cierre");
  expect(last.next).toBeNull();
  expect(practiceFocus(blocks, first.total).current).toBeNull();
});
