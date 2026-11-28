import { expect, it } from "vitest";
import { meetingChart, setItemKey } from "../src/lib/music/repertoire";

// 7.4 · El cifrado en la reunión: la canción guarda los acordes una vez con el
// tono en que están escritos y la reunión elige solo el tono. Acá se decide qué
// se dibuja y qué se avisa; nunca se inventa un transporte.

const chart = [
  "# Intro",
  "[C] [G] [Am] [F]",
  "# Verso 1",
  "[C]Cuán grande es [G]Él",
].join("\n");

it("transporta el cifrado al tono que eligió la reunión", () => {
  const view = meetingChart(chart, "C", "D");
  expect(view.notice).toBeNull();
  expect(view.sections.map((s) => s.title)).toEqual(["Intro", "Verso 1"]);
  expect(view.sections[0].lines).toEqual(["[D] [A] [Bm] [G]"]);
  expect(view.sections[1].lines).toEqual(["[D]Cuán grande es [A]Él"]);
});

it("sin tono elegido en la reunión muestra el cifrado tal como está", () => {
  const view = meetingChart(chart, "C", null);
  expect(view.notice).toBeNull();
  expect(view.sections[0].lines).toEqual(["[C] [G] [Am] [F]"]);
});

it("si el mismo tono no se mueve nada y no hay aviso", () => {
  const view = meetingChart(chart, "C", "C");
  expect(view.notice).toBeNull();
  expect(view.sections[1].lines).toEqual(["[C]Cuán grande es [G]Él"]);
});

it("avisa cuando falta el tono en que está escrito el cifrado", () => {
  const view = meetingChart(chart, null, "D");
  expect(view.sections[0].lines).toEqual(["[C] [G] [Am] [F]"]);
  expect(view.notice).toContain("Falta el tono en que está escrito el cifrado");
});

it("avisa cuando un acorde no se entiende y no entrega el cifrado a medias", () => {
  const view = meetingChart("# Verso\n[C]Hola [H]mundo", "C", "D");
  expect(view.sections[0].lines).toEqual(["[C]Hola [H]mundo"]);
  expect(view.notice).toContain("«H»");
  expect(view.notice).toContain("línea 2");
});

it("no dibuja nada si la canción no tiene cifrado guardado", () => {
  for (const empty of [null, undefined, "", "   "]) {
    expect(meetingChart(empty, "C", "D")).toEqual({
      sections: [],
      notice: null,
    });
  }
});

it("cambiar el tono de la reunión no cambia el de las otras canciones", () => {
  const items = [
    { songId: "a", blockKey: "b", key: "C" },
    { songId: "c", blockKey: "b", key: "G" },
  ];
  expect(setItemKey(items, "a", "D")).toEqual([
    { songId: "a", blockKey: "b", key: "D" },
    { songId: "c", blockKey: "b", key: "G" },
  ]);
});

it("el tono se puede dejar sin elegir, y una canción que no está no cambia nada", () => {
  const items = [{ songId: "a", blockKey: "b", key: "C" }];
  expect(setItemKey(items, "a", null)).toEqual([
    { songId: "a", blockKey: "b", key: null },
  ]);
  expect(setItemKey(items, "a", "")).toEqual([
    { songId: "a", blockKey: "b", key: null },
  ]);
  expect(setItemKey(items, "z", "D")).toEqual(items);
});
