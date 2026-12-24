import { describe, expect, it } from "vitest";
import {
  addItem,
  proposedBlock,
  moveItem,
  removeItem,
  toSaveItems,
} from "@/lib/music/repertoire";

const mk = (id: string, block = "b1") => ({
  songId: id,
  blockKey: block,
  key: null as string | null,
});

describe("edición del repertorio", () => {
  it("agrega al final y no duplica una canción", () => {
    const a = addItem([mk("1")], mk("2"));
    expect(a.map((x) => x.songId)).toEqual(["1", "2"]);
    expect(addItem(a, mk("2", "b9"))).toEqual(a);
  });
  it("quita una canción", () =>
    expect(removeItem([mk("1"), mk("2")], "1").map((x) => x.songId)).toEqual([
      "2",
    ]));
  it("mueve arriba y abajo sin salirse de los bordes", () => {
    const l = [mk("1"), mk("2"), mk("3")];
    expect(moveItem(l, "2", "up").map((x) => x.songId)).toEqual([
      "2",
      "1",
      "3",
    ]);
    expect(moveItem(l, "2", "down").map((x) => x.songId)).toEqual([
      "1",
      "3",
      "2",
    ]);
    expect(moveItem(l, "1", "up")).toEqual(l);
    expect(moveItem(l, "3", "down")).toEqual(l);
    expect(moveItem(l, "x", "down")).toEqual(l);
  });
  it("arma lo que espera save_repertoire, sin enviar claves vacías", () =>
    expect(
      toSaveItems([{ songId: "1", blockKey: "b", key: " G " }, mk("2")]),
    ).toEqual([
      { songId: "1", blockKey: "b", key: "G" },
      { songId: "2", blockKey: "b1" },
    ]));
});

describe("proposedBlock", () => {
  const blocks = [{ blockKey: "previa" }, { blockKey: "alabanza" }];
  it("no adivina: con varias actividades y el setlist vacío no propone ninguna", () => {
    expect(proposedBlock([], blocks)).toBe("");
  });
  it("propone la de la última canción, si esa actividad sigue estando", () => {
    expect(proposedBlock([{ blockKey: "alabanza" }], blocks)).toBe("alabanza");
    expect(proposedBlock([{ blockKey: "borrada" }], blocks)).toBe("");
  });
  it("propone la única que hay", () => {
    expect(proposedBlock([], blocks.slice(1))).toBe("alabanza");
  });
});
