import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

// Setlist (plan UI/UX 17/12/2026, Parte B): the key changes from the song row.
describe("tono desde la fila del Setlist", () => {
  const page = read("src/app/(interno)/repertorio/[id]/page.tsx");
  const quick = read("src/components/music/song-key-quick.tsx");

  it("la fila de quien edita trae su selector de tono y deja el tono fuera del texto", () => {
    expect(page).toContain("<SongKeyQuick");
    expect(page).toContain("editable ? (");
    // El texto de la fila dice solo las voces cuando hay selector.
    expect(page).toMatch(
      /editable && day\.candidates\.length > 0,\s*!editable,/,
    );
  });

  it("elegir un tono guarda con la misma acción de siempre, sin botón «Guardar»", () => {
    expect(quick).toContain("action={saveSongKey}");
    expect(quick).toContain("requestSubmit()");
    expect(quick).toContain('name="expectedVersion"');
    expect(quick).not.toContain("Guardar");
  });

  it("el selector no está dentro del botón de la fila", () => {
    const sheet = read("src/components/music/song-row-sheet.tsx");
    expect(sheet).toMatch(/<\/button>\s*\{trailing\}/);
  });
});
