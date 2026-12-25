import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";

const page = readFileSync("src/app/(interno)/repertorio/[id]/page.tsx", "utf8");
const css = readAppCss();

it("opens the songs in their sheet and folds the secondary forms", () => {
  // Songs are searched and created in the sheet, which stays open.
  expect(page).toContain("<AddSongsSheet");
  const folds = page.match(/<details[^>]*song-fold/g) ?? [];
  // Links. Playlist and share moved into the closing card
  // («Revisar y compartir»), so they are no longer folds.
  expect(folds).toHaveLength(1);
  for (const label of [
    "Enlaces en las notas de la actividad",
    "Compartir setlist",
  ])
    expect(page).toContain(label);
});

it("keeps every action and field of the folded forms", () => {
  for (const kept of [
    "action={savePlaylist}",
    "action={shareRepertoire}",
    "action={addLink}",
    "Guardar playlist",
    "Agregar enlace",
    'name="playlist"',
    'name="url"',
  ])
    expect(page).toContain(kept);
});

it("styles the folds as 44px rows through the shared disclosure", () => {
  expect(css).toContain(".song-fold > summary");
});
