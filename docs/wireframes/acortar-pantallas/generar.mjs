// Genera las capturas «ahora» y «después» de las cuatro pantallas largas.
// «Ahora» es la app real; «después» es la MISMA página real con las secciones
// afectadas reemplazadas por la propuesta (mismo CSS, mismas fuentes, mismos datos).
// Solo Supabase LOCAL con la org ficticia de scripts/fixtures/pasada-android.mjs.
//
// Uso (app en http://127.0.0.1:3000, estado de sesión de un Admin ya guardado):
//   node docs/wireframes/acortar-pantallas/generar.mjs <estado-admin.json> <carpeta-salida> <id-domingo>
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";

const require = createRequire(`${process.cwd()}/`);
const { chromium } = require("@playwright/test");
const [state, out, D] = process.argv.slice(2);
if (!state || !out || !D) throw new Error("Uso: generar.mjs <estado.json> <salida> <id-domingo>");
mkdirSync(`${out}/img`, { recursive: true });

const pages = {
  personas: `/cronograma/${D}/personas`,
  puestos: `/cronograma/${D}/puestos`,
  confirmaciones: `/confirmaciones?meeting=${D}`,
  recursos: "/recursos",
};

// Todo lo que sigue corre dentro de la página.
function transformar(nombre) {
  const q = (s, r = document) => r.querySelector(s);
  const qa = (s, r = document) => [...r.querySelectorAll(s)];
  const h2 = (re) => qa("h2").find((h) => re.test(h.textContent.trim()));
  const style = document.createElement("style");
  style.textContent = `
    .mock-rows{list-style:none;margin:var(--space-3) 0 0;padding:0;display:grid;gap:var(--space-2)}
    .mock-row{display:flex;align-items:center;gap:var(--space-2);min-height:56px;padding:var(--space-2) var(--space-3);
      background:var(--panel);border:1px solid var(--line);border-radius:var(--radius)}
    .mock-row .mr{flex:1;min-width:0;display:grid}
    .mock-row .mr strong{font-weight:600}
    .mock-row .mr span{font-size:var(--text-sm);color:var(--muted)}
    .mock-row .chev{color:var(--muted);width:20px;text-align:center}
    .mock-open{background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);padding:var(--space-3)}
    .mock-open .head{display:flex;align-items:center;gap:var(--space-2);min-height:44px}
    .mock-open .head .mr{flex:1;display:grid}
    .mock-open .head .mr span{font-size:var(--text-sm);color:var(--muted)}
    .mock-open .answer-stack{margin-top:var(--space-2)}
    .mock-more{display:flex;align-items:center;justify-content:space-between;min-height:48px;padding:0 var(--space-3);
      border:1px dashed var(--line);border-radius:var(--radius);color:var(--accent);font-weight:600}
  `;
  document.head.appendChild(style);

  const pill = (tone, txt) =>
    `<span class="pill" data-tone="${tone}"><span aria-hidden="true">${tone === "ok" ? "✓" : "◷"}</span> ${txt}</span>`;
  const rowHtml = (c) =>
    `<li class="mock-row"><div class="mr"><strong>${c.name}</strong><span>${c.sub}</span></div>${c.pill}<span class="chev" aria-hidden="true">⌄</span></li>`;
  const fold = (titulo, nota) => {
    const s = document.createElement("section");
    s.className = "panel";
    s.innerHTML = `<details class="team-accordion"><summary><h2>${titulo}</h2><span class="muted">${nota}</span></summary></details>`;
    return s;
  };
  const sectionOf = (re) => h2(re)?.closest("section");

  // Cards de «Respuestas» → filas de una línea; la primera, abierta.
  function filasDesdeTarjetas(raiz, cuantas) {
    const cards = qa(".person-card", raiz);
    const datos = cards.map((c) => ({
      name: q("h3", c)?.textContent.trim() ?? "",
      sub: q(".muted", c)?.textContent.replace(/\s+/g, " ").trim() ?? "",
      pill: q(".pill", c)?.outerHTML ?? "",
      actions: q(".person-actions", c)?.outerHTML ?? "",
      folds: qa("details", c).filter((d) => !d.closest(".person-actions") && !d.classList.contains("overflow-menu")).map((d) => d.outerHTML).join(""),
    }));
    if (!cards.length) return 0;
    const holder = document.createElement("div");
    const primeras = datos.slice(0, cuantas ?? datos.length);
    const abierta = primeras[0];
    holder.innerHTML =
      `<div class="mock-open"><div class="head"><div class="mr"><strong>${abierta.name}</strong><span>${abierta.sub}</span></div>${abierta.pill}<span class="chev" aria-hidden="true">⌃</span></div>${abierta.actions}${abierta.folds}</div>` +
      `<ul class="mock-rows">${primeras.slice(1).map(rowHtml).join("")}</ul>` +
      (cuantas && datos.length > cuantas
        ? `<div class="mock-more" style="margin-top:var(--space-2)"><span>Ver las ${datos.length - cuantas} restantes</span><span aria-hidden="true">›</span></div>`
        : "");
    cards[0].before(holder);
    cards.forEach((c) => c.remove());
    return datos.length;
  }

  if (nombre === "personas" || nombre === "puestos") {
    const reemp = sectionOf(/^Reemplazos durante la reunión$/);
    const solap = sectionOf(/^Solapamientos$/);
    const resp = sectionOf(/^Responsables de actividades$/);
    const nResp = resp ? qa(":scope > ul > li", resp).length || qa("li", resp).length : 0;
    const nSol = solap ? qa("ul > li", solap).length : 0;
    // Una fila plegada por bloque; vacíos dicen que no hay nada.
    reemp?.replaceWith(fold("Reemplazos", "ninguno abierto"));
    solap?.replaceWith(fold("Solapamientos", `${nSol || 1} persona${nSol > 1 ? "s" : ""}`));
    resp?.replaceWith(fold("Responsables de actividades", `${nResp}`));
    // Solo se queda abierto el primer equipo con huecos.
    const acordeones = qa("details.team-accordion");
    const primero = acordeones.find((d) => /0 de|1 de 2|3 de 6/.test(d.textContent)) ?? acordeones[0];
    acordeones.forEach((d) => (d.open = d === primero));
  }
  if (nombre === "personas") {
    const r = h2(/^Respuestas$/)?.closest("section");
    if (r) filasDesdeTarjetas(r, 5);
    const p = qa("section").find((s) => q("h2", s)?.textContent.trim() === "Participantes");
    if (p) {
      const vacio = /Todavía no hay participantes/.test(p.textContent);
      const n = qa(".position-list > li", p).length;
      p.replaceWith(fold("Participantes", vacio ? "ninguno todavía" : `${n} en la reunión`));
    }
  }
  if (nombre === "confirmaciones") {
    const main = q("main") ?? document.body;
    filasDesdeTarjetas(main, null);
  }
  if (nombre === "recursos") {
    const lista = q("ul.song-list");
    if (lista) {
      const li = [...lista.children];
      const total = li.length;
      li.slice(10).forEach((x) => x.remove());
      const more = document.createElement("div");
      more.className = "mock-more";
      more.style.marginTop = "var(--space-3)";
      more.innerHTML = `<span>Ver las ${total} canciones</span><span aria-hidden="true">›</span>`;
      lista.after(more);
    }
  }
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
const resumen = {};
const marcas = {};
for (const tema of ["light", "dark"]) {
  const ctx = await browser.newContext({
    storageState: state,
    viewport: { width: 360, height: 800 },
    colorScheme: tema,
  });
  const page = await ctx.newPage();
  for (const [nombre, ruta] of Object.entries(pages)) {
    for (const modo of ["ahora", "despues"]) {
      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto(`http://127.0.0.1:3000${ruta}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(800);
      if (modo === "despues") await page.evaluate(transformar, nombre);
      const alto = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width: 360, height: Math.min(alto + 20, 16000) });
      await page.waitForTimeout(300);
      const altoFinal = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.screenshot({ path: `${out}/img/${nombre}-${modo}-${tema}.png` });
      resumen[`${nombre}-${modo}-${tema}`] = altoFinal - 20;
      if (tema === "light")
        marcas[`${nombre}-${modo}`] = await page.evaluate(() =>
          Object.fromEntries(
            [...document.querySelectorAll("h2")]
              .filter((h) => /^(Reemplazos|Solapamientos|Responsables de actividades|Respuestas|Participantes|Estado por equipo|Puestos por equipo|Multimedia|Música)/.test(h.textContent.trim()))
              .map((h) => [h.textContent.trim().split(/\s+/).slice(0, 2).join(" "), Math.round(h.getBoundingClientRect().top + scrollY)]),
          ));
    }
  }
  await ctx.close();
}
await browser.close();
writeFileSync(`${out}/alturas.json`, JSON.stringify({ alturas: resumen, marcas }, null, 1));
console.log(resumen);
