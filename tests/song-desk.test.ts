import { expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";

const m = vi.hoisted(() => ({ wide: true }));
vi.mock("@/components/meeting/meeting-desk", () => ({
  useWide: () => m.wide,
  StripBlocks: () => null,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
import { SongDeskSetlist } from "@/components/songs/song-desk-setlist";
import { SongSheet } from "@/components/songs/song-sheet";

const setlist = (songs = [{ id: "a", title: "Camino", key: "G" }]) =>
  renderToStaticMarkup(
    createElement(SongDeskSetlist, {
      id: "r1",
      title: "Domingo",
      day: "3 ene",
      songs,
      open: "a",
      other: "/recursos?tab=materiales",
    }),
  );
const sheet = (firstHref?: string, song = true) =>
  renderToStaticMarkup(
    createElement(SongSheet, {
      song: song
        ? { id: "a", title: "Camino", subtitle: "Banda", body: "Letra" }
        : null,
      closeHref: "/recursos",
      firstHref,
    }),
  );

it("a phone gets the sheet and no Setlist column", () => {
  m.wide = false;
  expect(setlist()).toBe("");
  expect(sheet()).toContain("<dialog");
  expect(sheet("/recursos?song=a", false)).toBe("");
});

it("a computer gets the song as a column, never as a layer over the list", () => {
  m.wide = true;
  expect(sheet()).toContain("<aside");
  expect(sheet()).not.toContain("<dialog");
  expect(sheet("/recursos?song=a", false)).toContain("Cargando la canción");
  expect(sheet(undefined, false)).toContain("Elegí una canción de la lista.");
});

it("the Setlist marks the open song and says when a key is missing", () => {
  m.wide = true;
  const html = setlist([
    { id: "a", title: "Camino", key: "G" },
    { id: "b", title: "Casa", key: null as never },
  ]);
  expect(html.match(/data-open/g)).toHaveLength(1);
  expect(html).toContain("Tono G");
  expect(html).toContain("Sin tono");
  expect(html).toContain('href="/repertorio/r1"');
  expect(setlist([])).toContain("Todavía no tiene canciones");
});

it("the phone's list keeps its own layout", () => {
  const css = readFileSync("src/app/styles/26-song-desk.css", "utf8");
  const phone = css.slice(0, css.indexOf("@media (min-width: 1024px)"));
  expect(phone).toContain(".song-desk, .song-desk-list { display: contents; }");
  expect(phone).toContain(
    ".song-desk-listen, .song-desk-in { display: none; }",
  );
});
