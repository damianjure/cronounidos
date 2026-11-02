# Estado actual — Crono US

El registro fechado y el historial completo anterior están en [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md).

## En curso

### Rediseño · fases 2–5 — rama `feat/redesign-phase-2`

- Arranque: [ULTIMO-ULTIMO-ULTIMO.md](ULTIMO-ULTIMO-ULTIMO.md) actualizado (fase 1 fusionada, CI en verde). Orden: 2.1–2.5, luego 4.1/4.2 ⚠ (borrador), 3.x, 4.3/4.4 y fase 5. Un PR por ítem, test en rojo primero.
- 3.1a Editor, encabezado (rama `feat/redesign-3-1a`): pestañas «Actividades · Puestos · En vivo» (en la página; «Ver sin editar» pasa al «Más acciones»), botón «Publicar» con el estado «Guardado ✓» / «Cambios sin guardar» al lado, datos de la reunión en una sola tarjeta («18/10/2026 · 10:00–11:05 · 65 min · Tocá para cambiar») y «1 persona» / «2 personas». «Guardar borrador» se mantiene (el editor no autoguarda; decisión del dueño). Sin tocar la lógica de guardado ni de versiones. Visto en el editor demo a 1280 y 375 px; las pestañas solo existen en la ruta autenticada (E2E en CI).
- 3.2 Puestos y Participantes (rama `feat/redesign-3-2`, apilada sobre 3.1a): pestañas de la reunión («Puestos» activa), barra de cobertura arriba («1 de 3 puestos requeridos confirmados» + estado en palabras; la regla crítico/requerido/opcional es la de `matrixSummary`), un puesto por tarjeta con «Reemplazar»/«Asignar» a la vista, y «Participantes»/«Confirmaciones» en el «⋯». Participantes: una tarjeta por persona o grupo con su respuesta en una pastilla y «Quitar» en el «⋯». El componente `OverflowMenu` y su CSS vienen de #70 y desaparecen del diff cuando se fusione. Sin cambios de datos ni de permisos. La cobertura de la barra cuenta solo puestos (los participantes tienen su RPC aparte). Visto solo por tests unitarios: las dos páginas necesitan sesión (E2E en CI).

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
