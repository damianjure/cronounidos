import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { staysOnError, staysOnSave } from "@/lib/stay-form";

// Pasada en el celular (25/12/2026): guardar un formulario borraba, sin avisar,
// lo escrito en otro de la misma pantalla.
const form = (stay?: string) => {
  const data = new FormData();
  if (stay) data.set("stay", stay);
  return data;
};
describe("cómo termina una acción que comparte pantalla", () => {
  it("sin el campo, redirige como siempre", () => {
    expect([staysOnError(form()), staysOnSave(form())]).toEqual([false, false]);
  });
  it("sin nada escrito en otro formulario, solo el error se queda", () => {
    expect([staysOnError(form("errors")), staysOnSave(form("errors"))]).toEqual(
      [true, false],
    );
  });
  it("con algo escrito en otro, guardar tampoco sale de la pantalla", () => {
    expect([staysOnError(form("all")), staysOnSave(form("all"))]).toEqual([
      true,
      true,
    ]);
  });
});

// No DOM environment here: which forms are looked after is pinned on the source.
const SCREENS: [string, string[]][] = [
  ["src/app/(interno)/repertorio/[id]/page.tsx", ["saveSongPrivate"]],
  ["src/components/music/song-voices.tsx", ["saveSongToneVoices"]],
  ["src/components/area/block-indications.tsx", ["saveAreaIndication"]],
  ["src/components/area/area-proposals.tsx", ["proposeAreaTask"]],
  [
    "src/app/(interno)/mi-area/equipo/page.tsx",
    ["saveMemberFaculties", "requestAvailability"],
  ],
];
it.each(SCREENS)("%s cuida lo escrito en sus formularios", (file, actions) => {
  const source = readFileSync(file, "utf8");
  for (const action of actions) {
    expect(source).toMatch(new RegExp(`<SideForm\\s+action=\\{${action}\\}`));
    expect(source).not.toMatch(new RegExp(`<form\\s+action=\\{${action}\\}`));
  }
});

// Comprobado en el Samsung: la X de la hoja de la canción perdía el tono elegido.
it("la hoja de la canción pregunta antes de cerrarse con algo sin guardar", () => {
  const sheet = readFileSync("src/components/music/song-row-sheet.tsx", "utf8");
  expect(sheet).toContain("form[data-typed]");
  expect(sheet).toContain("onClose={() => void sheet.leave()}");
  // «Atrás» pasa por la misma pregunta que la X.
  expect(readFileSync("src/components/ui/detail-sheet.tsx", "utf8")).toContain(
    "own.showModal();",
  );
  expect(sheet).toContain("useGuardedStack<true>(");
});
