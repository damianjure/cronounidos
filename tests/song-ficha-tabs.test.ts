import { expect, it } from "vitest";
import {
  FICHA_TABS,
  FICHA_TAB_LABEL,
  TAG_TEXT,
  chordsSummary,
  fichaKeep,
  fichaHref,
  fichaTab,
} from "../src/components/songs/ficha";

// Ficha de canción (7.4; ajustada el 14/12/2026): pestañas
// Letra · Acordes · Link · Historial; el tono y el BPM van en «Acordes». La pestaña vive en la dirección para que un enlace abra la que
// importa, como en «Recursos» y en la reunión.

const song = "40000000-0000-4000-8000-000000000001";
const params = (href: string) => new URL(href, "http://crono");

it("las pestañas de la ficha son las cuatro de la decisión, en ese orden", () => {
  expect(FICHA_TABS).toEqual(["letra", "acordes", "link", "historial"]);
  expect(FICHA_TABS.map((tab) => FICHA_TAB_LABEL[tab])).toEqual([
    "Letra",
    "Acordes",
    "Link",
    "Historial",
  ]);
});

it("sin pestaña pedida abre Letra; una que no existe no inventa una quinta", () => {
  expect(fichaTab({})).toBe("letra");
  expect(fichaTab({ ficha: "letra" })).toBe("letra");
  expect(fichaTab({ ficha: "acordes" })).toBe("acordes");
  expect(fichaTab({ ficha: "link" })).toBe("link");
  // Un enlace guardado antes del cambio de nombre sigue abriendo la parte.
  expect(fichaTab({ ficha: "video" })).toBe("link");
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

it("el resumen de «Acordes» nombra solo lo que está cargado", () => {
  expect(chordsSummary({ chordsKey: "C", bpm: 72 })).toBe("Tono C · 72 BPM");
  expect(chordsSummary({ chordsKey: null, bpm: 72 })).toBe("72 BPM");
  expect(chordsSummary({ chordsKey: "F#m", bpm: null })).toBe("Tono F#m");
  expect(chordsSummary({})).toBe("");
});

it("una acción vuelve con la búsqueda, los filtros y la página", () => {
  const form = new FormData();
  form.set("keep_q", "cuán");
  form.set("keep_page", "3");
  form.set("keep_letra", "sin");
  form.set("keep_otra", "x");
  expect(fichaKeep(form)).toEqual({ q: "cuán", letra: "sin", page: "3" });
});

it("la etiqueta se nombra igual que en el resto de la biblioteca", () => {
  expect(TAG_TEXT).toEqual({
    choir: "Coro",
    music: "Música",
    both: "Coro y Música",
  });
});
