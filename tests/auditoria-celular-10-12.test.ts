import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

it("1. the offline notice leaves 16 px of air below it", () => {
  expect(read("src/app/globals.css")).toMatch(
    /\.offline-banner \{[^}]*margin: 0 0 var\(--space-4\);/,
  );
});

it("3. suspending access asks with the danger button", () => {
  expect(read("src/components/personas/access-block.tsx")).toMatch(
    /confirmLabel: "Suspender acceso",\s*destructive: true/,
  );
  expect(read("src/components/confirm-form.tsx")).toContain("destructive");
});

it("4. the song card menu has icon rows and a lone red «Quitar canción»", () => {
  const page = read("src/app/(interno)/repertorio/[id]/page.tsx");
  expect(page).toContain("menu-danger");
  expect(page).toMatch(/destructive: true/);
  expect(read("src/app/globals.css")).toMatch(
    /\.song-card-menu \.consult-share-menu \.menu-danger \{\s*color: var\(--danger\)/,
  );
});

it("5. «volver» sits above the heading on the person's ficha", () => {
  const page = read("src/app/(interno)/personas/[id]/page.tsx");
  expect(page).not.toMatch(/<\/div>\s*\{back\}/);
  expect(page).toMatch(/\{back\}\s*<div className="page-heading">/);
});

it("7. Mi servicio shows short dates", () => {
  expect(read("src/app/(interno)/mi-servicio/page.tsx")).toContain(
    "shortDateLabel(dates.upcoming[0].date)",
  );
});

it("9. a song without a key does not say «Sin tono elegido» twice", () => {
  expect(read("src/app/(interno)/repertorio/[id]/page.tsx")).not.toContain(
    "Sin tono elegido",
  );
});

it("10. the observer's card is not «Ahora» before the start", () => {
  expect(read("src/components/live/live-follow.tsx")).toContain(
    '"Por empezar"',
  );
});

it("8. Recursos › Canciones: controls row, count with «+ Agregar», fixed action columns", () => {
  const lib = read("src/components/songs/songs-library.tsx");
  expect(lib).toContain('<h2 className="sr-only">Canciones</h2>');
  expect(lib).toContain('className="song-controls"');
  expect(lib).toContain('className="song-count-row"');
  const css = read("src/app/globals.css");
  // Two fixed columns at the right edge (no chevron): play, then «+».
  expect(css).toMatch(/\.song-play \{[^}]*right: 0;/);
  expect(css).toMatch(/\.song-add-form \{[^}]*right: 44px;/);
  expect(css).toMatch(/\.song-summary \{[^}]*padding: var\(--space-2\) 88px/);
});
