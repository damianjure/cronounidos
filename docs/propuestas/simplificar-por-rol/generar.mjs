// Sketch of the «simplify by role» proposal (20/12/2026). Not app code.
// Colors are read from src/app/tokens.css at build time.
// Usage: node docs/propuestas/simplificar-por-rol/generar.mjs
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
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((line) => line.trim())
    .join("\n");
};
const light = block(":root,");
const dark = block("\n.dark {");

// --- Pieces
const go = '<span class="go" aria-hidden="true">›</span>';
const down = '<span class="go" aria-hidden="true">⌄</span>';
const btn = (text, kind = "") => `<span class="btn ${kind}">${text}</span>`;
const pill = (text, kind = "") => `<span class="pill ${kind}">${text}</span>`;
const row = (title, detail = "", end = go, lead = "") =>
  `<div class="row">${lead}<div class="grow"><b>${title}</b>${detail ? `<small>${detail}</small>` : ""}</div>${end}</div>`;
const dot = (tone) => `<i class="dot ${tone}" aria-hidden="true"></i>`;
const day = (week, number) =>
  `<span class="day"><small>${week}</small><b>${number}</b></span>`;
const list = (...rows) => `<div class="card list">${rows.join("")}</div>`;
const head = (title, count = "") =>
  `<h4>${title}${count === "" ? "" : `<span>${count}</span>`}</h4>`;
const hello = (name) =>
  `<p class="hi">Hola, ${name}</p><h3 class="title">Inicio</h3>`;
const titled = (title, action = "") =>
  `<div class="between heading"><h3 class="title">${title}</h3>${action}</div>`;
const tabs = (items, on) =>
  `<div class="tabs">${items.map((t) => `<span${t.startsWith(on) ? ' class="on"' : ""}>${t}</span>`).join("")}</div>`;
const pills = (items, on) =>
  `<div class="chips">${items.map((t) => `<span${t.startsWith(on) ? ' class="on"' : ""}>${t}</span>`).join("")}</div>`;
const bar = (items, on) =>
  `<nav class="bar">${items
    .map((item) => {
      const [label, badge] = item.split("|");
      const mark = badge
        ? badge === "•"
          ? '<i class="news" aria-label="hay algo nuevo"></i>'
          : `<i class="badge">${badge}</i>`
        : "";
      return `<span class="${label === on ? "on" : ""}${label === "En vivo" ? " live" : ""}"><em>${label}${mark}</em></span>`;
    })
    .join("")}</nav>`;
const top = (bell) =>
  `<div class="top"><b>Crono US</b>${bell ? `<span class="bell">Campana<i class="badge">${bell}</i></span>` : ""}<span class="face" aria-hidden="true"></span></div>`;
let n = 0;
const phone = (tag, caption, body, nav, { bell = "", dim = false } = {}) => {
  n += 1;
  return `<figure id="w${n}"${dim ? ' class="today"' : ""}><figcaption><b>${n}</b> <span class="tag ${tag === "Hoy" ? "was" : tag === "Igual que hoy" ? "same" : ""}">${tag}</span> ${caption}</figcaption><div class="phone">${top(bell)}<div class="screen">${body}</div>${nav}</div></figure>`;
};
const section = (id, title, why, frames, extra = "") =>
  `<section id="${id}"><h2>${title}</h2><p class="lead">${why}</p>${extra}<div class="grid">${frames.join("")}</div></section>`;

// --- Shared cards (texts of the app today)
const turn = (buttons = true) =>
  `<div class="emph"><small>${buttons ? "Te falta responder" : "Tu próxima reunión"} · en 7 días</small><b class="t20">Culto dominical</b><p>Dom 27/12 · 10:15</p><div class="turn"><small>Te toca</small><b>Operador FOH · Sonido</b></div>${buttons ? `${btn("Confirmar", "light full")}${btn("No puedo", "ghost full")}${btn("Aún no lo sé", "ghost full")}` : `${btn("Ver programa", "light full")}${btn("Ya no puedo", "ghost full")}`}</div>`;
const turnCard = `<div class="card ask"><div class="between"><div><b>Culto dominical</b><small>Te toca Operador FOH · Sonido</small></div>${day("dom", 27)}</div><div class="stack">${btn("Confirmar", "primary full")}${btn("No puedo", "full")}${btn("Aún no lo sé", "full")}</div></div>`;
const dateAsk = `<div class="card ask"><b>¿Podés el dom 10/1?</b><small>Sonido te pregunta · si hay un puesto libre para vos, queda confirmado</small><div class="two">${btn("Puedo")}${btn("No puedo")}</div></div>`;
const request = (to, from, text) =>
  `<div class="card ask"><small>Pedido de ${from} para ${to} · dom 27</small><b>${text}</b><span class="field area">Escribí tu respuesta</span><div class="stack">${btn("Responder", "full")}</div></div>`;
const feedback = list(
  row("¿Cómo salió el dom 13?", "Feedback · Culto dominical"),
);
const answered = (count) =>
  `<div class="card list gap">${row("Ya contestaste", `${count} respuestas · tocá para cambiar una`, down)}</div>`;
const inbox = (on, counts, body, action = "") =>
  titled("Bandeja", action) +
  tabs(
    [
      `Responder${counts[0] ? ` ${counts[0]}` : ""}`,
      `Leer${counts[1] ? ` ${counts[1]}` : ""}`,
      "Enviado",
    ],
    on,
  ) +
  body;
const dates = (rows) =>
  head("Tus fechas") +
  list(
    ...rows,
    row("Días que puedo servir", "Avisá antes de que te pregunten"),
  );

// --- 1 · The one idea
const before = [
  phone(
    "Hoy",
    "«Responder» tiene tres pestañas. El pedido aparece acá, pero se contesta en otra pantalla.",
    titled("Responder") +
      '<p class="hi up">4 pendientes tuyos</p>' +
      tabs(["Confirmar 2", "Disponibilidad 1", "Feedback 1"], "Confirmar") +
      head("Pedidos para responder") +
      list(row("¿Cuántos micrófonos van?", "Culto dominical · Para Sonido")) +
      head("Dom 27/12") +
      turnCard +
      head("Ya respondidas") +
      `<div class="card"><b>Culto dominical · dom 3/1</b><div class="stack">${btn("✓ Confirmado", "full")}${btn("No puedo", "full")}${btn("Volver a pendiente", "full")}</div></div>`,
    bar(["Inicio", "Responder", "Mi servicio", "Más"], "Responder"),
    { bell: 6, dim: true },
  ),
  phone(
    "Hoy",
    "«Avisos», en la campana, repite el mismo turno y manda a Responder.",
    titled("Avisos", btn("Marcar leídos", "text")) +
      pills(["Sin leer 6", "Todos"], "Sin leer") +
      head("Necesitan tu decisión", 1) +
      `<div class="card ask"><b>Te asignaron como Operador FOH</b><small>Culto dominical · dom 27/12 · Sonido</small>${btn("Responder", "text")}</div>` +
      head("Para saber", 5) +
      list(
        row("Lucía te dejó una nota", "18:20", go, dot("new")),
        row("Paula te hizo un pedido", "17:05", go, dot("new")),
        row("Se canceló Ensayo general", "16:40", go, dot("new")),
        row("Música compartió el setlist", "12:10", go, dot("new")),
      ),
    bar(["Inicio", "Responder", "Mi servicio", "Más"], ""),
    { bell: 6, dim: true },
  ),
  phone(
    "Hoy",
    "«Notas y pedidos», en «Más», tiene dos pestañas con tres carpetas cada una.",
    titled("Entre equipos", btn("+ Pedido", "primary")) +
      tabs(["Notas 1", "Pedidos 1"], "Pedidos") +
      pills(["Me piden 1", "Pedí yo", "Resueltos"], "Me piden") +
      `<div class="gap">${request("Sonido", "Coordinación", "¿Cuántos micrófonos van?")}</div>`,
    bar(["Inicio", "Responder", "Equipo", "Más"], "Más"),
    { bell: 6, dim: true },
  ),
];
const readRows = [
  head("Hoy", 3) +
    list(
      row(
        "Se canceló Ensayo general",
        "16:40 · era el sáb 26/12",
        go,
        dot("new"),
      ),
      row(
        "Lucía te dejó una nota",
        "16:10 · Culto dominical",
        go,
        dot("new"),
      ),
      row("Música compartió el setlist", "12:10 · Culto dominical", go, dot("new")),
    ),
  head("Ayer") + list(row("Cambió la hora del dom 27", "Ahora es a las 10:15")),
  `<div class="card list gap">${row("Notas archivadas", "2", down)}</div>`,
].join("");
const idea = section(
  "idea",
  "1 · Una sola Bandeja",
  "Hoy, para saber si alguien espera algo de vos, hay que mirar cuatro lugares. Pasan a ser uno: lo que espera tu respuesta, lo que es solo para leer y lo que mandaste. Cada cosa aparece una sola vez.",
  [
    ...before,
    phone(
      "Propuesta",
      "«Responder»: todo lo que espera tu palabra, por fecha, y se contesta ahí.",
      inbox(
        "Responder",
        [4, 3],
        turnCard +
          request("Sonido", "Coordinación", "¿Cuántos micrófonos van?") +
          dateAsk +
          `<div class="gap">${feedback}</div>` +
          answered(8),
        btn("+ Nota"),
      ),
      bar(["Inicio", "Bandeja|4", "Reuniones", "Más"], "Bandeja"),
    ),
    phone(
      "Propuesta",
      "«Leer»: avisos y notas juntos, lo que no necesita nada de vos.",
      inbox(
        "Leer",
        [4, 3],
        `<div class="end">${btn("Marcar leídos", "text")}</div>${readRows}`,
        btn("+ Nota"),
      ),
      bar(["Inicio", "Bandeja|4", "Reuniones", "Más"], "Bandeja"),
    ),
  ],
);

// --- 2 · Bars and «Más»
const menus = [
  [
    "Integrante",
    "Inicio · Responder · Mi servicio · Más",
    "Inicio · Bandeja · Reuniones · Más",
    5,
    "Mi servicio, Recursos, Personas y equipos",
  ],
  [
    "Responsable de equipo",
    "Inicio · Responder · Equipo · Más",
    "Inicio · Bandeja · Equipo · Más",
    7,
    "Reuniones, Mi servicio, Recursos, Personas y equipos, Historial",
  ],
  [
    "Coordinación",
    "Inicio · Responder · Reuniones · Más",
    "Inicio · Bandeja · Reuniones · Más",
    6,
    "Mi servicio, Recursos, Personas y equipos, Historial",
  ],
  [
    "Colaborador de Programa",
    "Inicio · Responder · Reuniones · Más",
    "Inicio · Bandeja · Reuniones · Más",
    5,
    "Mi servicio, Recursos, Personas y equipos",
  ],
  [
    "Pastor",
    "Inicio · Responder · Pedidos · Más",
    "Inicio · Bandeja · Reuniones · Más",
    3,
    "Recursos",
  ],
  [
    "Admin",
    "Inicio · Responder · Reuniones · Más",
    "Inicio · Bandeja · Reuniones · Más",
    6,
    "Recursos, Personas y equipos, Historial, Administración",
  ],
];
const menu = `<section id="menu"><h2>2 · La misma barra para casi todos</h2><p class="lead">El Responsable de equipo cambia «Reuniones» por «Equipo». El día de reunión, «En vivo» sigue ocupando ese tercer lugar. «Mi cuenta» sigue arriba de todo en «Más» y no está contada.</p><div class="scroll"><table><thead><tr><th>Rol</th><th>Barra de hoy</th><th>Barra propuesta</th><th>En «Más»</th></tr></thead><tbody>${menus
  .map(
    ([role, was, now, count, more]) =>
      `<tr><th>${role}</th><td>${was}</td><td><b>${now}</b></td><td>De ${count} a ${more.split(", ").length}: ${more}</td></tr>`,
  )
  .join("")}</tbody></table></div></section>`;

// --- 3 · Roles
const member = section(
  "integrante",
  "3 · Integrante",
  "Abre la app para saber cuándo le toca y contestar. Con Inicio le alcanza casi siempre.",
  [
    phone(
      "Hoy",
      "Inicio puede llegar a mostrar hasta nueve bloques; esta persona ve seis.",
      hello("Bruno") +
        turn() +
        head("Sonido te pregunta") +
        dateAsk +
        head("Para hacer", 2) +
        list(
          row("¿Cuántos micrófonos van?", "Pedido", go, dot("warn")),
          row("1 feedback sin responder", "Feedback", go, dot("info")),
        ) +
        head("Tus próximas fechas") +
        list(
          row("Culto dominical", "Sonido", pill("Confirmado", "ok"), day("dom", 3)),
        ) +
        head("Próximas") +
        list(row("Reunión de jóvenes", "", go, day("sáb", 26))) +
        head("Después") +
        list(row("Primeros pasos", "1 por hacer", down)),
      bar(["Inicio", "Responder", "Mi servicio", "Más"], "Inicio"),
      { bell: 6, dim: true },
    ),
    phone(
      "Propuesta",
      "Tres bloques. Lo primero que espera respuesta se contesta acá; al contestar, aparece lo siguiente en el mismo lugar.",
      hello("Bruno") +
        turn() +
        head("Para hacer") +
        list(
          row(
            "3 cosas más esperan tu respuesta",
            "Un pedido, una fecha y un feedback",
          ),
          row("Probar la consola", "Tarea · dom 27"),
        ) +
        dates([
          row("Culto dominical", "Sonido", pill("Confirmado", "ok"), day("dom", 3)),
        ]),
      bar(["Inicio", "Bandeja|4", "Reuniones", "Más"], "Inicio"),
    ),
    phone(
      "Propuesta",
      "Al día: confirmado, con el programa a un toque. El punto avisa que hay algo para leer.",
      hello("Bruno") +
        turn(false) +
        dates([
          row("Culto dominical", "Sonido", pill("Confirmado", "ok"), day("dom", 3)),
          row("Culto dominical", "Sonido", pill("Confirmado", "ok"), day("dom", 10)),
        ]),
      bar(["Inicio", "Bandeja|•", "Reuniones", "Más"], "Inicio"),
    ),
    phone(
      "Igual que hoy",
      "Reuniones pasa de «Más» a la barra; la pantalla no cambia y «Mías» está a un toque.",
      titled("Reuniones") +
        tabs(["Calendario", "Lista"], "Lista") +
        pills(["Próximas", "Mías", "Historial"], "Próximas") +
        `<div class="gap">${list(
          row("Reunión de jóvenes", "Sáb 26/12"),
          row("Culto dominical", "Dom 27/12"),
          row("Culto dominical", "Dom 3/1"),
          row("Culto dominical", "Dom 10/1"),
        )}</div>`,
      bar(["Inicio", "Bandeja|•", "Reuniones", "Más"], "Reuniones"),
    ),
  ],
);

const lead = section(
  "responsable",
  "4 · Responsable de equipo",
  "Entra a cubrir puestos. «Equipo» ya quedó bien el 13/12: solo suma los dos accesos de la parte 9.",
  [
    phone(
      "Propuesta",
      "Inicio: ya contestó su turno, así que sigue el puesto que falta. Si no, su turno va primero, como hoy.",
      hello("Marta") +
        `<div class="emph"><small>Sonido</small><b class="t20">Falta Operador FOH</b><p>Culto dominical · dom 27/12</p>${btn("Elegir quién", "light full")}</div>` +
        head("Para hacer") +
        list(
          row(
            "3 cosas esperan tu respuesta",
            "Un reemplazo, un pedido y una persona nueva",
          ),
          row("Preparar indicaciones", "Tarea · dom 27"),
        ) +
        dates([
          row("Culto dominical", "Sonido", pill("Confirmado", "ok"), day("dom", 27)),
        ]),
      bar(["Inicio", "Bandeja|3", "Equipo", "Más"], "Inicio"),
    ),
    phone(
      "Propuesta",
      "Si un aviso pide que hagas algo, está en «Responder» y cuenta. También suma a quien pide entrar al equipo. Hoy llega como aviso y espera en Equipo › Personas.",
      inbox(
        "Responder",
        [3, 1],
        `<div class="card ask"><small>Monitores · Culto dominical · dom 27</small><b>Diego no puede</b><div class="stack">${btn("Reemplazar", "primary full")}</div></div>` +
          request("Sonido", "Coordinación", "¿Cuántos micrófonos van?") +
          `<div class="gap">${list(row("Nico quiere sumarse a Sonido", "Se resuelve en Equipo › Personas"))}</div>` +
          answered(5),
        btn("+ Nuevo"),
      ),
      bar(["Inicio", "Bandeja|3", "Equipo", "Más"], "Bandeja"),
    ),
    phone(
      "Igual que hoy",
      "«Equipo» abre lo que falta para la próxima reunión.",
      '<h3 class="title">Sonido</h3>' +
        `<div class="card"><div class="between"><div><b class="t20">Culto dominical</b><small>Dom 27/12 · 10:00</small></div>${btn("Cambiar")}</div><p class="state warn">2 de 4 confirmados</p></div>` +
        head("Por resolver") +
        list(
          row("Operador FOH", "Sin asignar", btn("Asignar")),
          row("Monitores", "Diego no puede", btn("Reemplazar")),
        ) +
        head("Confirmados") +
        list(row("2 personas", "", down)) +
        head("El equipo") +
        list(row("Personas"), row("Disponibilidad"), row("Formaciones")),
      bar(["Inicio", "Bandeja|3", "Equipo", "Más"], "Equipo"),
    ),
  ],
);

const missing = () =>
  `${head("Para hacer")}${list(
    row("2 cosas esperan tu respuesta", "Un borrador para aprobar y un pedido"),
    row("Operador FOH sin cubrir", "Sonido · dom 27", pill("Crítico", "bad") + go),
    row("Voz 2 sin asignar", "Música · dom 27"),
    row("Enviar la letra", "Tarea de Música · dom 27"),
    row("Reservar el salón", "Tarea tuya · dom 3"),
  )}`;
const nextCard = (status, button) =>
  `<div class="emph"><small>Próxima reunión</small><b class="t20">Culto dominical</b><p>Dom 27/12 · ${status}</p><div class="turn"><p>Equipos listos 1 de 3</p><span class="progress"><i></i></span></div>${btn(button, "light full")}</div>`;
const meetings = (menuAction) =>
  titled("Reuniones", menuAction) +
  tabs(["Calendario", "Lista"], "Lista") +
  pills(["Próximas 4", "Mías 2", "Historial"], "Próximas") +
  `<div class="gap">${list(
    row(
      "Culto dominical",
      "Dom 27/12 · 11 de 13 confirmaron<br>Falta Sonido · 2 equipos completos",
      '<span class="go">⋮</span>',
    ),
    row(
      "Reunión de jóvenes",
      "Sáb 2/1",
      pill("Borrador", "warn") + '<span class="go">⋮</span>',
    ),
    row(
      "Culto dominical",
      "Dom 3/1 · 13 de 13 confirmaron",
      '<span class="go">⋮</span>',
    ),
  )}</div>`;
const coordination = section(
  "coordinacion",
  "5 · Coordinación (Responsable de Programa)",
  "Arma, pide puestos y publica. Lo que otros esperan de ella deja de estar repartido.",
  [
    phone(
      "Propuesta",
      "Inicio: la próxima reunión y una sola lista con lo que falta.",
      hello("Paula") +
        nextCard("Publicada", "Completar equipos pendientes") +
        missing() +
        dates([
          row("Culto dominical", "Conduce", pill("Confirmado", "ok"), day("dom", 27)),
        ]),
      bar(["Inicio", "Bandeja|2", "Reuniones", "Más"], "Inicio"),
    ),
    phone(
      "Propuesta",
      "La Bandeja trae los borradores para aprobar. Hoy esa lista está en Equipo, que no figura en su menú.",
      inbox(
        "Responder",
        [2, 4],
        `<div class="card ask"><small>Borrador para aprobar · lo envió Tomás</small><b>Reunión de jóvenes · sáb 2/1</b><div class="stack">${btn("Abrir el editor", "primary full")}</div></div>` +
          request("Coordinación", "Música", "¿Entra una canción más?") +
          answered(3),
        btn("+ Nuevo"),
      ),
      bar(["Inicio", "Bandeja|2", "Reuniones", "Más"], "Bandeja"),
    ),
    phone(
      "Propuesta",
      "«Enviado»: lo que mandaste y si ya te contestaron. Los pedidos de otros equipos, que hoy también ve, quedan plegados.",
      inbox(
        "Enviado",
        [2, 4],
        list(
          row("¿Cuántos micrófonos van?", "Pedido a Sonido · dom 27", pill("Esperando", "warn")),
          row("¿Quién abre el salón?", "Pedido a Sonido · dom 20", pill("Contestado", "ok")),
          row("Cambió el orden del cierre", "Nota a Multimedia · dom 27"),
        ) +
          `<div class="card list gap">${row("Resueltos", "6", down)}</div><div class="card list gap">${row("De otros equipos", "3 pedidos", down)}</div>`,
        btn("+ Nuevo"),
      ),
      bar(["Inicio", "Bandeja|2", "Reuniones", "Más"], "Bandeja"),
    ),
    phone(
      "Propuesta",
      "«+ Nuevo» pregunta una sola cosa. Quien puede mandar solo notas o solo pedidos ve directo «+ Nota» o «+ Pedido».",
      titled("¿Qué querés mandar?") +
        list(
          row("Un pedido", "Necesito una respuesta"),
          row("Una nota", "Quiero que lo sepan"),
        ),
      bar(["Inicio", "Bandeja|2", "Reuniones", "Más"], "Bandeja"),
    ),
    phone(
      "Igual que hoy",
      "Reuniones: Calendario o Lista, con lo que falta en cada una.",
      meetings(btn("+", "primary round")),
      bar(["Inicio", "Bandeja|2", "Reuniones", "Más"], "Reuniones"),
    ),
  ],
);

const collaborator = section(
  "colaborador",
  "6 · Colaborador de Programa",
  "Usa las mismas pantallas que Coordinación. La diferencia es la de siempre: no publica, envía a revisión. Por eso va un solo dibujo.",
  [
    phone(
      "Propuesta",
      "Si le devuelven el borrador, lo encuentra en la Bandeja con el motivo y el editor a un toque.",
      inbox(
        "Responder",
        [1, 2],
        `<div class="card ask"><small>Te devolvieron el borrador</small><b>Reunión de jóvenes · sáb 2/1</b><p class="quote">«Falta quién conduce los anuncios.»</p><div class="stack">${btn("Abrir el editor", "primary full")}</div></div>` +
          answered(2),
        btn("+ Nota"),
      ),
      bar(["Inicio", "Bandeja|1", "Reuniones", "Más"], "Bandeja"),
    ),
  ],
);

const pastor = section(
  "pastor",
  "7 · Pastor",
  "Contesta pedidos y mira qué viene. Los pedidos entran en la Bandeja y el lugar que dejan en la barra lo toma Reuniones.",
  [
    phone(
      "Propuesta",
      "Inicio: si le piden algo, está primero. Como no tiene puestos, el último bloque son las próximas reuniones.",
      hello("Pastor") +
        `<div class="emph"><small>Te piden una respuesta</small><b class="t20">¿Qué versículos van en pantalla?</b><p>Multimedia · Culto dominical · dom 27/12</p>${btn("Responder", "light full")}</div>` +
        head("Próximas") +
        list(
          row("Culto dominical", "", go, day("dom", 27)),
          row("Culto dominical", "", go, day("dom", 3)),
        ),
      bar(["Inicio", "Bandeja|1", "Reuniones", "Más"], "Inicio"),
    ),
    phone(
      "Propuesta",
      "Contesta ahí mismo y, si necesita algo, lo pide desde «+ Pedido».",
      inbox(
        "Responder",
        [1, 0],
        request("vos", "Multimedia", "¿Qué versículos van en pantalla?"),
        btn("+ Pedido"),
      ),
      bar(["Inicio", "Bandeja|1", "Reuniones", "Más"], "Bandeja"),
    ),
  ],
);

const admin = section(
  "admin",
  "8 · Admin",
  "Inicio y Reuniones, como Coordinación. Suma las cuentas por aprobar y la sección Administración.",
  [
    phone(
      "Propuesta",
      "Las cuentas por aprobar llegan a la Bandeja. Hoy solo se ven como un número dentro de «Más».",
      inbox(
        "Responder",
        [2, 5],
        `<div class="card ask"><small>Cuenta por aprobar</small><b>Lucía quiere entrar</b><div class="stack">${btn("Revisar", "primary full")}</div></div>` +
          `<div class="card ask"><small>Borrador para aprobar · lo envió Tomás</small><b>Reunión de jóvenes · sáb 2/1</b><div class="stack">${btn("Abrir el editor", "full")}</div></div>` +
          answered(2),
        btn("+ Pedido"),
      ),
      bar(["Inicio", "Bandeja|2", "Reuniones", "Más"], "Bandeja"),
    ),
    phone(
      "Propuesta",
      "«Más»: de seis filas a cuatro.",
      titled("Más") +
        list(row("Paula", "Admin · Mi cuenta")) +
        head("Biblioteca") +
        list(row("Recursos")) +
        head("Personas") +
        list(row("Personas y equipos", "1 por aprobar"), row("Historial")) +
        head("Cuenta") +
        list(row("Administración")) +
        `<div class="stack">${btn("Cerrar sesión", "text full")}</div>`,
      bar(["Inicio", "Bandeja|2", "Reuniones", "Más"], "Más"),
    ),
  ],
);

// --- 9 · How each team prepares its part
const field = (label, value) =>
  `<p class="label">${label}</p><span class="field">${value}</span>`;
const meetingHead = (tab, all, subtitle = "") =>
  `<span class="back">‹ Reuniones</span><h3 class="title">Culto dominical</h3><p class="hi up">Dom 27/12 · 10:00${subtitle}</p>${tabs(all, tab)}`;
const prepare = section(
  "preparar",
  "9 · Preparar la reunión: Música, Multimedia, mensaje y equipo",
  "Una sola regla: lo de una reunión se carga parado en esa reunión. Recursos queda como la biblioteca, para buscar y volver a usar.",
  [
    phone(
      "Hoy",
      "Música: si el setlist está vacío, la reunión no muestra la pestaña. Hay que ir a Más › Recursos › Materiales › Setlist.",
      titled("Recursos") +
        tabs(["Canciones", "Materiales"], "Materiales") +
        `<div class="card"><b>Culto dominical</b><small>Dom 27/12</small>${btn("Setlist", "text")}</div><div class="card"><b>Culto dominical</b><small>Dom 3/1 · 3 canciones</small>${btn("Setlist", "text")}</div>`,
      bar(["Inicio", "Responder", "Mi servicio", "Más"], "Más"),
      { bell: 6, dim: true },
    ),
    phone(
      "Propuesta",
      "Música ve siempre su pestaña, también vacía. El botón aparece solo para quien ya puede cargar canciones.",
      meetingHead("Música", ["Programa", "Música"]) +
        '<div class="card"><b>Todavía no hay canciones en este setlist</b><div class="stack">' +
        btn("Agregar canción", "primary full") +
        "</div></div>",
      bar(["Inicio", "Bandeja", "Reuniones", "Más"], "Reuniones"),
    ),
    phone(
      "Propuesta",
      "Multimedia también ve siempre «Material»: las canciones con su letra, como hoy, y las diapositivas si Coordinación se las pasó. Ahí no se muestra el mensaje ni quién predica.",
      meetingHead("Material", ["Programa", "Material"]) +
        `<div class="card"><b class="t20">Mensaje</b><small>Diapositivas · Canva</small><div class="stack">${btn("Abrir diapositivas ↗", "full")}</div></div>` +
        `<div class="card"><div class="between"><b class="t20">Alabanza</b>${pill("✓ Preparado", "ok")}</div><div class="gap"><b>Canción uno</b><small>Primera estrofa de la letra…</small><div class="stack">${btn("Copiar letra", "full")}${btn("Descargar para ProPresenter", "full")}</div></div></div><div class="card list">${row("Canción dos", "Con letra", down)}${row("Canción tres", "Sin letra todavía", down)}</div>`,
      bar(["Inicio", "Bandeja", "Reuniones", "Más"], "Reuniones"),
    ),
    phone(
      "Propuesta",
      "Coordinación carga el mensaje dentro de su actividad. Hoy primero hay que crearlo en Recursos › Contenidos y después volver a elegirlo. Las dos casillas arrancan sin marcar.",
      '<span class="back">‹ Programa</span><h3 class="title">Mensaje</h3><p class="hi up">10:35 · 40 min</p>' +
        `<div class="card"><b class="t20">Nuevo mensaje</b>${field("Título", "La casa sobre la roca")}${field("Predicador", "Andrés")}${field("Diapositivas (Canva u otro enlace)", "Pegá el enlace")}<p class="check"><i></i>Pasar las diapositivas a Multimedia</p><p class="check"><i></i>Ocultar el nombre del predicador</p><div class="stack">${btn("Guardar mensaje", "primary full")}</div></div>` +
        `<div class="card list">${row("Elegir uno ya cargado", "", down)}</div>`,
      bar(["Inicio", "Bandeja", "Reuniones", "Más"], "Reuniones"),
    ),
    phone(
      "Propuesta",
      "Para el Responsable, Equipo suma dos accesos: «Usar una formación» y, para Música o Multimedia, lo que preparan para esa reunión.",
      '<h3 class="title">Música</h3>' +
        `<div class="card"><div class="between"><div><b class="t20">Culto dominical</b><small>Dom 27/12 · 10:00</small></div>${btn("Cambiar")}</div><p class="state warn">0 de 5 confirmados</p></div>` +
        head("Por resolver", 5) +
        list(
          row("Voz 1", "Sin asignar", btn("Asignar")),
          row("Guitarra", "Sin asignar", btn("Asignar")),
          row("Ver los 5"),
        ) +
        `<div class="stack">${btn("Usar una formación", "full")}</div>` +
        head("Preparación") +
        list(row("Setlist", "3 canciones · sin compartir")),
      bar(["Inicio", "Bandeja", "Equipo", "Más"], "Equipo"),
    ),
    phone(
      "Propuesta",
      "La fecha ya viene puesta. Igual que hoy, primero se pregunta: nadie queda asignado sin decir que puede.",
      '<span class="back">‹ Equipo</span><h3 class="title">Usar una formación</h3><p class="hi up">Culto dominical · dom 27/12</p>' +
        list(
          row("Banda completa", "5 personas", pill("Elegida", "ok")),
          row("Acústico", "3 personas"),
        ) +
        `<div class="stack">${btn("Consultar a 5 personas", "primary full")}</div><p class="hi gap">Quien diga que puede queda en su puesto, si está libre.</p>`,
      bar(["Inicio", "Bandeja", "Equipo", "Más"], "Equipo"),
    ),
  ],
);

// --- 10 · What stays
const keep = section(
  "se-queda",
  "10 · Lo que ya está bien y no se toca",
  "El vivo, crear y copiar una reunión, Calendario y Lista, la ficha de canción, la biblioteca de Recursos y los permisos.",
  [
    phone(
      "Igual que hoy",
      "El vivo: «Ahora», «Sigue», «Te toca» y las indicaciones de cada equipo, plegadas.",
      `<div class="livebox"><span class="livetag">Ahora</span><b class="t20">Alabanza</b><b class="timer">12:40</b></div><div class="nextbox"><small>Sigue · 10:30</small><b>Anuncios</b></div><div class="card gap"><small>Te toca · 10:35</small><b>Operador FOH</b><small>Predicación</small></div><div class="card list gap">${row("Indicaciones por equipo · 5", "", down)}</div><div class="card list gap">${row("Después", "4 actividades", down)}</div>`,
      bar(["Inicio", "Bandeja", "En vivo", "Más"], "En vivo"),
    ).replace('class="phone"', 'class="phone night"'),
    phone(
      "Igual que hoy",
      "La reunión y sus pestañas. Solo cambia que Música y Material no se esconden cuando están vacías.",
      '<span class="back">‹ Reuniones</span><h3 class="title">Culto dominical</h3><p class="hi up">Dom 27/12 · 10:00</p>' +
        tabs(["Programa", "Personas", "Música", "Material"], "Programa") +
        `<div class="card"><b>Te toca Operador FOH · 10:15</b>${pill("Confirmado", "ok")}</div>` +
        head("Actividades", "80 min") +
        list(
          row("Bienvenida", "10:00 · 5 min", ""),
          row("Alabanza", "10:05 · 25 min", ""),
          row("Anuncios", "10:30 · 5 min", ""),
          row("Predicación", "10:35 · 40 min", ""),
        ),
      bar(["Inicio", "Bandeja", "Reuniones", "Más"], "Reuniones"),
    ),
  ],
);

const style = `:root{${light}}@media (prefers-color-scheme:dark){:root:not([data-theme=light]){${dark}}}:root[data-theme=dark]{${dark}}.night{${light}${dark}}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--bg);color:var(--text);font:400 16px/1.4 "Nunito Sans","Avenir Next",system-ui,sans-serif;padding:24px 16px 48px;font-variant-numeric:tabular-nums}
main{max-width:1180px;margin:0 auto}h1{font-size:28px;line-height:1.15;text-wrap:balance}h2{font-size:22px;margin:48px 0 8px}
.lead,small{color:var(--muted)}.lead{max-width:68ch;margin-bottom:16px}small{display:block;font-size:14px}.big{font-size:20px;font-weight:700;max-width:40ch;margin:12px 0 8px}
.tools{position:sticky;top:0;z-index:5;display:flex;gap:8px;padding:8px 0;margin-top:12px;background:var(--bg);overflow-x:auto}.tools a,.tools button{flex:none;display:inline-flex;align-items:center;min-height:44px;padding:0 14px;font:inherit;color:inherit;text-decoration:none;background:var(--panel);border:1px solid var(--control);border-radius:999px;cursor:pointer}:is(.tools a,.tools button):focus-visible{outline:2px solid var(--accent);outline-offset:-3px}
section,figure{scroll-margin-top:64px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,328px),360px));gap:24px;align-items:start}
figcaption{margin-bottom:8px;min-height:68px}.tag{display:inline-block;padding:0 8px;border-radius:999px;font-size:14px;font-weight:600;background:var(--primary-bg);color:var(--primary-text)}.tag.was,.tag.same{background:var(--status-neutral-bg);color:var(--status-neutral-fg)}
.phone{position:relative;color:var(--text);background:var(--bg);border:1px solid var(--control);border-radius:16px;overflow:hidden;display:flex;flex-direction:column;min-height:640px}.today .phone{border-style:dashed}
.top{display:flex;align-items:center;gap:12px;min-height:48px;padding:0 12px;border-bottom:1px solid var(--line);font-size:14px}.top b{flex:1}.bell{display:flex;align-items:center;gap:4px;color:var(--muted)}.face{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--avatar-4-bg);color:var(--avatar-4-fg);font-weight:600}
.screen{padding:16px 12px 20px;flex:1}
.hi{font-size:14px;color:var(--muted)}.hi.up{margin:-8px 0 12px}.title{font-size:28px;line-height:1.15;margin-bottom:12px}.heading .title{margin:0}.heading{margin-bottom:12px;min-height:44px}.back{display:flex;align-items:center;min-height:44px;color:var(--accent);font-weight:600}
h4{display:flex;justify-content:space-between;align-items:baseline;font-size:18px;font-weight:800;margin:20px 0 8px}h4 span{font-size:14px;font-weight:400;color:var(--muted)}
.card{background:var(--panel);border:1px solid var(--card-edge);border-radius:12px;padding:12px}.card+.card,.gap,.card+.gap{margin-top:8px}.list{padding:0 12px}.ask{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
.row{display:flex;align-items:center;gap:8px;min-height:52px;padding:6px 0;border-top:1px solid var(--line)}.row:first-child{border-top:0}.grow{flex:1;min-width:0}b{font-weight:600}
.go{color:var(--muted);font-size:20px;width:16px;text-align:center;flex:none}.t20{display:block;font-size:20px;font-weight:700;line-height:1.3}
.dot{flex:none;width:10px;height:10px;border-radius:50%;background:var(--accent)}.dot.warn{background:var(--status-yellow)}
.day{flex:none;display:grid;place-items:center;width:44px;padding:2px 0;border-radius:8px;background:var(--wash);line-height:1.2}.day small{color:var(--muted)}
.between{display:flex;justify-content:space-between;align-items:center;gap:8px}.end{display:flex;justify-content:flex-end;margin:-8px 0}.end+h4{margin-top:0}
.state{margin-top:8px;padding:8px 12px;border-radius:8px;font-weight:600}.state.warn{background:var(--coverage-yellow-bg);color:var(--coverage-yellow-fg)}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 14px;border:1px solid var(--control);border-radius:8px;font-weight:600;white-space:nowrap;flex:none}.btn.full{display:flex;width:100%}.btn.primary{background:var(--primary-bg);border-color:var(--primary-bg);color:var(--primary-text)}.btn.text{border-color:transparent;color:var(--accent);padding:0 4px}.btn.round{width:44px;padding:0;border-radius:50%;font-size:20px}
.stack{display:grid;gap:8px;margin-top:12px}.two{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}.field{display:flex;min-height:44px;margin-top:8px;padding:10px 12px;border:1px solid var(--control);border-radius:8px;color:var(--muted)}.area{min-height:64px}.check{display:flex;align-items:center;gap:8px;min-height:44px}.check i{flex:none;width:20px;height:20px;border:1px solid var(--control);border-radius:4px}.label{margin-top:12px;font-size:14px;color:var(--muted)}.label+.field{margin-top:4px;color:var(--text)}.quote{margin-top:4px}
.pill{display:inline-flex;align-items:center;min-height:24px;padding:2px 10px;border-radius:999px;font-size:14px;line-height:20px;white-space:nowrap;background:var(--status-neutral-bg);color:var(--status-neutral-fg)}.pill.ok{background:none;border:1px solid var(--status-green);color:var(--status-green)}.pill.warn{background:var(--coverage-yellow-bg);color:var(--coverage-yellow-fg)}.pill.bad{background:var(--coverage-red-bg);color:var(--coverage-red-fg)}
.emph{background:var(--emphasis-bg);color:var(--emphasis-fg);border:1px solid var(--emphasis-edge);border-radius:12px;padding:12px}.emph small{color:var(--emphasis-muted)}.emph .btn{margin-top:8px}.emph .light{background:var(--emphasis-btn-bg);border-color:var(--emphasis-btn-bg);color:var(--emphasis-btn-fg);margin-top:12px}.emph .ghost{border-color:var(--emphasis-muted)}.turn{border-top:1px solid var(--emphasis-muted);margin-top:12px;padding-top:12px}.progress{display:block;height:6px;margin-top:8px;border-radius:999px;background:var(--emphasis-muted);overflow:hidden}.progress i{display:block;width:33%;height:100%;background:var(--status-green)}
.tabs{display:flex;gap:12px;border-bottom:1px solid var(--line);margin-bottom:16px;overflow:hidden}.tabs span{display:flex;align-items:center;min-height:44px;color:var(--muted);white-space:nowrap}.tabs .on{color:var(--accent);font-weight:600;box-shadow:inset 0 -2px var(--accent)}
.chips{display:flex;flex-wrap:wrap;gap:8px}.chips span{display:flex;align-items:center;min-height:44px;padding:0 12px;border:1px solid var(--control);border-radius:999px;font-size:14px}.chips .on{background:var(--primary-bg);border-color:var(--primary-bg);color:var(--primary-text);font-weight:600}
.bar{display:grid;grid-template-columns:repeat(4,1fr);background:var(--panel);border-top:1px solid var(--line)}.bar span{display:grid;place-items:center;min-height:56px;font-size:14px;color:var(--muted);white-space:nowrap}.bar em{position:relative;font-style:normal}.bar .on{color:var(--accent);font-weight:600}.bar .live{color:var(--live-nav)}
.badge{display:inline-grid;place-items:center;min-width:20px;height:20px;margin-left:4px;padding:0 5px;border-radius:999px;background:var(--primary-bg);color:var(--primary-text);font:600 14px/1 inherit;font-size:14px;font-style:normal}.news{position:absolute;top:0;right:-10px;width:8px;height:8px;border-radius:50%;background:var(--accent)}
.livebox{background:var(--live-now-bg);color:var(--live-now-fg);border-radius:12px;padding:12px}.livetag{font-size:14px;font-weight:700}.timer{display:block;font-size:40px;line-height:1.1}.nextbox{margin-top:8px;padding:12px;border-radius:12px;background:var(--live-next-bg);border:1px solid var(--live-next-line)}
.scroll{overflow-x:auto;border:1px solid var(--card-edge);border-radius:12px;background:var(--panel)}table{border-collapse:collapse;width:100%;min-width:760px}th,td{padding:10px 12px;text-align:left;vertical-align:top;border-top:1px solid var(--line)}thead th{border-top:0;font-size:14px;color:var(--muted)}th{font-weight:600}
.steps{display:grid;gap:8px;max-width:72ch;margin:12px 0 0 20px}`;

const links = [
  ["idea", "La idea"],
  ["menu", "El menú"],
  ["integrante", "Integrante"],
  ["responsable", "Responsable"],
  ["coordinacion", "Coordinación"],
  ["colaborador", "Colaborador"],
  ["pastor", "Pastor"],
  ["admin", "Admin"],
  ["preparar", "Música y más"],
  ["se-queda", "Se queda igual"],
];
const script = `document.querySelector("[data-night]").addEventListener("click",()=>{const r=document.documentElement;const d=r.dataset.theme?r.dataset.theme==="dark":matchMedia("(prefers-color-scheme:dark)").matches;r.dataset.theme=d?"light":"dark"});`;
fs.writeFileSync(
  new URL("index.html", here),
  `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Crono US · simplificar por rol</title><style>${style}</style></head><body><main><h1>Crono US, más simple por rol</h1><p class="big">Inicio me dice qué hago. La Bandeja junta lo que me piden y me avisan. La reunión tiene todo lo de ese día.</p><p class="lead">Propuesta del 20/12/2026, sin aprobar y sin programar. Son dibujos, no capturas; nombres y datos ficticios. Borde punteado: cómo es hoy.</p><nav class="tools" aria-label="Ir a">${links.map(([id, name]) => `<a href="#${id}">${name}</a>`).join("")}<button type="button" data-night>Claro / oscuro</button></nav>${idea}${menu}${member}${lead}${coordination}${collaborator}${pastor}${admin}${prepare}${keep}</main><script>${script}</script></body></html>\n`,
);
