# Estado actual — Crono US

El registro fechado y el historial completo anterior están en [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md).

## En curso

### Rediseño · fases 2–5 — rama `feat/redesign-phase-2`

- Arranque: [ULTIMO-ULTIMO-ULTIMO.md](ULTIMO-ULTIMO-ULTIMO.md) actualizado (fase 1 fusionada, CI en verde). Orden: 2.1–2.5, luego 4.1/4.2 ⚠ (borrador), 3.x, 4.3/4.4 y fase 5. Un PR por ítem, test en rojo primero.
- 3.1a Editor, encabezado (rama `feat/redesign-3-1a`): pestañas «Actividades · Puestos · En vivo» (en la página; «Ver sin editar» pasa al «Más acciones»), botón «Publicar» con el estado «Guardado ✓» / «Cambios sin guardar» al lado, datos de la reunión en una sola tarjeta («18/10/2026 · 10:00–11:05 · 65 min · Tocá para cambiar») y «1 persona» / «2 personas». «Guardar borrador» se mantiene (el editor no autoguarda; decisión del dueño). Sin tocar la lógica de guardado ni de versiones. Visto en el editor demo a 1280 y 375 px; las pestañas solo existen en la ruta autenticada (E2E en CI).
- 2.3 Cronograma (rama `feat/redesign-2-3`): «+ Nueva reunión» primero, «Tipos y plantillas» y «Contenidos» en el «⋯» de la barra, fila con fecha, pastilla de estado y «Abrir editor», y «Cancelar reunión» (más «Ver cronograma» y «Modo en vivo») en el «⋯» de la fila; quien no edita no ve la bajada «Prepará cada encuentro…». Sin «0 de 6 áreas» por fila: `meeting_list` no trae ese dato. Menú sin cierre al hacer clic afuera (es un `<details>`). El flujo de cancelar abre el menú desde el E2E autenticado, que solo corre en CI.
- 2.5 Confirmaciones (rama `feat/redesign-2-5`, apilada sobre 2.3): pestañas por reunión («25 oct · General»), resumen «N de M confirmados — K pendientes», filtro «Pendientes» (por defecto) / «Todos» que se conserva al responder, y una tarjeta por persona con rol, cantidad de actividades, estado, «Confirmar» y «No puedo» (con motivo) sobre todas sus asignaciones; «Volver a pendiente» en el «⋯». Las acciones por actividad e historial siguen en cada fila. Desvío del handoff: no hay «Confirmar todos» ni «No puedo en ninguno» aparte, porque los botones de la persona ya hacen eso. Los E2E autenticados solo corren en CI.
- Sin PRs de fase 2 abiertos todavía.
- **PR 2.2 · Inicio del admin:** saludo «Hola, <nombre>» (primer nombre; sin saludo si la cuenta aún no tiene nombre), tarjeta principal con pastilla «Borrador · sin publicar», fecha, «Áreas listas N de M», barra de progreso y «Completar áreas pendientes» (abre `/mi-area` en la primera área pendiente de esa reunión); «Falta resolver» reemplaza a «Para hacer», con una acción por línea; «Áreas» como chips «Nombre · hechas/necesarias» (sin «Sin tareas necesarias»); «Siguientes» lista las reuniones posteriores a la principal; el Responsable ve el acceso «Mi área». **Decisión pendiente del dueño:** el handoff dice «6 áreas sin responsable confirmado»; `area_overview` no informa quién es responsable, así que la línea dice «N áreas pendientes» (el estado real que sí se conoce). RED observado (8 fallas de página + módulo nuevo); `lint`, `typecheck`, 1273 pruebas y `build` pasan. Los E2E autenticados no se corrieron localmente (sin backend). **No verificado visualmente** ni en 375 px.
- **PR 2.4 · Ingreso:** título «Entrá a tu equipo» (el botón sigue siendo «Ingresar»), «Continuar con Google» arriba y el separador «o con tu correo», campos «Correo» y «Contraseña» sin asteriscos ni leyenda (siguen `required`), nota «¿Primera vez?…» y enlaces «Olvidé mi contraseña», «Crear cuenta» y «Ver agenda pública». Registro y recuperación no cambian. El nombre accesible del correo sigue siendo «Correo electrónico» (contiene el texto visible), así que los helpers E2E de login no cambian. RED observado (5 fallas) y verde; `lint`, `typecheck`, 1254 pruebas, `build` y los E2E sin backend afectados pasan. **No verificado visualmente** ni en 375 px.
- **PR 2.1 · Agenda pública:** la portada muestra la tarjeta «Próxima reunión» (día, hora, «Duración 2 h», «Ver horario completo») y la lista «Después»; el detalle por bloque queda en `/reuniones/[id]`. Quien tiene sesión (aprobada o pendiente) no ve «Ingresar»; sin reuniones, «Sin reuniones por ahora». Una reunión ya terminada deja de ser «próxima». RED observado (7 fallas) y verde; `npm run lint`, `typecheck`, 1263 pruebas y `build` pasan. **No verificado visualmente** (sin backend local levantado) ni en 375 px.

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
