import { expect, it } from "vitest";
import sharp from "sharp";
import manifest from "@/app/manifest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BrandLogo } from "@/components/brand-logo";
import brand from "@/lib/brand.json";
import { designTokens } from "@/lib/design-tokens";
import { readAppCss } from "./helpers/app-css";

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

const token = (name: string) =>
  readFileSync("src/app/tokens.css", "utf8").match(
    new RegExp(`--${name}: (#[0-9a-f]{6});`),
  )?.[1];

// The icons are pictures: neither a palette change nor a new drawing reaches
// them until scripts/generate-app-icons.mjs runs again.
it.each([
  ["icon-192.png", 0.56],
  ["icon-512.png", 0.56],
  ["maskable-512.png", 0.46],
  ["apple-touch-icon.png", 0.54],
])("%s shows the ring on ink, violet bar last", async (name, share) => {
  const { data, info } = await sharp(`public/icons/${name}`)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { box, bars } = brand.symbol;
  // A point of the drawing, where the generator puts it in the picture.
  const at = (x: number, y: number) => {
    const px = (v: number, i: 0 | 1) =>
      Math.round(
        info.width / 2 +
          ((v - box[i] - box[i + 2] / 2) * share * info.width) / box[3],
      );
    const i = (px(y, 1) * info.width + px(x, 0)) * info.channels;
    return `#${data.subarray(i, i + 3).toString("hex")}`;
  };
  // Where each bar starts, and the empty centre of the ring.
  const colors = bars.map((d) => {
    const [x, y] = d.slice(1).split("A")[0].split(" ").map(Number);
    return at(x, y);
  });
  const { bg, fg } = designTokens.emphasis;
  expect(colors).toEqual([fg, fg, fg, token("brand-next-on-ink")]);
  expect(at(109, 120)).toBe(bg);
});

// The ring opens to the right, so with equal margins it looks off to the right
// inside a tile: the owner chose this position on 30/12/2026, on a comparison.
it.each([
  "icon-192.png",
  "icon-512.png",
  "maskable-512.png",
  "apple-touch-icon.png",
])("%s keeps the ring slightly to the left of the middle", async (name) => {
  const { data, info } = await sharp(`public/icons/${name}`)
    .flatten({ background: designTokens.emphasis.bg })
    .raw()
    .toBuffer({ resolveWithObject: true });
  let [left, right, top, bottom] = [info.width, 0, info.height, 0];
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * info.channels] < 100) continue;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y + 1);
    }
  // How much wider the right margin is, against the ring's height.
  const lean = (info.width - right - left) / (bottom - top);
  expect(lean).toBeGreaterThan(0.035);
  expect(lean).toBeLessThan(0.07);
  expect(Math.abs(info.height - bottom - top)).toBeLessThanOrEqual(1);
});

it("every header shows the logo, and a screen reader hears its name once", () => {
  const shell = readFileSync("src/components/shell.tsx", "utf8");
  expect(shell.match(/<BrandLogo\b/g)).toHaveLength(3);
  expect(shell).not.toMatch(/\bClock\b/);
  const html = renderToStaticMarkup(createElement(BrandLogo));
  expect(html.match(/<svg[^>]*aria-hidden="true"/g)).toHaveLength(2);
  expect(html.replace(/<[^>]+>/g, "")).toBe("Crono US");
  expect(html).not.toContain("<small>");
  expect(
    renderToStaticMarkup(createElement(BrandLogo, { tagline: "Lema" })),
  ).toContain("<small>Lema</small>");
});

it("the logo moves only while a screen loads, and never with reduced motion", () => {
  const css = readAppCss();
  expect(css).toMatch(
    /\.shell:has\(\.loading-region:not\(\[data-stage="stalled"\]\)\) \.brand-mark path \{[^}]*animation: brand-next [^;]*var\(--bar, 0\)/,
  );
  for (const bar of [1, 2, 3])
    expect(css).toContain(
      `.brand-mark path:nth-child(${bar + 1}) { --bar: ${bar}; }`,
    );
  expect(css).toMatch(
    /@media \(prefers-reduced-motion: reduce\) \{\s*\.shell \.brand-mark path \{ animation: none !important; \}/,
  );
});
