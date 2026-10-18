/* Wireframes de continuidad: datos ficticios, sin servicios reales. */
const extraPage = (title, subtitle, content, actions = "") =>
  shell(
    `<header class="pagehead"><div><div class="eyebrow">Propuesta · datos ficticios</div><h1>${title}</h1><p>${subtitle}</p></div><div class="row actions">${actions}</div></header>${content}`,
  );
const extraButton = (label, key, kind = "") =>
  btn(label, "section:" + key, "ArrowRight", kind);
const extraMetric = (label, value, note) =>
  `<section class="panel padded"><p class="eyebrow">${label}</p><strong class="metric">${value}</strong><p class="small muted">${note}</p></section>`;
const extraField = (label, placeholder, type = "text") =>
  `<label class="field">${label}<input type="${type}" placeholder="${placeholder}" autocomplete="off"></label>`;
const extraRow = (title, description, tail = "") =>
  `<div class="member"><div class="grow"><strong>${title}</strong><p class="small muted">${description}</p></div>${tail}</div>`;
const extraMatrix = [
  [
    "Música · Dirección",
    "Crítico",
    [
      [1, 1],
      [0, 1],
      [0, 0],
    ],
  ],
  [
    "Música · Voces",
    "Requerido",
    [
      [3, 4],
      [4, 4],
      [0, 0],
    ],
  ],
  [
    "Técnica · Audio",
    "Crítico",
    [
      [1, 1],
      [0, 1],
      [1, 1],
    ],
  ],
  [
    "Bienvenida · Recepción",
    "Requerido",
    [
      [2, 2],
      [1, 2],
      [1, 1],
    ],
  ],
];
const matrixCell = ([a, b]) =>
  b
    ? badge(
        `${a}/${b} · ${Math.round((a / b) * 100)}%`,
        a / b >= 0.9 ? "ok" : a / b >= 0.6 ? "warn" : "danger",
        a === b ? "CircleCheck" : "CircleAlert",
      )
    : badge("Sin posiciones");
window.CronoExtraViews = {
  inicio: () =>
    extraPage(
      "Hola, Clara",
      "Lo importante para tu próxima reunión, sin ruido.",
      `<div class="guidecols"><section class="panel padded stack"><div class="row spread"><h2>Próxima reunión</h2>${badge("Publicada", "ok", "CircleCheck")}</div><h2>Celebración del domingo</h2><p class="muted">Domingo 25 · 10:30–11:45</p>${extraButton("Ver cronograma", "cronograma", "primary")}<div class="row wrap">${extraButton("Mis confirmaciones", "confirmaciones")}${extraButton("Ver cobertura", "cobertura")}</div></section><section class="panel padded"><h2>Para revisar</h2>${extraRow("2 confirmaciones pendientes", "Solo asignaciones visibles para tu cuenta.", extraButton("Responder", "confirmaciones"))}${extraRow("1 solicitud de feedback", "Tu respuesta es privada para administración.", extraButton("Ver solicitud", "feedback"))}</section></div><h2 class="extraheading">Preparar y coordinar</h2><div class="teamgrid">${[
        ["Crear reunión", "Desde una plantilla o desde cero.", "nueva"],
        [
          "Bibliotecas",
          "Canciones y recursos, sin duplicarlos.",
          "bibliotecas",
        ],
        [
          "Tipos y plantillas",
          "Cambios por defecto solo para nuevas instancias.",
          "plantillas",
        ],
      ]
        .map(
          ([title, note, target]) =>
            `<section class="panel padded"><h3>${title}</h3><p class="note" style="margin:12px 0">${note}</p>${extraButton("Abrir", target)}</section>`,
        )
        .join(
          "",
        )}</div><p class="footerhint">Los avisos y acciones dependen del rol. No mostramos “online” ni actividad reciente inventada.</p>`,
    ),
  confirmaciones: () =>
    extraPage(
      "Confirmaciones",
      "Respondé tus asignaciones. Coordinación gestiona únicamente lo autorizado.",
      `<div class="notice">Celebración del domingo · 25 oct. · Ejemplo de vista autorizada</div><section class="panel padded"><div class="row spread wrap"><div><h2>Ana Reyes</h2><p class="muted">Bienvenida · 2 asignaciones en esta reunión</p></div>${badge("Pendiente", "warn", "Clock3")}</div>${extraRow("10:30 · Bienvenida y apertura", "Recepción · puesto requerido", badge("Pendiente", "warn"))}${extraRow("11:38 · Cierre y despedida", "Coordinación del cierre", badge("Pendiente", "warn"))}<div class="row wrap" style="margin-top:24px">${btn("Confirmar ambas", "example-confirm", "Check", "primary")}${btn("No estoy disponible", "example-unavailable", "X")}${btn("Responder por actividad", "example-individual")}</div><p class="note" style="margin-top:16px">Una respuesta masiva afecta a esta persona y reunión. No sobrescribe una respuesta ajena ni elimina rechazos del historial.</p></section><section class="panel padded" style="margin-top:20px"><h2>Seguimiento del equipo</h2>${extraRow("Martín Sosa", "Música · Alabanza", badge("Confirmado", "ok", "CircleCheck"))}${extraRow("Bruno Molina", "Técnica · Audio", badge("No disponible", "danger", "CircleAlert"))}${extraButton("Gestionar reemplazo", "puestos")}</section>`,
    ),
  cobertura: () =>
    extraPage(
      "Matriz de cobertura",
      "Reuniones × equipos y roles. Sin nombres ni notas privadas.",
      `<div class="row spread wrap" style="margin-bottom:20px"><h2>Octubre de 2026</h2>${extraButton("Volver al calendario", "calendario")}</div><div class="panel matrixdesktop"><table class="matrixtable"><caption>Confirmados / posiciones requeridas</caption><thead><tr><th>Equipo y rol</th><th>Dom. 25 · 10:30</th><th>Mié. 28 · 19:30</th><th>Sáb. 31 · 18:00</th></tr></thead><tbody>${extraMatrix.map(([label, priority, cells]) => `<tr><th>${label}<small>${priority}</small></th>${cells.map((cell) => `<td>${matrixCell(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div><div class="matrixmobile"><label class="field">Reunión<select><option>Domingo 25 · Celebración</option><option disabled>Miércoles 28 · ver en desktop</option></select></label><div class="panel padded">${extraMatrix.map(([label, priority, cells]) => extraRow(label, priority, matrixCell(cells[0]))).join("")}</div></div><div class="row wrap" style="margin-top:20px">${badge("Menos de 60%", "danger")}${badge("60–89% o falta crítico", "warn")}${badge("≥90% y críticos confirmados", "ok")}${badge("Sin requeridos")}</div><p class="footerhint">Los opcionales no cuentan en el denominador. Un crítico pendiente impide el verde, aunque el porcentaje sea alto.</p>${extraButton("Revisar puestos y reemplazos", "puestos", "primary")}`,
    ),
  vivo: () =>
    extraPage(
      "Modo en vivo",
      "Ejemplo estático de operación · sin reloj ni reunión real en marcha.",
      `<div class="notice">Simulación pausada. En la app: tiempos del servidor y controles solo con permiso de operación.</div><div class="guidecols"><section class="panel padded stack"><div class="row spread"><h2>Actividad actual</h2>${badge("En curso · ejemplo", "", "Play")}</div><h2>Alabanza</h2><p class="muted">Martín Sosa · Música</p><div class="livetime">09:24</div><p class="note">Transcurrido · tiempo estático ilustrativo</p><div class="row wrap">${btn("Finalizar y continuar", "example-live-next", "ArrowRight", "primary")}${btn("Pausar", "example-live-pause")}</div></section><div class="stack"><div class="extra3">${extraMetric("Inicio previsto", "10:35", "Real 10:37 · +2 min")}${extraMetric("Demora", "+02:00", "Respecto al plan")}${extraMetric("Fin estimado", "11:47", "ETA de ejemplo")}</div><section class="panel padded"><h2>Siguiente actividad</h2><p style="margin:12px 0">Oración en comunidad · 5 min</p>${extraButton("Consultar cronograma", "cronograma")}<hr class="rule">${btn("Cerrar reunión…", "example-live-close", "CircleCheck")}<p class="note" style="margin-top:12px">El cierre siempre es explícito y confirmado.</p></section></div></div><p class="footerhint">Si se corta la conexión: aviso, acciones operativas deshabilitadas y resincronización. No se encolan transiciones offline.</p>`,
    ),
  feedback: () =>
    extraPage(
      "Mi feedback",
      "Un cierre útil, breve y privado.",
      `<div class="notice">Ejemplo de solicitud posterior al cierre efectivo +10 minutos.</div><section class="panel padded"><div class="row spread wrap"><div><h2>Celebración del domingo</h2><p class="muted">25 de octubre · solicitud de ejemplo</p></div>${badge("Por responder", "warn", "MessageSquare")}</div><fieldset class="feedbackoptions"><legend>¿Cómo fue tu experiencia?</legend>${[
        ["bien", "Bien"],
        ["regular", "Regular"],
        ["mejorar", "Para mejorar"],
      ]
        .map(
          ([v, l]) =>
            `<label><input type="radio" name="feedback-demo" value="${v}"> ${l}</label>`,
        )
        .join(
          "",
        )}</fieldset><label class="field">Comentario privado (opcional)<textarea placeholder="¿Qué podríamos mejorar?…"></textarea></label><p class="note">Solo administradores pueden leer el texto. Nunca aparece en la agenda pública.</p><div style="margin-top:20px">${btn("Enviar respuesta de ejemplo", "example-feedback", "Check", "primary")}</div></section><div class="panel padded" style="margin-top:24px"><h2>Vista administrativa · propuesta</h2><p class="note" style="margin:12px 0">Este panel solo existe con permiso de administración; no forma parte de la vista de un integrante.</p>${extraRow("Celebración del domingo", "Resumen de respuestas autorizado", badge("3 respuestas", "", "MessageSquare"))}${btn("Ver comentarios privados", "example-feedback-admin")}</div>`,
    ),
  administracion: () =>
    extraPage(
      "Accesos y permisos",
      "Vista de ejemplo de una cuenta administradora, no de todos los usuarios.",
      `<div class="notice">Autenticarse con Google o email no aprueba automáticamente una cuenta nueva.</div><section class="panel padded"><h2>Solicitudes pendientes</h2>${extraRow("Persona de prueba", "Solicitud a Unidos para Servir · cuenta verificada", badge("Pendiente", "warn"))}<div class="field-grid">${extraField("Rol de acceso", "Elegir rol…")}${extraField("Alcance por equipo", "Organización o equipo específico…")}</div><div class="row wrap">${btn("Revisar y aprobar", "example-approve", "ShieldCheck", "primary")}${btn("Rechazar solicitud…", "example-reject")}</div></section><section class="panel padded" style="margin-top:20px"><h2>Cuentas y permisos granulares</h2>${extraRow("Coordinación", "Planificar · asignar · contenidos · operar", btn("Gestionar permisos", "example-grants"))}${extraRow("Multimedia", "Lectura de contenidos · equipo Técnica", btn("Ver alcance", "example-grants"))}<p class="note" style="margin-top:20px">Cuenta, persona y puesto son entidades distintas. Conservar aprobación, permisos por equipo/acción y RLS.</p></section>`,
    ),
  ajustes: () =>
    extraPage(
      "Configuración",
      "Preferencias claras; conexiones y secretos, fuera del cliente.",
      `<section class="panel padded"><h2>Este dispositivo</h2>${extraRow("Apariencia", "Claro, oscuro o seguir sistema", btn("Cambiar en la barra del estudio", "example-theme", "Sun"))}${extraRow("Zona horaria", "America/Argentina/Buenos_Aires", badge("24 horas"))}${extraRow("Instalar la aplicación", "Chrome: Instalar · Safari: Agregar a inicio", btn("Ver instrucciones", "example-install"))}</section><section class="panel padded" style="margin-top:20px"><h2>Conexiones</h2>${extraRow("Google · acceso", "Requiere cliente OAuth y configuración en Supabase", badge("Setup pendiente", "warn"))}${extraRow("Drive y Canva", "Enlaces HTTPS · permisos controlados en el proveedor", badge("Enlaces"))}${extraRow("Spotify y YouTube", "Referencias de canciones; sin importar audio", badge("Enlaces"))}<p class="note" style="margin-top:20px">ProPresenter y WhatsApp quedan para una etapa posterior. Ninguna clave se muestra o configura aquí.</p></section>`,
    ),
  acceso: () =>
    extraPage(
      "Entrar a Crono Unidos",
      "Email o Google. Los permisos se verifican después de autenticar.",
      `<div class="authwire panel padded"><h2>Ingresar a mi cuenta</h2><p class="muted" style="margin-top:12px">Google solo identifica; una cuenta nueva necesita aprobación.</p>${btn("Continuar con Google", "example-google", "", "primary")}<hr class="rule">${extraField("Correo electrónico", "tu-correo@ejemplo.com", "email")}${extraField("Contraseña", "Tu contraseña…", "password")}${btn("Ingresar con correo", "example-login")}<div class="row wrap" style="margin-top:20px">${btn("Recuperar contraseña", "example-recovery")}${btn("Crear cuenta", "example-signup")}</div><hr class="rule"><h3>Después del registro</h3><p class="note" style="margin-top:12px">Verificar correo cuando corresponda → solicitar acceso → esperar aprobación. Las pantallas de recuperación no muestran si un correo existe.</p></div>`,
    ),
  bibliotecas: () =>
    extraPage(
      "Bibliotecas",
      "Canciones y recursos reutilizables para coordinación y multimedia.",
      `<div class="tabs"><button aria-pressed="true">Canciones</button><button data-action="section:recursos">Recursos</button><button data-action="example-announcements">Anuncios y mensajes</button></div><label class="search">${icon("Search")}<span class="sr">Buscar en la biblioteca de ejemplo</span><input type="search" placeholder="Buscar canción o artista…"></label><section class="panel padded" style="margin-top:20px"><h2>Grande es tu fidelidad</h2><p class="muted">Artista de referencia · ejemplo ficticio</p><div class="row wrap" style="margin-top:20px">${btn("Abrir en Spotify ↗", "example-spotify", "ExternalLink")}${btn("Abrir en YouTube ↗", "example-youtube", "ExternalLink")}</div><hr class="rule"><p class="note">Un enlace por versión de referencia. Se guarda la URL validada, sin importar audio ni pedir acceso a tu cuenta.</p>${btn("Agregar o editar canción", "example-song-edit", "Plus", "primary")}</section><section class="panel padded" style="margin-top:20px"><h2>Agregar referencia</h2>${extraField("Enlace de Spotify", "https://open.spotify.com/track/…", "url")}${extraField("Enlace de YouTube", "https://youtu.be/…", "url")}<p class="note">La biblioteca real ya existía: ampliamos sus enlaces, no creamos otro catálogo duplicado.</p></section>`,
    ),
  recursos: () =>
    extraPage(
      "Recursos y enlaces",
      "Elegí entre archivo privado de la app o enlace al proveedor.",
      `<div class="guidecols"><section class="panel padded"><h2>Pegar un enlace</h2>${extraField("Título", "Presentación del domingo…")}${extraField("URL HTTPS", "https://drive.google.com/… o https://www.canva.com/…", "url")}<p class="note">Compartí el archivo con el equipo en Drive/Canva. Guardar el enlace no concede permisos.</p><div style="margin-top:20px">${btn("Guardar enlace de ejemplo", "example-resource", "Link", "primary")}</div></section><section class="panel padded"><h2>Subir archivo privado</h2><label class="field">Imagen o PDF · hasta 5 MB<input type="file" accept="image/png,image/jpeg,image/webp,application/pdf"></label><p class="note">PNG/JPEG/WebP/PDF. Storage privado de Crono Unidos; no se sube automáticamente a Google Drive ni Canva.</p>${btn("Ver condiciones de subida", "example-upload", "FileText")}</section></div><section class="panel padded" style="margin-top:20px"><h2>Recursos de ejemplo</h2>${extraRow("Placas de bienvenida", "Google Drive · permiso del proveedor", btn("Abrir Drive ↗", "example-drive", "ExternalLink"))}${extraRow("Diseño de anuncios", "Canva · enlace de visualización", btn("Abrir Canva ↗", "example-canva", "ExternalLink"))}</section>`,
    ),
  nueva: () =>
    extraPage(
      "Crear reunión",
      "Pocos datos al comienzo; el programa se completa después.",
      `<section class="panel padded authwire"><div class="row wrap">${btn("Desde plantilla", "example-template")}${btn("Duplicar existente", "example-duplicate")}</div>${extraField("Título", "Celebración del domingo…")}<div class="field-grid">${extraField("Fecha", "2026-10-25", "date")}${extraField("Inicio", "10:30", "time")}</div>${extraField("Tipo de reunión", "Celebración…")}<p class="note">Zona Argentina. Duplicar permite elegir estructura y contenidos; las confirmaciones siempre vuelven a pendiente.</p><div style="margin-top:20px">${extraButton("Crear borrador de ejemplo", "cronograma", "primary")}</div></section>`,
    ),
  plantillas: () =>
    extraPage(
      "Tipos y plantillas",
      "Estructuras reutilizables, sin cambiar reuniones anteriores por sorpresa.",
      `<section class="panel padded"><h2>Plantillas de reunión</h2>${extraRow("Celebración general", "6 actividades · estructura de ejemplo", extraButton("Crear desde plantilla", "nueva"))}${extraRow("Encuentro de oración", "4 actividades · ejemplo", btn("Ver estructura", "example-template"))}</section><section class="panel padded" style="margin-top:20px"><h2>Tipos de actividad</h2>${extraRow("Alabanza", "Canciones, músicos y recursos", btn("Editar tipo", "example-blocktype"))}${extraRow("Bienvenida", "Responsable y notas", btn("Editar tipo", "example-blocktype"))}<p class="note" style="margin-top:20px">Una nueva versión afecta nuevas instancias. Actualizar reuniones existentes requiere selección explícita.</p></section>`,
    ),
  puestos: () =>
    extraPage(
      "Puestos y reemplazos",
      "Resolver faltantes sin borrar el rechazo anterior.",
      `<div class="notice">Celebración del domingo · ejemplo de gestión autorizada</div><section class="panel padded"><div class="row spread wrap"><h2>Técnica · Audio</h2>${badge("Crítico sin confirmar", "danger", "CircleAlert")}</div>${extraRow("Bruno Molina", "Respuesta anterior conservada en historial", badge("No disponible", "danger"))}${extraField("Reemplazo", "Seleccionar persona autorizada…")}<p class="note">Comprobar solapamientos antes de asignar; si se admite excepción, exigir motivo.</p><div style="margin-top:20px">${btn("Revisar reemplazo", "example-replace", "Users", "primary")}</div><hr class="rule"><h3>Historial</h3><p class="note">Rechazo → propuesta de reemplazo → nueva confirmación pendiente. No trasladar la respuesta de la persona anterior.</p></section><div style="margin-top:20px">${extraButton("Volver a la matriz", "cobertura")}</div>`,
    ),
};
