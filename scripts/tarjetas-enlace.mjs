// Dibuja la imagen que un chat muestra bajo dos enlaces: la invitación
// (src/app/unirse/opengraph-image.png) y la presentación (public/conoce/tarjeta.png).
// Las caras son las del ingreso (src/components/login-field.tsx), con los colores
// de equipo del tema oscuro. Al cambiar el logo, esos colores o las caras, volver
// a correrlo. Necesita Google Chrome. Uso: node scripts/tarjetas-enlace.mjs
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const read = (path) => readFileSync(path, "utf8");
const { symbol, name } = JSON.parse(read("src/lib/brand.json"));
const tokens = read("src/app/tokens.css");
const colors = read("src/lib/design-tokens.ts");
const [, bg, fg] = colors.match(/emphasis: \{ bg: "(.+?)", fg: "(.+?)" \}/);
const next = colors.match(/brandNextOnInk: "(.+?)"/)[1];
// The last definition of a team color is the dark theme's.
const team = (tone) =>
  [...tokens.matchAll(new RegExp(`--team-${tone}: (#[\\da-f]{6});`, "gi"))].at(
    -1,
  )[1];
const login = read("src/components/login-field.tsx");
const people = [...login.matchAll(/people: (\[[^\]]+\])/g)].flatMap((m) =>
  JSON.parse(m[1]),
);
const tones = JSON.parse(login.match(/const TONES = (\[[^\]]+\])/)[1]);
const faces = people
  .map((who, i) => `<i style="background:${team(tones[i])}">${who}</i>`)
  .join("");
const font = readFileSync("public/conoce/nunito.woff2", "base64");
const bars = symbol.bars
  .map((d, i) => {
    const stroke = i === symbol.bars.length - 1 ? next : fg;
    return `<path d="${d}" stroke="${stroke}"/>`;
  })
  .join("");
const card = (text) => `<style>
@font-face{font-family:N;src:url(data:font/woff2;base64,${font});font-weight:700 800}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;display:flex;align-items:center;gap:64px;padding:72px;background:${bg};color:${fg};font:800 92px/1.04 N}
.faces{display:grid;grid-template-columns:repeat(3,140px);gap:18px;flex:none}
i{display:grid;place-items:center;width:140px;height:140px;border-radius:50%;color:${bg};font:800 54px N}
.you{border:6px dashed ${fg};color:${fg};font-size:46px}
p{padding-bottom:40px;text-wrap:balance}
.brand{position:absolute;right:48px;bottom:32px;display:flex;align-items:center;gap:12px}
</style><div class="faces">${faces}<i class="you">Vos</i></div><p>${text}</p>
<div class="brand"><svg height="52" viewBox="${symbol.box.join(" ")}" fill="none" stroke-width="${symbol.stroke}" stroke-linecap="round">${bars}</svg><svg height="26" viewBox="${name.box.join(" ")}" fill="${fg}"><path d="${name.d}"/></svg></div>`;

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
  });
  for (const [text, path] of [
    ["Hay un lugar para vos", "src/app/unirse/opengraph-image.png"],
    ["Conocé Crono US", "public/conoce/tarjeta.png"],
  ]) {
    await page.setContent(card(text));
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path });
    console.log(path);
  }
} finally {
  await browser.close();
}
