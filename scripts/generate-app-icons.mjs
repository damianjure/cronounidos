// Genera los iconos de la app instalada (public/icons/*.png): el glifo Clock de
// lucide, blanco sobre tinta (--emphasis-fg y --emphasis-bg del tema claro), como
// los correos y la tarjetita de las invitaciones.
// Al cambiar esos colores, volver a correrlo y subir la versión de public/sw.js.
// Los colores salen de src/app/tokens.css y la geometría del glifo de lucide.
// Uso: node scripts/generate-app-icons.mjs
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { __iconData } from "../node_modules/lucide-react/dist/esm/icons/clock.mjs";

const tokens = readFileSync("src/app/tokens.css", "utf8");
const light = tokens.slice(0, tokens.indexOf("}", tokens.indexOf(":root,")));
const lookup = (name) => {
  const m = light.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1].trim();
  const alias = m?.match(/^var\(--([\w-]+)\)$/);
  return alias ? lookup(alias[1]) : m;
};
const tile = lookup("emphasis-bg");
const stroke = lookup("emphasis-fg");
const strokeWidth = lookup("icon-stroke-strong");
if (!/^#[\da-f]{6}$/i.test(tile) || !/^#[\da-f]{6}$/i.test(stroke)) {
  throw new Error(`Colores de marca inválidos: ${tile} ${stroke}`);
}

const glyph = __iconData.node
  .map(([tag, { key: _key, ...attrs }]) => {
    const props = Object.entries(attrs)
      .map(([k, v]) => `${k}="${v}"`)
      .join(" ");
    return `<${tag} ${props}/>`;
  })
  .join("");

// radius: fracción del lado (0 = a sangre); glyphShare: tamaño del glifo.
function svg(size, { radius, glyphShare }) {
  const scale = (size * glyphShare) / __iconData.size;
  const offset = (size - size * glyphShare) / 2;
  const rect = `<rect width="${size}" height="${size}" rx="${size * radius}" fill="${tile}"/>`;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${rect}` +
      `<g transform="translate(${offset} ${offset}) scale(${scale})" fill="none" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${glyph}</g></svg>`,
  );
}

const icons = [
  // purpose any: mosaico redondeado con esquinas transparentes.
  ["icon-192.png", 192, { radius: 0.22, glyphShare: 0.55 }],
  ["icon-512.png", 512, { radius: 0.22, glyphShare: 0.55 }],
  // maskable y iOS: a sangre, glifo dentro de la zona segura (80 %).
  ["maskable-512.png", 512, { radius: 0, glyphShare: 0.45 }],
  ["apple-touch-icon.png", 180, { radius: 0, glyphShare: 0.45 }],
];
for (const [name, size, opts] of icons) {
  const image = sharp(svg(size, opts), { density: 72 });
  await (opts.radius === 0 ? image.removeAlpha() : image)
    .png()
    .toFile(`public/icons/${name}`);
  console.log(`public/icons/${name} ${size}x${size}`);
}
