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
  // New song and links. Playlist and share moved into the closing card
  // («Revisar y compartir»), so they are no longer folds.
  expect(folds).toHaveLength(2);
  for (const label of [
    "¿No está? Cargarla nueva",
    "Enlaces en las notas de la actividad",
    "Compartir setlist",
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
