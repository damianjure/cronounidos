// Largo de cada pantalla (scroll vertical) para comparar antes/después de corregir.
// Uso: node scripts/medir-largo.mjs <estado.json> <ancho> <ruta> [<ruta>…]
// THEME=dark mide en oscuro. Una línea JSON por ruta:
//   alto        = altura total del documento tal como la ve la persona (pliegues cerrados)
//   pantallas   = alto / alto de la ventana (800 px), 1 decimal
//   altoAbierto = altura con todos los pliegues abiertos (peor caso)
//   larga       = true si alto supera 3 ventanas (> 2400 px); es un aviso, no una falla
// Comparar dos corridas: diff de la salida o `alto` ruta por ruta.
import { chromium } from "@playwright/test";

const [state, width, ...routes] = process.argv.slice(2);
if (!state || !width || routes.length === 0) {
  console.error("Uso: medir-largo.mjs <estado.json> <ancho> <ruta> [<ruta>…]");
  process.exit(2);
}
const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const VENTANA = 800;
const LARGA = VENTANA * 3;
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({
  storageState: state,
  viewport: { width: Number(width), height: VENTANA },
  colorScheme: process.env.THEME === "dark" ? "dark" : "light",
});
const page = await ctx.newPage();
for (const route of routes) {
  try {
    const res = await page.goto(base + route, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    const alto = await page.evaluate(
      () => document.documentElement.scrollHeight,
    );
    await page.evaluate(() =>
      document.querySelectorAll("details").forEach((d) => (d.open = true)),
    );
    const altoAbierto = await page.evaluate(
      () => document.documentElement.scrollHeight,
    );
    console.log(
      JSON.stringify({
        route,
        width: Number(width),
        theme: process.env.THEME === "dark" ? "dark" : "light",
        status: res?.status() ?? 0,
        final: new URL(page.url()).pathname,
        alto,
        pantallas: Math.round((alto / VENTANA) * 10) / 10,
        altoAbierto,
        larga: alto > LARGA,
      }),
    );
  } catch (e) {
    console.log(JSON.stringify({ route, error: String(e).slice(0, 160) }));
  }
}
await browser.close();
