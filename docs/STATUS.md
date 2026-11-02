# Estado actual — Crono US

El registro fechado y el historial completo anterior están en [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md).

## En curso

### Rediseño · fases 2–5 — rama `feat/redesign-phase-2`

- Arranque: [ULTIMO-ULTIMO-ULTIMO.md](ULTIMO-ULTIMO-ULTIMO.md) actualizado (fase 1 fusionada, CI en verde). Orden: 2.1–2.5, luego 4.1/4.2 ⚠ (borrador), 3.x, 4.3/4.4 y fase 5. Un PR por ítem, test en rojo primero.
- 3.1a Editor, encabezado (rama `feat/redesign-3-1a`): pestañas «Actividades · Puestos · En vivo» (en la página; «Ver sin editar» pasa al «Más acciones»), botón «Publicar» con el estado «Guardado ✓» / «Cambios sin guardar» al lado, datos de la reunión en una sola tarjeta («18/10/2026 · 10:00–11:05 · 65 min · Tocá para cambiar») y «1 persona» / «2 personas». «Guardar borrador» se mantiene (el editor no autoguarda; decisión del dueño). Sin tocar la lógica de guardado ni de versiones. Visto en el editor demo a 1280 y 375 px; las pestañas solo existen en la ruta autenticada (E2E en CI).
- 3.1b Editor, detalle (rama `feat/redesign-3-1b`, sobre 3.1a): la hoja «Detalle de actividad» se reparte en pestañas «Datos · Personas · Canciones · Más» (en escritorio y en la hoja móvil). Datos = nombre, equipo, visibilidad, notas privadas, indicación en vivo; Personas = responsables e invitados; Canciones = canciones y tonos; Más = anuncios, mensaje, recursos, actividades paralelas, partes y opciones avanzadas. Es solo presentación: las cuatro secciones siguen montadas (`hidden`) y comparten el mismo estado, así que cambiar de pestaña no pierde nada y no se tocó el guardado, las versiones ni `persist`. Reemplaza los botones «Ir a …». «Responsables» y «Canciones» arrancan abiertos porque ya son lo único de su pestaña. Al elegir otra actividad se vuelve a «Datos»; un tiempo libre solo tiene «Datos» y no muestra las pestañas. Pruebas: `tests/editor-detail-tabs.test.ts` (4) y `tests/e2e/editor-desktop.spec.ts` adaptado (12 en verde en local). Visto en el editor demo a 1280 px y en la hoja a 390 px. Pendiente: revisión humana (⚠) y probar con la ruta autenticada (E2E en CI). El diff «crudo» es grande por la sangría de los nuevos contenedores; con «Hide whitespace» son unas 80 líneas.

## En main / producción

- PR 1.1, [#53](https://github.com/damianjure/cronounidos/pull/53), PR 1.2, [#55–#58](https://github.com/damianjure/cronounidos/pulls?q=is%3Apr+55+58), y PR 1.3, [#59](https://github.com/damianjure/cronounidos/pull/59), están fusionados en `main`; Vercel reportó el despliegue exitoso (`9ff56ce`). Production tiene `ACCESS_REQUEST_ORG_SLUG=unidos`.
- PR 1.4–1.6, [#62](https://github.com/damianjure/cronounidos/pull/62)–[#64](https://github.com/damianjure/cronounidos/pull/64), y la reparación de la suite E2E autenticada, [#65](https://github.com/damianjure/cronounidos/pull/65), están fusionados (`2fc1464`). El check requerido `authenticated-local` pasa en `main`. Ver [fase 1 completa](STATUS-HISTORIAL.md).

## Pendiente

- Continuar con las fases 2–5 del [plan por pantalla](redisenio-2026-10/HANDOFF.md#6-el-plan-pr-por-pr): menú por rol, pantallas diarias, editor/administración, vivo y pantallas restantes; el detalle histórico está en [Rediseño: qué falta después de PR 1.2](STATUS-HISTORIAL.md#rediseño-qué-falta-después-de-pr-12).
- Mantener abiertos los gates que el historial marca como no verificados: **PWA en dispositivo físico**, piloto, smoke autenticado, Google y recorridos/validación cloud o release; la suite de subruta sigue sin verificarse. Ver [Gates antes de Production](STATUS-HISTORIAL.md#gates-antes-de-production), [Rediseño: qué falta después de PR 1.2](STATUS-HISTORIAL.md#rediseño-qué-falta-después-de-pr-12) y [Producción](STATUS-HISTORIAL.md#release-en-producción--29102026-2330-argentina).
- Revisar el contraste de los estados «Ahora»/«Sigue», `.live-note`, `.live-file` y aviso previo; auditar la paleta azul PDF antes de migrar `tokens.css`. Ver [Contraste de color](STATUS-HISTORIAL.md#contraste-de-color--30102026--pr-44).
- La extracción de `meeting-editor.tsx` está programada dentro de los PR de rediseño 3.1a/3.1b y la de `live-console.tsx` dentro de 4.x; no son un trabajo independiente de esta rama.

## Reglas de mantenimiento

- Cada PR agrega su entrada a «En curso» y, al fusionarse, la mueve al inicio de [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md).
- Mantener este archivo como documento vivo de una página; conservar en el historial el detalle fechado y sus anchors.
- Si un dato no está claro, enlazar la sección histórica en vez de resumirlo o marcarlo como hecho.
