// Mide el contraste de texto (WCAG AA: 4,5:1; 3:1 si es grande) de cada texto visible
// de <main> contra su fondo real (mezcla las capas translúcidas). Imprime las fallas.
// Uso: [THEME=dark] node scripts/medir-contraste.mjs <estado.json> <ancho> <ruta> [<ruta>…]
import { chromium } from "@playwright/test";

const [state, width, ...routes] = process.argv.slice(2);
if (!state || !width || routes.length === 0) {
  console.error(
    "Uso: medir-contraste.mjs <estado.json> <ancho> <ruta> [<ruta>…]",
  );
  process.exit(2);
}
const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({
  storageState: state,
  viewport: { width: Number(width), height: 800 },
  colorScheme: process.env.THEME === "dark" ? "dark" : "light",
});
const page = await ctx.newPage();
let bad = 0;
for (const route of routes) {
  await page.goto(base + route);
  await page.waitForTimeout(1800);
  const fails = await page.evaluate(() => {
    const rgba = (s) => {
      const m = s.match(/rgba?\(([^)]+)\)/);
      if (m) {
        const p = m[1]
          .split(/[ ,/]+/)
          .filter(Boolean)
          .map(Number);
        return [p[0], p[1], p[2], p[3] ?? 1];
      }
      const c = document.createElement("canvas").getContext("2d");
      c.fillStyle = "#000";
      c.fillStyle = s;
      c.fillRect(0, 0, 1, 1);
      const d = c.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2], d[3] / 255];
    };
    const over = (top, bot) => {
      const a = top[3];
      return [0, 1, 2].map((i) => top[i] * a + bot[i] * (1 - a)).concat(1);
    };
    const bgOf = (el) => {
      const layers = [];
      for (let e = el; e; e = e.parentElement) {
        const c = rgba(getComputedStyle(e).backgroundColor);
        if (c[3] > 0) layers.push(c);
        if (c[3] >= 1) break;
      }
      let acc = [255, 255, 255, 1];
      if (!layers.length || layers[layers.length - 1][3] < 1) {
        acc = rgba(getComputedStyle(document.body).backgroundColor);
        if (acc[3] < 1) acc = over(acc, [255, 255, 255, 1]);
      }
      for (const l of layers.reverse()) acc = over(l, acc);
      return acc;
    };
    const lum = (c) => {
      const f = (v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
    };
    const out = [];
    const seen = new Set();
    const w = document.createTreeWalker(
      document.querySelector("main"),
      NodeFilter.SHOW_TEXT,
    );
    for (let n; (n = w.nextNode());) {
      const t = n.textContent.trim();
      const el = n.parentElement;
      if (!t || !el || seen.has(el)) continue;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (
        cs.visibility === "hidden" ||
        cs.display === "none" ||
        r.width < 2 ||
        r.height < 2
      )
        continue;
      if (el.closest("[disabled],[aria-disabled=true]")) continue;
      seen.add(el);
      const bg = bgOf(el);
      const fg = over(rgba(cs.color), bg);
      const L1 = lum(fg),
        L2 = lum(bg);
      const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      const size = parseFloat(cs.fontSize);
      const large =
        size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700);
      const need = large ? 3 : 4.5;
      if (ratio < need)
        out.push({
          t: t.slice(0, 28),
          ratio: Math.round(ratio * 100) / 100,
          need,
          cls: String(el.className).slice(0, 40) || el.tagName,
        });
    }
    return out;
  });
  bad += fails.length;
  console.log(
    JSON.stringify({
      route,
      width: Number(width),
      fallas: fails.length,
      items: fails.slice(0, 6),
    }),
  );
}
await browser.close();
process.exit(bad ? 1 : 0);
