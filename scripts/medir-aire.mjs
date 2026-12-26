// Mide el aire entre los bloques de primer nivel de <main> a 360 px y lo compara
// con DESIGN.md «Estándar de pantalla» (12 bajo la cabecera, 8 entre tarjetas,
// 16 alrededor de pestañas y chips, también cuando son lo primero del bloque que
// sigue a la cabecera) y comprueba que cada bloque arranque en el
// mismo borde izquierdo que el título (sin sangría de más; un envoltorio sin borde
// ni fondo se mide por sus hijos). Sale con código 1 si algo se desvía.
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
  ".panel,.home-next,.empty,.empty-state,.account-cover,.tap-list,.directory,.bandeja-item";
const TABS =
  ".section-tabs,.view-tabs,.filter-pills,.notice-filters,.reunion-moments,.schedule-views,.history-filters";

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
      // A tab strip or filter row can open a wrapper block (the list card).
      const opensWithTabs = (e) => {
        for (let k = e; k; k = k.firstElementChild)
          if (k.matches(TABS)) return true;
        return false;
      };
      const out = [];
      for (let i = 1; i < kids.length; i++) {
        const a = kids[i - 1];
        const b = kids[i];
        const gap = Math.round(
          b.getBoundingClientRect().top - a.getBoundingClientRect().bottom,
        );
        const name = (e) => String(e.className || e.tagName).split(" ")[0];
        let want = null;
        // The meeting card: its tabs are the base of the heading (25/12/2026).
        if (a.matches(".meeting-card") && b.matches(".reunion-moments"))
          want = 0;
        else if (a.matches(TABS) || b.matches(TABS)) want = 16;
        else if (a.matches(".page-heading")) want = opensWithTabs(b) ? 16 : 12;
        else if (a.matches(CARD) && b.matches(CARD)) want = 8;
        out.push({ pair: `${name(a)} → ${name(b)}`, gap, want });
      }
      return out;
    },
    { CARD, TABS },
  );
  console.log(route);
  const sangria = await page.evaluate(() => {
    let root = document.querySelector("main");
    while (root.children.length === 1) root = root.children[0];
    const head = root.querySelector(".page-heading, h1");
    if (!head) return [];
    const ref = Math.round(head.getBoundingClientRect().left);
    const name = (e) => String(e.className || e.tagName).split(" ")[0];
    // Solo un .panel sin borde ni fondo es un envoltorio: se miden sus hijos directos.
    const bare = (e) => {
      const c = getComputedStyle(e);
      return (
        e.matches(".panel") &&
        c.backgroundColor === "rgba(0, 0, 0, 0)" &&
        parseFloat(c.borderLeftWidth) === 0
      );
    };
    const out = [];
    const add = (k) => {
      const r = k.getBoundingClientRect();
      if (r.height === 0 || /banner|offline|visually-hidden/i.test(k.className))
        return;
      out.push({ name: name(k), left: Math.round(r.left) });
    };
    const walk = (e) => {
      for (const k of e.children) {
        if (bare(k)) [...k.children].forEach(add);
        else add(k);
      }
    };
    walk(root);
    return out
      .filter((o) => Math.abs(o.left - ref) > 1)
      .map((o) => ({ ...o, ref }));
  });
  for (const o of sangria) {
    bad++;
    console.log(
      `  sangría: ${o.name} arranca en ${o.left} (el título en ${o.ref})  ✗`,
    );
  }
  for (const r of rows) {
    const flag =
      r.want !== null && r.gap !== r.want ? "  ✗ debería ser " + r.want : "";
    if (flag) bad++;
    console.log(`  ${r.pair}: ${r.gap}${flag}`);
  }
}
await browser.close();
process.exit(bad ? 1 : 0);
