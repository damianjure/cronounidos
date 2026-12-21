import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");
const screens: [string, string[]][] = [
  [
    "src/components/songs/songs-library.tsx",
    ["No encontramos “", "Todavía no hay canciones"],
  ],
  ["src/components/bandeja/enviado.tsx", ["Nada enviado"]],
  ["src/components/bandeja/leer.tsx", ["Nada por leer"]],
  [
    "src/components/material/materials-library.tsx",
    ["No hay reuniones próximas"],
  ],
  [
    "src/app/(interno)/repertorio/[id]/page.tsx",
    ["Todavía no hay canciones en este setlist"],
  ],
  [
    "src/components/directory/directory-view.tsx",
    ["No encontramos a nadie", "No encontramos equipos"],
  ],
];
for (const [file, titles] of screens)
  it(`${file} uses the shared empty state with its exact copy`, () => {
    const source = read(file);
    expect(source).toContain(
      'import { EmptyState } from "@/components/empty-state"',
    );
    expect(source).toContain("<EmptyState");
    for (const title of titles) expect(source).toContain(title);
    expect(source).not.toMatch(/<p className="empty/);
  });
it("separates songs not found from an empty catalog", () => {
  const source = read("src/components/songs/songs-library.tsx");
  expect(source).toContain(
    "Probá con otra búsqueda o pedí a Coordinación que la agregue.",
  );
  expect(source).toContain(
    "Cuando Coordinación cargue la primera, la vas a ver acá.",
  );
});
it("explains why a repertoire cannot receive songs when it is read-only", () => {
  const source = read("src/app/(interno)/repertorio/[id]/page.tsx");
  expect(source).toContain("Agregá la primera desde el buscador.");
  expect(source).toContain(
    "El setlist quedó bloqueado y ya no admite canciones.",
  );
  expect(source).toContain("Quien arma el setlist puede agregarlas.");
});
