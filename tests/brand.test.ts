import { expect, it } from "vitest";
import manifest from "@/app/manifest";
import { readFileSync } from "node:fs";
import { designTokens } from "@/lib/design-tokens";

it("la PWA conserva su identidad técnica y muestra Crono US", () => {
  expect(manifest()).toMatchObject({
    name: "Crono US",
    short_name: "Crono US",
    id: "/",
    start_url: "/",
    scope: "/",
  });
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  expect(layout).toContain('default: "Crono US"');
  expect(layout).not.toContain("Crono Unidos");
  expect(readFileSync("public/offline.html", "utf8")).toContain("Crono US");
});

it("el arranque instalado usa el fondo oscuro y la barra oscura", () => {
  expect(manifest().background_color).toBe(designTokens.background.dark);
  expect(manifest().theme_color).toBe(designTokens.background.dark);
});
it.each([
  ["icon-192.png", 192],
  ["icon-512.png", 512],
  ["maskable-512.png", 512],
  ["apple-touch-icon.png", 180],
])("el icono %s es PNG de %i px", (name, size) => {
  const png = readFileSync(`public/icons/${name}`);
  expect(png.subarray(1, 4).toString()).toBe("PNG");
  expect(png.readUInt32BE(16)).toBe(size);
  expect(png.readUInt32BE(20)).toBe(size);
});
it("los iconos «any» tienen esquinas transparentes y los de máscara no", () => {
  const colorType = (name: string) =>
    readFileSync(`public/icons/${name}`).readUInt8(25);
  // PNG color type 6 = RGBA (alpha channel); 2 = RGB (opaque).
  expect(colorType("icon-192.png")).toBe(6);
  expect(colorType("icon-512.png")).toBe(6);
  expect(colorType("maskable-512.png")).toBe(2);
  expect(colorType("apple-touch-icon.png")).toBe(2);
});
