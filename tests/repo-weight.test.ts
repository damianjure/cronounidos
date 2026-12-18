import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";
import { expect, it } from "vitest";

// El repo llegó a 150 MB, 128 de ellos en imágenes; el código ocupa unos 10.
// Los informes y capturas se mudaron a damianjure/Crono-Docu (16/12/2026)
// y esta prueba frena que vuelva a crecer: una imagen o video de más de
// 300 KB va a ese repo, no a este. Las que ya estaban quedan en la lista.
const MAX_BYTES = 300_000;
const MEDIA = /\.(png|jpe?g|webp|gif|avif|mp4|mov|webm|pdf)$/i;

const EXISTING = new Set([
  "docs/archivo/qa/navigation-settings-2026-10-20/mobile-settings.png",
  "docs/producto/diagramas/crono-roles-2026-10-28/01-grafo-por-roles-v2.png",
  "docs/producto/diagramas/crono-roles-2026-10-28/01-grafo-por-roles.png",
  "docs/producto/diagramas/crono-roles-2026-10-28/02-mapa-app-ocho-paneles-v2.png",
  "docs/producto/diagramas/crono-roles-2026-10-28/02-mapa-app-ocho-paneles.png",
  "docs/wireframes/acortar-pantallas/img/confirmaciones-ahora-dark.png",
  "docs/wireframes/acortar-pantallas/img/confirmaciones-ahora-light.png",
  "docs/wireframes/acortar-pantallas/img/personas-ahora-dark.png",
  "docs/wireframes/acortar-pantallas/img/personas-ahora-light.png",
  "docs/wireframes/acortar-pantallas/img/puestos-ahora-dark.png",
  "docs/wireframes/acortar-pantallas/img/puestos-ahora-light.png",
  "docs/wireframes/acortar-pantallas/img/recursos-ahora-dark.png",
  "docs/wireframes/acortar-pantallas/img/recursos-ahora-light.png",
  "docs/wireframes/asignar-2-toques/asignar-2-toques.png",
  "docs/wireframes/cronograma-publicado/boceto.png",
  "docs/wireframes/estado-reunion/img/personas-ahora-dark.png",
  "docs/wireframes/estado-reunion/img/personas-ahora-light.png",
  "docs/wireframes/estado-reunion/img/personas-pliegues-dark.png",
  "docs/wireframes/estado-reunion/img/personas-pliegues-light.png",
  "docs/wireframes/publicar-y-guardar/bocetos.png",
  "docs/wireframes/tanda-3-armar/tanda-3.png",
]);

const tracked = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
  .split("\0")
  .filter(Boolean);
const heavyMedia = tracked.filter(
  (f) =>
    MEDIA.test(f) &&
    (statSync(f, { throwIfNoEntry: false })?.size ?? 0) > MAX_BYTES,
);

it("no entran imágenes ni videos de más de 300 KB (van a Crono-Docu)", () => {
  expect(heavyMedia.filter((f) => !EXISTING.has(f))).toEqual([]);
});

it("la lista de las que ya estaban no guarda archivos borrados o achicados", () => {
  const heavy = new Set(heavyMedia);
  expect([...EXISTING].filter((f) => !heavy.has(f))).toEqual([]);
});

it("los informes y capturas no vuelven a este repo", () => {
  expect(tracked.filter((f) => /^docs\/(informes|qa)\//.test(f))).toEqual([]);
});
