// Barrido del «Estándar de pantalla» (DESIGN.md): por ruta mide título, tarjetas,
// botones, textos chicos, desborde y aire; imprime una línea JSON por ruta/ancho.
// Uso: node scripts/medir-estandar.mjs <estado.json> <ancho[,ancho…]> <ruta> [<ruta>…]
// THEME=dark mide en oscuro. Sirve para comparar antes/después (diff de la salida).
import { chromium } from "@playwright/test";

const [state, widths, ...routes] = process.argv.slice(2);
if (!state || !widths || routes.length === 0) {
  console.error(
    "Uso: medir-estandar.mjs <estado.json> <anchos> <ruta> [<ruta>…]",
  );
  process.exit(2);
}
const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const CARD =
  ".panel,.home-next,.empty,.empty-state,.account-cover,.tap-list,.directory";
const TABS =
  ".admin-tabs,.directory-tabs,.folder-pills,.notice-filters,.coverage-tabs,.enlaces-tabs";
const browser = await chromium.launch({ channel: "chrome", headless: true });
for (const width of widths.split(",").map(Number)) {
  const ctx = await browser.newContext({
    storageState: state,
    viewport: { width, height: 800 },
    colorScheme: process.env.THEME === "dark" ? "dark" : "light",
  });
  const page = await ctx.newPage();
  for (const route of routes) {
    let status = 0;
    try {
      status = (await page.goto(base + route)).status();
      await page.waitForTimeout(1800);
    } catch (e) {
      console.log(
        JSON.stringify({ route, width, error: String(e).slice(0, 80) }),
      );
      continue;
    }
    const data = await page.evaluate(
      ({ CARD, TABS }) => {
        const main = document.querySelector("main");
        if (!main) return { nomain: true };
        const px = (v) => Math.round(parseFloat(v));
        const st = (e) => getComputedStyle(e);
        const h1 = main.querySelector("h1");
        const kids = [...main.children].filter(
          (e) =>
            e.getBoundingClientRect().height > 0 &&
            !/banner|offline/i.test(e.className),
        );
        const gaps = [];
        for (let i = 1; i < kids.length; i++) {
          const a = kids[i - 1],
            b = kids[i];
          let want = null;
          if (a.matches(".page-heading")) want = 16;
          else if (a.matches(TABS) || b.matches(TABS)) want = 16;
          else if (a.matches(CARD) && b.matches(CARD)) want = 8;
          const gap = Math.round(
            b.getBoundingClientRect().top - a.getBoundingClientRect().bottom,
          );
          if (want !== null && gap !== want)
            gaps.push(
              `${String(a.className || a.tagName).split(" ")[0]}>${String(b.className || b.tagName).split(" ")[0]}:${gap}!=${want}`,
            );
        }
        const vis = (e) => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        };
        const btns = [
          ...main.querySelectorAll("a.button,button.button,.button"),
        ].filter(vis);
        const smallBtn = btns
          .filter((e) => e.getBoundingClientRect().height < 44)
          .map(
            (e) =>
              (e.textContent || "").trim().slice(0, 18) +
              ":" +
              Math.round(e.getBoundingClientRect().height),
          );
        const h2s = [...main.querySelectorAll("h2")]
          .filter(vis)
          .map((e) => px(st(e).fontSize) + "/" + st(e).fontWeight);
        const panels = [...main.querySelectorAll(":scope > .panel")]
          .filter(vis)
          .map((e) => px(st(e).paddingTop));
        const tiny = [
          ...main.querySelectorAll("p,span,small,li,a,label,td,th,dt,dd"),
        ].filter(
          (e) =>
            vis(e) &&
            e.children.length === 0 &&
            (e.textContent || "").trim() &&
            px(st(e).fontSize) < 12,
        ).length;
        return {
          title: document.title.slice(0, 30),
          est: main.classList.contains("estandar"),
          h1: h1 ? px(st(h1).fontSize) + "/" + st(h1).fontWeight : null,
          h2: [...new Set(h2s)].join(","),
          pad: [...new Set(panels)].join(","),
          overflow: document.documentElement.scrollWidth > window.innerWidth,
          smallBtn: smallBtn.slice(0, 4),
          tiny,
          gaps,
        };
      },
      { CARD, TABS },
    );
    console.log(JSON.stringify({ route, width, status, ...data }));
  }
  await ctx.close();
}
await browser.close();
