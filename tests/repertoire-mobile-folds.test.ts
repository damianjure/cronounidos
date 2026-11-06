import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const page = readFileSync("src/app/(interno)/repertorio/[id]/page.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");

it("keeps the song search visible and folds the secondary forms", () => {
  // Search stays open: the common case is finding an existing song.
  expect(page).toContain(
    "Escribí el título para ver si ya está en la biblioteca",
  );
  const folds = page.match(/<details[^>]*song-fold/g) ?? [];
  // New song, playlist, share, links.
  expect(folds).toHaveLength(4);
  for (const label of [
    "¿No está? Cargarla nueva",
    "Playlist",
    "Compartir repertorio",
    "Enlaces en las notas del bloque",
  ])
    expect(page).toContain(label);
});

it("opens the new-song form on its own when the search found nothing", () => {
  expect(page).toMatch(/open=\{q\.length >= 2 && !suggestions\.length\}/);
});

it("keeps every action and field of the folded forms", () => {
  for (const kept of [
    "action={addSong}",
    "action={savePlaylist}",
    "action={shareRepertoire}",
    "action={addLink}",
    "Cargar y agregar",
    "Guardar playlist",
    "Agregar enlace",
    'name="title"',
    'name="playlist"',
    'name="url"',
  ])
    expect(page).toContain(kept);
});

it("styles the folds as 44px rows through the shared disclosure", () => {
  expect(css).toContain(".song-fold > summary");
});
