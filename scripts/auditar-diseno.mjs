// Chequeo automático de diseño (DESIGN.md › «Reglas medibles del Estándar»).
// Recorre el DOM de <main> de cada ruta y verifica las reglas objetivas; la mirada
// humana/modelo solo revisa lo que esto marca. Imprime una línea JSON por ruta:
//   { route, width, theme, status, finalUrl, titulo, fallas: [...], dudas: [...] }
// Cada hallazgo: { regla, selector, medido, umbral, recorte }. Falla = incumple una
// cifra; duda = criterio. Máximo 12 hallazgos por regla (el resto: «+N más»).
//
// Uso:  [THEME=dark] [BASE_URL=http://127.0.0.1:3000]
//       node scripts/auditar-diseno.mjs [--abrir-pliegues] <estado.json> <ancho> <ruta…>
// --abrir-pliegues: mide, abre todos los <details> y mide de nuevo; los hallazgos
//   nuevos llevan «(pliegues abiertos)» en `regla`.
//
// Reglas (ids):
//  1 texto-minimo (<14 px) · texto-titulo (h1 28/36, sección y hoja 18/800,
//    tarjeta e ítem 16) · texto-pestana (16) · texto-peso (solo
//    400/600/700) · texto-peso-titulo (h1/h2 en 600: duda)
//  2 espacio-44 (botón, fila, summary, enlace-fila <44 px) · espacio-pastilla (≈24 px
//    de alto, 14 de texto: duda)
//  3 estructura-tarjeta-en-tarjeta · estructura-enlace-subrayado (fuera de <p>) ·
//    estructura-ayuda («Cómo funciona» fuera de details.page-help: duda)
//  4 boton-primario-unico (>1 fuera de un formulario abierto) · boton-primario-fila
//    (repetido por fila: falla; uno solo en fila: duda)
//  5 explicativo-largo (párrafo gris >100 caracteres fuera de details, 1 por tarjeta: duda)
//  6 acento-familias (>1 familia de estado; amarillo y rojo son una sola: urgencia)
//  7 elegir-casillas / elegir-select (>12; falla si la etiqueta nombra personas o
//    equipos, duda si no se puede saber)
//  8 repetido-con-form (>3 hermanos iguales, cada uno con SU form a la vista; no se mide con --abrir-pliegues)
//  9 campo-sin-caja (borde o relleno con contraste <3:1 contra el fondo)
// 10 vacio-suelto · vacio-enfasis · vacio-enlace (EmptyState: «Todavía no hay», «Sin »,
//    «No hay»)
// 11 desborde (scrollWidth > innerWidth)
// No mide aire ni contraste de texto: eso lo hacen medir-aire.mjs y medir-contraste.mjs.
import { chromium } from "@playwright/test";
import { recolectar } from "./lib/auditar-diseno-recolector.mjs";
import { evaluar } from "./lib/auditar-diseno-reglas.mjs";

const args = process.argv.slice(2);
const abrir = args.includes("--abrir-pliegues");
const [state, width, ...routes] = args.filter((a) => a !== "--abrir-pliegues");
if (!state || !width || routes.length === 0) {
  console.error(
    "Uso: auditar-diseno.mjs [--abrir-pliegues] <estado.json> <ancho> <ruta> [<ruta>…]",
  );
  process.exit(2);
}
const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const theme = process.env.THEME === "dark" ? "dark" : "light";
const clave = (h) => `${h.regla}|${h.selector}|${h.medido}`;

const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({
  storageState: state,
  viewport: { width: Number(width), height: 800 },
  colorScheme: theme,
});
const page = await ctx.newPage();
for (const route of routes) {
  let status = 0;
  try {
    status = (await page.goto(base + route)).status();
    await page.waitForTimeout(1800);
  } catch (e) {
    console.log(
      JSON.stringify({
        route,
        width: Number(width),
        theme,
        error: String(e).slice(0, 80),
      }),
    );
    continue;
  }
  const foto = await page.evaluate(recolectar);
  if (foto.sinMain) {
    console.log(
      JSON.stringify({
        route,
        width: Number(width),
        theme,
        status,
        error: "sin <main>",
      }),
    );
    continue;
  }
  const { fallas, dudas } = evaluar(foto);
  if (abrir) {
    await page.evaluate(() =>
      document.querySelectorAll("details").forEach((d) => (d.open = true)),
    );
    await page.waitForTimeout(300);
    const otra = evaluar(await page.evaluate(recolectar));
    // «Contenido repetido» se mide solo con los pliegues como vienen: abrirlos
    // todos a la fuerza vuelve «abierto» cualquier acordeón (falso positivo).
    otra.fallas = otra.fallas.filter((h) => h.regla !== "repetido-con-form");
    const ya = new Set([...fallas, ...dudas].map(clave));
    const marca = (h) => ({ ...h, regla: h.regla + " (pliegues abiertos)" });
    // Con todos los pliegues abiertos a la fuerza, un primario repetido sigue
    // siendo un acordeón cerrado para quien usa la pantalla: va como duda.
    const PLEGADAS = ["boton-primario-fila", "boton-primario-unico"];
    for (const h of otra.fallas)
      if (!ya.has(clave(h)))
        (PLEGADAS.includes(h.regla) ? dudas : fallas).push(marca(h));
    for (const h of otra.dudas) if (!ya.has(clave(h))) dudas.push(marca(h));
  }
  console.log(
    JSON.stringify({
      route,
      width: Number(width),
      theme,
      status,
      finalUrl: page.url().replace(base, ""),
      titulo: (await page.title()).slice(0, 40),
      pagina404: /^No encontramos/.test(await page.title()),
      fallas,
      dudas,
    }),
  );
}
await browser.close();
