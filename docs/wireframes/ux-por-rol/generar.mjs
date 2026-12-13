// Sketch of the review by role. Colors are copied from src/app/tokens.css at build time.
// Usage: node docs/wireframes/ux-por-rol/generar.mjs
import fs from "node:fs";
const here = new URL("./", import.meta.url);
const css = fs.readFileSync(
  new URL("../../../src/app/tokens.css", here),
  "utf8",
);
const block = (selector) => {
  const start = css.indexOf("{", css.indexOf(selector)) + 1;
  return css
    .slice(start, css.indexOf("\n}", start))
    .replace(/\/\*[\s\S]*?\*\//g, "");
};
const light = block(":root,");
const dark = block("\n.dark {");

const btn = (text, kind = "") => `<span class="btn ${kind}">${text}</span>`;
const pill = (text, kind = "") => `<span class="pill ${kind}">${text}</span>`;
const nav = (third, on) =>
  `<nav class="bar">${["Inicio", "Responder", third, "Más"]
    .map((label) => `<span${label === on ? ' class="on"' : ""}>${label}</span>`)
    .join("")}</nav>`;
const row = (title, detail, end = "") =>
  `<div class="row"><div><b>${title}</b>${detail ? `<small>${detail}</small>` : ""}</div>${end}</div>`;
const go = '<span class="go" aria-hidden="true">›</span>';
const phone = (n, caption, body, bar, over = "") =>
  `<figure><figcaption><b>${n}</b> ${caption}</figcaption><div class="phone"><div class="screen">${body}</div>${over}${bar}</div></figure>`;
const section = (id, title, today, after, frames) =>
  `<section id="${id}"><h2>${title}</h2><dl class="steps"><dt>Hoy</dt><dd>${today}</dd><dt>Propuesta</dt><dd>${after}</dd></dl><div class="grid">${frames.join("")}</div></section>`;

// --- Responsable de equipo
const teamHead = `<p class="hi">Equipo</p><h3 class="title">Multimedia</h3>`;
const meeting = (line, tone) =>
  `<div class="card"><div class="between"><div><b class="t20">Culto dominical</b><small>Dom 20/12 · 10:00</small></div>${btn("Cambiar")}</div><p class="state ${tone}">${line}</p></div>`;
const teamRest = `<h4>El equipo</h4><div class="card list">${row("Personas", "Sumar, quitar y qué hace cada una", go)}${row("Disponibilidad", "Preguntar y ver quién puede", go)}${row("Formaciones", "2 guardadas", go)}</div>`;
const open = `<h4>Por resolver</h4><div class="card list">${row("Cámara 1", "Bruno no puede", btn("Reemplazar"))}${row("Proyección", "Sin asignar", btn("Asignar"))}</div>`;
const waiting = `<h4>Esperando respuesta</h4><div class="card list">${row("Cámara 2", "Carla", pill("Aún no sabe"))}</div>`;
const sheet = `<div class="scrim"></div><div class="sheet"><div class="between"><div><b class="t20">Cámara 1</b><small>Multimedia · dom 20</small></div><span class="x" aria-hidden="true">✕</span></div><h4>Pueden</h4><div class="pick"><b>Diego Prueba</b><small>Dijo que puede · Última vez: 22 nov</small>${btn("Asignar a Diego", "primary full")}</div><div class="row"><div><b>Elena Prueba</b><small>Dijo que puede · Última vez: 6 dic</small></div></div><h4>Sin respuesta</h4><div class="row"><div><b>Fabián Prueba</b><small>Última vez: 15 nov</small></div></div></div>`;
const team = section(
  "responsable",
  "1 · Responsable de equipo",
  "La barra abre la lista de personas. Para cubrir un puesto: Inicio, Mi equipo, Personas de la reunión, puesto, persona y «Asignar».",
  "La barra abre la próxima reunión del equipo. Para cubrir un puesto: puesto, persona y «Asignar», sin cambiar de pantalla.",
  [
    phone(
      "A",
      "«Equipo» abre lo que falta para el domingo.",
      teamHead +
        meeting("Faltan 2 de 6 puestos", "warn") +
        open +
        waiting +
        `<div class="card list gap">${row("Confirmados", "3 personas", '<span class="go" aria-hidden="true">⌄</span>')}</div>` +
        teamRest,
      nav("Equipo", "Equipo"),
    ),
    phone(
      "B",
      "«Reemplazar» abre la misma hoja de hoy, acá mismo.",
      teamHead + meeting("Faltan 2 de 6 puestos", "warn") + open,
      nav("Equipo", "Equipo"),
      sheet,
    ),
    phone(
      "C",
      "Con todo cubierto, queda un solo paso.",
      teamHead +
        meeting("6 de 6 confirmados", "ok") +
        `<div class="stack">${btn("Marcar equipo listo", "primary full")}</div>` +
        `<div class="card list gap">${row("Confirmados", "6 personas", '<span class="go" aria-hidden="true">⌄</span>')}</div><h4>Preparación</h4><div class="card list">${row("Tareas", "1 por hacer", go)}${row("Indicaciones por bloque", "3 escritas", go)}</div>` +
        teamRest,
      nav("Equipo", "Equipo"),
    ),
  ],
);

// --- Coordinación
const missing = `${row("Cámara 1 sin cubrir", "Multimedia", pill("Crítico", "bad") + go)}${row("Voz 2 sin asignar", "Música", go)}${row("Enviar la letra", "Tarea de Música", go)}`;
const tabs = `<div class="tabs"><span class="on">Programa</span><span>Personas</span><span>Música</span><span>Material</span></div>`;
const program = [
  ["10:00", "Bienvenida", "5 min"],
  ["10:05", "Alabanza", "25 min"],
  ["10:30", "Anuncios", "5 min"],
  ["10:35", "Prédica", "40 min"],
]
  .map(
    ([hour, name, time]) =>
      `<div class="row"><span class="hour">${hour}</span><div class="grow"><b>${name}</b></div><small>${time}</small></div>`,
  )
  .join("");
const coordination = section(
  "coordinacion",
  "2 · Quien arma la reunión",
  "Lo que falta está en Resumen, una pantalla a la que solo se llega desde Inicio, y desde ahí hay que volver a tocar.",
  "Lo que falta se ve en Inicio y arriba de la reunión. Cada línea abre directo el puesto o la tarea.",
  [
    phone(
      "D",
      "Inicio: cada línea lleva a donde se arregla.",
      `<p class="hi">Hola, Paula</p><h3 class="title">Inicio</h3><div class="emph"><small>Próxima reunión · en 7 días</small><b class="t20">Culto dominical</b><p>Dom 20/12 · 10:00</p>${btn("Seguir armando", "light full")}</div><h4>Falta para el domingo <span>3</span></h4><div class="card list">${missing}</div>`,
      nav("Reuniones", "Inicio"),
    ),
    phone(
      "E",
      "La reunión dice arriba si está lista.",
      `<span class="back">‹ Reuniones</span><h3 class="title">Culto dominical</h3><p class="hi">Dom 20/12 · 10:00 · Borrador</p>${tabs}<div class="card list"><div class="row"><div><b>Faltan 3 cosas</b><small>No impiden publicar</small></div><span class="go" aria-hidden="true">⌃</span></div>${missing}</div><h4>Actividades <span>80 min</span></h4><div class="card list">${program}</div>`,
      nav("Reuniones", "Reuniones"),
    ),
    phone(
      "F",
      "Nueva reunión: qué se va a crear, antes de crearla.",
      `<span class="back">‹ Reuniones</span><h3 class="title">Nueva reunión</h3><div class="card"><b>¿Cómo empezar?</b><div class="chips"><span class="on">Copiar la anterior</span><span>Habitual</span><span>Plantilla</span><span>En blanco</span></div></div><div class="card"><b>¿Cuándo?</b><div class="two"><span class="field">20/12/2026</span><span class="field">10:00</span></div></div><h4>Se va a crear</h4><div class="card list">${row("6 actividades", "80 minutos", pill("Programa"))}${row("3 equipos · 8 puestos", "Música, Multimedia y Sonido", pill("Personas"))}${row("6 personas, por confirmar", "Otras 2 no pueden ese día: sus puestos quedan libres")}</div><div class="stack">${btn("Crear borrador", "primary full")}</div>`,
      nav("Reuniones", "Reuniones"),
    ),
  ],
);

const bars = `<section id="barra"><h2>3 · La barra de abajo, para Coordinación</h2><div class="bars"><div><p><b>Integrante de Coordinación</b></p><small>Hoy</small><div class="mini">${nav("Mi servicio", "")}</div><small>Propuesta: su trabajo a un toque; «Mi servicio» pasa a «Más»</small><div class="mini">${nav("Reuniones", "Reuniones")}</div></div><div><p><b>Coordinador de reunión</b></p><small>Hoy</small><div class="mini">${nav("Reus", "")}</div><small>Propuesta: la palabra entera</small><div class="mini">${nav("Reuniones", "Reuniones")}</div></div></div></section>`;

// --- Integrante
const inicio = `<p class="hi">Hola, Ana</p><h3 class="title">Inicio</h3>`;
const turn = (why) =>
  `<small>Tu próxima reunión · en 7 días</small><b class="t20">Culto dominical</b><p>Dom 20/12 · 10:00</p><div class="turn"><small>Te toca</small><b>Proyección</b>${why}</div>`;
const member = section(
  "integrante",
  "4 · Integrante",
  "Inicio muestra el turno, pero «Responder» lleva a otra pantalla. Las preguntas de «¿podés tal día?» se contestan aparte.",
  "Inicio alcanza para contestar el turno, contestar si puede otro día y ver qué preparar.",
  [
    phone(
      "G",
      "Contesta ahí mismo, y sabe por qué se le pregunta.",
      `${inicio}<div class="emph">${turn("<p>Dijiste que ese día podías. ¿Confirmás?</p>")}${btn("Confirmar", "light full")}${btn("No puedo", "ghost full")}${btn("Aún no lo sé", "ghost full")}</div><h4>Próximas</h4><div class="card list">${row("Culto dominical", "Dom 27/12 · 10:00", go)}</div>`,
      nav("Mi servicio", "Inicio"),
    ),
    phone(
      "H",
      "Ya confirmó: la tarjeta pasa a ser lo que tiene que preparar.",
      `${inicio}<div class="emph"><small>Tu próxima reunión · en 7 días</small><div class="between"><b class="t20">Culto dominical</b>${pill("✓ Confirmado", "onDark")}</div><p>Dom 20/12 · 10:00</p><div class="turn"><small>Te toca</small><b>Proyección</b><p>Nota de Marcos: «Traé el adaptador».</p></div>${btn("Ver programa", "light full")}${btn("Ver material", "ghost full")}${btn("Ya no puedo", "ghost full")}</div>`,
      nav("Mi servicio", "Inicio"),
    ),
    phone(
      "I",
      "La consulta por otro día también se contesta en Inicio.",
      `${inicio}<div class="emph"><small>Tu próxima reunión · en 7 días</small><div class="between"><b class="t20">Culto dominical</b>${pill("✓ Confirmado", "onDark")}</div><p>Dom 20/12 · 10:00 · Proyección</p>${btn("Abrir reunión", "light full")}</div><h4>Multimedia te pregunta</h4><div class="card ask"><b>¿Podés el dom 27/12?</b><small>Todavía no es un turno: es para saber con quién contar.</small><div class="two">${btn("Puedo")}${btn("No puedo")}</div></div>`,
      nav("Mi servicio", "Inicio"),
    ),
  ],
);

const style = `:root{${light}}@media (prefers-color-scheme:dark){:root:not([data-theme=light]){${dark}}}:root[data-theme=dark]{${dark}}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--bg);color:var(--text);font:400 16px/1.4 "Nunito Sans","Avenir Next",system-ui,sans-serif;padding:24px 12px;font-variant-numeric:tabular-nums}
main{max-width:1160px;margin:0 auto}
h1{font-size:28px;line-height:1.15}h2{font-size:20px;margin:40px 0 12px}
.lead,small{color:var(--muted)}.lead{margin-top:8px;max-width:68ch}small{display:block;font-size:14px}
.steps{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;max-width:80ch;margin-bottom:16px}.steps dt{font-weight:600}.steps dd{color:var(--muted)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,336px),360px));gap:24px;align-items:start}
figcaption{margin-bottom:8px;min-height:44px}
.phone{position:relative;background:var(--bg);border:1px solid var(--control);border-radius:16px;overflow:hidden;display:flex;flex-direction:column;min-height:720px}
.screen{padding:16px 12px 20px;flex:1}
.hi{font-size:14px;color:var(--muted)}.title{font-size:28px;line-height:1.15;margin-bottom:12px}.back{display:flex;align-items:center;min-height:44px;color:var(--accent);font-weight:600}
.back+.title+.hi{margin:-8px 0 12px}
h4{display:flex;justify-content:space-between;align-items:baseline;font-size:18px;font-weight:800;margin:20px 0 8px}h4 span{font-size:14px;font-weight:400;color:var(--muted)}
.card{background:var(--panel);border:1px solid var(--card-edge);border-radius:12px;padding:12px}.card+.card{margin-top:8px}.card.gap{margin-top:8px}.list{padding:0 12px}
.row{display:flex;align-items:center;gap:8px;min-height:56px;padding:6px 0;border-top:1px solid var(--line)}.row:first-child{border-top:0}.row>div:first-child,.grow{flex:1;min-width:0}b{font-weight:600}
.hour{width:48px;color:var(--muted);font-size:14px}.go{color:var(--muted);font-size:20px;width:16px;text-align:center}
.t20{display:block;font-size:20px;font-weight:700}
.between{display:flex;justify-content:space-between;align-items:center;gap:8px}
.state{margin-top:8px;padding:8px 12px;border-radius:8px;font-weight:600}.state.warn{background:var(--coverage-yellow-bg);color:var(--coverage-yellow-fg)}.state.ok{border:1px solid var(--status-green);color:var(--status-green)}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 14px;border:1px solid var(--control);border-radius:8px;font-weight:600;white-space:nowrap}.btn.full{width:100%}.btn.primary{background:var(--primary-bg);border-color:var(--primary-bg);color:var(--primary-text)}
.pill{display:inline-flex;align-items:center;height:24px;padding:0 8px;border-radius:999px;background:var(--status-neutral-bg);color:var(--status-neutral-fg);font-size:14px;white-space:nowrap}.pill.bad{background:var(--coverage-red-bg);color:var(--coverage-red-fg)}.pill.onDark{background:none;border:1px solid var(--emphasis-muted);color:var(--emphasis-fg)}
.stack{margin-top:12px}
.emph{background:var(--emphasis-bg);color:var(--emphasis-fg);border:1px solid var(--emphasis-edge);border-radius:12px;padding:12px}.emph small{color:var(--emphasis-muted)}.emph .btn{margin-top:8px}.emph .light{background:var(--emphasis-btn-bg);border-color:var(--emphasis-btn-bg);color:var(--emphasis-btn-fg);margin-top:12px}.emph .ghost{border-color:var(--emphasis-muted);color:var(--emphasis-fg)}
.turn{border-top:1px solid var(--emphasis-muted);margin-top:12px;padding-top:12px}.turn p{margin-top:4px}
.tabs{display:flex;gap:16px;border-bottom:1px solid var(--line);margin-bottom:16px}.tabs span{display:flex;align-items:center;min-height:44px;color:var(--muted)}.tabs .on{color:var(--accent);font-weight:600;box-shadow:inset 0 -2px var(--accent)}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.chips span{display:flex;align-items:center;min-height:44px;padding:0 14px;border:1px solid var(--control);border-radius:999px}.chips .on{background:var(--primary-bg);border-color:var(--primary-bg);color:var(--primary-text);font-weight:600}
.two{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}.field{display:flex;align-items:center;min-height:44px;padding:0 12px;border:1px solid var(--control);border-radius:8px}
.scrim{position:absolute;inset:0;background:var(--scrim)}.sheet{position:absolute;left:0;right:0;bottom:0;z-index:1;background:var(--panel);border-radius:12px 12px 0 0;padding:12px 12px 16px}.sheet h4{margin-top:16px}.x{width:44px;height:44px;display:grid;place-items:center}.pick{background:var(--wash);border-radius:8px;padding:12px}.pick .btn{margin-top:8px}
.bar{display:grid;grid-template-columns:repeat(4,1fr);background:var(--panel);border-top:1px solid var(--line)}.bar span{display:grid;place-items:center;min-height:56px;font-size:14px;color:var(--muted);white-space:nowrap}.bar .on{color:var(--accent);font-weight:600}
.bars{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,336px),360px));gap:24px}.mini{margin:4px 0 12px;border:1px solid var(--control);border-radius:12px;overflow:hidden}
`;

fs.writeFileSync(
  new URL("index.html", here),
  `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Crono US · bocetos por rol</title><style>${style}</style></head><body><main><h1>Crono US: bocetos por rol</h1><p class="lead">Propuesta del 13/12/2026, sin aprobar y sin programar. Son dibujos con los colores y medidas de la app, no capturas. Nombres y datos ficticios.</p>${team}${coordination}${bars}${member}</main></body></html>\n`,
);
