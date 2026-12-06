// «Estado de la reunión»: capturas «ahora» (app real) y «después» (la misma página real con
// la línea de estado, la hoja de pendientes y los pliegues con estado inyectados).
// Solo Supabase LOCAL con la org ficticia de scripts/fixtures/pasada-android.mjs.
//
//   node docs/wireframes/estado-reunion/generar.mjs <estado-admin.json> <carpeta-salida> <id-domingo>
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";

const require = createRequire(`${process.cwd()}/`);
const { chromium } = require("@playwright/test");
const [state, out, D] = process.argv.slice(2);
if (!state || !out || !D) throw new Error("Uso: generar.mjs <estado.json> <salida> <id-domingo>");
mkdirSync(`${out}/img`, { recursive: true });

// Datos reales de la reunión (salen de «Necesitan atención» en Cierre y de Personas).
const DATOS = {
  porResolver: [
    { tono: "alert", titulo: "Proyección · Multimedia", sub: "Crítico · Rocío Luna sin confirmar", accion: "Resolver" },
    { tono: "pending", titulo: "Cámara · Transmisión", sub: "Requerido · sin asignar", accion: "Asignar" },
    { tono: "pending", titulo: "Letras · Multimedia", sub: "Requerido · Camila Acosta sin confirmar", accion: "Resolver" },
  ],
  resuelto: ["Sonido · cobertura completa", "Programa publicado", "Sin pedidos de reemplazo abiertos"],
  recomendados: "Falta elegir responsable de participación · 6 equipos",
};

function inyectar({ modo, datos }) {
  const q = (s, r = document) => r.querySelector(s);
  const qa = (s, r = document) => [...r.querySelectorAll(s)];
  const st = document.createElement("style");
  st.textContent = `
    nextjs-portal,[data-nextjs-dev-tools-button]{display:none!important}
    .mk-linea{text-decoration:none;color:inherit;margin-block:var(--space-3)}
    .mk-linea .der{display:flex;align-items:center;gap:var(--space-2)}
    .mk-linea .chev{color:var(--muted)}
    .mk-linea .pill{white-space:nowrap}
    .mk-scrim{position:fixed;inset:0;background:rgba(10,14,20,.5);z-index:9998}
    .mk-sheet{position:fixed;left:0;right:0;bottom:0;max-height:88vh;overflow:hidden;background:var(--panel);
      border-radius:var(--radius-dialog) var(--radius-dialog) 0 0;padding:var(--space-2) var(--space-4) var(--space-4);z-index:9999;
      box-shadow:0 -8px 24px rgba(0,0,0,.25)}
    .mk-asa{width:40px;height:4px;border-radius:2px;background:var(--line);margin:0 auto var(--space-3)}
    .mk-sheet h2{font-size:20px;margin:0 0 var(--space-1)}
    .mk-sheet .nota{color:var(--muted);font-size:var(--text-sm);margin:0 0 var(--space-3)}
    .mk-grupo{font-size:var(--text-sm);font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;margin:var(--space-3) 0 var(--space-1)}
    .mk-fila{display:flex;align-items:center;gap:var(--space-3);min-height:56px;padding:var(--space-2) 0;border-bottom:1px solid var(--line)}
    .mk-fila .tx{flex:1;min-width:0;display:grid}
    .mk-fila .tx small{color:var(--muted);font-size:var(--text-sm)}
    .mk-fila .ir{color:var(--accent);font-weight:600;white-space:nowrap}
    .mk-ok{color:var(--status-green);font-weight:700;width:20px;text-align:center}
    .mk-hecho{color:var(--muted)}
    .mk-cerrar{position:absolute;right:var(--space-3);top:var(--space-3);width:44px;height:44px;border:1px solid var(--line);border-radius:var(--radius-sm);
      background:var(--panel);color:var(--text);font-size:20px}
  `;
  document.head.appendChild(st);

  const lineaHtml = (listo) =>
    listo
      ? `<a class="people-summary mk-linea" href="#"><div><strong>Todo cubierto</strong><small>12 de 12 puestos requeridos confirmados</small></div><div class="der"><span class="pill" data-tone="success"><span aria-hidden="true">✓</span> Lista</span><span class="chev" aria-hidden="true">›</span></div></a>`
      : `<a class="people-summary mk-linea" href="#"><div><strong>Faltan ${datos.porResolver.length} requeridos</strong><small>Proyección, Cámara y Letras</small></div><div class="der"><span class="pill" data-tone="alert"><span aria-hidden="true">⚠</span> 1 crítico</span><span class="chev" aria-hidden="true">›</span></div></a>`;

  const poner = (listo) => {
    const ref = q(".editor-mobile-heading") ?? q(".page-heading");
    ref?.insertAdjacentHTML("afterend", lineaHtml(listo));
  };

  if (modo === "linea") poner(false);
  if (modo === "lista") poner(true);
  if (modo === "hoja") {
    poner(false);
    const fila = (x) =>
      `<div class="mk-fila"><span class="pill" data-tone="${x.tono}">${x.tono === "alert" ? "⚠" : "◷"}</span><div class="tx"><strong>${x.titulo}</strong><small>${x.sub}</small></div><span class="ir">${x.accion} ›</span></div>`;
    const hecho = (t) => `<div class="mk-fila mk-hecho"><span class="mk-ok" aria-hidden="true">✓</span><div class="tx">${t}</div></div>`;
    document.body.insertAdjacentHTML(
      "beforeend",
      `<div class="mk-scrim"></div><div class="mk-sheet" role="dialog" aria-label="Qué falta"><div class="mk-asa"></div>
        <button class="mk-cerrar" aria-label="Cerrar">×</button>
        <h2>Qué falta</h2>
        <p class="nota">Los opcionales no cuentan. Con un crítico pendiente no hay verde.</p>
        <div class="mk-grupo">Por resolver · ${datos.porResolver.length}</div>
        ${datos.porResolver.map(fila).join("")}
        <div class="mk-grupo">Ya resuelto · ${datos.resuelto.length}</div>
        ${datos.resuelto.map(hecho).join("")}
        <div class="mk-grupo">Recomendados · 6 · no impiden publicar</div>
        <div class="mk-fila"><span class="pill" data-tone="neutral">◷</span><div class="tx"><span>${datos.recomendados}</span></div><span class="chev" aria-hidden="true">⌄</span></div>
      </div>`,
    );
  }
  if (modo === "pliegues") {
    const h2 = (re) => qa("h2").find((h) => re.test(h.textContent.trim()));
    const fold = (titulo, tono, texto) => {
      const s = document.createElement("section");
      s.className = "panel";
      s.innerHTML = `<details class="team-accordion"><summary><h2>${titulo}</h2><span class="pill" data-tone="${tono}">${texto}</span></summary></details>`;
      return s;
    };
    const sol = h2(/^Solapamientos$/)?.closest("section");
    const res = h2(/^Responsables de actividades$/)?.closest("section");
    const nSol = sol ? qa("ul > li", sol).length : 0;
    const nRes = res ? qa("ul > li", res).length : 0;
    h2(/^Reemplazos durante la reunión$/)?.closest("section")?.replaceWith(fold("Reemplazos", "success", "✓ ninguno abierto"));
    sol?.replaceWith(fold("Solapamientos", nSol ? "pending" : "success", nSol ? `◷ ${nSol} por revisar` : "✓ ninguno"));
    res?.replaceWith(fold("Responsables de actividades", "pending", `◷ ${nRes} sin confirmar`));
    const p = qa("section").find((s) => q("h2", s)?.textContent.trim() === "Participantes");
    p?.replaceWith(fold("Participantes", "neutral", "ninguno todavía"));
    qa("details.team-accordion").forEach((d, i) => (d.open = i === 0));
  }
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
const alturas = {};
const marca = {};
for (const tema of ["light", "dark"]) {
  const ctx = await browser.newContext({ storageState: state, viewport: { width: 360, height: 800 }, colorScheme: tema });
  const page = await ctx.newPage();
  const tomar = async (nombre, ruta, modo, completo = false) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`http://127.0.0.1:3000${ruta}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(700);
    await page.evaluate(inyectar, { modo: modo ?? "nada", datos: DATOS });
    if (completo) {
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width: 360, height: Math.min(h + 10, 16000) });
      await page.waitForTimeout(300);
      if (tema === "light")
        marca[nombre] = await page.evaluate(() =>
          Object.fromEntries(
            [...document.querySelectorAll("h2")]
              .filter((x) => /^(Reemplazos|Solapamientos|Responsables|Participantes|Estado por equipo)/.test(x.textContent.trim()))
              .map((x) => [x.textContent.trim().split(/\s+/)[0], Math.round(x.getBoundingClientRect().top + scrollY)]),
          ));
    }
    await page.screenshot({ path: `${out}/img/${nombre}-${tema}.png` });
    alturas[`${nombre}-${tema}`] = await page.evaluate(() => document.documentElement.scrollHeight);
  };
  const prog = `/cronograma/${D}`;
  const pers = `/cronograma/${D}/personas`;
  await tomar("programa-ahora", prog, "nada");
  await tomar("programa-linea", prog, "linea");
  await tomar("programa-hoja", prog, "hoja");
  await tomar("programa-lista", prog, "lista");
  await tomar("personas-ahora", pers, "nada", true);
  await tomar("personas-pliegues", pers, "pliegues", true);
  await ctx.close();
}
await browser.close();
writeFileSync(`${out}/datos.json`, JSON.stringify({ alturas, marca }, null, 1));
console.log(alturas, marca);
