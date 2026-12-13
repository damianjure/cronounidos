// Sketch of the review by role. Colors are copied from src/app/tokens.css at build time;
// the «Grafito y Ciruela» values below are a proposal and live only here.
// Usage: node docs/wireframes/ux-por-rol/generar.mjs
import fs from "node:fs";
const here = new URL("./", import.meta.url);
const css = fs.readFileSync(
  new URL("../../../src/app/tokens.css", here),
  "utf8",
);
const unused =
  /^\s*--(google|paper|doc|avatar|brand|intro|sidebar|on-sidebar|skeleton|live|sync|space|z)\b/;
const block = (selector) => {
  const start = css.indexOf("{", css.indexOf(selector)) + 1;
  return css
    .slice(start, css.indexOf("\n}", start))
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((line) => line.trim() && !unused.test(line))
    .join("\n");
};
const light = block(":root,");
const dark = block("\n.dark {");
// «Grafito y Ciruela»: values of the received design system (13/12/2026), and
// the same palette adjusted after measuring contrast and distance to the reds.
const vars = (values) =>
  Object.entries(values)
    .map(([name, value]) => `--${name}:${value};`)
    .join("");
const received = {
  light: vars({
    bg: "#e2e6eb",
    panel: "#f0f2f5",
    text: "#24232b",
    muted: "#504953",
    control: "#756d79",
    line: "#c6c1ca",
    accent: "#71435e",
    wash: "#e0dde2",
    "status-neutral-bg": "#e0dde2",
    "status-gray": "#504953",
  }),
  dark: vars({
    bg: "#1c1b20",
    panel: "#2b2930",
    text: "#ece8ed",
    muted: "#c9c0cb",
    control: "#988e9d",
    line: "#514b56",
    accent: "#d9a8c3",
    wash: "#38333c",
    "primary-text": "#211b20",
    "status-neutral-bg": "#38333c",
    "card-edge": "#514b56",
  }),
};
const adjusted = {
  light:
    received.light +
    vars({
      bg: "#ebeef2",
      panel: "#f8f9fb",
      line: "#d9d5dc",
      wash: "#f1ebf0",
      "status-neutral-bg": "#e9e7ec",
      "emphasis-bg": "#4a2b3f",
      "emphasis-fg": "#fbf4f7",
      "emphasis-muted": "#dcc5d2",
      "emphasis-btn-bg": "#fbf4f7",
      "emphasis-btn-fg": "#4a2b3f",
    }),
  dark:
    received.dark +
    vars({
      wash: "#3b333b",
      "status-neutral-bg": "#3a3640",
      "status-red": "#fd736a",
      "coverage-red-bg": "#3d2a2d",
      "coverage-green-bg": "#25342d",
      "card-edge": "#7b7382",
      "emphasis-bg": "#46303e",
      "emphasis-fg": "#fbf4f7",
      "emphasis-muted": "#dcc5d2",
      "emphasis-btn-bg": "#fbf4f7",
      "emphasis-btn-fg": "#46303e",
      "emphasis-edge": "#8f6f82",
    }),
};
const palettes = [
  [
    "ajustada",
    "Ciruela ajustada",
    light + adjusted.light,
    dark + adjusted.dark,
  ],
  [
    "recibida",
    "Ciruela recibida",
    light + received.light,
    dark + received.dark,
  ],
  ["hoy", "Colores de hoy", light, dark],
];
const paletteCss = palettes
  .map(([id, , day, night]) => {
    const on = (root) =>
      `${root}[data-paleta=${id}],${root} [data-paleta=${id}]`;
    return `${on(":root")}{${day}}@media (prefers-color-scheme:dark){${on(":root:not([data-theme=light])")}{${night}}}${on(":root[data-theme=dark]")}{${night}}`;
  })
  .join("\n");

const btn = (text, kind = "") => `<span class="btn ${kind}">${text}</span>`;
const pill = (text, kind = "") => `<span class="pill ${kind}">${text}</span>`;
const nav = (third, on) =>
  `<nav class="bar">${["Inicio", "Responder", third, "Más"]
    .map((label) => `<span${label === on ? ' class="on"' : ""}>${label}</span>`)
    .join("")}</nav>`;
const row = (title, detail, end = "") =>
  `<div class="row"><div><b>${title}</b>${detail ? `<small>${detail}</small>` : ""}</div>${end}</div>`;
const strip = (title, detail, tone) =>
  `<div class="strip ${tone}"><b>${title}</b>${detail ? `<p>${detail}</p>` : ""}</div>`;
const fold = '<span class="go" aria-hidden="true">⌄</span>';
const input = (label, value, bad) =>
  `<div class="in${bad ? " bad" : ""}"><small>${label}</small><span class="field">${value}</span></div>`;
const go = '<span class="go" aria-hidden="true">›</span>';
const phone = (n, caption, body, bar, over = "") =>
  `<figure><figcaption><b>${n}</b> ${caption}</figcaption><div class="phone"><div class="screen">${body}</div>${over}${bar}</div></figure>`;
const section = (id, title, today, after, frames) =>
  `<section id="${id}"><h2>${title}</h2><dl class="steps"><dt>Hoy</dt><dd>${today}</dd><dt>Propuesta</dt><dd>${after}</dd></dl><div class="grid">${frames.join("")}</div></section>`;

// --- Responsable de equipo
const teamHead = `<p class="hi">Equipo</p><h3 class="title">Multimedia</h3>`;
const meeting = (line, detail, tone) =>
  `<div class="card"><div class="between"><div><b class="t20">Culto dominical</b><small>Dom 20/12 · 10:00</small></div>${btn("Cambiar")}</div><p class="state ${tone}">${line}</p>${detail ? `<small class="under">${detail}</small>` : ""}</div>`;
const atStart = meeting(
  "3 de 6 confirmados",
  "2 puestos por resolver · 1 sin respuesta",
  "bad",
);
const teamRest = `<h4>El equipo</h4><div class="card list">${row("Personas", "Sumar, quitar y qué hace cada una", go)}${row("Disponibilidad", "Preguntar y ver quién puede", go)}${row("Formaciones", "2 guardadas", go)}</div>`;
const open = `<h4>Por resolver</h4><div class="card list">${row("Cámara 1", "Bruno no puede", btn("Reemplazar"))}${row("Proyección", "Sin asignar", btn("Asignar"))}</div>`;
const waiting = `<h4>Esperando respuesta</h4><div class="card list">${row("Cámara 2", "Carla", pill("Aún no sabe"))}</div>`;
const sheetHead = (post) =>
  `<div class="between"><div><b class="t20">${post}</b><small>Multimedia · dom 20</small></div><span class="x" aria-hidden="true">✕</span></div>`;
const sheet = `<div class="scrim"></div><div class="sheet">${sheetHead("Cámara 1")}<h4>Pueden</h4><div class="pick"><b>Diego Prueba</b><small>Dijo que puede · 1 vez este mes</small>${btn("Asignar a Diego", "primary full")}<small class="under">Queda confirmado: ya dijo que puede.</small></div>${row("Elena Prueba", "Dijo que puede · 2 veces este mes")}<h4>Sin respuesta</h4>${row("Fabián Prueba", "0 veces este mes")}<h4>No pueden</h4>${row("Ana Prueba", "Dijo que no puede")}</div>`;
const unknown = `<div class="scrim"></div><div class="sheet">${sheetHead("Proyección")}${strip("Disponibilidad sin comprobar", "No pudimos leer quién puede ese día.", "warn")}<div class="stack">${btn("Reintentar", "full")}</div><h4>Equipo</h4>${row("Ana Prueba", "1 vez este mes")}${row("Elena Prueba", "2 veces este mes")}${row("Fabián Prueba", "0 veces este mes")}</div>`;
const allWaiting = `<h4>Esperando respuesta</h4><div class="card list">${row("Proyección", "Fabián", pill("Por confirmar"))}${row("Cámara 2", "Carla", pill("Aún no sabe"))}</div>`;
const confirmed = (n) =>
  `<div class="card list gap">${row("Confirmados", `${n} personas`, fold)}</div>`;
const team = section(
  "responsable",
  "1 · Responsable de equipo",
  "La barra abre la lista de personas. Para cubrir un puesto: Inicio, Mi equipo, Personas de la reunión, puesto, persona y «Asignar».",
  "La barra abre la próxima reunión del equipo. Para cubrir un puesto: puesto, persona y «Asignar», sin cambiar de pantalla. Siempre se ve qué quedó confirmado y qué espera respuesta.",
  [
    phone(
      "A",
      "«Equipo» abre lo que falta para el domingo.",
      teamHead + atStart + open + waiting + confirmed(3) + teamRest,
      nav("Equipo", "Equipo"),
    ),
    phone(
      "B",
      "«Reemplazar» abre la hoja acá mismo, y dice cómo queda la persona.",
      teamHead + atStart + open,
      nav("Equipo", "Equipo"),
      sheet,
    ),
    phone(
      "C",
      "Después de asignar: Diego cuenta, Fabián todavía no.",
      teamHead +
        strip("Fabián quedó en Proyección", "Falta que confirme.", "ok") +
        `<div class="gap">${meeting("4 de 6 confirmados", "2 esperan respuesta", "warn")}</div>` +
        allWaiting +
        confirmed(4) +
        teamRest,
      nav("Equipo", "Equipo"),
    ),
    phone(
      "D",
      "Si falla la lectura, lo dice. No parece que nadie contestó.",
      teamHead + atStart + open,
      nav("Equipo", "Equipo"),
      unknown,
    ),
    phone(
      "E",
      "Con todo cubierto, queda un solo paso.",
      teamHead +
        meeting("6 de 6 confirmados", "", "ok") +
        `<div class="stack">${btn("Marcar equipo listo", "primary full")}</div>` +
        confirmed(6) +
        `<h4>Preparación</h4><div class="card list">${row("Tareas", "1 por hacer", go)}${row("Indicaciones por bloque", "3 escritas", go)}</div>` +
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
const when = (start) =>
  `<span class="back">‹ Reuniones</span><h3 class="title">Nueva reunión</h3><div class="card"><b>¿Cómo empezar?</b><div class="chips">${["Copiar la anterior", "Habitual", "Plantilla", "En blanco"].map((name) => `<span${name === start ? ' class="on"' : ""}>${name}</span>`).join("")}</div></div><div class="card"><b>¿Cuándo?</b><div class="two"><span class="field">20/12/2026</span><span class="field">10:00</span></div></div>`;
const willCreate = `<h4>Se va a crear</h4><div class="card list">${row("6 actividades", "80 minutos")}${row("3 equipos · 8 puestos", "Música, Multimedia y Sonido")}${row("6 personas, por confirmar", "2 no pueden ese día: sus puestos quedan libres")}</div>`;
const fixes = `<div class="card"><b>Ana Ruiz</b><small>Ya está cargada en Personas</small><div class="two">${btn("Usar esta")}${btn("Es otra")}</div></div><div class="card"><b>Pedro</b><small class="err">Falta el apellido</small><div class="two names">${input("Nombre", "Pedro")}${input("Apellido", "&nbsp;", true)}</div></div>`;
const compound = `<div class="card"><b>María del Carmen Pérez</b><small>Se carga así si no lo cambiás</small><div class="two names">${input("Nombre", "María del Carmen")}${input("Apellido", "Pérez")}</div></div>`;
const failed = `<div class="card"><b>Lucía Gómez</b><small class="err">No se pudo cargar</small><div class="two names">${input("Nombre", "Lucía")}${input("Apellido", "Gómez")}</div></div>`;
const people = `<span class="back">‹ Personas</span><h3 class="title">Cargar personas</h3><p class="hi">Multimedia · Cámara</p>`;
const coordination = section(
  "coordinacion",
  "2 · Quien arma la reunión",
  "Lo que falta está en Resumen, una pantalla a la que solo se llega desde Inicio, y desde ahí hay que volver a tocar.",
  "Lo que falta se ve en Inicio y arriba de la reunión, y cada línea abre el puesto o la tarea. Crear y cargar dicen qué va a pasar antes, y qué pasó después.",
  [
    phone(
      "F",
      "Inicio: cada línea lleva a donde se arregla.",
      `<p class="hi">Hola, Paula</p><h3 class="title">Inicio</h3><div class="emph"><small>Próxima reunión · en 7 días</small><b class="t20">Culto dominical</b><p>Dom 20/12 · 10:00</p>${btn("Seguir armando", "light full")}</div><h4>Falta para el domingo <span>3</span></h4><div class="card list">${missing}</div>`,
      nav("Reuniones", "Inicio"),
    ),
    phone(
      "G",
      "La reunión dice arriba si está lista.",
      `<span class="back">‹ Reuniones</span><h3 class="title">Culto dominical</h3><p class="hi">Dom 20/12 · 10:00 · Borrador</p>${tabs}<div class="card list"><div class="row"><div><b>Faltan 3 cosas</b><small>No impiden publicar</small></div><span class="go" aria-hidden="true">⌃</span></div>${missing}</div><h4>Actividades <span>80 min</span></h4><div class="card list">${program}</div>`,
      nav("Reuniones", "Reuniones"),
    ),
    phone(
      "H",
      "Nueva reunión: qué se va a crear, antes de crearla.",
      `${when("Copiar la anterior")}${willCreate}<div class="stack">${btn("Crear borrador", "primary full")}</div>`,
      nav("Reuniones", "Reuniones"),
    ),
    phone(
      "I",
      "Si ya existe, la pregunta reemplaza a «Crear borrador».",
      `${when("Habitual")}<h4>Ya hay una ese día</h4><div class="card"><b>Culto dominical</b><small>Dom 20/12 · 10:00 · Borrador</small><div class="stack">${btn("Abrir esa reunión", "primary full")}</div><div class="stack8">${btn("Crear otra", "full")}</div></div>`,
      nav("Reuniones", "Reuniones"),
    ),
    phone(
      "J",
      "Se crea entera o no se crea. Nunca queda una a medias.",
      `${when("Plantilla")}${`<div class="gap">${strip("No se creó la reunión", "No se guardó nada. Lo que elegiste sigue acá.", "bad")}</div>`}<h4>Se va a crear</h4><div class="card list">${row("6 actividades", "80 minutos")}${row("3 equipos · 8 puestos", "Música, Multimedia y Sonido")}${row("5 tareas", "De la plantilla Culto dominical")}</div><div class="stack">${btn("Reintentar", "primary full")}</div>`,
      nav("Reuniones", "Reuniones"),
    ),
    phone(
      "K",
      "Cargar varias: primero lo que hay que mirar.",
      `${people}<h4>Para revisar <span>3 de 20</span></h4>${compound}${fixes}<div class="card list gap">${row("Listas para cargar", "18 personas", fold)}</div><div class="stack">${btn("Cargar 18 personas", "primary full")}</div>`,
      nav("Reuniones", ""),
    ),
    phone(
      "L",
      "Lo que no entró queda acá, con lo que ya corregiste.",
      `${people}${strip("Se cargaron 17 personas", "Quedan 3 por corregir.", "ok")}<h4>Para revisar <span>3</span></h4>${failed}${fixes}<div class="stack">${btn("Cargar 1 persona", "primary full")}</div>`,
      nav("Reuniones", ""),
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
  "Inicio alcanza para contestar el turno, contestar si puede otro día, ver qué preparar y enterarse si cambió la fecha.",
  [
    phone(
      "M",
      "Contesta ahí mismo, y sabe por qué se le pregunta.",
      `${inicio}<div class="emph">${turn("<p>Ofreciste ese día. ¿Confirmás?</p>")}${btn("Confirmar", "light full")}${btn("No puedo", "ghost full")}${btn("Aún no lo sé", "ghost full")}</div><h4>Próximas</h4><div class="card list">${row("Culto dominical", "Dom 27/12 · 10:00", go)}</div>`,
      nav("Mi servicio", "Inicio"),
    ),
    phone(
      "N",
      "Ya confirmó: la tarjeta pasa a ser lo que tiene que preparar.",
      `${inicio}<div class="emph"><small>Tu próxima reunión · en 7 días</small><div class="between"><b class="t20">Culto dominical</b>${pill("✓ Confirmado", "onDark")}</div><p>Dom 20/12 · 10:00</p><div class="turn"><small>Te toca</small><b>Proyección</b><p>Nota de Marcos: «Traé el adaptador».</p></div>${btn("Ver programa", "light full")}${btn("Ver material", "ghost full")}${btn("Ya no puedo", "ghost full")}</div>`,
      nav("Mi servicio", "Inicio"),
    ),
    phone(
      "O",
      "La consulta por otro día también se contesta en Inicio.",
      `${inicio}<div class="emph"><small>Tu próxima reunión · en 7 días</small><div class="between"><b class="t20">Culto dominical</b>${pill("✓ Confirmado", "onDark")}</div><p>Dom 20/12 · 10:00 · Proyección</p>${btn("Abrir reunión", "light full")}</div><h4>Multimedia te pregunta</h4><div class="card ask"><b>¿Podés el dom 27/12?</b><small>Si hay un puesto libre para vos, queda confirmado.</small><div class="two">${btn("Puedo")}${btn("No puedo")}</div></div>`,
      nav("Mi servicio", "Inicio"),
    ),
    phone(
      "P",
      "Cambió la fecha: se ve la anterior, la nueva y por qué vuelve a contestar.",
      `${inicio}<div class="emph"><div class="between"><b class="t20">Culto dominical</b>${pill("Cambió la fecha", "onDark")}</div><div class="dates"><small>Antes</small><span class="old">Dom 20/12 · 10:00</span><small>Ahora</small><b>Dom 27/12 · 10:00</b></div><div class="turn"><small>Te toca</small><b>Proyección</b><p>Habías confirmado para el 20.</p></div>${btn("Confirmar el 27", "light full")}${btn("No puedo", "ghost full")}${btn("Aún no lo sé", "ghost full")}</div>`,
      nav("Mi servicio", "Inicio"),
    ),
  ],
);

// --- Colores
const sample = `<h3 class="title">Inicio</h3><div class="emph"><small>Próxima reunión · en 7 días</small><b class="t20">Culto dominical</b><p>Dom 20/12 · 10:00</p>${btn("Abrir reunión", "light full")}</div><h4>Falta para el domingo</h4><div class="card list">${row("Cámara 1", '<span class="team t2">Multimedia</span>', pill("Crítico", "bad"))}${row("Voz 2", '<span class="team t1">Música</span>', pill("Por confirmar"))}${row("Batería", '<span class="team t1">Música</span>', pill("✓ Confirmado", "ok"))}</div><p class="state bad">3 de 6 confirmados</p><p class="err">No se guardó el cambio.</p><div class="stack">${btn("Reintentar", "primary full")}</div><div class="stack8">${btn("Cancelar", "full")}</div>`;
const colors = `<section id="colores"><h2>5 · Colores</h2><dl class="steps"><dt>Recibida</dt><dd>«Grafito y Ciruela», con los valores del archivo. No define la tarjeta destacada, así que sigue azul.</dd><dt>Ajustada</dt><dd>Fondo claro más suave, rojo más fuerte en oscuro, tarjeta destacada en ciruela oscuro. Las pestañas siguen con subrayado.</dd></dl><div class="grid">${palettes
  .map(
    ([id, name]) =>
      `<figure><figcaption><b>${name}</b></figcaption><div class="phone short" data-paleta="${id}"><div class="screen">${sample}</div>${nav("Reuniones", "Inicio")}</div></figure>`,
  )
  .join("")}</div></section>`;

const style = `${paletteCss}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--bg);color:var(--text);font:400 16px/1.4 "Nunito Sans","Avenir Next",system-ui,sans-serif;padding:24px 12px;font-variant-numeric:tabular-nums}
main{max-width:1160px;margin:0 auto}
.tools{position:sticky;top:0;z-index:5;display:flex;flex-wrap:wrap;gap:8px;padding:8px 0;margin-top:16px;background:var(--bg)}.tools button{min-height:44px;padding:0 12px;font:inherit;color:inherit;background:var(--panel);border:1px solid var(--control);border-radius:999px;cursor:pointer}.tools [aria-pressed=true]{background:var(--primary-bg);border-color:var(--primary-bg);color:var(--primary-text);font-weight:600}.tools button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
h1{font-size:28px;line-height:1.15}h2{font-size:20px;margin:40px 0 12px}
.lead,small{color:var(--muted)}.lead{margin-top:8px;max-width:68ch}small{display:block;font-size:14px}
.steps{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;max-width:80ch;margin-bottom:16px}.steps dt{font-weight:600}.steps dd{color:var(--muted)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,336px),360px));gap:24px;align-items:start}
figcaption{margin-bottom:8px;min-height:44px}
.phone.short{min-height:0}.phone{position:relative;color:var(--text);background:var(--bg);border:1px solid var(--control);border-radius:16px;overflow:hidden;display:flex;flex-direction:column;min-height:720px}
.screen{padding:16px 12px 20px;flex:1}
.hi{font-size:14px;color:var(--muted)}.title{font-size:28px;line-height:1.15;margin-bottom:12px}.back{display:flex;align-items:center;min-height:44px;color:var(--accent);font-weight:600}
.back+.title+.hi{margin:-8px 0 12px}
h4{display:flex;justify-content:space-between;align-items:baseline;font-size:18px;font-weight:800;margin:20px 0 8px}h4 span{font-size:14px;font-weight:400;color:var(--muted)}
.card{background:var(--panel);border:1px solid var(--card-edge);border-radius:12px;padding:12px}.card+.card{margin-top:8px}.card.gap{margin-top:8px}.list{padding:0 12px}
.row{display:flex;align-items:center;gap:8px;min-height:56px;padding:6px 0;border-top:1px solid var(--line)}.row:first-child{border-top:0}.row>div:first-child,.grow{flex:1;min-width:0}b{font-weight:600}
.hour{width:48px;color:var(--muted);font-size:14px}.go{color:var(--muted);font-size:20px;width:16px;text-align:center}
.t20{display:block;font-size:20px;font-weight:700}
.between{display:flex;justify-content:space-between;align-items:center;gap:8px}
.state{margin-top:8px;padding:8px 12px;border-radius:8px;font-weight:600}.state.warn{background:var(--coverage-yellow-bg);color:var(--coverage-yellow-fg)}.state.ok{border:1px solid var(--status-green);color:var(--status-green)}.state.bad{background:var(--coverage-red-bg);color:var(--coverage-red-fg)}.under{margin-top:8px}
.strip{padding:12px;border-radius:12px}.strip p{margin-top:4px}.strip.ok{border:1px solid var(--status-green);background:var(--panel)}.strip.ok b{color:var(--status-green)}.strip.warn{background:var(--coverage-yellow-bg);color:var(--coverage-yellow-fg)}.strip.bad{background:var(--coverage-red-bg);color:var(--coverage-red-fg)}.sheet .strip{margin-top:12px}.sheet h4+.row,.pick+.row{border-top:0}
.err{color:var(--status-red);font-weight:600}.screen>.err{margin-top:12px}.gap{margin-top:8px}.card>.gap{margin-top:0}
.team{font-weight:600}.team.t1{color:var(--team-1)}.team.t2{color:var(--team-0)}
.dates{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;align-items:baseline;margin-top:12px}.old{text-decoration:line-through;color:var(--emphasis-muted)}
.two.names{grid-template-columns:3fr 2fr}.in{min-width:0}.in .field{margin-top:4px;min-width:0}.in.bad .field{border-color:var(--status-red)}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 14px;border:1px solid var(--control);border-radius:8px;font-weight:600;white-space:nowrap}.btn.full{width:100%}.btn.primary{background:var(--primary-bg);border-color:var(--primary-bg);color:var(--primary-text)}
.pill{display:inline-flex;align-items:center;height:24px;padding:0 8px;border-radius:999px;background:var(--status-neutral-bg);color:var(--status-neutral-fg);font-size:14px;white-space:nowrap}.pill.bad{background:var(--coverage-red-bg);color:var(--coverage-red-fg)}.pill.ok{background:none;border:1px solid var(--status-green);color:var(--status-green)}.pill.onDark{background:none;border:1px solid var(--emphasis-muted);color:var(--emphasis-fg)}
.stack{margin-top:12px}.stack8{margin-top:8px}.screen>.strip+.gap{margin-top:8px}
.emph{background:var(--emphasis-bg);color:var(--emphasis-fg);border:1px solid var(--emphasis-edge);border-radius:12px;padding:12px}.emph small{color:var(--emphasis-muted)}.emph .btn{margin-top:8px}.emph .light{background:var(--emphasis-btn-bg);border-color:var(--emphasis-btn-bg);color:var(--emphasis-btn-fg);margin-top:12px}.emph .ghost{border-color:var(--emphasis-muted);color:var(--emphasis-fg)}
.turn{border-top:1px solid var(--emphasis-muted);margin-top:12px;padding-top:12px}.turn p{margin-top:4px}
.tabs{display:flex;gap:16px;border-bottom:1px solid var(--line);margin-bottom:16px}.tabs span{display:flex;align-items:center;min-height:44px;color:var(--muted)}.tabs .on{color:var(--accent);font-weight:600;box-shadow:inset 0 -2px var(--accent)}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.chips span{display:flex;align-items:center;min-height:44px;padding:0 14px;border:1px solid var(--control);border-radius:999px}.chips .on{background:var(--primary-bg);border-color:var(--primary-bg);color:var(--primary-text);font-weight:600}
.two{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}.field{display:flex;align-items:center;min-height:44px;padding:0 12px;border:1px solid var(--control);border-radius:8px}
.scrim{position:absolute;inset:0;background:var(--scrim)}.sheet{position:absolute;left:0;right:0;bottom:0;z-index:1;background:var(--panel);border-radius:12px 12px 0 0;padding:12px 12px 16px}.sheet h4{margin-top:16px}.x{width:44px;height:44px;display:grid;place-items:center}.pick{background:var(--wash);border-radius:8px;padding:12px}.pick .btn{margin-top:8px}
.bar{display:grid;grid-template-columns:repeat(4,1fr);background:var(--panel);border-top:1px solid var(--line)}.bar span{display:grid;place-items:center;min-height:56px;font-size:14px;color:var(--muted);white-space:nowrap}.bar .on{color:var(--accent);font-weight:600}
.bars{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,336px),360px));gap:24px}.mini{margin:4px 0 12px;border:1px solid var(--control);border-radius:12px;overflow:hidden}
`;

const script = `const root=document.documentElement;const night=document.querySelector("[data-set=theme]");const isDark=()=>root.dataset.theme?root.dataset.theme==="dark":matchMedia("(prefers-color-scheme:dark)").matches;const show=()=>{for(const b of document.querySelectorAll("[data-set=paleta]"))b.setAttribute("aria-pressed",String(b.dataset.value===root.dataset.paleta));night.setAttribute("aria-pressed",String(isDark()))};document.querySelector(".tools").addEventListener("click",(event)=>{const b=event.target.closest("button");if(!b)return;if(b===night)root.dataset.theme=isDark()?"light":"dark";else root.dataset.paleta=b.dataset.value;show()});show();`;

fs.writeFileSync(
  new URL("index.html", here),
  `<!doctype html><html lang="es" data-paleta="ajustada"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Crono US · bocetos por rol</title><style>${style}</style></head><body><main><h1>Crono US: bocetos por rol</h1><p class="lead">Propuesta del 13/12/2026. Colores aprobados: «Ciruela ajustada». Pantallas sin aprobar y sin programar. Son dibujos con las medidas de la app, no capturas. Nombres y datos ficticios.</p><div class="tools" role="group" aria-label="Colores y tema">${palettes.map(([id, name], i) => `<button type="button" data-set="paleta" data-value="${id}" aria-pressed="${i === 0}">${name}</button>`).join("")}<button type="button" data-set="theme" aria-pressed="false">Oscuro</button></div>${team}${coordination}${bars}${member}${colors}</main><script>${script}</script></body></html>\n`,
);
