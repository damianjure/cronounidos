/* Prototipo aislado: datos ficticios en memoria; no fetch, Auth ni persistencia. */
const $ = (selector) => document.querySelector(selector);
const params = new URLSearchParams(location.search);
const names = {
  cronograma: "Cronograma",
  equipos: "Personas y equipos",
  calendario: "Calendario",
};
Object.assign(names, {
  inicio: "Inicio",
  confirmaciones: "Confirmaciones",
  cobertura: "Matriz de cobertura",
  vivo: "Modo en vivo",
  feedback: "Mi feedback",
  administracion: "Administración",
  ajustes: "Configuración",
  acceso: "Acceso y Google",
  bibliotecas: "Canciones",
  recursos: "Recursos",
  nueva: "Crear reunión",
  plantillas: "Tipos y plantillas",
  puestos: "Puestos y reemplazos",
});
let section = params.get("section") || "guia";
let mobile =
  params.get("device") === "mobile" ||
  (innerWidth < 700 && !params.has("device"));
let theme = params.get("theme") || "light";
let editing = false;
let selected = 1;
let directoryTab = "equipos";
let teamTab = "integrantes";
let frames = [];
let returnFocus;
let draftSaved = false;
const blocks = [
  {
    title: "Bienvenida y apertura",
    duration: 5,
    person: "Ana Reyes",
    team: 1,
    icon: "Users",
    note: "Recibir a quienes nos visitan por primera vez y presentar el encuentro.",
  },
  {
    title: "Alabanza",
    duration: 18,
    person: "Martín Sosa",
    team: 0,
    icon: "Music2",
    songs: ["Grande es tu fidelidad", "Tu amor permanece", "Somos tu pueblo"],
    note: "Comenzar con una introducción instrumental. Coordinar el cierre con el equipo de audio.",
  },
  {
    title: "Oración en comunidad",
    duration: 5,
    person: "Laura Vega",
    team: 3,
    icon: "MessageSquare",
    note: "Dar un momento de silencio antes de la oración.",
  },
  {
    title: "Mensaje",
    duration: 30,
    person: "Clara Romero",
    team: 4,
    icon: "FileText",
    note: "Tema de ejemplo: servir en comunidad.",
  },
  {
    title: "Anuncios",
    duration: 10,
    person: "Lucas Paz",
    team: 5,
    icon: "Video",
    note: "Presentar las próximas actividades. El recurso de video se abre mediante un enlace seguro, no en un reproductor embebido.",
  },
  {
    title: "Cierre y despedida",
    duration: 7,
    person: "Ana Reyes",
    team: 1,
    icon: "CircleCheck",
    note: "",
  },
];
let draft = blocks.map((b) => ({ ...b }));
const teams = [
  {
    name: "Música",
    icon: "Music2",
    description: "Voces e instrumentos",
    count: 6,
    roles: 4,
    people: [
      "Martín Sosa",
      "Valentina Ríos",
      "Diego Torres",
      "Paula Castro",
      "Nicolás Luna",
      "Elena Vidal",
    ],
  },
  {
    name: "Bienvenida",
    icon: "Users",
    description: "Recepción y acompañamiento",
    count: 4,
    roles: 2,
    people: ["Ana Reyes", "Sofía Díaz", "Tomás Gil", "Lucía Herrera"],
  },
  {
    name: "Técnica",
    icon: "Monitor",
    description: "Audio, proyección e iluminación",
    count: 5,
    roles: 3,
    people: [
      "Bruno Molina",
      "Mateo Silva",
      "Julia Acosta",
      "Pablo Roca",
      "Sara Méndez",
    ],
  },
  {
    name: "Intercesión",
    icon: "MessageSquare",
    description: "Oración y acompañamiento",
    count: 3,
    roles: 2,
    people: ["Laura Vega", "Inés Costa", "Daniel Soto"],
  },
  {
    name: "Enseñanza",
    icon: "FileText",
    description: "Mensaje y lectura",
    count: 3,
    roles: 2,
    people: ["Clara Romero", "Andrés Vera", "Eva León"],
  },
  {
    name: "Comunicación",
    icon: "Video",
    description: "Anuncios y recursos",
    count: 2,
    roles: 2,
    people: ["Lucas Paz", "Mara Ruiz"],
  },
];
const events = [
  {
    day: 4,
    time: "10:30",
    title: "Celebración del domingo",
    status: "Finalizada",
  },
  {
    day: 11,
    time: "10:30",
    title: "Celebración del domingo",
    status: "Finalizada",
  },
  {
    day: 18,
    time: "10:30",
    title: "Celebración del domingo",
    status: "Publicada",
  },
  { day: 21, time: "19:30", title: "Encuentro de equipos", status: "Borrador" },
  {
    day: 25,
    time: "10:30",
    title: "Celebración del domingo",
    status: "Publicada",
  },
  { day: 28, time: "19:30", title: "Reunión de jóvenes", status: "Borrador" },
  { day: 31, time: "18:00", title: "Encuentro de oración", status: "Borrador" },
];
let calDay = 25;
let calMonth = 9;
let calendarMode = "mes";
const icon = (n) =>
  `<svg class="icon" aria-hidden="true"><use href="assets/icons.svg#${n}"></use></svg>`;
const fold = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const initials = (s) =>
  s
    .split(" ")
    .slice(0, 2)
    .map((x) => x[0])
    .join("");
const avatar = (s) =>
  `<span class="avatar" aria-hidden="true">${initials(s)}</span>`;
const badge = (s, kind = "", i = "") =>
  `<span class="badge ${kind}">${i ? icon(i) : ""}${s}</span>`;
const btn = (text, action, i = "", kind = "") =>
  `<button type="button" class="btn ${kind}" data-action="${action}">${i ? icon(i) : ""}${text}</button>`;
const iconbtn = (label, action, i) =>
  `<button type="button" class="btn iconbtn ghost" aria-label="${label}" data-action="${action}">${icon(i)}</button>`;
const navigate = (key, label, i, active) =>
  `<a href="?section=${key}&device=${mobile ? "mobile" : "desktop"}&theme=${theme}" data-nav="${key}" ${active ? 'aria-current="page"' : ""}>${icon(i)}${label}</a>`;
const time = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
function shell(content) {
  return `<div class="app"><aside class="sidebar"><a class="brand" href="?section=guia">${icon("Clock3")}<span>Crono Unidos<small>Unidos para Servir</small></span></a><nav class="sidenav" aria-label="Navegación de la app">${navigate("inicio", "Inicio", "Home", section === "inicio")}${navigate("cronograma", "Cronograma", "LayoutList", section === "cronograma")}${navigate("calendario", "Calendario", "CalendarDays", section === "calendario")}${navigate("equipos", "Personas y equipos", "Users", section === "equipos")}<a href="?section=confirmaciones">${icon("ShieldCheck")}Confirmaciones</a><a href="?section=feedback">${icon("MessageSquare")}Mi feedback</a><a href="?section=ajustes">${icon("Settings")}Configuración</a></nav><div class="sidebarfooter">Un mismo plan.<br>Cada equipo en su lugar.</div></aside><div class="workspace"><header class="appbar"><span class="desktoplabel muted">Unidos para Servir <span aria-hidden="true">/</span> ${names[section]}</span><span class="mobilebrand">${icon("Clock3")}Crono Unidos</span><div class="account"><span class="name muted">Coordinación · ejemplo</span>${avatar("Clara Romero")}</div></header><div class="page">${content}</div></div><nav class="bottomnav" aria-label="Navegación móvil">${navigate("inicio", "Inicio", "Home", section === "inicio")}${navigate("cronograma", "Cronograma", "LayoutList", section === "cronograma")}${navigate("calendario", "Calendario", "CalendarDays", section === "calendario")}${navigate("equipos", "Más", "MoreHorizontal", section === "equipos")}</nav></div>`;
}
function blockDetail(b) {
  return `<div class="eyebrow">Actividad · ${b.duration} minutos</div><h3>${b.title}</h3><div class="detailpair"><div class="label">Responsable</div><div class="row">${avatar(b.person)}<strong>${b.person}</strong></div></div><div class="detailpair"><div class="label">Equipo designado en esta actividad</div>${btn(teams[b.team].name, `assigned:${b.team}`, "Users", "ghost")}</div>${b.songs ? `<div class="detailpair"><div class="label">Canciones · ${b.songs.length}</div><ol class="songs">${b.songs.map((s, i) => `<li><span class="songnum">${String(i + 1).padStart(2, "0")}</span>${s}</li>`).join("")}</ol></div>` : ""}${b.note ? `<div class="detailpair"><div class="label">Nota de coordinación · ejemplo privado</div><p class="note">${b.note}</p></div>` : ""}${b.icon === "Video" ? btn("Ver recurso de ejemplo", "resource", "ExternalLink", "ghost") : ""}`;
}
function schedule() {
  let start = 630;
  const data = editing ? draft : blocks;
  const duration = data.reduce((sum, b) => sum + b.duration, 0);
  return shell(
    `<div class="breadcrumbs"><a href="?section=cronograma">Cronograma</a>${icon("ChevronRight")}Domingo 25 de octubre</div><header class="pagehead"><div>${badge(editing ? "Borrador de edición" : "Publicada", editing ? "warn" : "ok", editing ? "Pencil" : "CircleCheck")}<h1>Celebración del domingo</h1><p>Dom. 25 oct. 2026 · 10:30–${time(630 + duration)} · ${duration} min</p></div><div class="row actions">${editing ? btn("Ver publicada", "view", "LayoutList") + btn("Publicar cambios", "publish", "Check", "primary") : btn("Editar programa", "edit", "Pencil", "primary") + iconbtn("Más opciones del cronograma", "meeting-more", "MoreHorizontal")}</div></header><div class="permission">${icon("ShieldCheck")}<span>${editing ? "Editás un borrador separado. La versión publicada no cambia." : "Consulta interna · podés editar con tu permiso de coordinación."}</span></div><div class="contentgrid"><section class="panel"><div class="sectionhead row spread"><div><h2>Actividades</h2><p>${editing ? "Mové solo desde el handle. Guardado y publicación separados." : "Tocá una actividad para ver su detalle."}</p></div>${editing ? iconbtn("Agregar bloque de ejemplo", "add", "Plus") : ""}</div>${editing ? "" : `<div class="timelinehead"><span>Hora</span><span>Actividad y responsable</span><span>Duración</span><span></span></div>`}<div id="activity-list">${data
      .map((b, i) => {
        const t = time(start);
        start += b.duration;
        if (editing)
          return `<div class="editrow" data-index="${i}"><button type="button" draggable="true" class="handle" aria-label="Mover ${b.title}; usar las flechas del teclado" data-handle="${i}">${icon("GripVertical")}</button><time>${t}</time><strong>${b.title}</strong><label><span class="sr">Minutos de ${b.title}</span><input type="number" min="1" max="240" value="${b.duration}" data-duration="${i}"></label><div class="moves"><button type="button" aria-label="Subir ${b.title}" data-action="up:${i}" ${i === 0 ? "disabled" : ""}>${icon("ArrowUp")}</button><button type="button" aria-label="Bajar ${b.title}" data-action="down:${i}" ${i === data.length - 1 ? "disabled" : ""}>${icon("ArrowDown")}</button></div></div>`;
        return `<button type="button" class="activity ${selected === i && !mobile ? "selected" : ""}" data-action="block:${i}" ${selected === i && !mobile ? 'aria-current="true"' : ""}><time>${t}</time><div><div class="typeicon">${icon(b.icon)}<h3>${b.title}</h3></div><p class="meta">${b.person} · ${teams[b.team].name}${b.songs ? "<br>3 canciones" : ""}</p></div><span class="duration">${b.duration}<span class="small"> min</span></span><span class="chevron">${icon("ChevronRight")}</span></button>`;
      })
      .join(
        "",
      )}</div><div class="timelinefoot"><span>${data.length} actividades · ${duration} min</span><strong>Fin previsto ${time(630 + duration)}</strong></div>${editing ? `<div class="detailfoot row">${btn(draftSaved ? "Borrador guardado" : "Guardar borrador", "save-draft", "Save", "primary")}</div>` : ""}</section><aside class="panel detailaside"><div class="sectionhead"><h2>${editing ? "Edición segura" : "Detalle de actividad"}</h2></div><div class="asidebody">${editing ? `<h3>Un cambio a la vez</h3><p class="note">Los horarios se recalculan al cambiar orden o duración. Guardar borrador no publica.</p><hr class="rule"><p class="note">Si falla el guardado, se restaura el último estado válido y se muestra el error. Sin operaciones en vivo offline.</p><hr class="rule">${badge("Sin cambios remotos", "", "ShieldCheck")}` : blockDetail(blocks[selected])}</div><div class="detailfoot">${editing ? '<p class="note">Simulación local: este wireframe no guarda en la app.</p>' : btn("Ver detalle completo", `block-full:${selected}`, "ArrowRight")}</div></aside></div>`,
  );
}
function teamCard(t, i) {
  return `<button type="button" class="panel teamcard" data-action="team:${i}" data-teamname="${t.name.toLowerCase()}"><div class="row"><div class="teamicon">${icon(t.icon)}</div><div class="teamsummary"><h2>${t.name}</h2><p class="small">${t.description}</p></div></div><div class="small">${t.count} integrantes · ${t.roles} roles</div><div class="teamfooter"><div class="avatars">${t.people.slice(0, 3).map(avatar).join("")}</div><span class="arrowlabel">Ver equipo ${icon("ArrowRight")}</span></div></button>`;
}
function directory() {
  return shell(
    `<header class="pagehead"><div><div class="eyebrow">Directorio de la comunidad</div><h1>Personas y equipos</h1><p>Encontrá a las personas. Organizá cómo servimos.</p></div><div class="row actions">${btn(directoryTab === "personas" ? "Agregar persona" : "Crear equipo", directoryTab === "personas" ? "new-person" : "new-team", "Plus", "primary")}</div></header><div class="tabs" aria-label="Vistas del directorio">${["personas", "equipos", "accesos"].map((t) => `<button type="button" data-action="directory:${t}" aria-pressed="${directoryTab === t}">${t === "accesos" ? (mobile ? "Accesos" : "Invitaciones y accesos") : t[0].toUpperCase() + t.slice(1)}</button>`).join("")}</div>${
      directoryTab === "equipos"
        ? `<div class="toolbar"><label class="search">${icon("Search")}<span class="sr">Buscar equipo</span><input id="team-search" type="search" autocomplete="off" placeholder="Buscar equipo…"></label><span class="small muted desktoponly">6 equipos visibles · datos ficticios</span></div><div class="teamgrid">${teams.map(teamCard).join("")}</div><p id="team-empty" class="empty" hidden>No encontramos equipos con ese nombre. Probá otra búsqueda.</p><p class="contextnote">${icon("ShieldCheck")}<span>Pertenecer a un equipo no otorga permisos de la app. Directorio, cuentas y confirmaciones son cosas distintas.</span></p>`
        : directoryTab === "personas"
          ? `<label class="search">${icon("Search")}<span class="sr">Buscar persona</span><input type="search" id="person-search" placeholder="Buscar persona…"></label><section class="panel padded" style="margin-top:20px">${teams
              .slice(0, 2)
              .flatMap((t) =>
                t.people.map(
                  (p) =>
                    `<button type="button" class="member" style="border-top:0;border-left:0;border-right:0;background:none;text-align:left;width:100%" data-person="${p}" data-action="person:${p}">${avatar(p)}<span class="grow"><strong>${p}</strong><br><span class="small muted">${t.name}</span></span>${badge("Activa", "", "Check")}${icon("ChevronRight")}</button>`,
                ),
              )
              .join("")}</section>`
          : `<section class="panel padded"><h2>Acceso administrativo separado</h2><p class="muted" style="margin-top:12px">Las personas del directorio no reciben acceso ni correos automáticamente. En la app, esta sección aparece únicamente con autorización administrativa.</p><p class="footerhint">Este prototipo no crea cuentas ni envía invitaciones.</p></section>`
    }`,
  );
}
function calendar() {
  const dt = new Date(2026, calMonth, 1),
    month = new Intl.DateTimeFormat("es-AR", {
      month: "long",
      year: "numeric",
    }).format(dt);
  let offset = (dt.getDay() + 6) % 7;
  const currentEvents = calMonth === 9 ? events : [];
  const cells = Array.from({ length: 35 }, (_, i) => {
    const day = i - offset + 1;
    const date = new Date(2026, calMonth, day);
    const inMonth = date.getMonth() === calMonth;
    return `<div class="daycell ${!inMonth ? "dim" : ""} ${calMonth === 9 && day === 18 ? "today" : ""}"><div class="daylabel"><span>${date.getDate()}</span></div>${
      inMonth
        ? currentEvents
            .filter((e) => e.day === day)
            .map(
              (e) =>
                `<button type="button" class="event" data-action="event:${e.day}" ${calDay === day ? 'aria-current="date"' : ""}><strong>${e.time} · ${e.title}</strong><span class="small">${e.status}</span></button>`,
            )
            .join("")
        : ""
    }</div>`;
  });
  return shell(
    `<header class="pagehead"><div><div class="eyebrow">Planificá con contexto</div><h1>Calendario</h1><p>Reuniones y estado editorial, de un vistazo.</p></div><div class="row actions">${btn("Crear reunión", "new-meeting", "Plus", "primary")}</div></header><div class="row spread caltoolbar" style="margin-bottom:20px"><div class="row">${iconbtn("Mes anterior", "prev-month", "ChevronLeft")}<h2 >${month[0].toUpperCase() + month.slice(1)}</h2>${iconbtn("Mes siguiente", "next-month", "ChevronRight")}${btn("Hoy", "today")}</div><div class="segment" aria-label="Vista del calendario"><button aria-pressed="${calendarMode === "mes"}" data-action="calmode:mes">Mes</button><button aria-pressed="${calendarMode === "agenda"}" data-action="calmode:agenda">Agenda</button></div></div><div class="calgrid"><section class="panel monthdesktop">${calendarMode === "mes" ? `<div class="monthgrid">${["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => `<div class="weekday">${d}</div>`).join("")}${cells.join("")}</div>` : `<div class="padded">${agendaList(currentEvents)}</div>`}</section><aside class="panel calaside"><p class="eyebrow">${calDay} de octubre · seleccionado</p><h2>Reunión seleccionada</h2><hr class="rule">${
      currentEvents
        .filter((e) => e.day === calDay)
        .map(
          (e) =>
            `${badge(e.status, e.status === "Publicada" ? "ok" : "warn", e.status === "Publicada" ? "CircleCheck" : "Pencil")}<h3 style="margin:16px 0">${e.title}</h3><p class="small muted">${e.time} · ${e.day === 25 ? "75 min" : "reunión de ejemplo"}</p>${btn("Ver cronograma", `open-event:${e.day}`, "ArrowRight")}`,
        )
        .join("") ||
      '<p class="muted">No hay reunión seleccionada este mes.</p>'
    }<hr class="rule"><p class="note">Abrir una reunión lleva a consulta. Editar es una acción aparte, disponible según permisos.</p></aside></div><section class="mobilecal"><div class="row spread"><h2 >${month[0].toUpperCase() + month.slice(1)}</h2><div class="row">${iconbtn("Mes anterior", "prev-month", "ChevronLeft")}${iconbtn("Mes siguiente", "next-month", "ChevronRight")}</div></div><div class="weekstrip" ${calMonth !== 9 ? "hidden" : ""} aria-label="Semana del 19 al 25 de octubre">${["L", "M", "M", "J", "V", "S", "D"].map((d, i) => `<button type="button" aria-label="${19 + i} de octubre" aria-pressed="${calDay === 19 + i}" data-action="day:${19 + i}">${d}<strong>${19 + i}</strong></button>`).join("")}</div><div class="row spread"><h3>Desde el ${calDay} de octubre</h3>${btn("Hoy", "today")}</div>${agendaList(currentEvents.filter((e) => e.day >= calDay))}<p class="footerhint">En mobile priorizamos una lista legible, no una grilla comprimida.</p></section><p class="contextnote">${icon("CalendarDays")}<span>Horario de Argentina · formato 24 h. El estado siempre aparece escrito, no solo con color.</span></p>`,
  );
}
function agendaList(es) {
  return es.length
    ? es
        .map(
          (e) =>
            `<article class="agendaentry"><p class="small muted">${e.day} de octubre · ${e.time}</p><h3>${e.title}</h3><div class="row spread">${badge(e.status, e.status === "Publicada" ? "ok" : "warn")}${btn("Ver cronograma", `open-event:${e.day}`, "ArrowRight")}</div></article>`,
        )
        .join("")
    : '<p class="empty">No hay reuniones de ejemplo este mes. Podés volver a octubre.</p>';
}
function guide() {
  const colors = [
    ["Acento", "--accent", "#165C7D", "#87D3EF"],
    ["Fondo", "--bg", "#F1F5F7", "#101E29"],
    ["Superficie", "--panel", "#FFFFFF", "#192C39"],
    ["Texto", "--text", "#19384B", "#EEF5F8"],
    ["Secundario", "--muted", "#526B7A", "#A4BAC8"],
  ];
  return `<article class="guidecontent"><header class="guideintro"><span class="badge">Propuesta visual 01 · para conversar</span><h1>Un mismo plan.<br>Menos fricción para servir.</h1><p>Una evolución de Crono Unidos: azul petróleo, lectura más clara y acciones que no se confunden con consultar. La misma aplicación, mejor organizada.</p></header><div class="previewlinks">${btn("Explorar cronograma", "section:cronograma", "LayoutList", "primary")}${btn("Ver equipos", "section:equipos", "Users")}${btn("Ver calendario", "section:calendario", "CalendarDays")}${btn("Recorrer el flujo", "section:flujo", "ArrowRight")}</div><section class="guidesection"><h2>01. Color con una función</h2><p>Conservamos el petróleo y su versión celeste en oscuro. Los estados suman palabras e iconos.</p><div class="swatches">${colors.map(([label, token, light, dark]) => `<div class="swatch"><div class="swatchcolor" style="background:var(${token})"></div><div class="swatchbody"><strong>${label}</strong><code>${light} claro</code><code>${dark} oscuro</code></div></div>`).join("")}</div><div class="row wrap" style="margin-top:20px">${badge("Confirmado", "ok", "CircleCheck")}${badge("Pendiente", "warn", "Clock3")}${badge("No disponible", "danger", "CircleAlert")}${badge("Sin posiciones", "", "Users")}</div><p class="small muted" style="margin-top:16px">Cobertura: rojo &lt;60%, amarillo 60–89%; verde desde 90% solo con todos los roles críticos confirmados. Sin posiciones: gris. No confundir cobertura con estado editorial.</p></section><section class="guidesection"><h2>02. Una fuente, una jerarquía</h2><p>Propuesta: Source Sans 3, una sans humanista abierta y legible. Una sola familia, alojada localmente; sin llamadas a Google Fonts.</p><div class="guidecols"><div class="panel typespec"><div class="typerow"><span style="font-size:32px;font-weight:600;line-height:1.2">Celebración del domingo</span><span class="spec">Título<br>32 / 38 px · 600</span></div><div class="typerow"><span style="font-size:24px;font-weight:600">Actividades</span><span class="spec">Sección<br>24 / 30 px · 600</span></div><div class="typerow"><span>Martín coordina el equipo de música.</span><span class="spec">Cuerpo<br>16 / 24 px · 400</span></div><div class="typerow"><span class="muted small">Detalles y ayuda contextual</span><span class="spec">Secundario<br>14 / 20 px · 400</span></div><div class="typerow"><strong style="font-size:22px;font-variant-numeric:tabular-nums">10:30 → 11:45</strong><span class="spec">Horario<br>Cifras tabulares</span></div></div><div class="panel padded"><h3>Reglas de lectura</h3><div class="principle">${icon("FileText")}<div><b>La información primero</b><p>Título, hora y responsable antes que etiquetas o acciones secundarias. Texto alineado a la izquierda.</p></div></div><div class="principle">${icon("Smartphone")}<div><b>Mobile no es desktop encogido</b><p>Título 28/34 px; cuerpo 16/24. Agenda en lista, detalle por niveles y navegación inferior de cuatro destinos.</p></div></div><div class="principle">${icon("ShieldCheck")}<div><b>Sin depender de la vista</b><p>Foco visible, etiquetas reales, zoom permitido y objetivos de contraste verificados por combinación de colores.</p></div></div></div></div></section><section class="guidesection"><h2>03. Ritmo, espacio y componentes</h2><div class="guidecols"><div><table class="guidetable"><thead><tr><th>Elemento</th><th>Regla propuesta</th></tr></thead><tbody><tr><td>Espaciado</td><td>4, 8, 12, 16, 24, 32 y 48 px</td></tr><tr><td>Margen de pantalla</td><td>16 px móvil · 32 px escritorio</td></tr><tr><td>Targets</td><td>Al menos 44 × 44 px, separados</td></tr><tr><td>Radios</td><td>8 px controles · 12 px paneles</td></tr><tr><td>Desktop</td><td>Sidebar 228 · detalle 320 · centro flexible</td></tr><tr><td>Mobile</td><td>Una columna · safe areas · sin scroll horizontal</td></tr></tbody></table></div><div class="panel padded"><p class="eyebrow">Jerarquía de acciones</p><div class="row wrap" style="margin:16px 0">${btn("Editar programa", "edit-sample", "Pencil", "primary")}${btn("Ver cronograma", "section:cronograma", "ArrowRight")}${iconbtn("Más acciones de ejemplo", "sample-more", "MoreHorizontal")}</div><p class="note">Una acción principal por contexto. Destructivas en menú con confirmación. La consulta nunca abre edición por accidente.</p><hr class="rule"><p class="eyebrow">Estado de guardado</p>${badge("Borrador guardado", "", "CheckCheck")}<p class="note" style="margin-top:12px">“Borrador guardado” y “Cambios publicados” deben ser mensajes distintos. Un error conserva el trabajo o hace rollback, nunca simula éxito.</p></div></div></section><section class="guidesection"><h2>04. Movimiento útil, no decorativo</h2><p>Sin efectos de entrada en cascada, parallax ni animaciones que retrasen las acciones.</p><div class="motiondemo"><div><strong>Detalle que entra y vuelve al mismo lugar</strong><p class="small muted">180 ms · desplazamiento corto + opacidad · foco restaurado</p></div>${btn("Probar detalle", "block-full:1", "ArrowRight")}</div><table class="guidetable"><thead><tr><th>Interacción</th><th>Duración</th><th>Comportamiento</th></tr></thead><tbody><tr><td>Botón / estado de foco</td><td>0–150 ms</td><td>Respuesta inmediata, sin cambios de tamaño</td></tr><tr><td>Detalle / equipo anidado</td><td>180–200 ms</td><td>Conservar contexto, Atrás vuelve un nivel</td></tr><tr><td>Reordenamiento</td><td>150–200 ms</td><td>Solo handle; filas anticipan destino</td></tr><tr><td>Reloj en vivo</td><td>Sin animación</td><td>Tiempo real, números estables</td></tr><tr><td>Movimiento reducido</td><td>0 ms</td><td>Sin desplazamiento ni efectos no esenciales</td></tr></tbody></table></section><section class="guidesection"><h2>05. Tres pantallas, una lógica</h2><div class="principle">${icon("LayoutList")}<div><b>Cronograma · consultar antes de tocar</b><p>Desktop con lista y detalle lateral. Mobile con tarjetas compactas y detalle casi a pantalla completa. Equipo y canciones abren niveles; al volver no se pierde la actividad.</p></div></div><div class="principle">${icon("Users")}<div><b>Equipos · encontrar, no administrar a ciegas</b><p>Equipos primero en mobile, personas primero en desktop en la app. Este estudio abre Equipos para mostrar la propuesta. Integrantes y roles dentro del equipo; accesos solo administrativos.</p></div></div><div class="principle">${icon("CalendarDays")}<div><b>Calendario · ubicar y entrar</b><p>Mes y detalle en escritorio; semana compacta y agenda en móvil. Abrir un evento lleva a consulta, no al formulario.</p></div></div></section><footer class="footerhint">Skills aplicadas: frontend-design, UI/UX Pro Max, Web Design Guidelines e Interfaces. Taste se reserva para marketing; React y PWA aportan límites de implementación, no un cambio de tecnología. Guía propuesta, no decisión final ni prueba de preparación para Production.</footer></article>`;
}
function flow() {
  const lane = (title, steps, branch) =>
    `<section class="flowlane"><h2>${title}</h2><div class="flowsteps">${steps.map(([head, body], i) => `${i ? icon("ArrowRight") : ""}<div class="flowstep"><b>${head}</b><p>${body}</p></div>`).join("")}</div><p class="flowbranch">${branch}</p></section>`;
  return `<article class="guidecontent"><header class="guideintro"><span class="badge">Flujo de usabilidad</span><h1>Mirar, coordinar,<br>editar cuando hace falta.</h1><p>El rol define las acciones. La navegación conserva reunión, actividad, equipo y posición de lectura.</p></header>${lane(
    "00. Entrar con el acceso correcto",
    [
      ["Ingresar", "Cuenta existente o invitación válida."],
      ["Verificar", "Confirmar correo cuando corresponda."],
      ["Aprobación", "Cuenta nueva: esperar autorización administrativa."],
      ["Inicio", "Ver solo reuniones y acciones permitidas."],
    ],
    "<strong>Agenda pública:</strong> no requiere acceso interno y nunca muestra notas ni borradores. El estudio no simula autenticación real.",
  )}${lane(
    "01. Consultar una reunión",
    [
      ["Entrar", "Inicio, cronograma o calendario."],
      [
        "Abrir reunión",
        "Ver publicada; borrador inicial solo si está autorizado.",
      ],
      ["Tocar actividad", "Responsable, equipo y contenido permitido."],
      ["Abrir equipo", "Solo personas designadas en esa actividad."],
      ["Volver", "Regresar al mismo bloque, con foco y scroll."],
    ],
    "<strong>Invitado público:</strong> solo actividades, horario y duración. Nunca notas privadas, personas ni borradores. <strong>Integrante:</strong> consulta lo autorizado, sin editar por defecto.",
  )}${lane(
    "02. Planificar y publicar",
    [
      [
        "Crear o duplicar",
        "Desde plantilla. Confirmaciones duplicadas → pendiente.",
      ],
      ["Editar borrador", "Cambiar duración, responsables y recursos."],
      ["Ordenar", "Solo handle; teclado accesible y flechas desktop."],
      ["Revisar", "Conflictos, roles críticos y cobertura requerida."],
      [
        "Publicar",
        "Acción explícita; la publicada anterior permanece hasta entonces.",
      ],
    ],
    "<strong>Si falla:</strong> informar error y restaurar estado válido; conservar contexto. Guardar ≠ publicar. Las excepciones de simultaneidad requieren motivo.",
  )}${lane(
    "03. Gestionar equipos",
    [
      ["Directorio", "Elegir equipo o buscar persona."],
      ["Ver equipo", "Integrantes / Roles de servicio."],
      ["Agregar personas", "Selección múltiple de personas existentes."],
      ["Confirmar", "Sin duplicar vínculos; regresar al equipo."],
    ],
    "<strong>Separación:</strong> persona del directorio ≠ cuenta Auth; rol de servicio ≠ permiso de la app. Solo admin gestiona invitaciones y accesos.",
  )}${lane(
    "04. Confirmar y operar en vivo",
    [
      ["Asignar", "Roles críticos, requeridos y opcionales."],
      [
        "Confirmar",
        "Pendiente / confirmado / no disponible; conservar historial.",
      ],
      ["Iniciar", "Solo quien tenga permiso; acción explícita."],
      ["Operar", "Tiempo planificado vs real, demora y ETA."],
      ["Cerrar", "Cierre efectivo; nunca cierre implícito."],
    ],
    "<strong>Desconexión:</strong> aviso visible, controles de operación deshabilitados; no encolar transiciones offline. Al reconectar, resincronizar con servidor.",
  )}${lane(
    "05. Cerrar el circuito",
    [
      ["+10 minutos", "Desde el cierre efectivo, no del horario planificado."],
      ["Solicitar feedback", "Una solicitud por destinatario; idempotente."],
      ["Responder", "Acceso propio, correo si el proveedor está habilitado."],
      ["Revisar", "Texto privado solo para administradores."],
    ],
    "<strong>Alcance del prototipo:</strong> consulta, detalle anidado, equipos, calendario y edición simulada. Modo en vivo, feedback y altas se explican, no se ejecutan ni se conectan a servicios reales.",
  )}<div class="previewlinks">${btn("Probar el recorrido", "section:cronograma", "ArrowRight", "primary")}${btn("Volver a la guía", "section:guia")}</div></article>`;
}
function syncUrl() {
  const u = new URL(location.href);
  u.searchParams.set("section", section);
  u.searchParams.set("device", mobile ? "mobile" : "desktop");
  u.searchParams.set("theme", theme);
  history.replaceState({}, "", u);
}
function render() {
  document.documentElement.dataset.theme =
    theme === "system"
      ? matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : theme;
  document.body.classList.toggle("mock-mobile", mobile);
  document.body.classList.toggle("capture", params.get("capture") === "1");
  $("#contenido").innerHTML = window.CronoExtraViews?.[section]
    ? window.CronoExtraViews[section]()
    : section === "guia"
      ? guide()
      : section === "flujo"
        ? flow()
        : section === "equipos"
          ? directory()
          : section === "calendario"
            ? calendar()
            : schedule();
  document
    .querySelectorAll("[data-section]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.section === section)),
    );
  $("#device").innerHTML =
    icon(mobile ? "Smartphone" : "Monitor") + (mobile ? "Mobile" : "Desktop");
  $("#theme").innerHTML =
    icon(theme === "dark" ? "Moon" : theme === "system" ? "Monitor" : "Sun") +
    (theme === "dark" ? "Oscuro" : theme === "system" ? "Sistema" : "Claro");
  $("#more-screen").value = window.CronoExtraViews?.[section] ? section : "";
  syncUrl();
}
function go(s) {
  if (
    editing &&
    s !== "cronograma" &&
    !confirm("Salir del borrador simulado? No se guardará en la app.")
  )
    return;
  section = s;
  editing = false;
  frames = [];
  render();
  window.scrollTo(0, 0);
}
function show(frame) {
  if (!$("#detail").open) returnFocus = document.activeElement;
  frames.push(frame);
  drawModal();
  if (!$("#detail").open) $("#detail").showModal();
}
function drawModal() {
  const f = frames.at(-1);
  if (!f) return;
  const back =
    frames.length > 1
      ? iconbtn("Volver al detalle anterior", "back", "ArrowLeft")
      : "";
  $("#dialog-body").innerHTML =
    `<header class="modalhead"><div class="row">${back}<h2 id="dialog-title">${f.title}</h2></div>${iconbtn("Cerrar detalle", "close", "X")}</header><div class="modalbody">${f.body}</div>${f.foot ? `<footer class="modalfoot">${f.foot}</footer>` : ""}`;
  $("#detail").scrollTop = 0;
  $("#detail button")?.focus();
}
function closeModal() {
  frames = [];
  $("#detail").close();
  returnFocus?.focus();
}
function backModal() {
  frames.pop();
  if (frames.length) drawModal();
  else closeModal();
}
function teamFrame(i, assigned = false) {
  const t = teams[i],
    ps = assigned ? t.people.slice(0, 4) : t.people;
  const tabs = !assigned
    ? `<div class="tabs" style="margin-top:20px"><button data-action="teamtab:${i}:integrantes" aria-pressed="${teamTab === "integrantes"}">Integrantes</button><button data-action="teamtab:${i}:roles" aria-pressed="${teamTab === "roles"}">Roles</button></div>`
    : "";
  const people = ps
    .map(
      (p) =>
        `<button type="button" class="member" style="background:none;border-top:0;border-left:0;border-right:0;width:100%;text-align:left" data-action="person:${p}">${avatar(p)}<span class="grow"><strong>${p}</strong><br><span class="small muted">${assigned ? "Asignación de ejemplo" : "Persona del directorio"}</span></span>${icon("ChevronRight")}</button>`,
    )
    .join("");
  const roles =
    '<p class="note">Los roles son funciones de servicio, no permisos de acceso.</p>' +
    ["Responsable de actividad", "Apoyo de equipo"]
      .map(
        (r) =>
          `<div class="member"><strong class="grow">${r}</strong>${badge("Función de servicio")}</div>`,
      )
      .join("");
  show({
    title: assigned ? "Equipo designado" : t.name,
    body: `<p class="eyebrow">${assigned ? "Personas asignadas a esta actividad, no todo el directorio del equipo." : "Equipo del directorio · datos ficticios"}</p><h3>${t.name}</h3>${tabs}${assigned || teamTab === "integrantes" ? people : roles}`,
    foot: !assigned
      ? btn("Agregar integrantes", "add-members", "Plus", "primary")
      : "",
  });
}
function action(a) {
  const [key, arg, extra] = a.split(":");
  if (key === "section") return go(arg);
  if (key === "block") {
    selected = Number(arg);
    if (mobile)
      return show({
        title: "Detalle de actividad",
        body: blockDetail(blocks[selected]),
        foot: btn("Editar actividad", "edit-block", "Pencil"),
      });
    return render();
  }
  if (key === "block-full")
    return show({
      title: "Detalle de actividad",
      body: blockDetail(blocks[Number(arg)]),
      foot: btn("Editar actividad", "edit-block", "Pencil"),
    });
  if (key === "assigned") return teamFrame(Number(arg), true);
  if (key === "team") {
    teamTab = "integrantes";
    return teamFrame(Number(arg));
  }
  if (key === "teamtab") {
    frames.pop();
    teamTab = extra;
    return teamFrame(Number(arg));
  }
  if (key === "person")
    return show({
      title: "Ficha de persona",
      body: `<div class="row">${avatar(arg)}<div><h3>${arg}</h3><p class="small muted">Activa en el directorio · ejemplo</p></div></div><hr class="rule"><p class="note">Sus funciones se asignan por reunión. Esta ficha no indica presencia online ni aprobación de una cuenta.</p>`,
      foot: btn("Editar persona", "sample-edit-person", "Pencil"),
    });
  if (key === "directory") {
    directoryTab = arg;
    return render();
  }
  if (key === "edit") {
    editing = true;
    draft = blocks.map((b) => ({ ...b }));
    draftSaved = false;
    return render();
  }
  if (key === "view") {
    editing = false;
    return render();
  }
  if (key === "up" || key === "down") {
    const i = Number(arg),
      j = i + (key === "up" ? -1 : 1);
    if (j < 0 || j >= draft.length) return;
    [draft[i], draft[j]] = [draft[j], draft[i]];
    draftSaved = false;
    render();
    $("#announce").textContent = "Actividad movida en el borrador simulado.";
    return;
  }
  if (key === "save-draft") {
    draftSaved = true;
    render();
    $("#announce").textContent =
      "Borrador guardado solo en esta simulación; nada se publicó en la app.";
    return;
  }
  if (key === "publish")
    return show({
      title: "Publicar cambios · simulación",
      body: "<p>En la app esta acción actualiza explícitamente la versión publicada, después de revisar conflictos y permisos.</p><p>En esta guía no se publica nada ni se envían notificaciones.</p>",
      foot: btn("Entendido", "close", "Check", "primary"),
    });
  if (key === "edit-block")
    return show({
      title: "Editar actividad · simulación",
      body: `<p>Formulario separado de la consulta. Este ejemplo no guarda en la aplicación.</p><label class="field">Nombre de la actividad<input type="text" value="${blocks[selected].title}" autocomplete="off"></label><label class="field">Nota de coordinación<textarea>${blocks[selected].note}</textarea></label><details><summary>Opciones avanzadas</summary><p class="note">Al final del formulario, sin competir con la tarea principal.</p></details>`,
      foot:
        btn("Volver sin guardar", "back") +
        btn("Guardar ejemplo", "save-example", "Save", "primary"),
    });
  if (key === "save-example") {
    backModal();
    $("#announce").textContent =
      "Demostración finalizada. No se guardó ningún dato.";
    return;
  }
  if (key === "close") return closeModal();
  if (key === "back") return backModal();
  if (key === "event") {
    calDay = Number(arg);
    return render();
  }
  if (key === "open-event") {
    if (Number(arg) !== 25)
      return show({
        title:
          events.find((e) => e.day === Number(arg))?.title ||
          "Reunión de ejemplo",
        body: "<p>Este wireframe desarrolla en detalle la celebración del domingo 25. Las demás reuniones solo ilustran el calendario.</p>",
        foot: btn(
          "Ver reunión desarrollada",
          "goto-main",
          "ArrowRight",
          "primary",
        ),
      });
    return go("cronograma");
  }
  if (key === "goto-main") {
    closeModal();
    return go("cronograma");
  }
  if (key === "calmode") {
    calendarMode = arg;
    return render();
  }
  if (key === "prev-month" || key === "next-month") {
    calMonth += key === "prev-month" ? -1 : 1;
    calMonth = Math.max(0, Math.min(11, calMonth));
    return render();
  }
  if (key === "today") {
    calMonth = 9;
    calDay = 18;
    return render();
  }
  if (key === "day") {
    calDay = Number(arg);
    render();
    const e = events.find((e) => e.day === calDay);
    return show({
      title: `${calDay} de octubre`,
      body: e
        ? `<h3>${e.title}</h3><p>${e.time} · ${e.status}</p>`
        : "<p>No hay reuniones de ejemplo este día.</p>",
      foot: e
        ? btn("Ver cronograma", `open-event:${e.day}`, "ArrowRight", "primary")
        : "",
    });
  }
  if (key === "add-members")
    return show({
      title: "Agregar integrantes",
      body: `<p>Seleccioná personas existentes. No se crearán cuentas ni se enviarán correos.</p>${["Sara Méndez", "Ana Reyes", "Tomás Gil"].map((p) => `<label class="member"><input type="checkbox" name="integrante" value="${p}" style="width:24px;height:24px;accent-color:var(--accent)"> ${avatar(p)}${p}</label>`).join("")}`,
      foot: btn(
        "Confirmar selección de ejemplo",
        "save-example",
        "Check",
        "primary",
      ),
    });
  if (key === "resource")
    return show({
      title: "Recurso de ejemplo",
      body: "<p>En la app: enlace HTTPS validado o descarga privada autorizada. No se incluye aquí un video ni se navega a un proveedor externo.</p>",
    });
  return show({
    title: "Acción ilustrativa",
    body: "<p>Este control muestra la ubicación de una acción del producto. No está conectado a servicios ni crea o modifica datos reales.</p>",
    foot: btn("Volver al diseño", "close"),
  });
}
document.addEventListener("click", (e) => {
  const s = e.target.closest("[data-section]");
  if (s) return go(s.dataset.section);
  const nav = e.target.closest("[data-nav]");
  if (nav) {
    e.preventDefault();
    return go(nav.dataset.nav);
  }
  const a = e.target.closest("[data-action]");
  if (a) return action(a.dataset.action);
});
$("#device").addEventListener("click", () => {
  mobile = !mobile;
  render();
});
$("#theme").addEventListener("click", () => {
  theme = theme === "light" ? "dark" : theme === "dark" ? "system" : "light";
  render();
});
$("#detail").addEventListener("cancel", (e) => {
  e.preventDefault();
  backModal();
});
$("#detail").addEventListener("click", (e) => {
  if (e.target === $("#detail")) closeModal();
});
document.addEventListener("input", (e) => {
  if (e.target.id === "team-search") {
    const q = e.target.value.toLocaleLowerCase("es");
    document
      .querySelectorAll("[data-teamname]")
      .forEach((c) => (c.hidden = !fold(c.dataset.teamname).includes(fold(q))));
    $("#team-empty").hidden = !![
      ...document.querySelectorAll("[data-teamname]"),
    ].find((c) => !c.hidden);
  }
  if (e.target.id === "person-search") {
    const q = e.target.value.toLocaleLowerCase("es");
    document
      .querySelectorAll("[data-person]")
      .forEach(
        (c) =>
          (c.hidden = !c.dataset.person.toLocaleLowerCase("es").includes(q)),
      );
  }
});
document.addEventListener("change", (e) => {
  if (e.target.dataset.duration !== undefined) {
    const v = Number(e.target.value);
    if (!Number.isInteger(v) || v < 1 || v > 240) {
      e.target.setCustomValidity("Usá entre 1 y 240 minutos.");
      e.target.reportValidity();
      return;
    }
    draft[Number(e.target.dataset.duration)].duration = v;
    draftSaved = false;
    render();
  }
});
let dragging = -1;
document.addEventListener("dragstart", (e) => {
  const h = e.target.closest("[data-handle]");
  if (!h) return;
  dragging = Number(h.dataset.handle);
  e.dataTransfer.effectAllowed = "move";
  e.dataTransfer.setData("text/plain", String(dragging));
  h.closest(".editrow").classList.add("dragging");
});
document.addEventListener("dragover", (e) => {
  const r = e.target.closest(".editrow");
  if (dragging < 0 || !r) return;
  e.preventDefault();
});
document.addEventListener("drop", (e) => {
  const r = e.target.closest(".editrow");
  if (dragging < 0 || !r) return;
  e.preventDefault();
  const j = Number(r.dataset.index);
  const [b] = draft.splice(dragging, 1);
  draft.splice(j, 0, b);
  dragging = -1;
  draftSaved = false;
  render();
});
document.addEventListener("dragend", () => {
  dragging = -1;
  document
    .querySelectorAll(".dragging")
    .forEach((c) => c.classList.remove("dragging"));
});
document.addEventListener("keydown", (e) => {
  const h = e.target.closest("[data-handle]");
  if (!h || !["ArrowUp", "ArrowDown"].includes(e.key)) return;
  e.preventDefault();
  action(`${e.key === "ArrowUp" ? "up" : "down"}:${h.dataset.handle}`);
  document
    .querySelector(
      `[data-handle="${Math.min(draft.length - 1, Math.max(0, Number(h.dataset.handle) + (e.key === "ArrowUp" ? -1 : 1)))}"]`,
    )
    ?.focus();
});
render();

document.querySelector("#more-screen").addEventListener("change", (e) => {
  if (e.target.value) go(e.target.value);
});
