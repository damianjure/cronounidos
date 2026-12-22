import { expect, it } from "vitest";
import manifest from "@/app/manifest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { designTokens } from "@/lib/design-tokens";

it("la PWA conserva su identidad técnica y muestra Crono US", () => {
  expect(manifest()).toMatchObject({
    name: "Crono US",
    short_name: "Crono US",
    id: "/",
    start_url: "/?ir=inicio",
    scope: "/",
  });
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  expect(layout).toContain('default: "Crono US"');
  expect(layout).not.toContain("Crono Unidos");
  expect(readFileSync("public/offline.html", "utf8")).toContain("Crono US");
});

// The owner decided on 21/12/2026: the brand is written «Crono US», everywhere.
it("el nombre se escribe «Crono US» en la app, los correos y sus asuntos", () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return files(path);
      return /\.(tsx?|css|html|js|toml)$/.test(name) ? [path] : [];
    });
  const wrong = [
    ...files("src"),
    ...files("public").filter((f) => !f.includes("/icons/")),
    ...files("supabase/templates"),
    "supabase/config.toml",
  ].filter((f) => /Crono Us\b/.test(readFileSync(f, "utf8")));
  expect(wrong).toEqual([]);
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
