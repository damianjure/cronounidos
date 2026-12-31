// Genera los iconos de la app instalada (public/icons/*.png): el símbolo del logo
// (src/lib/brand.json), blanco sobre tinta (--emphasis-fg y --emphasis-bg del tema
// claro) con su última barra en violeta claro (--brand-next-on-ink).
// Al cambiar el dibujo o esos colores, volver a correrlo y subir la versión de
// public/sw.js. Uso: node scripts/generate-app-icons.mjs
import { readFileSync } from "node:fs";
import sharp from "sharp";

const { symbol, name } = JSON.parse(readFileSync("src/lib/brand.json", "utf8"));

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
for (const [file, size, opts] of icons) {
  const image = sharp(svg(size, opts), { density: 72 });
  await (opts.radius === 0 ? image.removeAlpha() : image)
    .png()
    .toFile(`public/icons/${file}`);
  console.log(`public/icons/${file} ${size}x${size}`);
}

// El logo de los correos (104 × 28, a cuatro veces su tamaño): símbolo y nombre
// sobre tinta. Va con el nombre para pasar los 64 px de ancho: Gmail en Android
// invierte las imágenes más chicas en modo oscuro. mail-mark.png, el símbolo solo
// que se usaba antes, se conserva: lo piden los correos que ya salieron.
const LOGO = { width: 104, height: 28, name: { x: 34, width: 64 } };
const fit = LOGO.height / symbol.box[3];
const letter = LOGO.name.width / name.box[2];
await sharp(
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${LOGO.width * 4}" height="${LOGO.height * 4}" viewBox="0 0 ${LOGO.width} ${LOGO.height}">` +
      `<rect width="${LOGO.width}" height="${LOGO.height}" fill="${tile}"/>` +
      `<g transform="scale(${fit}) translate(${-symbol.box[0]} ${-symbol.box[1]})" fill="none" stroke-width="${symbol.stroke}" stroke-linecap="round">${glyph}</g>` +
      `<path transform="translate(${LOGO.name.x} ${(LOGO.height - name.box[3] * letter) / 2}) scale(${letter}) translate(${-name.box[0]} ${-name.box[1]})" d="${name.d}" fill="${bars}"/></svg>`,
  ),
  { density: 72 },
)
  .removeAlpha()
  .png()
  .toFile("public/icons/mail-logo.png");
console.log("public/icons/mail-logo.png 416x112");
