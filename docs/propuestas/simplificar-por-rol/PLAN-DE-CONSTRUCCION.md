# Plan de construcción: Crono US más simple por rol

Para la sesión de Claude que lo construya. Escrito el 20/12/2026 sobre `main` en `2f9b3ac` (PR #555). Se comprobó leyendo el código; no se abrió la app ni se corrió ningún test.

## Antes de escribir código

**Estado: no está aprobado para construir.** Al propietario le gusta la idea («hasta ahora el plan me copa») y eligió mostrarlo primero a su gente. Preguntale qué dijeron y qué etapa aprueba. Cada etapa se aprueba, se construye y se publica por separado.

Leé en este orden:

1. `AGENTS.md`, `CLAUDE.md` y `docs/STATUS.md`.
2. [README.md](README.md): la idea, las decisiones que cambian, el costo y lo que objetaron los jueces.
3. [index.html](index.html): los 30 dibujos. Cada uno tiene dirección propia (`index.html#w4`). Se generan con `node docs/propuestas/simplificar-por-rol/generar.mjs`; no edites el HTML a mano.
4. `DESIGN.md`, solo «Estándar de pantalla», «Revisión de flujo» y las partes de las pantallas de tu etapa.
5. [PLAN-DE-TRABAJO.md](PLAN-DE-TRABAJO.md), si necesitás la evidencia de una afirmación.

Esta carpeta está solo en la rama local `claude/boceto-simplificar-por-rol-b503aa`. Creá la rama de trabajo desde el último `origin/main` y traé de ahí esta carpeta.

Si el código ya no coincide con este plan, vale el código: decilo y corregí el plan.

## Reglas que no se negocian

- El menú y la Bandeja muestran; **no dan permisos**. Cada página y cada función de la base siguen decidiendo quién entra.
- Una nota con menciones solo la ven quien la escribió y los mencionados. En la lista no va su texto.
- El nombre oculto de quien predica sigue oculto.
- Nada se lee «al día» si falló una lectura: se dice que no se pudo cargar, como hace hoy `respuestas/page.tsx`.
- Los enlaces viejos (correos, avisos guardados, favoritos) siguen abriendo lo que corresponde.
- Un cambio aprobado se registra en `DESIGN.md` y `docs/DECISIONS.md` en el mismo cambio que lo construye. Antes, no.
- Push, PR, fusión y migraciones a la base real: según las reglas vigentes y con el OK del propietario.

## Orden

| Etapa | Qué | Dibujos | ¿Base? | Depende de |
| --- | --- | --- | --- | --- |
| A | Música y Multimedia ven siempre su pestaña | 23 a 25, 30 | No | — |
| B | Bandeja, barra y «Más» | 1 a 5, 9, 11, 14 a 18, 20 a 22 | No, en principio | — |
| — | Probar con personas y frenar | — | — | A y B publicadas |
| C | «Usar una formación» en Equipo | 27, 28 | No | Prueba |
| D | Cargar el mensaje dentro de su actividad | 26 | No | Prueba |
| E | Pasar las diapositivas a Multimedia | 25, 26 | **Sí**, migración y `rls-reviewer` | D y un sí expreso |
| F | Inicio en tres bloques | 6 a 8, 10, 13, 19 | No | B y lo aprendido en la prueba |

## Qué usar y qué no

| Usar | No usar |
| --- | --- |
| Los componentes que ya contestan: `ConfirmTab`, `AvailabilityQueries`, `InvitationOffers`, `RehearsalInvites`, `ResponsibleProposals`, `FeedbackView` | Otra forma de contestar un turno, una fecha o un pedido |
| Las acciones de servidor actuales, importadas desde donde están: `pedidos/actions.ts`, `notas/actions.ts`, `avisos/actions.ts`, `confirmation-actions.ts` | Copias de esas acciones en la carpeta nueva |
| Los lectores actuales: `src/lib/respuestas.ts`, `my-invitations.ts`, `entre-equipos.ts`, `review-inbox.ts`, `por-aprobar.ts` | Una tabla nueva de «cosas de la bandeja»: lo pendiente sale del estado real |
| `SheetDialog`, `TapRow`, `TapList`, `StatusPill`, `EmptyState`, `DraftForm` y los tokens de `src/app/tokens.css` | Dependencias, colores o componentes base nuevos |
| `roleMenu` en `src/lib/nav.ts` para el menú | Condiciones por rol sueltas en las pantallas |
| `redirects()` de `next.config` para las direcciones retiradas, como en `tests/retired-routes.test.ts` | Dejar dos pantallas vivas para lo mismo |
| Los dibujos para estructura, textos y orden | El HTML o el CSS de los dibujos dentro de la app |

## Etapa A · Pestañas de Música y Multimedia

**Resultado:** quien integra Música ve «Música» en cada reunión que puede abrir, aunque no haya canciones. Igual Multimedia con «Material».

**Dónde:** `src/lib/meeting-nav.ts`: `musicaMaterialTabs`, `withMaterialAccess`, `loadMeetingContents`, `contenidoLinks`.

**Cómo:**

1. Separar dos preguntas que hoy son una: «¿esta pestaña es de tu equipo y la podés leer?» y «¿tiene algo cargado?».
2. La barra de pestañas de la reunión usa la primera. Los atajos «Ver la música» y «Ver el material» de Inicio y «Te toca» siguen usando la segunda.
3. Para saber si puede leer el setlist alcanza con que `repertoire_song_counts` devuelva la fila de la reunión, aunque `songs` sea cero o `null` (los dos casos van al test). Si la lectura falla o la fila no está, no se dibuja la pestaña. Con `get_material`, lo mismo si da error.
4. En `/repertorio/[id]` ya existe el vacío «Todavía no hay canciones en este setlist» y el botón depende de `data.canWrite`. No hay que tocarlo, solo comprobarlo con nivel «Solo ve».
5. Multimedia conserva lo que tiene: letras, copiar, descargar para ProPresenter, revisar letras y biblioteca. **No** ve la pestaña «Música» ni los acordes. Plegar las canciones (dibujo 25) es optativo: no lo hagas sin que lo pidan.

**Tests:** `tests/meeting-contenido-tabs.test.ts`, `tests/material-access.test.ts`, `tests/meeting-te-toca.test.ts`. Primero en rojo: reunión vacía con integrante de Música; con Multimedia; sin permiso para leer; atajos de Inicio sin cambios.

**Listo cuando:** un integrante de Música carga la primera canción de una reunión sin pasar por Recursos, y otro de Sonido no ve pestañas nuevas.

## Etapa B · Bandeja, barra y «Más»

Es la grande. Construila en tres partes, pero **publicalas juntas**: a medias quedan dos lugares para lo mismo.

### B1 · La pantalla `/bandeja`

Pestañas `?tab=responder`, `leer` y `enviado`. Sin `tab`, abre en Responder.

**Responder** se arma con el estado real, no con los avisos. Así, lo que ya se contestó en otro lado desaparece solo.

| Cosa | De dónde sale | Qué ofrece |
| --- | --- | --- |
| Turno propio | `loadConfirmar` | Confirmar, No puedo, Aún no lo sé |
| Reemplazo que te proponen | `loadConfirmar` (`proposals`) | Lo de hoy |
| «¿Podés el…?» | `list_my_availability_requests` | Puedo, No puedo |
| Invitaciones y propuestas | `loadInvitations` | Lo de hoy |
| Pedido que podés contestar | `requestsIn(…, "me-piden")` | El formulario de `/pedidos`, ahí mismo |
| Feedback | `loadFeedbackPending` | Abre el formulario actual |
| Borrador para aprobar | `list_pending_reviews` (quien publica) | Abrir el editor |
| Borrador que te devolvieron | Aviso `review_returned`; comprobar antes si sigue devuelto | Abrir el editor |
| Persona que quiere sumarse | `loadTeamRequestInbox` y `loadTeamPersonRequests`, por cada equipo del que es Responsable (`mi-area/page.tsx` hoy lee uno solo) | Abre Equipo › Personas de ese equipo |
| Cuenta por aprobar | `loadPorAprobar` (Admin) | Abre la ficha |
| Alguien de tu equipo no puede | Puesto que sigue rechazado y sin reemplazo | `/cronograma/:id/personas?asignar=…` |

- Orden: primero lo que tiene fecha de reunión, de la más cercana a la más lejana; después lo demás.
- Para ordenar cosas distintas hace falta una lista común. Que sea una función pura (`src/lib/bandeja.ts`) que reciba lo leído y devuelva tipo, fecha y clave; cada tipo se dibuja con su componente de siempre. `ConfirmTab` hoy dibuja todas las reuniones juntas: hay que separar su tarjeta, sin cambiarla.
- «Ya contestaste · N» va plegado al pie y conserva «Cambiar». Resuelve el pendiente del 20/12 sobre las ocho tarjetas ya respondidas.
- «Responder por otras personas» sigue disponible para quien ya puede.
- **Sin resolver:** no confirmé una lectura única de «sigue rechazado y sin reemplazo» para Coordinación y Responsable. Inicio usa `coverage_matrix` y `team_stepped_down`; buscá primero ahí. Lo mismo con `live_replacement_needed`.

- Sumá `bandeja/loading.tsx`. Si falla una lectura, se avisa solo en esa parte y el resto se ve, como en `respuestas/page.tsx`.

**Leer** junta avisos y notas por día.

- Salen de acá los avisos cuyo asunto ya está en Responder: `assigned`, `schedule_changed` y `reminder_pending` sin contestar, `availability_asked`, `request_received`, `review_pending`, `review_returned`, `team_person_requested`, `account_review_requested`, `planner_*` sin resolver, `live_replacement_*`, `invitation_*` y `responsible_proposed` pendientes. Si el asunto ya se resolvió, el aviso queda como lectura.
- `note_received` y `note_reply` no se muestran aparte: se muestra la nota.
- Los demás avisos informan. Revisá uno por uno los de la lista `noticeKind` (`src/lib/notifications/model.ts`) y escribí un test que falle si aparece un tipo nuevo sin clasificar.
- Un aviso y una nota tienen «leído» distinto. «Marcar leídos» marca avisos; una nota se marca al abrirla, como hoy. Decilo en el texto del botón si queda confuso.
- Hoy abrir `/pedidos` marca leídos sus avisos (`markRequestNoticesRead`) y contestar también. Conservá las dos cosas al mostrar y contestar el pedido en la Bandeja; si no, el punto queda prendido para siempre. Va con test.
- Conserva los anteriores, las notas archivadas y el botón para agregar al calendario.

**Enviado:** tus notas y pedidos con su estado; «Resueltos» plegado (las notas archivadas quedan al pie de Leer); «De otros equipos» plegado para quien hoy ya los ve.

**Botón de arriba:** sale de quién puede mandar hoy, no del rol escrito a mano: `team_note_candidates` para notas y `pastor_recipients` para pedidos, que fallan si la persona no puede. Si una lectura falla, ese botón no se muestra. Solo notas, «+ Nota»; solo pedidos, «+ Pedido»; las dos, «+ Nuevo» con una hoja de dos filas; ninguna, sin botón. Se reusan los formularios y borradores actuales.

### B2 · El número

- Cuenta lo de Responder. Si no hay nada y queda algo sin leer, un punto.
- Va en «Bandeja» de la barra y del menú de computadora, con nombre accesible («Bandeja, 4 esperan respuesta»).
- **Recomendado:** una ruta de solo lectura que use los mismos lectores que la pantalla, y que la barra consulte aparte. Así el número y la lista no se contradicen, la pantalla no espera y no hace falta migración. Conservá lo de `notice-bell.tsx`: reutilizar 30 segundos y refrescar al volver o al contestar.
- Sin sesión, 401; `Cache-Control: no-store`; fuera de la copia sin conexión.
- Si falla, no muestra número; nunca un cero. Va con test.
- Medí antes y después cuánto tarda abrir Inicio. Solo si la ruta resulta lenta, proponé una función en la base.

### B3 · Menú y direcciones

- `src/lib/nav.ts`: `respuestas` pasa a `bandeja`; `member.work` y `pastor.work` pasan a `cronograma`; `member.links` suma `miArea` (esa clave es `/mi-servicio`, no `/mi-area`); salen `notas` y `pedidos` de enlaces, grupos y pestañas. Revisá también `enVivo`: reemplaza al tercero y ese tercero tiene que aparecer en «Más», como hoy.
- Con varios roles, manda el más alto, como hoy. Quien no tiene rol ve la misma barra.
- Se van `NoticeBell` del encabezado, la fila Avisos de «Más» y `entre-equipos-tabs.tsx`, recién cuando nada los use (`npm run knip`).
- Direcciones viejas, conservando sus parámetros:

| Antes | Ahora |
| --- | --- |
| `/respuestas`, con cualquier `tab` | `/bandeja?tab=responder` |
| `/avisos` | `/bandeja?tab=leer` |
| `/notas`, `ver=archivadas`, `archivadas=1` | `/bandeja?tab=leer`; `ver=enviadas` a `enviado` |
| `/pedidos`, `ver=me-piden` | `/bandeja?tab=responder`; `ver=pedi`, `ver=resueltos` y `respondidos=1` a `enviado` |
| `/confirmaciones` (ya redirige) | Directo a `/bandeja?tab=responder`, sin doble salto |
| `/notas/[id]` | Queda igual; «‹» vuelve a Bandeja |

- `meeting`, `notice`, `ok`, `error`, `oferta`, `responsable` y `ensayo` no se pierden: de eso dependen los mensajes después de contestar. Las reglas con `ver`, `archivadas` o `respondidos` van antes que la general (`has` en `next.config.ts`). Un test por fila, con y sin parámetros, y uno que fije qué `tab` gana cuando el enlace viejo ya trae uno.
- En Responder todo va en una sola lista: un enlace viejo con `tab=feedback` o `tab=disponibilidad` tiene que llevar a esa tarjeta, por ejemplo con un ancla.
- Unos 35 archivos de `src/` nombran esas rutas. Buscalos con `grep -rnE '/(respuestas|avisos|pedidos|notas)([^a-z-]|$)' src` y actualizalos; las redirecciones son para lo que está afuera. Ojo con `notifications/model.ts` (de ahí salen los enlaces de los avisos), `confirmation-actions.ts`, `answer-back.ts`, `back-to.ts`, `pantalla-estandar.ts`, `onboarding.ts`, `assignment-email.ts` y `feedback/email.ts`.
- Sacá el choque de nombres: la carpeta `bandeja` de `NoteFolder` pasa a llamarse de otra forma.
- En Inicio, en esta etapa, solo se agrega la fila «Días que puedo servir» en «Tus próximas fechas». Es la compensación por sacar «Mi servicio» de la barra: no la dejes para después.

**Tests:** unos 60 archivos de `tests/` nombran estas rutas o el menú. Empezá por `nav`, `respuestas*`, `entre-equipos`, `notice-lanes`, `inbox-order-pages`, `member-answers`, `mas-page` y `retired-routes`. Que un test cambie de dirección está bien; que pierda una comprobación, no.

**Listo cuando:**

- Con los seis roles, cada cosa pendiente aparece una sola vez en la Bandeja y el número coincide con la lista.
- Contestar desde Inicio, desde la reunión o desde la Bandeja la saca de los tres lugares.
- Un correo viejo abre lo que corresponde.
- Nadie ve un pedido, una nota o un botón que antes no podía ver.
- Está medido a 360 px, claro y oscuro, con `scripts/medir-aire.mjs` y `scripts/auditar-diseno.mjs`.

## Etapa C · «Usar una formación»

- «Por resolver» se dibuja en `src/components/meeting/positions-missing.tsx`, que usa `mi-area/page.tsx` (la pantalla «Equipo»). Ahí va un botón de contorno debajo de la lista, solo para el Responsable, si tiene formaciones con personas y hay puestos sin cubrir.
- Abre una hoja con sus formaciones; la fecha es la de la reunión elegida.
- Reusá `consultFormation` y `request_availability_from_formation`. Hoy la acción vuelve a la pestaña Disponibilidad: sumale el regreso a Equipo con la misma reunión, para el éxito y para cada error.
- Mostrá los avisos que ya da `PostWarnings` (puestos que no existen o ya están cubiertos).
- **Nunca asigna directo.** Quien dice que puede queda en el puesto, si está libre.
- Para Música y Multimedia, sumá la fila «Setlist» o «Material» en la preparación.
- La pantalla actual de Formaciones y la consulta desde Disponibilidad quedan igual.

## Etapa D · El mensaje dentro de su actividad

- `src/components/editor/detail-panel.tsx`, sección «Mensaje»: arriba «Nuevo mensaje» (título, predicador, diapositivas) y abajo «Elegir uno ya cargado». El patrón es `PasteLink`, que crea un enlace sin salir del editor.
- Reusá la acción de `cronograma/contenidos/actions.ts`. Si el mensaje se guardó pero falló el predicador, devuelve `savedId`: reintentá con ese dato para no duplicar.
- Predicador y «Ocultar el nombre del predicador» salen de `preacher_controls`, igual que en `catalog-form.tsx`.
- **Cambia una decisión:** hoy ocultar y elegir a quien predica se hace «no dentro del bloque» (`docs/DECISIONS.md`, «Único lugar» y la línea siguiente). Decíselo al propietario al pedir el OK. Ocultar lo ve solo quien ya puede; quien no puede ver el nombre no lo muestra ni lo borra.
- Avisá, como el enlace, que falta guardar la reunión para conservarlo.
- Recursos › Contenidos sigue para editar, borrar, series y volver a usar.

## Etapa E · Pasar las diapositivas a Multimedia

**Pedí antes un sí expreso:** cambia la decisión de que el material de la prédica queda en el espacio del Pastor y Multimedia se lo pide.

- Casilla sin marcar: «Pasar las diapositivas a Multimedia». Copia solo el enlace como enlace de la actividad (`add_block_link`); Admin y Coordinación ya pueden hacerlo y queda con área `production`. Lo lee quien puede cargar en Multimedia; quien tiene «Solo ve» hoy no recibe enlaces: no lo cambies sin preguntar.
- Multimedia **no** lee el mensaje. No le des `read_content` ni sumes el mensaje a `get_material`.
- `get_material` no lista una actividad que solo tiene enlaces: hace falta una migración aditiva que la incluya, sin estado «Nuevo» ni «Preparado». Esa función fue modificada por migraciones posteriores (`20261031100400`, `20261126130000`): partí de la definición vigente con `pg_get_functiondef`, nunca del cuerpo original, y comprobá que las letras y `contentVersion` no cambian. Creala con `npm run migracion:nueva` y pasala por `rls-reviewer`.
- Definí con el propietario qué pasa si después cambia el enlace del mensaje, y si se pasa en borrador o recién al publicar.
- Tests de acceso: Multimedia ve el enlace y no el mensaje ni el nombre; otro equipo no ve nada.

## Etapa F · Inicio en tres bloques

No la empieces sin los resultados de la prueba: quizás alcance con menos.

- **Ahora:** una tarjeta. `ahoraKind` y su orden no cambian: lo propio va antes que completar el equipo. Las consultas se ven de a una.
- **Para hacer:** hasta cinco filas. Arriba, «N cosas esperan tu respuesta», que va a la Bandeja; después lo que falta cubrir y las tareas, con su reunión y día.
- **Tus fechas:** las tres próximas y «Días que puedo servir». Quien no tiene puestos ve las próximas reuniones.
- «Primeros pasos» y «Tu primera reunión» siguen solo para quien recién empieza.
- Salen «Equipos», la fila «Equipo» y «Próximas» repetida. Antes de borrar cada bloque, anotá dónde queda lo que mostraba.

## Cómo entregar cada etapa

1. Mostrá la revisión de flujo de `DESIGN.md` y esperá el OK.
2. Test en rojo por cada regla pedida, después el código.
3. Recorrido en la app local con cada rol que toca la etapa; usá `127.0.0.1`, no `localhost`.
4. Medición a 360 px, claro y oscuro, y en escritorio.
5. `npm run verify` una sola vez, sobre el commit final, por `vigia-run.py`. Antes, preguntá «¿Activo el vigía?».
6. Actualizá `docs/STATUS.md`, `docs/DECISIONS.md`, `DESIGN.md` y `docs/PENDIENTES.md`.
7. Contale al propietario, en corto y sin palabras técnicas, qué cambió y qué no se pudo comprobar.

## Qué preguntarle al propietario

De a una, cuando llegue su etapa:

1. ¿Qué dijeron las personas, y «Bandeja» se entendió? Si no, se cambia el nombre antes de B.
2. ¿Aprobás la etapa A? ¿Y la B?
3. Antes de E: ¿las diapositivas de la prédica pueden pasar a Multimedia?
4. Antes de F: ¿Inicio sigue largo, o con la Bandeja alcanzó?

## Revisión de este plan

Dos jueces lo compararon con el código por separado y se corrigió lo que marcaron: enlaces viejos sin destino, el punto que podía quedar prendido, dónde está «Por resolver», la función que cambió después de creada y una decisión sin nombrar. Las correcciones no volvieron a los jueces. Nada se probó en la app.

## Mensaje para abrir la otra sesión

> Leé `docs/propuestas/simplificar-por-rol/PLAN-DE-CONSTRUCCION.md`. Está en la rama local `claude/boceto-simplificar-por-rol-b503aa`. No construyas nada todavía: decime en pocas líneas qué etapa sigue, qué falta aprobar y haceme una sola pregunta.
