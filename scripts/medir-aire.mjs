// Mide el aire entre los bloques de primer nivel de <main> a 360 px y lo compara
// con DESIGN.md «Estándar de pantalla» (12 bajo la cabecera, 8 entre tarjetas,
// 16 alrededor de pestañas y chips). Sale con código 1 si algún hueco se desvía.
// Uso: node scripts/medir-aire.mjs <estado-playwright.json> <ruta> [<ruta>…]
// Ej.: node scripts/medir-aire.mjs estado-admin.json /cronograma /personas
import { chromium } from "@playwright/test";

const [state, ...routes] = process.argv.slice(2);
if (!state || routes.length === 0) {
  console.error("Uso: medir-aire.mjs <estado.json> <ruta> [<ruta>…]");
  process.exit(2);
}
const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const CARD =
  ".panel,.home-next,.empty,.empty-state,.account-cover,.tap-list,.directory";
const TABS =
  ".admin-tabs,.directory-tabs,.folder-pills,.notice-filters,.reunion-moments";

const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({
  storageState: state,
  viewport: { width: 360, height: 780 },
  colorScheme: process.env.THEME === "dark" ? "dark" : "light",
});
const page = await ctx.newPage();
let bad = 0;
for (const route of routes) {
  await page.goto(base + route);
  await page.waitForTimeout(2200);
  const rows = await page.evaluate(
    ({ CARD, TABS }) => {
      let root = document.querySelector("main");
      // Some screens wrap everything in one view container: measure its children.
      while (root.children.length === 1) root = root.children[0];
      const kids = [...root.children].filter(
        (e) =>
          e.getBoundingClientRect().height > 0 &&
          !/banner|offline/i.test(e.className),
      );
      const out = [];
      for (let i = 1; i < kids.length; i++) {
        const a = kids[i - 1];
        const b = kids[i];
        const gap = Math.round(
          b.getBoundingClientRect().top - a.getBoundingClientRect().bottom,
        );
        const name = (e) => String(e.className || e.tagName).split(" ")[0];
        let want = null;
        if (a.matches(TABS) || b.matches(TABS)) want = 16;
        else if (a.matches(".page-heading")) want = 12;
        else if (a.matches(CARD) && b.matches(CARD)) want = 8;
        out.push({ pair: `${name(a)} → ${name(b)}`, gap, want });
      }
      return out;
    },
    { CARD, TABS },
  );
  console.log(route);
  for (const r of rows) {
    const flag =
      r.want !== null && r.gap !== r.want ? "  ✗ debería ser " + r.want : "";
    if (flag) bad++;
    console.log(`  ${r.pair}: ${r.gap}${flag}`);
  }
}
await browser.close();
process.exit(bad ? 1 : 0);
