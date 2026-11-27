import { expect, it } from "vitest";
import {
  FICHA_TABS,
  FICHA_TAB_LABEL,
  TAG_TEXT,
  fichaChips,
  fichaHref,
  fichaTab,
} from "../src/components/songs/ficha";

// 7.4 · Ficha de canción, tramo 2 (DECISIONS 25/11/2026): pestañas
// Letra · Acordes · Video · Historial y arriba los chips de tono, BPM y
// etiqueta. La pestaña vive en la dirección para que un enlace abra la que
// importa, como en «Recursos» y en la reunión.

const song = "40000000-0000-4000-8000-000000000001";
const params = (href: string) => new URL(href, "http://crono");

it("las pestañas de la ficha son las cuatro de la decisión, en ese orden", () => {
  expect(FICHA_TABS).toEqual(["letra", "acordes", "video", "historial"]);
  expect(FICHA_TABS.map((tab) => FICHA_TAB_LABEL[tab])).toEqual([
    "Letra",
    "Acordes",
    "Video",
    "Historial",
  ]);
});

it("sin pestaña pedida abre Letra; una que no existe no inventa una quinta", () => {
  expect(fichaTab({})).toBe("letra");
  expect(fichaTab({ ficha: "letra" })).toBe("letra");
  expect(fichaTab({ ficha: "acordes" })).toBe("acordes");
  expect(fichaTab({ ficha: "video" })).toBe("video");
  expect(fichaTab({ ficha: "historial" })).toBe("historial");
  expect(fichaTab({ ficha: "Acordes" })).toBe("letra");
  expect(fichaTab({ ficha: "partituras" })).toBe("letra");
});

it("el enlace de una pestaña conserva la canción y la búsqueda de la lista", () => {
  const url = params(
    fichaHref("acordes", { song, q: "cuán grande", page: "2" }),
  );
  expect(url.pathname).toBe("/recursos");
  expect(url.searchParams.get("tab")).toBe("canciones");
  expect(url.searchParams.get("song")).toBe(song);
  expect(url.searchParams.get("q")).toBe("cuán grande");
  expect(url.searchParams.get("page")).toBe("2");
  expect(url.searchParams.get("ficha")).toBe("acordes");
});

it("los chips son tono, BPM y etiqueta, y no se dibuja un chip vacío", () => {
  expect(fichaChips({ chordsKey: "C", bpm: 72, tag: "music" })).toEqual([
    { label: "Tono", text: "C" },
    { label: "BPM", text: "72" },
    { label: "Etiqueta", text: "Música" },
  ]);
  expect(fichaChips({ chordsKey: null, bpm: null, tag: "both" })).toEqual([
    { label: "Etiqueta", text: "Coro y Música" },
  ]);
  expect(fichaChips({ chordsKey: "F#m", bpm: 0, tag: "choir" })).toEqual([
    { label: "Tono", text: "F#m" },
    { label: "Etiqueta", text: "Coro" },
  ]);
});

it("la etiqueta se nombra igual que en el resto de la biblioteca", () => {
  expect(TAG_TEXT).toEqual({
    choir: "Coro",
    music: "Música",
    both: "Coro y Música",
  });
});
