// Genera los iconos de la app instalada (public/icons/*.png): el símbolo del logo
// (src/lib/brand.json), blanco sobre tinta (--emphasis-fg y --emphasis-bg del tema
// claro) con su última barra en violeta claro (--brand-next-on-ink).
// Al cambiar el dibujo o esos colores, volver a correrlo y subir la versión de
// public/sw.js. Uso: node scripts/generate-app-icons.mjs
import { readFileSync } from "node:fs";
import sharp from "sharp";

const { symbol } = JSON.parse(readFileSync("src/lib/brand.json", "utf8"));

const tokens = readFileSync("src/app/tokens.css", "utf8");
const light = tokens.slice(0, tokens.indexOf("}", tokens.indexOf(":root,")));
const lookup = (name) => {
  const m = light.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1].trim();
  const alias = m?.match(/^var\(--([\w-]+)\)$/);
  return alias ? lookup(alias[1]) : m;
};
const tile = lookup("emphasis-bg");
const bars = lookup("emphasis-fg");
const next = lookup("brand-next-on-ink");
for (const color of [tile, bars, next])
  if (!/^#[\da-f]{6}$/i.test(color))
    throw new Error(`Color de marca inválido: ${color}`);

const glyph = symbol.bars
  .map((d, i) => {
    const stroke = i === symbol.bars.length - 1 ? next : bars;
    return `<path d="${d}" stroke="${stroke}"/>`;
  })
  .join("");

// El anillo se abre a la derecha: con márgenes iguales, dentro de un fondo se ve
// corrido hacia ese lado. Se compensa con este corrimiento, en unidades del dibujo
// (propietario, 30/12/2026, sobre una comparación).
const lean = 6.5;

// radius: fracción del lado (0 = a sangre); share: alto del símbolo.
function svg(size, { radius, share }) {
  const [x, y, width, height] = symbol.box;
  const scale = (size * share) / height;
  const at = (start, length) => size / 2 - (start + length / 2) * scale;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
      `<rect width="${size}" height="${size}" rx="${size * radius}" fill="${tile}"/>` +
      `<g transform="translate(${at(x + lean, width)} ${at(y, height)}) scale(${scale})" fill="none" stroke-width="${symbol.stroke}" stroke-linecap="round">${glyph}</g></svg>`,
  );
}

const icons = [
  // purpose any: mosaico redondeado con esquinas transparentes.
  ["icon-192.png", 192, { radius: 0.22, share: 0.56 }],
  ["icon-512.png", 512, { radius: 0.22, share: 0.56 }],
  // maskable y iOS: a sangre, símbolo dentro de la zona segura (80 %).
  ["maskable-512.png", 512, { radius: 0, share: 0.46 }],
  ["apple-touch-icon.png", 180, { radius: 0, share: 0.54 }],
];
for (const [name, size, opts] of icons) {
  const image = sharp(svg(size, opts), { density: 72 });
  await (opts.radius === 0 ? image.removeAlpha() : image)
    .png()
    .toFile(`public/icons/${name}`);
  console.log(`public/icons/${name} ${size}x${size}`);
}

// La marca de los correos (24 × 28, a cuatro veces su tamaño): sobre tinta, para
// que siga viéndose si el programa de correo cambia el color de la banda.
const [x, y, width, height] = symbol.box;
await sharp(
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="112" viewBox="${x} ${y} ${width} ${height}">` +
      `<rect x="${x - width}" y="${y - height}" width="${width * 3}" height="${height * 3}" fill="${tile}"/>` +
      `<g fill="none" stroke-width="${symbol.stroke}" stroke-linecap="round">${glyph}</g></svg>`,
  ),
  { density: 72 },
)
  .removeAlpha()
  .png()
  .toFile("public/icons/mail-mark.png");
console.log("public/icons/mail-mark.png 96x112");
