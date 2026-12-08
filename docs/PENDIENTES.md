# Pendientes — Crono US

Revisado contra el código de `main` el 05/12/2026 (commit `c1bb284`); ese día se verificaron en el código los 35 ítems de «Probablemente pendiente». Quedan solo los ítems que faltan, están a medias, esperan decisión o requieren comprobación manual. Lo ya hecho se quitó. El texto completo y el historial anterior están en [PENDIENTES-HISTORIAL.md](PENDIENTES-HISTORIAL.md); cada entrada cita su línea original (`h:N`).

**Resumen:** 333 abiertos (recuento del 05/12/2026 sobre este archivo). Las 43 decisiones del propietario se respondieron el 29/11/2026 (ver `docs/DECISIONS.md`); lo que generaron quedó en «Falta construir».

**Hecho el 29/11/2026:** clave estable de «Letras» (`role_code`, migración `20261217110000_roles_code_letras.sql`), aplicada a producción el mismo día y revisada con `review-risk` (aprobada). Producción no tenía ninguna función «Letras» ni código cargado, así que el relleno no marcó nada: al crear «Letras» en Multimedia hay que ponerle `role_code = 'letras'` a mano (no hay pantalla para eso).

**Estado de producción (29/11/2026):** `supabase migration list --remote` muestra todas las migraciones locales aplicadas (hasta `20261220090000`); por eso se retiraron los ítems «Aplicar migración…». Lo que sigue pendiente de esas migraciones es su **revisión nativa de permisos** y verlas **en pantalla real**.

**Hecho el 29/11/2026 (noche):** ítems 14, 33, 8 y 39 de la tanda de decisiones, y R3-002/R3-003 de «Mi servicio» (PR #278 y #279, fusionados). Recap de equipo: «No se pudo cargar el resumen del equipo» si falla la lectura. Agenda pública: «Agendar» siempre y «Cómo llegar» con la dirección que se carga en Administración → Iglesia (migración `20261219090000_church_address.sql`, aplicada a producción). Ficha de la canción: «Agregar a [próxima reunión]» y «Elegir otra reunión…». Pestaña Material cuenta los bloques que solo tienen enlaces. Corrido el e2e completo con sesión en local: 175 OK, 0 fallos. Falta verlos en pantalla real (celular) y la revisión nativa independiente de la migración de dirección.

**Camino elegido para turnos (29/11/2026):** no se hace «turnos de equipo». Se extiende lo existente: calendario con nombres desde `team_offered_days` (hecho) y, en Puestos, el selector de «Persona del equipo» marca «· ofreció este día» a quienes ofrecieron (hecho, #283; sin botón aparte, decidido el 30/11/2026). Respaldo de la rama vieja: `~/Documents/ChatGPT/respaldos/team-shift-plan-2026-11-29.bundle`.

## Revisión del escritorio (07/12/2026)

Medido con build de producción local a 1280/1920 px, 5 roles, 21 pantallas. **Hecho y fusionado (PR #320):** el menú lateral llega armado desde el servidor (antes aparecía después de cargar y corría la página 248 px: CLS 0,13–0,18 → 0; Calendario quedó en 0 con el punto 2 del rediseño) y los «+» de cada día del Calendario ya no precargan «Nueva reunión» (~30 pedidos menos por visita). Costo: el primer byte espera las consultas del menú (~15 → ~50 ms en local).

- [ ] Cada precarga pasa por `src/proxy.ts`, que llama a `auth.getUser()` (red a Supabase Auth). Evaluar `auth.getClaims()` de `@supabase/ssr` (necesita claves de firma asimétricas en el proyecto). Toca autenticación: revisión aparte.
- [ ] ~300 KB comprimidos de JS por página; Supabase (53 KB) y zod (27 KB) entran en todas. Zod se usa en muchos componentes del navegador, así que sacarlo no es un cambio chico.

## Rediseño de escritorio — EN PAUSA (07/12/2026)

**Para retomar:** cuando el propietario diga «seguí con el rediseño de desktop», arrancar por el 7 sin volver a preguntar: todo está aprobado. Wireframes: `docs/informes/wireframes-escritorio/index.html`. Reglas: `DESIGN.md` › «Escritorio — 07/12/2026». Solo escritorio (≥1024 px con puntero fino); en el celular nada cambia. Medir a 1280 px y 360 px, claro y oscuro, con salto de diseño en 0.

- [x] 1. Personas: la letra ya no corre las filas.
- [x] 2. Calendario: hora en su línea, nombre visible, «2 reuniones» sin cortar y sin salto al cargar.
- [x] 3. Personas en filas compactas: contacto en una línea gris a la derecha (60 px por fila).
- [x] 4. Calendario: sin el selector «Día seleccionado»; el día se elige en la grilla.
- [x] 5. Puestos: ruta «Calendario › Puestos», flechas al borde, tabla desplazable dentro de su caja con sus etiquetas fijas.
  - [ ] En el celular las flechas de «Para atender» también quedan desparejas (fuera de lo aprobado para escritorio; visto el 08/12/2026).
- [x] 6. Editor de reunión: estado una sola vez («Publicada · todo guardado»), botones de agregar que bajan de línea, textos «Clic para cambiar» y «Arrastrá para ordenar, o usá las flechas».
  - [ ] El editor se arma como celular y después pasa a escritorio: salto de diseño de 0,08 a 1280 px (venía de antes con 0,025; visto el 08/12/2026).
  - [ ] «Agregar actividad» aparece dos veces en el panel de escritorio (visto el 08/12/2026, sin decidir).
- [ ] 7. Cronograma como tabla compacta (fecha, reunión, estado, confirmados, ⋯) con la Table de shadcn.
- [ ] 8. Recursos: búsqueda, Filtros y Agregar en una barra; canciones en tabla; formularios de edición armados recién al abrir (hoy 4.001 elementos).
- [ ] 9. Inicio en dos columnas: Ahora y Para vos a la izquierda, Después a la derecha.

Revisión de Personas y Calendario con Impeccable y Make Interfaces Feel Better (08/12/2026): hallazgos y defectos anteriores, arreglados el mismo día.

- [x] ~~Calendario: nombres y «Sin puestos» cortados, día con dos reuniones sin nombres, panel que se perdía al desplazar, leyenda arriba y moviéndose al cargar, tarjeta del panel sin aire.~~
- [x] ~~Personas: filas vacías sin «Sin correo ni teléfono», fila clicable a medias y sin respuesta al mouse, flecha en el medio, filtros cortados.~~
- [ ] Calendario: el mes completo todavía no entra a 1280×800 (grilla de 354 a 989 px).

## Análisis después de publicar (07/12/2026)

Origen: `docs/auditoria-pantallas/18-analisis-post-publicacion.md`.

- [x] ~~«Ver agenda pública publicada» en reunión terminada o cancelada lleva a «no encontrada».~~ Arreglado el 07/12/2026.
- [x] ~~Recursos › Materiales muestra «Repertorio» a quien no tiene acceso.~~ Arreglado el 07/12/2026.
- [x] ~~Acortar Recursos › Catálogo de contenidos (24 largos) y Contenido por equipo (8 largos, párrafo repetido por momento).~~ Publicado el 07/12/2026 (PR #319).
- [x] Mejoras visuales aprobadas (15 de 16, en 9 etapas): ver [PLAN-MEJORAS-VISUALES.md](PLAN-MEJORAS-VISUALES.md). Van antes de la revisión final en el celular. E1–E4 hechas el 07/12/2026 y E5–E9 el 08/12/2026: plan terminado. Origen: pedido del propietario, 07/12/2026.
- [x] Fallas previas de la auditoría de diseño a 360 px (medición de E1/E2, 07/12/2026): Personas de la reunión: el selector de 30 personas pasó al buscador `PillPicker` el 07/12/2026. Los títulos «Estado por equipo», «Puestos por equipo» y «Respuestas» pasaron a 20 px el 07/12/2026. Resueltas el 07/12/2026: «Todavía no hay participantes» y «Sin cuenta vinculada» con EmptyState, y el enlace de consultas de Mi servicio dentro de un párrafo. El título de la tarjeta de Inicio y «1 pedido» se resolvieron en E3. Origen: `scripts/auditar-diseno.mjs`, 07/12/2026.
- [x] Mejoras visuales E5–E8: lo que quedó, anterior a esos cambios (auditoría del 08/12/2026):
  - ~~En vivo: el h1 mide 16 px~~: queda así como excepción, por decisión del propietario del 08/12/2026 (ver DESIGN.md, «En vivo siempre oscuro»).
  - ~~En vivo: el peso de «Planificado vs. real» no está en regla~~: pasó a 20/800 el 08/12/2026.
  - ~~Personas: `acento-familias` en el resumen~~: la auditoría pasó a contar el amarillo y el rojo como una sola familia (urgencia), el 08/12/2026.
  - ~~Avisos: «Confirmar» se repite como botón primario en cada tarjeta, y hay enlaces subrayados fuera de un párrafo~~: desde el 08/12/2026 solo el pedido de la reunión más cercana va primero con «Confirmar» primario, y los enlaces de la tarjeta son botones de texto en una fila.
  - ~~imus: el h1 de «No tenés acceso» mide 20 px~~: pasó al tamaño de un h1 de pantalla (28, 36 desde 768 px) el 08/12/2026; la tarjeta 404 sigue en 20.
  - ~~Inicio: el espacio entre el encabezado y la agenda es de 24 px en vez de 16~~: era el esqueleto de carga (56 px); desde el 08/12/2026 copia el aire real, 16 bajo el título y 32 entre grupos.
  - ~~Inicio: las flechas de la lista «Después» no están alineadas~~: en «Primeros pasos» iban detrás del texto; desde el 08/12/2026 van al borde derecho, alineadas con la flecha del pliegue.
  - ~~Respuestas no se agrupa por día~~: desde el 08/12/2026 se corta por el día de la reunión («Hoy», «Ayer», la fecha), sin cambiar el orden.
  - ~~Agenda pública: el nombre de la iglesia, el título y la serie necesitan cambiar la consulta anónima (RPC)~~: nueva lectura `public_meeting_header`, solo de reuniones publicadas, 08/12/2026.
  - ~~La semilla tiene muchas reuniones «Domingo 10 de marzo»~~: venían de las pruebas de carga (`scripts/load`); desde el 08/12/2026 cada reunión toma el domingo siguiente. Las que ya están en la base local se van al rehacerla.
  Origen: medición de E5–E8, 08/12/2026.
- [x] ~~Respuestas: «Confirmar» sale primario en cada tarjeta de reunión (3 en la prueba de imus), igual que el problema viejo 4 de Avisos. La auditoría lo marca `boton-primario-unico`.~~ Resuelto el 08/12/2026: solo la primera reunión pendiente lo tiene primario. Origen: auditoría del 08/12/2026, después de agrupar por día.
- [ ] Marca propia (logo, nombre único «Crono Unidos», ícono): la hace el propietario más adelante. Origen: opción 9 del lienzo de mejoras visuales, 07/12/2026.
- [ ] Revisión final en el celular con todos los roles: ver [PLAN-REVISION-FINAL.md](PLAN-REVISION-FINAL.md), aprobado; se corre cuando el propietario diga «hacer prueba con celular». Origen: pedido del propietario, 07/12/2026.
- [ ] Contenido de un equipo con muchos momentos sigue largo: 40 momentos miden 4,2 pantallas cerrados (reunión de prueba del límite). Origen: prueba del 07/12/2026.
- [x] ~~Recursos › Canciones: el buscador no pasa el chequeo `campo-sin-caja`~~: la caja está en la barra que envuelve el campo; desde el 08/12/2026 la auditoría la cuenta.
- [ ] Programa (`/cronograma/[id]/ver`): «Hay cambios sin publicar.» sale también en una reunión finalizada, donde nadie puede editar. Es un aviso sin acción posible. Origen: Revisión de flujo de la opción 3, 07/12/2026.
- [ ] «Ver» y «Equipos» de una reunión abiertos desde Canciones y Mi servicio no llevan `?volver=`, así que «‹» vuelve a Cronograma (hallazgos 1.1 a 1.7 de `docs/auditoria-pantallas/07-reunion.md`). Origen: Revisión de flujo de la opción 3, 07/12/2026.
- [ ] Programa: un integrante no ve los responsables de las actividades de otros (la base no se los muestra), así que su vista «General» tampoco los muestra. Decidir si es lo buscado. Origen: medición de la opción 3, 07/12/2026.
- [ ] Programa: símbolo de atención por actividad. Para «tu actividad sin confirmar» hace falta que `get_agenda_relevance` devuelva el estado de la asignación. Para «cambió desde la última vez» hace falta una tabla de visitas, o leer los avisos `schedule_changed`. Las dos cosas necesitan migración. Origen: pedido del propietario, 07/12/2026.
- [x] ~~«Tus tareas» del programa: «Terminar» y «Soltar» marcan `boton-primario-fila`~~: desde el 08/12/2026 solo la primera tarea con acción tiene el botón lleno.
- [ ] Borrar código sin uso (`respondLiveReplacement` duplicado, `positions-coverage.tsx`, `positionRows`, `TeamReadyStrip`, `linkPerson`).
- [x] ~~25 fallas de diseño en 15 pantallas.~~ Auditoría repetida el 08/12/2026 (43 rutas, Admin, pliegues abiertos): quedaban 7 reales y se arreglaron. Lo que sigue marcando son excepciones aprobadas (vivo 16 px, tarjetas 404 en 20 px) o rutas que no existen.
- [ ] Cerrar el PR #316 si #317 lo reemplaza.

## Después de la revisión de Cierre (07/12/2026)

- [ ] Al terminar el vivo en `/en-vivo/[id]` no hay un enlace directo a Cierre (hoy: Reunión › En vivo › «Ver cierre») _(no estaba en lo aprobado)_
- [ ] Ver Cierre en el celular real

## Revisión a ojo de las subrutas de la reunión (11)

Origen: auditoría de pantallas, 03/12/2026 ([informe](auditoria-pantallas/05-informe-final.md)). Revisar una por una con el propietario y ver si hay que cambiar algo; el alcance aprobado está en `DESIGN.md › Alcance y excepciones del Estándar`. Todas cuelgan de `/cronograma/[id]`.

- [ ] `/ver` — Ver el programa
- [ ] `/personas` — Personas (ya tiene diseño propio, fue el modelo)
- [x] `/puestos` — Puestos (retirada el 06/12/2026: redirige a Personas)
- [ ] `/participantes` — Participantes
- [x] `/participacion` — Participación (retirada: redirige a Cierre)
- [ ] `/resumen` — Resumen (visto: «Crítico», «Requerido» y «Pendiente» en verde; pastillas de 30 px)
- [x] `/cierre` — Cierre (revisada y rehecha el 07/12/2026)
- [ ] `/en-vivo` — Momento «En vivo» de la reunión (no es la consola `/en-vivo/[id]`)
- [ ] `/observacion` — Observación
- [ ] `/compartir` — Compartir (visto: «Volver» pegado al título)
- [x] ~~`/equipos/[teamId]` — Contenido por equipo (visto: explicación larga a la vista)~~ 07/12/2026.

## La reunión y Puestos: cambios aprobados, construidos (04/12/2026)

Origen: [la reunión](auditoria-pantallas/07-reunion.md) y [Puestos](auditoria-pantallas/08-puestos.md), probadas en la app. El propietario aprobó punto por punto; al construir, registrar en `DESIGN.md`.

- [x] ~~«Para atender» abre la reunión en la pestaña Personas (hoy al Responsable le sale «No encontramos esta reunión»).~~
- [x] ~~«‹ origen» (Inicio, Calendario, Puestos, Notificaciones, si no Cronograma) en Programa, Personas, editor y Cierre; se mantiene al cambiar de pestaña. En vivo no lo lleva.~~
- [x] ~~Cambiar de pestaña no suma historial: el gesto de Android y «‹» vuelven de una vez al origen. Con una hoja abierta, el primer gesto la cierra. Probar en el Samsung.~~
- [x] ~~Tareas de la reunión siempre a la vista, en un pliegue «Tus tareas»: abierto si hay pendientes, «todo hecho» cerrado, oculto si no hay. Sin cambiar quién ve qué.~~
- [x] ~~Puestos abre siempre en la próxima reunión; completa: reborde verde «✓ Completo»; sin puestos: «Sin puestos» en gris. Recuerda la elegida; el nombre sale una vez.~~
- [x] ~~«Compartir» pasa al «⋮», junto a PDF y WhatsApp.~~
- [x] ~~Sin pestañas «En vivo» ni «Cierre» en una reunión cancelada.~~
- [x] ~~Textos: «13/12 · Publicada»; «Borrador»; «Editar»; se borran el título «Cronograma», el aviso de «Filtro activo» y «Se actualiza al elegir otra reunión.»; «Cómo funciona» en ambas; título «Calendario»; «Abrir reunión»; «Los opcionales no cuentan. Con un crítico pendiente no hay verde.»~~
- [x] ~~Reglas ya aprobadas: aire 16/8, etiqueta «Mi equipo» de 24 px, filtros en una línea, estados vacíos estándar.~~
- [x] ~~«Para atender» muestra 5; el resto en «Ver las N» (decidido y construido el 04/12/2026).~~
- [ ] Sin probar: gesto de Android en el Samsung, «Me encargo» y «Terminar», PDF y WhatsApp, En vivo y Cierre, asignar desde Puestos, «Ver las N» con más de 5.
- [x] ~~«Compartir programa» dentro de «⋮» en toda la reunión; en el editor, en el «⋮» de la barra de abajo (04/12/2026).~~
- [ ] El editor muestra en desarrollo un aviso de hidratación (`DndDescribedBy`, arrastrar actividades), visto el 04/12/2026.
- [ ] Después de guardar en Personas, el gesto de volver puede mostrar primero la pantalla anterior al guardado.
- [x] ~~«Contenido por equipo» con los equipos vacíos plegados y «Sin puestos» en una sola fila (04/12/2026).~~
- [ ] Asignar desde Calendario › Personas lleva a otra pantalla, sin vuelta al mes.
- [ ] Sin puestos requeridos, el resumen del mes puede decir a la vez «Sin puestos requeridos» y «Todo confirmado».
- [ ] Un mes sin reuniones no ofrece ninguna acción.
- [ ] Textos sin decidir: «Usá la cobertura por equipo» (nombra una vista que no existe) y «Ver actividades» → «Ver».
- [ ] La misma cosa se llama «Cronograma», «Programa» y «Vista del cronograma».
- [ ] Una reunión con puestos solo opcionales dice «Sin puestos» y debajo los lista.

## Inicio y Avisos: lo que quedó de la revisión (04/12/2026)

Origen: `docs/auditoria-pantallas/06-inicio-avisos.md`; los seis fallos ya están arreglados.

- Boceto y tabla de textos sin aprobar; repetidos y nombres (§2) sin tocar.
- ~~Estándar (§3): enlaces subrayados, huecos de 0 px en Avisos y 24 px en Pendientes, caja del feedback, fila de 32 px, contador cortado.~~ (04/12/2026)
- Inicio: «Próximas reuniones» sin ninguna igual se muestra y abre «No hay más reuniones próximas» (el informe proponía ocultarlo); a decidir.
- Calendario: probar la suscripción con Google real y en iPhone; sumar el botón de Apple a «Ver en el calendario del teléfono»; la ruta de descarga `api/calendario/mis-asignaciones` quedó sin uso (¿se borra?). (04/12/2026)
- Título de la tarjeta destacada: mide 20 px (nivel de tarjeta) y §3 pedía 28; sin cambiar, a decidir.
- ~~Quienes lideran siguen leyendo «Motivo: Sin motivo».~~ (04/12/2026: «Motivo» aparece solo si hay uno escrito)
- ~~«Completar equipos pendientes» sigue abriendo el primer equipo pendiente.~~ (04/12/2026: con varios abre la lista)
- ~~«Pedidos» sigue contando y listando en «Me piden» el pedido que uno mismo mandó.~~ (04/12/2026: solo aparece si no hay nadie más en ese equipo; migración 20261226100000 sin aplicar en producción)
- Sin probar: lo listado en §7 y un integrante sin ningún cargo.

- [x] ~~Propuesta de Responsable: éxito falso cuando quien propuso ya no puede nombrar (origen: segunda pasada, §8.1).~~ (04/12/2026)
- [x] ~~Avisos no muestra invitaciones ni propuestas pendientes que Inicio sí pide (§8.2).~~ (04/12/2026)
- [x] ~~Errores de lectura: «Estás al día» junto al error en Confirmar; tareas y feedback se omiten en Inicio; Feedback tira la página (§8.3 y 8.4).~~ (04/12/2026)
- [x] ~~En vivo: quien no edita llega a la preparación desde Inicio (§8.5).~~ (04/12/2026)
- [x] ~~Mi área: mensaje «Cierre actualizado» al marcar una tarea y dos «Atrás» para volver (§8.6 y 8.7).~~ (04/12/2026)
- [x] ~~Con un pedido sin responder, Inicio lo pide y Avisos no lo muestra.~~ (04/12/2026: Avisos › Confirmar lo lista y se contesta en Pedidos)
- [x] ~~A confirmar: borrador visible para un integrante sin cargo (queda visible) y modal para aceptar invitaciones (sí, modal).~~ (decidido 04/12/2026)

## Falta construir o corregir (58)

### 3. Lo que el acta pide y hoy falta o está a medias

- [ ] **E17, carreras reales** — tests/concurrency solo cubre vivo/tarea/canje/oferta _(h:122)_
- [ ] **Tarea «en revisión» (persona que salió del equipo)** — **Hecho el 30/11/2026 (#293): «Reasignar» y «Quitar de la tarea» en Mi equipo; migración `20261220100000` aplicada a producción.** Corregido el 30/11/2026: el directorio del Integrante ya no cuenta esas tareas (migración `20261220110000`) _(h:136)_
- [ ] **Advertir al publicar** — **Hacer después (29/11/2026).** describepublish sin campo; solo Reintentar carga _(h:139)_

### 4. Verificación que falta

- [ ] **Blindar las funciones RPC (hallazgo de `rls-reviewer`, E14)** — Ningún test cross-org de SECURITY DEFINER. Decisión 30/11: se hace **antes de sumar una segunda iglesia**; con una sola no protege a nadie _(h:168)_

### 5. Documentos que hay que poner al día

- [ ] **`DECISIONS.md`** — Sin entrada en DECISIONS.md _(h:185)_
- [ ] **`STATUS.md`** — Sigue Pendiente para después (STATUS.md:651) _(h:188)_

### 7. Cómo construirlo

- [ ] **Confirmar las 19 rutas «a confirmar»** — Plan mantiene marcas a confirmar _(h:235)_

### Pendientes de la pasada en Android (14/11/2026)

- [x] ~~**Etapa 6.2: completar la descripción del rol**~~ — Hecho el 30/11/2026: «Colabora» pasa a «Integrante» (decisión del propietario). La app ya lo decía; se limpiaron DESIGN.md, tests y e2e y un test vigila que no vuelva. _(h:432)_

### Pasada en el celular, versión eficiente (18/11/2026)

- [ ] **Reestructurar la página de entrada** — Sin evidencia de cambio en / ni /ingresar _(h:563)_
- [ ] **Mejorar la carga de páginas y el pedido de datos** — Sin evidencia; falta medir TTFB y LCP _(h:564)_

### Auditoría de sensación nativa (18/11/2026)

- [ ] **H3. Falta `viewportFit: "cover"`, mientras `env(safe-area-inset-*)` se usa en 10+ sitios** — Sin viewportFit en src/app/layout.tsx **Nota 29/11:** no conviene sin un iPhone real (hay que ajustar el área segura de arriba). _(h:574)_
- [x] ~~**H4. Sin estado «apretado» y destello gris por defecto**~~ — Hecho el 30/11/2026 (#297). _(h:575)_
- [x] ~~**H5. `ConfirmForm` sale deshabilitado desde el servidor hasta hidratar, sin explicar**~~ — Hecho el 30/11/2026 (#297). _(h:576)_
- [ ] **H6. Objetivos táctiles: quedan separaciones de 4 px y enlaces de texto chicos** — Separaciones y enlaces chicos sin cambios verificados _(h:577)_
- [ ] **Los toasts quedan debajo de cualquier `<dialog>` abierto con `showModal()`** — Hecho para los 2 avisos del panel de detalle (salen dentro del panel si hay un diálogo abierto); sin verlo en navegador. Los demás avisos ya escriben dentro del diálogo _(h:583)_
- [ ] **Formularios sin aviso de cambios sin guardar** — Solo meeting-editor y person-create-panel avisan _(h:584)_
- [ ] **18 carpetas de `(interno)` sin `loading.tsx` propio** — Solo 3 loading.tsx en (interno) _(h:586)_ **Avance 30/11/2026:** 12 pantallas con esqueleto propio (#297); recuento del 05/12/2026: 14 `loading.tsx` en `(interno)`; `cronograma/[id]` queda sin él a propósito (lo prohíbe `editor-skeleton.test.ts`).
- [x] ~~**Teclado: `enterKeyHint` y `autoCapitalize`**~~ — Hecho el 30/11/2026 (#297). _(h:588)_
- [ ] **Limpieza sin UX** — ui/calendar.tsx sin importadores **Nota 29/11:** borrarlo implica sacar `tests/ui-bootstrap.test.ts` y la dependencia `react-day-picker` (package.json y lockfile). _(h:590)_
- [ ] **Tercera pasada de lectura del informe (§9)** — Lectura pendiente sin entregable _(h:591)_

### Preparación de la pasada sin celular (18/11/2026)

- [ ] **Revertir `supabase/config.toml` al terminar la pasada** — config.toml:158,196,205,208 con comentarios PASADA **Nota 29/11:** la suite E2E local depende de esos límites altos; decidir si quedan fijos para tests antes de revertir. _(h:597)_
- [ ] **Contraste (axe, grave): 20 hallazgos `color-contrast`** — Hecho: botones deshabilitados y ocupados sin `opacity` (eran 3,1:1 y 3,6:1); todos los pares de tokens miden 4,5:1 o más. Falta repetir axe en el celular para ver si queda algo _(h:599)_
- [ ] **Dos pasos del fixture siguen «omitidos»** — Sin revisión del fixture _(h:600)_

### Pasada F1 (18/11/2026)

- [ ] **Cuenta pendiente atrapada (media)** — Hecho: `/completar-perfil` ofrece «Cambiar la clave» a quien no está aprobado (misma acción que Mi cuenta). Falta verlo en el celular _(h:610)_
- [ ] **Detalles de formularios de clave (baja)** — Sin evidencia de cambio _(h:612)_

### Arreglos antes de seguir con el teléfono (18/11/2026)

- [x] ~~**3 formularios más sin estado pendiente**~~ — Hecho el 30/11/2026 (#297). _(h:634)_
- [ ] **`viewport-fit=cover` (H3)** — Sin viewportFit; requiere iPhone **Nota 29/11:** no conviene sin un iPhone real. _(h:637)_
- [ ] **`accessContext.membership` no filtra por organización (baja, aviso de la revisión)** — Sin acotar a ACCESS_REQUEST_ORG_SLUG _(h:640)_

### Pasada F3+F4 (19/11/2026)

- [x] ~~**Tema claro antes de hidratar en modo oscuro del sistema (info; F4-08)**~~ — Hecho el 30/11/2026 (#297). _(h:650)_

### Pasada F5+F6 (19/11/2026)

- [ ] **Sin red al enviar un formulario (media; F6-08)** — Sin mensaje de sin conexión en editor _(h:663)_
- [ ] **Fixture: participante con cuenta en «Reunión cerrada hace 10 min»** — Sin cambio en fixture _(h:671)_

### Pasada F7 (19/11/2026)

- [ ] **Agenda pública `/` sin red sin aviso de copia (info; F7-19)** — Sin aviso de copia en agenda pública sin red _(h:681)_

### Pasada F8 y F9 (19/11/2026)

- [ ] **Objetivos táctiles chicos (media; F9-11, S29/S32)** — En el código los 4 casos ya miden 44 px (el 21–25 px era el dibujo); medir con el inspector en el celular. `--touch-min` descartado: 178 repeticiones sin cambio visible _(h:692)_

### Hallazgos menores de la revisión de la ola 2 (19/11/2026, sin verificar en dispositivo)

- [x] **Latido viejo pisa uno nuevo** — Hecho: cada latido lleva un número y solo el último puede cambiar el estado; dos pruebas nuevas en `tests/connectivity.test.ts` (la del pisado falló antes del arreglo) _(h:767)_
- [ ] **Entrada de historial huérfana si el vivo se desmonta con la vista escenario abierta, y `popstate` que tarda má** — use-back-dismiss.ts retire() conserva timeout 500 ms _(h:769)_

### Hallazgos de la segunda pasada corta F10 (20/11/2026, build 165eb3c, Brave Android)

- [ ] **Cerrar «Agregar actividad» con la «X» usa un `confirm` nativo del navegador** — meeting-editor.tsx:248 _(h:776)_

### Verificación contra el código (20/11/2026)

- [ ] **Datos y permisos** — ownMembership sin org (baja: hay una sola iglesia). Hecho: my-teams ya filtra `teams.active`; `set_primary_function` exige persona activa (migración 20261221090000, falta aplicar a producción) _(h:788)_
- [ ] **Canciones y Confirmaciones** — «Sacar de archivadas» ya está en la lista de notas (carpeta Archivadas, vuelve a la misma carpeta); el historial de Puestos ahora dice por quién fue reemplazado, con enlace a la ficha (migración 20261221130000, aplicada). Falta la tarjeta «Te reemplazó X» en Respuestas para la persona reemplazada: hoy esa lectura devuelve Forbidden cuando no queda nada vigente, hay que decidir cómo cambiarlo _(h:791)_
- [ ] **Móvil y editor** — sin viewportFit; 2 window.confirm (`person-create-panel.tsx:65`, `meeting-editor.tsx:248`; verificado 05/12/2026) _(h:793)_
- [ ] **Otros** — mi-area/equipo/page.tsx:337; calendar.tsx sin uso; config.toml de la pasada _(h:795)_
- [ ] **Documentos** — DECISIONS 21.4 sin anotar _(h:796)_

### UI en el celular: lo elegido el 24/11/2026

- [ ] **Personas de la reunión: la **foto** de cada persona (la lectura `get_meeting_staffing` no la trae; hoy inicial** — team-faces.tsx:25-26 _(h:839)_
- [ ] **Equipo abierto, «Hacer responsable» en la hoja del integrante** — Hecho y aplicado (migración 20261221120000): botón en la hoja para Administración y, en equipos sin Responsable, para Programa; apagado con motivo si la persona no tiene cuenta activa; quitar con confirmación; sigue siendo propuesta con aceptación. _(h:847)_
- [ ] **Mi cuenta** — sin coincidencias _(h:848)_
- [ ] **Más** — more-counts.ts roleLine _(h:849)_
- [ ] **Pedidos, «Me piden / Pedí yo»** — entre-equipos.ts:96 _(h:854)_
- [ ] **Pedidos, «Ya está»** — sin acción _(h:855)_
- [ ] **Pedidos, «De Multimedia»** — pedidos/page.tsx:119 _(h:856)_
- [ ] **Notas, «De Música»** — sin equipo _(h:857)_
- [ ] **Contenidos** — sin cálculo _(h:860)_
- [ ] **Historial** — Hecho el 30/11/2026: frases con autor (#288) y 4 pastillas (#289, migración `20261220090000` aplicada a producción). Hecho el 30/11/2026: el Admin ve la fila «Historial» en «Más»; Reportes, Diagnóstico e Iglesia quedan dentro de Administración y Accesos dentro de Personas (decisión del propietario). _(h:864)_
- [ ] **Correo de aprobación de cuenta** — **Hacer al final (decisión del 30/11/2026).** Antes hay que elegir el servicio de correo: hoy solo existe Brevo, usado para el feedback. Nunca enviar el correo del propietario a ningún servicio sin pedirlo.
- [ ] **No encontrado / sin acceso** — sin botón _(h:866)_
- [ ] **Cerrar sesión** — src/app/salida existe _(h:867)_
- [ ] **Avisos** — sin agrupar _(h:873)_
- [ ] **Invitaciones** — sin Hola _(h:874)_
- [ ] **Plantillas** — sin acciones _(h:875)_
- [ ] **Cierre (recap)** — sin botones _(h:876)_
- [x] **Cuenta suspendida: «Pedir que revisen mi caso»** — Hecho (#304): `request_account_review()` avisa a Administración una vez por día y no cambia la membresía; migraciones 20261221100000 y 20261221100100 aplicadas a producción el 30/11 y verificadas; revisión nativa aprobada. Falta verlo en el celular _(h:886)_
- [ ] **Confirmar correo no muestra el correo** — /auth/confirm _(h:887)_
- [ ] **Aprobar una cuenta no envía correo** — sin proveedor _(h:888)_
- [ ] **No se hicieron las Mezclas no elegidas** — no construidas _(h:890)_

### Etapa 6.1 de la Crono reordenada: Formaciones y «Equipo listo» (27/11/2026)

- [ ] **Retirar la redirección de `/disponibilidad/equipo`** — sigue enlazado en availability-view.tsx:301 y actions.ts **Nota 29/11:** sin urgencia; solo limpieza de una dirección vieja. _(h:914)_

### Etapa 7.1–7.3 de la Crono reordenada: Recursos, Música y Material (27/11/2026)

- [ ] **Saltos de dirección al guardar** — canciones/actions.ts:22-57 y upload.ts **Nota 29/11:** sin urgencia; las rutas viejas ya redirigen a Recursos. _(h:930)_

### Pedido del propietario: «Alabanza» se arma desde Música y el programa solo la muestra (27/11/2026) — CONSTRUIDO el 27/11/2026

- [ ] **E2E de la carga de Alabanza desde Música y de la oferta del borrador** — Se hará más adelante, dentro de un recorrido completo de la aplicación (decisión del 29/11/2026); no se hace como spec suelto. _(h:1003)_
- [ ] **Guardar una letra desde el panel de salida** — actions.ts:57 _(h:1010)_

## A medias (44)

### 1. Próximo a terminar: dejar usable lo que ya está en producción

- [ ] **Auditoría de E12 (12/11/2026, subagente de solo lectura): inconsistencias a resolver** — redeem_member_link sin distinct (20261120090000:60-70); carrera por correo sin test _(h:45)_
- [ ] **E16 · lo que queda anotado (13/11/2026, rama `claude/v2-e16-invitaciones-mixtas-acc5ed`)** — Carrera aceptar/cancelar cubierta; (c) granted_by y (e) subida directa siguen _(h:58)_

### 2. Defectos y pulido ya identificados

- [ ] **E15 T9, límites conocidos** — Cuenta regresiva por sondeo y correo enmascarado en consola _(h:83)_
- [ ] **E15 T8, límites conocidos** — Control se pierde a los 30 s sin señal; autoconfirmación posible _(h:84)_
- [ ] **E15 T6/T7, límites conocidos** — Aplicar sube meetings.version; Jornada interrumpida sin cubrir _(h:86)_

### 3. Lo que el acta pide y hoy falta o está a medias

- [ ] **E17 T3** — Sin expiración (expires_at); unicidad de nombramiento _(h:115)_
- [ ] **E17 T7** — Marca para revisión solo como aviso, no en Puestos _(h:116)_
- [ ] **E17 T8** — Sigue Account deleted genérico; no hay mensaje al ingresar _(h:117)_
- [ ] **E17 T9–T10** — Notas previas, team_id por UPDATE y evento de confirmación siguen _(h:118)_
- [ ] **E17 T11** — Sin pantalla ni pruebas de ensayos privados o reuniones terminadas _(h:119)_
- [ ] **Reemplazo en vivo** — Puestos y Confirmaciones sí; sin aviso en consola ni al original _(h:137)_
- [ ] **Función principal** — Form conectado; sin persona activa; auto-asigna borradores _(h:138)_
- [ ] **Pruebas que faltan** — Carreras no cubiertas; recorrido en navegador pendiente _(h:140)_

### Pendientes nuevos del 14/11/2026

- [ ] **Canciones: sugerencias al escribir el título** — suggest_library_songs existe; íconos/BPM/letra no verificados _(h:344)_

### Pendientes de la pasada en Android (14/11/2026)

- [ ] **11. [ ] **Avisos breves (toasts) en toda la aplicación** (pedido del propietario): que cada acción con efecto** — Toasts cobertura incompleta _(h:369)_
- [ ] **12. [ ] **Biblioteca de canciones** (pedido del propietario): sugerencias al escribir el título e indicadores** — RPC sugerencias existe; indicadores no hallados _(h:370)_
- [ ] **Ficha de canción en 3 tramos** — Ficha canción tramos 1 y 2 hechos, 3 fuera _(h:383)_
- [ ] **Bloque «Te toca» en la reunión y resumen del equipo en Puestos** — te-toca.tsx existe; resumen en Puestos no verificado _(h:396)_ **Avance 30/11/2026:** «Te toca» ya estaba; el resumen por equipo en Puestos está hecho (#300).
- [ ] **QR para sumar en persona** — QR construido; sin aplicar _(h:402)_
- [x] ~~**«Mi servicio»**~~ — Hecho el 30/11/2026 (verificado en el código: pestaña Disponibilidad dentro de Mi servicio). _(h:407)_
- [ ] **Enlaces viejos a `/ensayos*` (correos ya enviados, marcadores, `respond_rehearsal_invitation` desde Inicio ya** — Enlaces viejos /ensayos 404 aceptado _(h:412)_
- [ ] **Construir Crono reordenada** — Crono reordenada 8 etapas varias hechas _(h:420)_
- [ ] **Etapa 1: estados «No tenés acceso» / «No se pudo cargar»** — No tenés acceso hecho en algunas _(h:425)_

### Agrupación y navegación (16/11/2026)

- [ ] **Canciones: letra, íconos y «Cargar letra»** — Cargar letra existe; ícono unificado hecho el 29/11/2026 (`SongProviderIcon`) _(h:514)_
- [ ] **Pantalla «Respuestas»** — Respuestas tres pestañas hecha _(h:524)_
- [ ] **Personas y equipos en una pantalla** — Personas y equipos hecha _(h:527)_
- [ ] **Entre equipos en una pantalla** — Entre equipos hecha _(h:529)_
- [ ] **Mi cuenta en una pantalla** — Mi cuenta repuntado _(h:530)_

### Recorrido por rol 18/11/2026

- [x] **Preparar → Personas sin resumen** — Hecho: N de M confirmados en Puestos y estado de contenido por equipo («Con canciones · Material preparado», RPC `meeting_content_by_team`; dos estados simples por decisión del 30/11). Falta verlo en el celular _(h:543)_
- [ ] **Tarjeta de Respuestas: la nota del encargado no dice quién la dejó** — Hecho y aplicado (migración 20261221110000): la nota guarda autor y fecha («Lucas, encargado, 20 nov»; cuenta eliminada = «Cuenta eliminada»; notas viejas sin autor siguen como antes). Falta: quién respondió por un tercero (`responded_by`, decisión 5 del bloque D, aparte) y que Inicio diga Aún no lo sé _(h:544)_
- [ ] **Inicio enlaza a las rutas viejas** — Inicio apunta a /respuestas; confirmaciones/page.tsx:102 redirige solo a quien no gestiona otros _(h:546)_ **Avance 30/11/2026:** Inicio ya enlaza a /respuestas; quedan enlaces a /confirmaciones desde otras pantallas y decidir si la ruta vieja se borra.

### Auditoría de sensación nativa (18/11/2026)

- [ ] **H1. El atrás y `beforeunload` no protegen el editor con cambios sin guardar** — use-editor-backup hecho; use-unsaved-changes sin popstate _(h:572)_
- [ ] **H9. El atrás del sistema no cierra `AlertDialog`, `BlockPicker`, `TeamRequestForm` ni la consola en vivo** — use-back-dismiss en varios; block-picker y team-request-form sin verificar _(h:580)_ **Avance 30/11/2026:** selector de actividad resuelto (#300); falta `TeamRequestForm` (su confirmación redirige; necesita e2e).
- [ ] **`:hover` sin guarda `@media (hover: hover)`** — Hay guardas hover; líneas citadas no verificadas _(h:587)_

### Arreglos antes de seguir con el teléfono (18/11/2026)

- [ ] **Respaldo local del editor, lo que sigue abierto (avisos de la revisión nativa, no bloqueantes)** — Copia local hecha; restaurar pisa ediciones _(h:642)_

### Pasada F3+F4 (19/11/2026)

- [ ] **Atrás del sistema con un diálogo abierto (media; F3-10, F4-06, F4-11, S2/S18)** — use-back-dismiss cubre varios diálogos _(h:647)_ **Avance 30/11/2026:** selector de actividad resuelto (#300); falta `TeamRequestForm`.

### Pasada F7 (19/11/2026)

- [ ] **Atrás en la vista escenario del vivo (media; F7-12, S19)** — useBackDismiss(stage); sin prueba celular _(h:677)_

### Pasada F8 y F9 (19/11/2026)

- [ ] **Vista escenario del vivo (baja; F9-12)** — useBackDismiss; sin prueba _(h:694)_

### Hallazgos menores de la revisión de la ola 2 (19/11/2026, sin verificar en dispositivo)

- [ ] **Tests débiles: `connectivity.test.ts` (solo regex del efecto `wasReachable`) y `confirmations-page.test.ts` (n** — confirmations-page.test.ts no verifica p_meeting _(h:771)_ **Avance 30/11/2026:** `confirmations-page.test.ts` fortalecido (#298); falta `connectivity.test.ts` (requiere refactor del latido).

### Hallazgos de la segunda pasada corta F10 (20/11/2026, build 165eb3c, Brave Android)

- [x] ~~**Pasar el nuevo vocabulario (Avisos / Notificaciones y nombres cortos de la barra) a `DESIGN.md`, `docs/PRD.md`**~~ — Hecho el 30/11/2026 (#298). _(h:781)_

### Verificación contra el código (20/11/2026)

- [ ] **Mensajes que faltan** — faltan cuenta eliminada y oferta repetida _(h:790)_
- [x] **Reunión por momento / asignación** — Hecho estado de contenido por equipo y autor de la nota (#306). Queda «Aún no lo sé» como pendiente en Inicio y el contador en Entre equipos _(h:792)_
- [ ] **Auditoría de sensación nativa (H1 a H6) casi sin tocar** — faltan --touch-min enterKeyHint popstate loading.tsx manifest oscuro _(h:794)_

### UI en el celular: lo elegido el 24/11/2026

- [ ] **Parte 1** — quedan detalles _(h:825)_
- [ ] **Parte 2** — pantallas 5 y 12 con recortes _(h:827)_
- [ ] **Parte 3** — recortes de Avisos/Invitaciones/Cierre _(h:828)_
- [ ] **Parte 4** — dos recortes _(h:829)_
- [ ] **Canciones** — buscador sigue con botón _(h:859)_

### De la pasada de knip (25/11/2026)

- [x] ~~**Código sin uso que dejó knip**~~ — Hecho el 30/11/2026: `adminInput` y su test retirados. _(h:899)_

## Esperan una decisión del propietario (0)

Ninguna (05/12/2026). Las dudas que sí necesitan al propietario están dentro de cada sección, marcadas «decidir» o «confirmar».

## Falta comprobar a mano (celular, producción, cuenta real, migraciones) (98)

- [ ] **Censo de modales, toasts y `?error=`:** se hace en el recorrido del celular, no como spec. Decisión 29/11. _(h:601)_
### 1. Próximo a terminar: dejar usable lo que ya está en producción

- [ ] **Datos reales en el directorio** — Sin evidencia de carga; depende de quién carga _(h:40)_
- [ ] **Verificación de E12 que falta (repaso del 12/11/2026 sobre la rama `integ/v2-e12-e13`)** — T4 y directorio vacío solo comprobables en navegador/cuentas reales _(h:56)_

### 2. Defectos y pulido ya identificados

- [ ] **«Cargando la agenda»** — loading-region ok; falta lector real _(h:72)_
- [ ] **Ver en navegador lo de E13** — Faltan segunda cuenta, avisos, escritorio _(h:81)_
- [ ] **Ver en navegador y E2E de E15 (T3 a T10)** — Sin specs E2E de interrupción/cesión _(h:82)_

### 3. Lo que el acta pide y hoy falta o está a medias

- [ ] **E17, verlo en navegador y en móvil** — Sin evidencia de recorrido _(h:121)_
- [ ] **E17, verificación independiente** — Registro de proceso _(h:123)_

### 4. Verificación que falta

- [ ] **Producción** — Sin sesión real registrada _(h:148)_
- [ ] **Recorridos con datos de prueba** — Sin segunda cuenta, sin red, sin VoiceOver _(h:164)_
- [ ] **Activar «protección contra contraseñas filtradas»** — Solo panel de Supabase _(h:167)_
- [ ] **E2E y navegador real** — Sin evidencia de corrida _(h:171)_
- [ ] **Recorrido en navegador y E2E de E15 a E20 y P11** — Sin evidencia _(h:172)_
- [ ] **Google real** — No verificable acá _(h:174)_
- [ ] **Datos y volumen reales de producción** — No verificable acá _(h:176)_
- [ ] **Control del vivo sin red** — Sin prueba _(h:177)_
- [ ] **Lector de pantalla** — Sin lector real _(h:178)_

### 5. Documentos que hay que poner al día

- [ ] **Interruptores por equipo retirados sin conversión** — Limpieza 20261215090000 sin aplicar; sin registro _(h:187)_

### Pendientes nuevos del 14/11/2026

- [ ] **Desborde horizontal en el editor y en la ficha de actividad (celular)** — Desborde horizontal celular _(h:343)_

### Pendientes de la pasada en Android (14/11/2026)

- [ ] **2. [ ] **`rls-reviewer` y `STATUS.md`** sobre el commit `754f434`: pasar el agente `rls-reviewer` por la migra** — rls-reviewer 754f434 _(h:353)_
- [ ] **3. [ ] **Invitación por correo** (E2): confirmar en el panel de Supabase de producción que la plantilla de inv** — token_hash Supabase prod _(h:354)_
- [ ] **13. [ ] **Hacer las cinco tareas de UX con personas** (E11 parte b; hoja en [pasada-android-E11-tareas.md](inf** — Cinco tareas con personas _(h:371)_
- [ ] **14. [ ] **Segunda pasada corta**: TalkBack, letra grande y rotación reales, aceptación de invitación, feedback** — Pasada Android iOS _(h:372)_
- [ ] **Revisión con `rls-reviewer` de `20261216190000_song_chords` (columna nueva en `song_private`, RPC `save_song_c** — rls-reviewer song_chords _(h:386)_
- [ ] **Revisar el diseño en pantalla (claro y oscuro, 390 px y escritorio). El diseño ya está registrado en `DESIGN.m** — Diseño ficha visual _(h:387)_
- [ ] **Ver en pantalla un cifrado real cargado por Música: que se vea por secciones, que transponga al tono de la reu** — Cifrado real _(h:388)_
- [ ] **Revisión con `rls-reviewer` de `20261216180000_qr_invitation` (permisos nuevos: Administración entrega Respons** — rls-reviewer qr_invitation _(h:404)_
- [ ] **Probar en pantalla y con un teléfono real: abrir el QR, escanearlo, crear la cuenta, aceptar la oferta en Inic** — QR teléfono _(h:405)_
- [ ] **Revisión con `rls-reviewer` de `20261216130000_responsable_edita_ensayo` (permiso nuevo: el Responsable edita/** — rls-reviewer responsable_edita_ensayo _(h:410)_
- [ ] **Probar en pantalla: alta del ensayo desde Nueva reunión, modo simple, invitaciones en Personas e Inicio; falta** — Ensayo pantalla _(h:411)_
- [ ] **E2E de la etapa 0** — E2E etapa 0 _(h:418)_
- [ ] **Etapa 1: revisión visual de la paleta «Tinta y celeste»** — Paleta Tinta y celeste visual _(h:423)_
- [ ] **Etapa 2: E2E sin correr** — E2E sin correr _(h:429)_
- [ ] **Etapa 5.2: E2E sin correr** — E2E sin correr _(h:431)_
- [ ] **Relevamiento de UI** — Relevamiento UI capturas _(h:456)_
- [ ] **Limpieza de la pasada** — Limpieza de la pasada _(h:460)_

### Revisión de código del 16/11/2026 (recorrido de `src`)

- [ ] **R12 (queda)** — R12 revisión migraciones _(h:484)_

### Recorrido por rol 18/11/2026

- [ ] **No verificado en este recorrido** — Google, correo, pg_cron, PWA: requiere proveedor real o celular _(h:548)_

### Pasada en el celular, versión eficiente (18/11/2026)

- [ ] **Ejecutar la pasada** — Pasada en celular real _(h:561)_
- [ ] **Recordatorios de pg_cron cortos para las pruebas** — Prueba en base local con cron _(h:565)_
- [ ] **Correo de invitaciones (Brevo SMTP)** — Configuración en panel de Supabase _(h:566)_

### Auditoría de sensación nativa (18/11/2026)

- [ ] **H7. «Arrastrar actividades salta»: arreglado el 15/11 pero sin ver en el Samsung; sin `DragOverlay` ni `autoScroll` propios** — Requiere probar en Samsung _(h:578)_
- [ ] **Otros riesgos de layout sin confirmar** — Layout en celular _(h:589)_

### Pasada F1 (18/11/2026)

- [ ] **Correo de invitación roto (alta), PENDIENTE DEL PROPIETARIO** — Plantilla corregida en repo; pegar en Supabase real _(h:608)_
- [ ] **Terminar F1** — Recorrido en celular _(h:613)_

### Relevamiento de UI en el celular (18/11/2026)

- [ ] **Capturas del teléfono real para mejorar la UI, guardadas en `docs/informes/relevamiento-ui-celular-2026-11-18/** — Capturas del teléfono real _(h:617)_

### Pasada F2 (18/11/2026)

- [ ] **Terminar F2** — Reportes con Admin y feedback en celular _(h:628)_

### Arreglos antes de seguir con el teléfono (18/11/2026)

- [ ] **Pruebas de navegador que faltan de este bloque** — Pruebas de navegador _(h:638)_

### Pasada F3+F4 (19/11/2026)

- [ ] **Asa de arrastre con teclado abierto (baja; F3-20, S5)** — Celular _(h:651)_
- [ ] **Respaldo local, ciclo «cerrar y volver» (F3-15)** — Celular con red cortada _(h:652)_
- [ ] **Sin correr ese día** — Specs C1, C8, M6 sin correr _(h:658)_

### Pasada F5+F6 (19/11/2026)

- [ ] **Cargar letra con el teclado abierto (info; F5-16)** — Celular _(h:669)_

### Pasada F7 (19/11/2026)

- [ ] **Vista escenario a 375 px (baja; F7-14)** — Medir en celular _(h:679)_
- [ ] **Medir Realtime frente al sondeo (info)** — Medición en celular _(h:682)_
- [ ] **Corrida automática pendiente** — Pruebas del vivo no hechas _(h:683)_

### Pasada F8 y F9 (19/11/2026)

- [ ] **Barra inferior con letra grande (alta; F8-04)** — Zoom 200 % en celular _(h:688)_
- [ ] **Editor a 200 % (media; F8-05) y a 133 % (media; F8-03)** — Navegador o celular _(h:690)_
- [ ] **Menú de cuenta queda abierto tras navegar (media-baja; F9-05, S21)** — Celular _(h:693)_
- [ ] **Sin probar** — Celular _(h:696)_

### Puerta antes del push y del deploy (pedido del propietario, 19/11/2026)

- [ ] **Auditoría de diseño antes de empujar y desplegar** — Revisión antes del push _(h:707)_

### Segunda pasada corta en el celular (pedido del propietario, 19/11/2026)

- [ ] **Cancelar con texto en todos los diálogos de confirmar/eliminar (F5-11, F4-05, F9-15)** — Celular _(h:716)_
- [ ] **Atrás con cada menú y modal: cierra el menú o el diálogo sin salir de la pantalla ni deshacer una navegación (** — Celular _(h:717)_
- [ ] **Aviso de falta de conexión en formularios y en el vivo con el servidor caído (F6-08, F7-15)** — Celular _(h:718)_
- [ ] **Editor: asa de arrastre intacta y alternativa de teclado de mover (el «Subir/Bajar» del detalle se retiró el 2** — Celular _(h:719)_
- [ ] **Barra inferior de 5 columnas con letra grande, sin cortar «Más» (F8-04); editor a 133 % y 200 % con título com** — Celular _(h:720)_
- [ ] **Borradores de notas y pedidos: se conservan tras un `?error=` y se barren al cerrar sesión; selector de pedido** — Celular _(h:721)_
- [ ] **Menú «⋯» de reuniones en `/cronograma`: se abre hacia arriba cuando no entra por abajo** — Celular _(h:722)_
- [ ] **«Sesión venció» y volver a donde estaba; oferta repetida de equipo bloqueada; invitación rechazada que no diga** — Celular _(h:723)_
- [ ] **Confirmar de verdad «Rechazar» una cuenta y «Devolver» desde Admin (F4); formularios de S15 que faltan (solo s** — Admin celular _(h:726)_
- [ ] **S26 (pestaña vieja tras un deploy); S6/S27 con Admin a 375 px (barra de 5 ítems); S7 con captura de apretado** — Tras deploy celular _(h:727)_
- [ ] **Claro a 133 %/200 % y oscuro a 133 %; PWA instalada con letra grande y tema del sistema** — Celular _(h:728)_
- [ ] **Vivo: cesión a Resp. Sonido, suplente del control, «Interrumpir jornada», «Cambios en vivo»; Realtime separado** — Celular _(h:729)_
- [ ] **Repertorio: «Quitar» una canción (ahora con confirmación desde el 29/11); un `?ok=` real de ensayos (invitar equipo, pu** — Celular _(h:730)_
- [ ] **F3-15: cierre y regreso del editor con la red cortada hasta después de cerrar la pestaña, con un valor válido;** — Celular _(h:731)_
- [ ] **C1, C8 y M6 por spec (`confirm-delete.spec.ts`, `flows.spec.ts`, `live-stage.spec.ts`): correrlas y, si dan ve** — Specs no corridos _(h:732)_
- [ ] **Plantilla de invitación corregida en local (`invite.html`) y canje de la invitación (F1-01), después de pegarl** — Pegar en Supabase real _(h:733)_
- [ ] **TalkBack (S31) sobre el menú «⋯» vertical, `/inicio` y el editor** — TalkBack _(h:736)_
- [ ] **Rotación con el sensor (la primera pasada solo forzó `user_rotation`); atrás real con las apps de Spotify y Yo** — Celular _(h:737)_
- [ ] **iPhone/Safari (E12): S14, S17, S22, S24, S28 y PWA en pantalla de inicio** — iPhone real _(h:738)_

### Hallazgos menores de la revisión de la ola 2 (19/11/2026, sin verificar en dispositivo)

- [ ] **Sospecha sin reproducir** — falta DOM real en celular _(h:772)_

### Hallazgos de la segunda pasada corta F10 (20/11/2026, build 165eb3c, Brave Android)

- [ ] **Letra grande aún sin probar en el celular** — sin evidencia _(h:779)_

### UI en el celular: lo elegido el 24/11/2026

- [ ] **En vivo, Fase 4 (lo usa el domingo)** — requiere dispositivo _(h:832)_
- [ ] **Acordeón del bloque abierto frente al arrastre de filas (parte 1, pantalla 5): comprobar que reordenar siga si** — comprobar en pantalla _(h:835)_
- [ ] **Pruebas de navegador (E2E) de editor y calendario ajustadas a mano por el cambio de la duración (ahora en el d** — sin evidencia _(h:841)_
- [ ] **Probar en el teléfono: Atrás de Android con una hoja de Mi cuenta abierta (el `<dialog>` nativo lo cierra en C** — requiere teléfono _(h:850)_
- [ ] **Ajustar y correr los **E2E con sesión** que tocan Personas (`flows`, `ux-hardening`): se editaron a mano por «** — sin evidencia _(h:851)_
- [ ] **Correr los **E2E con sesión** que tocan Notas, Pedidos, Canciones y Contenidos (`flows`, `ux-hardening`, `pref** — sin evidencia _(h:861)_
- [ ] **Correr los **E2E** `tests/e2e-auth/home.spec.ts` y `tests/e2e-basepath/prefix.spec.ts` (ahora confirman en el** — sin evidencia _(h:868)_
- [ ] **Correr los **E2E con sesión** editados a mano y **no corridos**: `availability`, `invitation-offers`, `confirm** — sin evidencia _(h:877)_
- [ ] **Nada se verificó con datos reales de Supabase ni en un teléfono** — sin evidencia _(h:878)_
- [ ] **Sin verificar de verdad (requiere una cuenta real, no hay Supabase en esta rama)** — requiere cuenta real _(h:892)_
- [ ] **Sin globo nativo** — falta mirar en teléfono _(h:893)_

### Etapa 6.1 de la Crono reordenada: Formaciones y «Equipo listo» (27/11/2026)

- [ ] **Revisión nativa de la migración y del cambio de permisos** — sin evidencia _(h:909)_
- [ ] **Ver en pantalla real** — sin evidencia de navegador _(h:910)_
- [ ] **E2E** — v2-axe.spec.ts:85 usa dirección vieja _(h:911)_

### Etapa 7.1–7.3 de la Crono reordenada: Recursos, Música y Material (27/11/2026)

- [ ] **Ver en pantalla real** — sin evidencia _(h:926)_

### Pedido del propietario: «Alabanza» se arma desde Música y el programa solo la muestra (27/11/2026) — CONSTRUIDO el 27/11/2026

- [ ] **Ver en pantalla real** — sin evidencia _(h:1002)_
- [ ] **Revisión nativa** — sin evidencia _(h:1005)_

## Probablemente pendiente, sin confirmar en código (30)

Los 35 ítems originales se verificaron en el código el 05/12/2026: 5 estaban hechos y se tacharon; los demás dicen qué falta. Debajo, en «Estándar de pantalla» y siguientes, están las secciones nuevas de diciembre, con sus propios ítems.

### Pendientes nuevos de E20 (13/11/2026)

- [ ] **E20-c** — Sin e2e de observación en ningún spec de `tests/e2e-auth`; sigue abierto (verificado en `main` 05/12/2026) _(h:281)_
- [ ] **E20-d** — Existe `sendFeedbackEmail` (`src/lib/feedback/email.ts`); no pude verificar el reenvío al reabrir; sin verificar _(h:282)_
- [ ] **E20-e** — No encontré el campo «actividad» en la acción ni en el componente de observación; sin verificar _(h:283)_

### Defectos del recorrido en navegador (13/11/2026)

- [ ] **R-14 · «Equipo del área» · sev. 1** — Parte (b) hecha («Todavía no hay personas en el equipo», `mi-area/equipo/page.tsx:775`). Parte (a) sigue: la línea 802 dice «eso lo hace Admin» en vez de «Administración» (verificado 05/12/2026) _(h:304)_
- [ ] **R-16 · Mi equipo · sev. 1** — Hecho: el formulario avisa que la tarea va a quedar «Vencida» (`area-prep.ts:223`). Falta comprobar si «Vencida» se distingue de «Necesaria» (sin clase propia en `globals.css`) (verificado 05/12/2026) _(h:306)_
- [ ] **R-23 · Personas con aviso · sev. 1** — Solo comprobable con lector de pantalla o navegador: el nodo viene de `loading-region.tsx` y `page-skeleton.tsx` _(h:313)_

### Pendientes de la pasada en Android (14/11/2026)

- [ ] **4. [ ] **Datos sin conexión y cierres de sesión** (E9, subido a seguridad): auditar qué guarda `src/lib/offlin** — Hecho al salir: `logout-cleanup.tsx` borra la base offline y se revocan las cookies. Falta comprobar cuenta suspendida o eliminada y cambio de usuario en un teléfono compartido (verificado 05/12/2026) _(h:355)_
- [ ] **5. [ ] **Pruebas RLS del directorio de personas**: para un Integrante, con «ver personas» encendido y apagado,** — Existe `tests/integration/collaborator-people-directory.test.ts` (cubre `person_contacts`). Falta confirmar `person_birthdays`, `person_notes` y «ver personas» encendido y apagado (verificado 05/12/2026) _(h:356)_
- [ ] **6. [ ] **Vivo robusto** (un solo paquete, E7)** — Texto vacío en el historial («un solo paquete, E7:» sin detalle): reescribir con su alcance o quitar (05/12/2026) _(h:357)_
- [ ] **9. [ ] **Paralelo, plantilla y duplicar** (E4): avisar al crear programa paralelo, preguntar si copiar persona** — Existen «Agregar programa paralelo» y «Duplicar reunión»; no hay aviso al crear el programa paralelo, ni pregunta de copiar personas, ni pedido de fecha al duplicar (verificado 05/12/2026) _(h:367)_
- [ ] **10. [ ] **Persona en uso** (M9): «Eliminar» da un error genérico; decir dónde se usa** — El mensaje mejoró («El registro está en uso o no se puede eliminar», `delete-form.tsx`) pero no dice dónde se usa (verificado 05/12/2026) _(h:368)_
- [ ] **Confirmaciones: tras «No disponible», enlazar el reemplazo** — No encontré el enlace de reemplazo en la tarjeta tras «No puedo»; el «Reemplazar» de `respuestas/confirm-tab.tsx` es otro flujo; sin confirmar _(h:375)_
- [x] ~~**Inicio: tu asignación antes que el equipo**~~ — Hecho (verificado en `main` 05/12/2026): la asignación propia va antes que el equipo (`home-groups.ts`) y «Te piden una respuesta» existe (`response-card.tsx`) _(h:378)_
- [ ] **Renombrar «Programa» a «Coordinación»** — Parcial: solo cambia la etiqueta en algunos lugares (`program-invites.ts:25`); `teams.name` sigue «Programa» en las migraciones (verificado 05/12/2026) _(h:393)_
- [x] ~~**Formaciones del Responsable y «Equipo listo»**~~ — Hecho (verificado en `main` 05/12/2026): construido (`personas/page.tsx:141` y `mi-area/equipo/actions.ts`) _(h:398)_
- [x] ~~**Descripción del rol al elegirlo**~~ — Hecho (verificado en `main` 05/12/2026): `role-description.tsx` con «Ver todo lo que puede» _(h:400)_
- [x] ~~**Etapa 1: cablear «Ahora» y «Sigue» en `src/app/globals.css`**~~ — Hecho (verificado en `main` 05/12/2026): `.live-now` y los comentarios «Ahora = énfasis; Sigue = tarjeta sobria» ya están en `globals.css` _(h:422)_
- [ ] **Etapa 2: menciones de Feedback** — No encontré «Menciones» en `src`; sin verificar _(h:426)_
- [ ] **Etapa 3.1: borrar las rutas viejas** — Obsoleto probable: `puestos`, `participantes`, `equipos/[teamId]` y `confirmaciones` siguen existiendo y hoy son pantallas vigentes (ver «Revisión a ojo de las subrutas»). Confirmar con el propietario si se cierra este ítem _(h:433)_
- [ ] **Etapa 3.1: la pestaña «Personas» del encabezado no aparece para quien solo confirma por terceros** — Sin verificar: `loadMeetingNav` existe (`meeting-nav.ts:39`) _(h:434)_
- [ ] **Etapa 3.2: «Te toca» vuelve a Respuestas** — Probablemente resuelto: `confirmaciones/actions.ts` maneja `volver=personas`, `aqui` y `respuestas`. Falta verlo en pantalla a 375 px, en oscuro y con letra grande _(h:435)_
- [ ] **Etapa 3.5: dos avisos de la revisión** — Sigue: los tests de `meeting-summary-team` no cubren `meeting_live_state` ni `rehearsal_ok` (verificado 05/12/2026) _(h:437)_
- [ ] **Etapa 3.6: dos avisos de la revisión** — Sigue: los tests cubren membresía pendiente; no vi el caso sin `approved_at` ni el de revisión viva contra publicada (verificado 05/12/2026) _(h:440)_
- [ ] **Etapa 3.6 (sin equipo): aviso de la revisión** — Sigue: `participation_excluded` solo se define en `20261126110000`, sin migración posterior (verificado 05/12/2026) _(h:442)_
- [ ] **Etapa 3.4: borrar las rutas viejas** — Obsoleto probable: `resumen`, `participacion`, `observacion` y `feedback/admin` siguen existiendo y hoy son pantallas vigentes. Confirmar con el propietario si se cierra este ítem _(h:443)_
- [ ] **Etapa 4.1: cuatro avisos de la revisión** — Sigue: `meeting-teams.test.ts` prueba «Invalid team» pero no hay caso de 201 UUID (verificado 05/12/2026) _(h:446)_
- [x] ~~**`tests/integration/assignment-card.test.ts` falla después de las 21:00 locales**~~ — Hecho (verificado en `main` 05/12/2026): la prueba ya usa la fecha local de la iglesia (`America/Argentina/Buenos_Aires`) _(h:447)_
- [ ] **Specs `tests/e2e-auth/demo/editor-desktop.spec.ts:184` omitido sin condición** — Sigue: el `test.skip` incondicional está ahora en la línea 198 (verificado 05/12/2026) _(h:448)_
- [ ] **Historial y diagnóstico** — Sigue: «p95» y «ms» siguen en `administracion/diagnostico/page.tsx`; «Instalar app» ya depende de `beforeinstallprompt` (verificado 05/12/2026) _(h:451)_
- [ ] **Accesibilidad** — Sin verificar: no hallé un nombre accesible propio de la campana de avisos _(h:452)_
- [ ] **Notas** — Hecho: «Sacar de archivadas» en la lista (`notas/page.tsx:165`). Sigue sin evidencia: filtrar «Mencionar a» por equipos y distinguir homónimos _(h:453)_
- [ ] **Ficha de persona** — Hecho el 03/12/2026 (bloque «Equipos» único y «Quitar del equipo»). Falta distinguir homónimos _(h:454)_
- [ ] **Bajas del informe sin ítem propio** — Sigue: un «Guardar» por bloque en Mi área (`mi-area/page.tsx:978`). El resto sin verificar _(h:455)_
- [ ] **Pruebas que faltan** — Parcial: `tests/concurrency/real-postgres.test.ts` cubre aceptar contra cancelar la cesión. Falta dos personas con «puedo» sobre un puesto y el recorrido en navegador _(h:457)_

### Pasada en Android físico del 16/11/2026 (hallazgos)

- [ ] **A7** — Requiere celular. A7b y A7c ya pasaron; queda la barra de Puestos del editor, el error de validación de «Nueva reunión» y «mensaje + predicador» _(h:505)_

### Estándar de pantalla · tanda 3 (02/12/2026)

- [x] `/repertorio/[id]` migrada al estándar (medida en 3 anchos, claro y oscuro, 3 roles; contraste 0 fallas).
- [ ] Sin migrar: `/cronograma/[id]/*` (resumen, cierre, personas, puestos), `/notas/[id]`, `/material/[id]`, `/reuniones/[id]`.
- [x] Repertorio: equipo del día en pills, líder con buscador, marcas de letra y enlaces por canción y tarjeta «Revisar y compartir» al final (02/12/2026; medida en 3 anchos, claro y oscuro; build OK).
- [x] Recordatorio de letras: 48 h antes de la reunión (también en borrador), Música (Responsables y Colaboradores aprobados) recibe «Faltan letras para la reunión» con cuántas faltan; una vez por persona y reunión; cada 15 min por `pg_cron`. Migraciones `20261222100000` y `20261222100100`, **aplicadas solo a la base local**.
- [x] ~~Aplicar `20261222100000`, `20261222100100` y `20261222100200` al Supabase real~~ 04/12/2026, con OK; job `crono-unidos-lyrics-reminders` activo.
- [x] Recordatorio de letras ahora avisa solo a quien guardó el repertorio (`meeting_repertoire.updated_by`); si no hay autor o ya no es de Música, a los Responsables de Música (migración `20261222100200`, local). Sigue pendiente decidir si se repite (hoy una sola vez).

- [x] `/mi-area` revisada entera (02/12/2026): acentos, textos explicativos en pliegue, huecos 16/32/8 medidos, sin desborde, contraste 0 fallas. Puestos, propuestas e indicaciones por bloque revisados (02/12/2026). Falta probarla con roles Colaborador y Solo ve en una reunión con tareas.

### Elegir personas y equipos con pills (02/12/2026)

Regla y lista de lugares en `DESIGN.md › Elegir personas y equipos`. Componente: `src/components/pick/pill-picker.tsx`.

- [x] Componente `PillPicker` creado y aplicado en «Equipo del día» (Alabanza).
- [x] `area/task-form` (asignados y quién cierra) migrado a pills; medido a 360 px, sin desborde (02/12/2026).
- [ ] Migrar de uno en uno, midiendo cada pantalla: `directory/person-create-panel` (equipos; todavía 2 `<select>`). `editor/new-meeting-form` ya usa `PillPicker` y `directory/add-members` ya no tiene `<select>` (verificado 05/12/2026).
- [ ] Migrar los `<select>` de una persona: `program-invitations`, `participant-target`, `notice-inbox`, `meeting/positions-team`, `positions-replacements`, `positions-leaders`, `respuestas/availability-view`, `editor/team-responsibles`, `cross-team-request`, `mi-area` (3 sitios), `personas/access-block`.
- [ ] Revisar los `<select>` de equipo solo si la lista crece de 12.
### Auditoría de pantallas (02/12/2026)

Plan en 5 fases, cada una en su propia sesión; informes y evidencia en `docs/auditoria-pantallas/`.

- [x] Fase 1 · inventario de las 60 rutas (`01-inventario.md`).
- [ ] Fase 2 · medición con evidencia cruda (`02-medicion.md`, `evidencia/f2/`), en curso.
- [ ] Fase 2 · **línea base del largo** de cada pantalla (`03-largo-pantallas.md`, `scripts/medir-largo.mjs`): anotar las que pasan de 3 pantallas a 360 px y **revisarlas una a una**; después de corregir, volver a medir y comparar contra la línea base.
  - Re-medido el 06/12/2026 con datos del tamaño de Pasada: **no se corrigió ninguna** (`personas` 14737 px, `puestos` 9473, `confirmaciones` 9075, `recursos` 5025). Plan propuesto, sin aplicar: `docs/auditoria-pantallas/16-plan-acortar-pantallas.md` (origen: `15-prueba-roles.md §4.1`). Espera la aprobación del propietario, pantalla por pantalla. **Personas hecha el 06/12/2026 (T4a, 3 945 px)**; línea de estado «Qué falta» hecha (T4b); Confirmaciones hecha (T5a, 1 970 px); sigue Recursos y Puestos. Pendiente de la línea: «Recomendados» y reemplazos en la hoja.
  - Rutas: `docs/auditoria-pantallas/17-rutas-candidatas-a-retirar.md` (4 páginas retirables: `participacion` y `participantes` (hechas 06/12/2026), `puestos` y `confirmaciones` tras migrar sus enlaces; antes, mover las acciones compartidas fuera de las carpetas de rutas).
  - Pasada final de lo no probado (acortar pantallas), al cerrar T6: acciones de En vivo irreversibles, reemplazos y conflictos, 768/1280 px, modo oscuro y medición, roles consulta/colabora/solo-ve, residuos de la base local. Lista completa en `odd/tasks/acortar-pantallas.md › Pendiente de probar`.
- [ ] Fase 3a · chequeo automático del DOM (`scripts/auditar-diseno.mjs`): probado en 5 pantallas; falta correrlo en las 60 y probar `/notas/[id]` y las tres subrutas de cronograma que ahora usan el chip «volver».
- [ ] Fase 3b · mirada a lo que el chequeo marque + muestra de las que pasen.
- [ ] Informe final con evidencia, dudas y pantallas de formato distinto (las de `01-inventario.md` sección 5); decisión del propietario sobre si entran al Estándar.

## Correcciones de la auditoría de pantallas

- [ ] Cierre con asistencia: los formularios por persona están todos abiertos (hasta 4 iguales en un equipo; `repetido-con-form`), «Feedback» tiene tarjeta dentro de tarjeta y dos vacíos van fuera de `EmptyState`. Origen: T7 de acortar pantallas, 06/12/2026 (`evidencia/f17/t7-pasada-final.md`).

Origen: [informe](auditoria-pantallas/05-informe-final.md), 03/12/2026.

- [x] ~~Pastillas sin tono en verde (`.pill`): ahora grises; «Crítico»/«Requerido» con su color en Resumen y Cierre.~~
- [x] ~~Tres niveles de pastilla (relleno = atender, reborde verde = bien, gris = dato), aprobado 03/12/2026.~~
- [ ] Acento: pantallas que todavía mezclan familias (por ejemplo `/cronograma/[id]/personas` y `/confirmaciones`); volver a medir.
- [ ] Campos sin caja visible.
- [x] ~~Desbordes horizontales (menú «···» de Cronograma, «Quitar del equipo», ficha de persona).~~
- [ ] Enlaces subrayados sueltos.
- [ ] Tarjeta dentro de tarjeta.
- [ ] Selectores largos de personas (`PillPicker`).
- [ ] El chequeo automático solo reconoce «volver» con «←»; el decidido es «‹».
- [ ] Verificar si es intencional que Coordinación vea «No encontramos esta reunión» en Puestos y Participantes.
- [ ] Revisar en `/cronograma` los puntos de estado que quedan sueltos bajo las caras.

## Observaciones del propietario sobre las capturas (03/12/2026)

- [ ] `/cronograma`: el aire alrededor de «Cómo funciona» y de «Mis reuniones / Todas», y entre esas pastillas y «Próximas», se ve demasiado grande. Medir con `scripts/medir-aire.mjs` y ajustar al Estándar.
- [x] ~~`/mi-area/equipo`: listado de roles largo; filas que se abren y textos cortos (aprobado y hecho 03/12/2026).~~
- [ ] `/mi-area/equipo`, «Nombrar Responsable»: explicación larga a la vista y el botón queda pegado al selector.
- [ ] Ficha de persona › «Avanzado» (permisos finos): revisar los textos y si la sección queda muy larga.

## Auditoría de flujos por rol (03/12/2026)

Origen y evidencia: [auditoria-flujos/README.md](auditoria-flujos/README.md). H1 y H2 corregidos; el resto sin aprobar.

- [x] ~~H1 (A): Responsable de Multimedia no abre Canciones.~~ Resuelto en local el 03/12/2026 (Responsables leen; Multimedia lee y carga).
- [x] H1: migración `20261223090000_library_team_leads.sql` aplicada al Supabase real el 03/12/2026 con OK del propietario (versión alineada con la del archivo).
- [x] ~~H2 (A): el vivo se puede iniciar otro día sin aviso en la confirmación.~~ Resuelto en local el 03/12/2026.
- [x] ~~Previo, sin relación: falla `tests/integration/invitation-offers.test.ts` (1 caso) y `format:check` en 3 archivos (visto el 03/12/2026).~~ Resuelto en `13b796b`.
- [ ] H3 (B): repetir el resumen de respuestas al confirmar el inicio; separar «Cerrar reunión».
- [x] ~~H4 (B): «Nueva reunión» del Coordinador muestra primero la reunión de equipo.~~ 04/12/2026: abre «General».
- [ ] H5 (B): acciones sin confirmación (suspender, quitar Responsable, quitar participante/enlace/tarea).
- [ ] H6 (B): «hacelo desde Accesos» apunta a una sección que no existe.
- [ ] H7–H10 (C): botón Publicar sin permiso, orden de Repertorio, pantallas largas, texto de «Completá tus datos».
- [ ] Sin probar todavía: envío de formularios de alta, invitaciones/QR, cesión y suplente del vivo, sin conexión.

## Textos largos — regla en `DESIGN.md › Cómo compactar un texto largo` (03/12/2026)

- [x] Ficha de persona (`/personas/[id]`): todos los textos compactados, «Cómo funciona» único, «Avanzado» con aire. Origen: pedido del propietario.
- [ ] Aplicar la regla, una por una y con antes/después, en este orden (`/mi-area/equipo` hecho el 03/12; medido como Admin, pliegues cerrados, datos de prueba, frases de más de 60 caracteres): `/mi-area/equipo` (6 frases, 827 caracteres) · `/cronograma/catalogos` (416) · `/respuestas` (376) · `/repertorio/[id]` (325) · `/cronograma/[id]/observacion` (204) y `/participacion` (191) · `/administracion/reportes` (207) · `/disponibilidad` de una persona (177).
- [ ] En cada una de esas pantallas, hacer primero la `DESIGN.md › Revisión de flujo` (aprobada el 03/12). Origen: pedido del propietario.
- [ ] Medir los textos también como Integrante, Responsable, Coordinación y Pastor.
- [x] ~~`/cronograma/nueva`: sin la Revisión de flujo ni la regla de textos largos.~~ Hecho el 04/12/2026 (ver STATUS).
- [x] ~~«Nueva reunión»: la lista de equipos usa filas altas.~~ Pasada a chips el 04/12/2026.
- [ ] «Nueva reunión»: el aviso «Ese día ya tiene un borrador» queda apretado al lado del botón (visto a 360 px, previo).
- [ ] El Responsable de equipo no tiene entrada a «Nueva reunión» desde Calendario ni Inicio, solo desde Cronograma: decidir si se agrega.
- [ ] «Nueva reunión» general: sin medir como Coordinación con reuniones habituales y plantillas cargadas.
- `/administracion/historial` (3082) y `/avisos` (436) son listas de datos, no explicaciones: van con el largo de pantallas.

## E2E autenticado 03/12/2026: 172 pasan, 3 fallan, 21 saltadas

- [ ] `demo/editor-desktop.spec.ts:315` espera el control de arrastre de 44 px; desde `aeba081` mide 28 px de ancho. Actualizar la prueba o la regla.
- [ ] `recorrido-roles.spec.ts` (Admin, escritorio y móvil): el menú trae `/administracion/historial` y la prueba no lo espera. Actualizar la prueba o el menú.

## Equipo simplificado (03/12/2026, `odd/tasks/equipo-simplificado.md`)

- [x] Personas: de 3974 a 1137 px a 360; «Agregar persona», «Gestión del equipo», nada vacío ni repetido. Disponibilidad: sin título ni frase repetidos y equipos como pastillas.
- [x] Cerrar el QR hacía retroceder la hoja de abajo.
- [x] Disponibilidad: un solo formulario; «Domingos» o la reunión habitual se eligen con pastillas (1419 px).
- [x] «Invitar por correo» ya no ofrece a quien tiene cuenta (si la lectura de perfiles no está permitida, lista a todos).
- [ ] Sin JavaScript, las acciones que ahora abren una hoja no se alcanzan: aceptado como el resto de las hojas; confirmar con el propietario.
- [x] ~~«Invitar por correo» filtrado solo para Admin~~ → `team_invite_accounts` (migración `20261223100000`) lo resuelve para quien gestiona el equipo.
- [x] ~~Aplicar `20261223100000_team_invite_accounts` al Supabase real~~ 04/12/2026, con OK.
- [ ] Formaciones como Responsable y pantalla como Integrante, Coordinación y Pastor: sin medir.

## Ficha de persona unificada (03/12/2026, `odd/tasks/ficha-equipos-unificados.md`)

- [x] Bloque «Equipos» único, «Acceso» y «Avanzado» simplificados.
- [x] La confirmación dentro de una hoja quedaba detrás y no se podía tocar («Quitar del equipo»).
- [ ] Aprobación de cuentas pendientes y cuentas sin persona: siguen con la lista de equipos «Sin rol». Decidir si usan «Agregar equipo».
- [ ] «Persona del directorio» sigue siendo un selector de 32 opciones (ahora en «Avanzado»).
- [ ] Concurrencia mínima: al guardar el rol de un equipo, `special` se lee antes del guardado y `save_member_access_checked` solo compara `area_roles`; una revocación simultánea de Admin podría revertirse. Pide migración.
- [ ] Integración: un no Admin con `assign` no lee roles ajenos ni los guarda; `remove_team_member` sobre un Responsable.

## Sin verificar (03/12/2026)

Pedido del propietario: dejar anotado lo que no se comprobó. Se tacha al probarlo.

- [x] ~~Ajustes de reuniones: qué ve y qué puede cada rol en la app (los hallazgos de la Revisión de flujo salen de leer el código; solo se miró como Admin).~~ Probado en local (03/12, cuentas ficticias): entran Admin y Coordinación; Responsable de equipo, Integrante y Pastor ven «No encontramos esta página». Coordinación solo puede editar las habituales generales.
- [x] ~~Reuniones habituales: decidir si el Responsable de un equipo debe poder entrar.~~ Decidido: las gestiona desde Equipo › Gestión del equipo; Ajustes sigue cerrada.
- [x] ~~«Invitar por correo» con `team_invite_accounts`: probado con pruebas, no en el navegador.~~ Probado en el navegador como Responsable de Música (lista solo a quien no tiene cuenta), Coordinación y Admin.
- [x] ~~Equipo y Disponibilidad como Integrante, Responsable, Coordinación y Pastor: sin medir.~~ Equipo medido como Responsable y Coordinación, Disponibilidad como Responsable, Integrante y Pastor: contraste sin fallas en claro y oscuro; ver abajo el hueco de Disponibilidad.
- [ ] Las 3 fallas E2E del 03/12: atribuidas a pruebas desactualizadas, sin correrlas sobre la versión base.
- [ ] Revisión nativa del trabajo del 03/12: hecha el 04/12 solo para `cb47308`, `dd2db65` y `b66ba15` (aprobados). El resto de los commits sigue sin revisión.
- [x] ~~Ajustes de reuniones: verificar en app, medir y E2E~~ (03/12).
- [ ] Ajustes de reuniones: la hoja de «Guardar como plantilla» desde el editor se probó por E2E, y Contenidos solo como Admin.
- [x] ~~Ajustes de reuniones: sin ver en la app ni con prueba el aviso de «Editar» una serie en Recursos › Contenidos (incluida la serie bloqueada), los avisos «Plantilla guardada» / «No se guardó la plantilla» del editor y un guardado que falla dentro de una hoja.~~ Vistos: aviso de serie (también bloqueada), «Plantilla guardada», «No se guardó la plantilla» y un guardado que falla (la hoja se cierra y se ve el aviso).

### Hallazgos de la pasada por rol (03/12/2026, local)

- [x] ~~Tipos de reunión y tipos de actividad aceptan nombres repetidos y avisan «Cambio guardado» (no hay índice único).~~ La acción ahora los rechaza (sin índice único; lo ya repetido no se toca).
- [x] ~~Contenidos como Coordinación: una serie con reuniones privadas figura «Sin usar todavía» y ofrece «Eliminar»; no se probó qué hace ese botón.~~ La base ya impedía borrarla; ahora dice «Usada en reuniones privadas» y no ofrece «Eliminar».
- [x] ~~«Invitar por correo» sin nadie para invitar: dice «Quienes están en la lista ya tienen cuenta» y «¿No está en la lista?», pero no se ve ninguna lista.~~ Texto sin referencias a una lista y «Agregar a alguien nuevo».
- [x] ~~Una persona del equipo sin cuenta no aparece en «Personas del equipo», solo en «Invitar por correo»; confirmar si es lo buscado.~~ El propietario decidió mostrarlas: aparecen como «Sin cuenta».
- [x] ~~Disponibilidad: la medición da 0 px entre una sección y el panel siguiente; mirar si es un hueco real.~~ Era real (el rango plegado tocaba «Días marcados»): ahora 8 px.
- [x] Base local: tenía migraciones aplicadas a mano sin registrar; se reseteó el 03/12 con OK del propietario.
- [ ] Disponibilidad ofrece dos formas de marcar días (casillas de domingos y calendario): revisar el flujo.

## Cobertura menor señalada por la revisión nativa (04/12/2026)

- [ ] Probar `setTeamMeetingBaseArchived` con dato inválido y con error de la base.
- [ ] Probar `saveTeamMeetingBase` al editar con `id`.

## Cronograma y Calendario: revisión de flujo (04/12/2026), aplicada

- [x] Integrante abre el borrador de la reunión de su equipo (antes, error de página).
- [x] Frase de estado engañosa, filtros siempre vacíos, vuelta a la reunión, título «Cobertura», tarjetas de enlaces sobre el mes y repetidos.
- [x] Borrador de equipo en el mes del Calendario para su equipo (migración `20261224090000`).
- [ ] La vuelta «‹ Calendario» / «‹ Inicio» se pierde al pasar a otra pestaña de la reunión.
- [x] Calendario: el día elegido es una tarjeta dentro de otra y repite «Sin reuniones» y «No hay reuniones este día».
- [x] Calendario: el pliegue de enlaces tiene dos «Cómo funciona» (el Estándar pide uno).
- [ ] Calendario a 768/1280: leyenda de 180 caracteres a la vista y selector de día con 31 opciones (dudas del chequeo).
- [x] Prueba de funcionamiento con los cinco roles (04/12/2026).
- [ ] Falta la prueba RLS de una persona de otro equipo asignada a un borrador de equipo (el mismo filtro la cubre, no está reproducida).
- [x] ~~Generar el primer enlace del teléfono pregunta «¿Regenerar…? El enlace anterior deja de funcionar» aunque no exista ninguno.~~ 04/12/2026.
- [x] ~~La reunión de equipo se llama distinto: su título en Cronograma, «Reunión de equipo · X» en Calendario.~~ 04/12/2026.
- [x] ~~«Mis reuniones» cuenta como propias todas las reuniones de equipo que se pueden leer (también para Admin).~~ 04/12/2026.
- [x] ~~El día del Calendario muestra «Sin tipo» y la cobertura a quien no tiene la pestaña Puestos.~~ 04/12/2026.
- [x] ~~Aplicar `20261224090000` y `20261225090000` al Supabase real~~ 04/12/2026, con OK.
- [x] ~~Integrante con facultades delegadas y datos de cobertura~~ 04/12/2026, decisión del propietario: los sigue viendo.
- [ ] «Mis reuniones» de Admin no incluye una reunión de equipo donde su equipo es solo invitado (salvo que tenga puesto). Origen: revisión de datos de `dbf0afe`.
- [ ] Sin probar: aviso de permiso denegado del Calendario y el contenido de Puestos y Personas.

## Prueba de funcionamiento por rol en pantallas ya reestructuradas (pedida el 04/12/2026, a pedido del propietario)

Con los cinco roles y datos ficticios, informe antes de corregir. Cronograma y Calendario ya tienen la prueba.

- [x] ~~Nueva reunión (`/cronograma/nueva`): cada acción por rol~~ 04/12/2026, informe en [09-nueva-reunion.md](auditoria-pantallas/09-nueva-reunion.md).
  - [x] ~~Grave: un error borra «Reunión habitual», «Tipo» y «Plantilla», y la reunión se crea sin ellos.~~ Corregido el 04/12/2026.
  - [x] ~~Grave: la reunión habitual no trae su horario.~~ Corregido el 04/12/2026.
  - [x] ~~Grave: «Repetir cada semana» ignora la reunión habitual sin avisar.~~ Ahora lo rechaza y lo explica (04/12/2026).
  - [ ] Que una serie semanal pueda salir de una reunión habitual: necesita migración (origen: arreglo del 04/12/2026; hoy se rechaza la combinación).
  - [ ] Sin probar en pantalla: «Equipo» de «Nueva reunión de equipo» tras un error, con más de un equipo propio.
  - [x] ~~Menores 4 a 7 del informe.~~ Corregidas el 05/12/2026.
- [x] ~~Ajustes de reuniones (`/cronograma/catalogos`): cada fila y su hoja.~~ 04/12/2026, informe en [10-ajustes-reuniones.md](auditoria-pantallas/10-ajustes-reuniones.md).
  - [x] ~~Grave: «Actualizar plantilla» la reemplaza sin confirmar.~~ Ahora pide confirmación (04/12/2026).
  - [x] ~~Grave: un campo escrito y no agregado se pierde al crear el tipo de actividad.~~ Ahora no guarda y lo dice (04/12/2026).
  - [ ] Los campos propios de una actividad, en el editor: revisar si un campo escrito y no agregado también se pierde (origen: arreglo del 04/12/2026).
  - [x] ~~Medias 3 a 6 y menores 7 y 8 del informe.~~ Corregidas el 05/12/2026.
  - [ ] Textos propuestos en el informe (sin decidir).
  - [ ] Dos habituales idénticas guardadas a la vez, o antes del arreglo, siguen siendo posibles: la regla la controla la app, no la base (origen: arreglo del 05/12/2026).
  - [ ] Sin probar en pantalla: «Renombrar» y «Crear borradores» dentro de una plantilla con error (cubierto por pruebas de la acción).
  - [ ] Sin probar: aplicar una plantilla sin actividades (el código vacía la reunión) y eliminar un tipo de actividad en uso.
- [x] ~~Equipo (`/mi-area/equipo`): agregar persona, reuniones habituales, gestión y disponibilidad.~~ 05/12/2026, informe en [11-equipo.md](auditoria-pantallas/11-equipo.md).
  - [x] ~~Grave: «Quitar como Responsable» no confirma y deja a la persona sin acceso al equipo.~~ Corregido el 05/12/2026 (sin commit): pregunta antes y la persona queda como Integrante.
  - [ ] Aplicar al Supabase real `20261227090000_responsible_stays_member.sql` (con OK del propietario); hasta entonces producción sigue sacando a la persona.
  - [ ] «Retirar la propuesta» quita el cargo sin preguntar si la persona aceptó con la pantalla ya abierta (origen: revisión de permisos del 05/12/2026).
  - [x] ~~Coordinación no puede quitar del equipo el acceso de un Integrante en equipos que gestiona (origen: revisión de permisos del 05/12/2026; decidir junto con sumar y quitar).~~ Corregido el 05/12/2026 (sin commit).
  - [x] ~~Grave: sumar y quitar del equipo solo cambian el acceso, no quién lo integra (decisión del propietario).~~ Corregido el 05/12/2026 (sin commit).
  - [ ] Admin no tiene ningún enlace a Equipo (decidir si se agrega).
  - [x] ~~Medias 3 a 8, menores 9 y 10 del informe.~~ Corregidas el 05/12/2026.
  - [ ] Pantalla y textos del informe (sin decidir).
  - [ ] Formaciones: el «Formación guardada.» anterior sigue arriba cuando el intento siguiente se rechaza (origen: arreglo del 05/12/2026).
  - [ ] Al cancelar una invitación no se muestra confirmación: la fila cambia de estado (origen: arreglo del 05/12/2026).
  - [ ] Después de «Agregar al equipo» desde «Invitar por correo» sigue «Podés invitarla ahora» aunque ya se invitó (origen: arreglo del 05/12/2026).
- [x] ~~Ficha de persona › Equipos: rol, funciones, quitar y agregar equipo.~~ 05/12/2026, informe en [12-ficha-equipos.md](auditoria-pantallas/12-ficha-equipos.md).
  - [x] ~~Grave: quitar del equipo a un Responsable como Coordinación o a sí mismo lo deja siendo Responsable.~~ Corregido el 05/12/2026 (sin commit).
  - [x] ~~Grave: Coordinación quita a un Integrante y le queda el acceso (decidir junto con sumar y quitar de Equipo).~~ Corregido el 05/12/2026 (sin commit).
  - [x] ~~Medias 3 a 6 y menores 7 y 8 del informe.~~ Corregido el 05/12/2026 (sin commit).
  - [ ] Aplicar al Supabase real `20261228090000_team_list_and_access_together.sql` junto con el deploy (con OK del propietario).
  - [ ] Al guardar el rol de un Responsable (con confirmación) la hoja queda abierta y el aviso queda detrás (origen: arreglo del 05/12/2026).
  - [ ] «Solo participa» sigue dejando a alguien en la lista y sin acceso: decidir si se mantiene.
  - [ ] Un Responsable suspendido sale de la lista y conserva el rol; la pantalla solo lo avisa a Admin.
  - [ ] Quien solo tiene «Asignar puestos», al quitar a alguien, también le quita facultades y la propuesta pendiente de Responsable: confirmar.
  - [ ] Cuentas que hoy ya tienen lista y acceso desparejos: decidir si se emparejan.
- [ ] Prueba intermitente: `offline-theme.spec.ts` «system light» falló una vez en la suite completa (ya había datos sin conexión guardados) y pasó sola, 8 de 8 (05/12/2026).
- [x] ~~Mi área (`/mi-area`): tareas, puestos, propuestas e indicaciones.~~ 05/12/2026, informe en [13-mi-area.md](auditoria-pantallas/13-mi-area.md).
  - [x] ~~Grave: «Marcar Listo · Coordinación» (y su «Reabrir») se ofrece en tareas sin persona que cierre y la base lo rechaza.~~ Corregido el 05/12/2026 (sin commit).
  - [x] ~~Medias 2, 3, 4 y 6 y menores 7 a 11 del informe.~~ Corregidas el 05/12/2026 (sin commit).
  - [x] ~~Media 5: decidir si «Lista» se acepta con tareas necesarias sin hacer.~~ No se acepta (05/12/2026).
  - [x] ~~Probar bandeja de borradores, Colaborador de Programa, reunión pasada, fecha límite, recordatorios y escritorio.~~ 05/12/2026 (13-mi-area.md, segunda pasada).
  - [ ] Media: el Colaborador de Programa no puede proponer tareas a otros equipos (origen: segunda pasada de Mi área, 05/12/2026).
  - [ ] Menores de la segunda pasada: borrador en espera no se ve en Inicio y Admin no recibe notificación; reunión terminada «No encontramos esa reunión»; fecha límite que parece fecha de la reunión en la notificación de tarea vencida.
  - [ ] Mi área en celular real (necesita el Samsung del propietario).
  - [ ] Aplicar al Supabase real `20261229110000_ready_needs_required_done.sql` y `20261229120000_state_follows_released_and_copied_tasks.sql` junto con el deploy (con OK del propietario).
  - [x] ~~**Alta, anterior:** `list_area_prep`, `get_team_block_notes` y `share_repertoire` sin la puerta de ensayos privados.~~ Cerrado el 05/12/2026 (sin commit). Las funciones de notas y de participación no estaban expuestas.
  - [ ] Aplicar al Supabase real `20261229100000_restore_rehearsal_gates.sql` (con OK del propietario): el hueco existe en producción (verificado el 05/12/2026, solo lectura); hoy sin datos expuestos porque no hay ensayos de equipo.
  - [ ] Programas paralelos: en una reunión hija sin publicar, quien no tiene `plan` (p. ej. el líder de Música) deja de abrir tareas, notas y compartir; confirmar que es lo buscado.
  - [ ] Se puede asignar una tarea de ensayo a alguien que no puede abrirla; la ve en sus pendientes (origen: revisión de permisos del 05/12/2026).
  - [ ] `my_feedback_requests` muestra el título del ensayo a quien salió del equipo y tiene un pedido propio (baja).
  - [ ] Aplicar al Supabase real `20261229090000_task_offers_and_close_match.sql` junto con el deploy (con OK del propietario).
  - [ ] Después de editar o cerrar una tarea la pantalla vuelve arriba (la 7 se corrigió solo para indicaciones).

- [ ] Retirar del todo «Aún no lo sé» (origen: pedido del 04/12/2026): el botón ya no se ofrece, pero quedan el estado `unsure`, sus pastillas, recordatorios y textos para respuestas anteriores. Decidir si pasan a «Pendiente».
- [ ] Responder desde la reunión no muestra «Respuesta guardada»: la tarjeta «Te toca» desaparece (origen: modal del 04/12/2026).
