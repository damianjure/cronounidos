import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { MobileLayoutContext } from "@/components/use-mobile-layout";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/repertorio",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
}));
import { SongRowSheet } from "@/components/music/song-row-sheet";

const read = (path: string) => readFileSync(path, "utf8");
const row = (mobile: boolean, noLyrics = true) =>
  renderToStaticMarkup(
    h(
      MobileLayoutContext.Provider,
      { value: mobile },
      h(SongRowSheet, {
        number: 1,
        title: "Casa de la mañana",
        detail: "Carla Domínguez",
        short: "D · Carla",
        spoken: "Tono D · Carla Domínguez",
        voicePending: false,
        noLyrics,
        subtitle: "Alabanza",
        trailing: h("select", { "aria-label": "Tono de Casa de la mañana" }),
        children: null,
      }),
    ),
  );

// 29/12/2026: at 360 px the mark and the key left 43 px for the name.
describe("la fila del Setlist en el celular", () => {
  it("el nombre no comparte su renglón y abajo va «tono · voz · Sin letra»", () => {
    const html = row(true);
    expect(html).toMatch(
      /<span class="song-row-text"[^>]*><strong>Casa de la mañana<\/strong><small>D · Carla · Sin letra<\/small><\/span><svg/,
    );
    expect(html).not.toContain("<select");
    expect(html).not.toContain('class="st"');
    expect(row(true, false)).toContain("<small>D · Carla</small>");
  });
  it("el lector de pantalla oye qué es la «D»", () => {
    expect(row(true)).toContain(
      'aria-label="1. Casa de la mañana. Tono D · Carla Domínguez. Sin letra. Abrir"',
    );
  });
});

// Setlist (plan UI/UX 17/12/2026, Parte B): on the computer the key changes
// from the song row.
describe("tono desde la fila del Setlist, en la computadora", () => {
  const page = read("src/app/(interno)/repertorio/[id]/page.tsx");
  const quick = read("src/components/music/song-key-quick.tsx");

  it("la fila sigue con su selector, su marca y las voces", () => {
    const html = row(false);
    expect(html).toContain("<small>Carla Domínguez</small>");
    expect(html).toMatch(/class="st"[^>]*>Sin letra</);
    // Un selector no puede ir dentro del botón de la fila.
    expect(html).toMatch(/<\/button><select/);
  });

  it("la fila de quien edita trae su selector de tono y deja el tono fuera del texto", () => {
    expect(page).toContain("<SongKeyQuick");
    expect(page).toContain("editable ? (");
    // El texto de la fila dice solo las voces cuando hay selector.
    expect(page).toContain("songRowDetail(s.key, voices, canPick, !editable)");
  });

  it("elegir un tono guarda con la misma acción de siempre, sin botón «Guardar»", () => {
    expect(quick).toContain("action={saveSongKey}");
    expect(quick).toContain("requestSubmit()");
    expect(quick).toContain('name="expectedVersion"');
    expect(quick).not.toContain("Guardar");
  });
});
