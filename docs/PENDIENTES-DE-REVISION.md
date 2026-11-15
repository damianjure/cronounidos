# Pendientes de revisión

Hallazgos de `code-review` y `simplify`. Solo están registrados: **nada de esto está arreglado**. Al resolver un punto, tachalo y anotá el commit.

- **Parte 1:** commit `754f434` («fix: pendientes urgentes de la pasada en Android», 14/11/2026).
- **Parte 2:** auditoría de todo el código (14/11/2026): 10 agentes en lectura (Sonnet 5.5), uno por área, aplicando las dos revisiones. Son ~140 hallazgos. Cada línea lleva: **id** (origen · categoría · severidad) ubicación — hallazgo y costo. «Verificado» = el agente lo confirmó leyendo el código; «inferencia» = plausible pero no reproducido.

Origen general: [informe de la pasada](informes/PASADA-ANDROID-2026-11-14.md) y [PENDIENTES.md](PENDIENTES.md).

## Resumen de la auditoría completa

| Área | Hallazgos | Altos |
| --- | --- | --- |
| Ingreso y sesión | 12 | 0 |
| CSS y tokens | 12 | 1 |
| Administración y personas | 15 | 1 |
| Componentes del editor | 15 | 2 |
| Mi área, inicio, disponibilidad, confirmaciones | 15 | 0 |
| Cronograma y `lib/editor` | 14 | 0 |
| En vivo | 15 | 2 |
| `src/lib` y componentes compartidos | 16 | 1 |
| Contenidos y comunicación | 15 | 0 |
| Base de datos, scripts y service worker | 12 | 0 |

**Los 7 de severidad alta, para atacar primero:** EDIT-1, EDIT-2 (el editor pierde o rechaza guardados), VIVO-1, VIVO-2 (suplente y «Tomar el control»), ADM-1 (la ficha borra cargos de equipos archivados), ESTILOS-1 (arrastre táctil, ya conocido) y COMP-1 (la copia offline se pierde si falla el guardado).

**Correcciones al informe de la pasada que salieron de la auditoría**
- «Tomar el control» **no es un no-op**: el servidor rechaza con un mensaje, pero se pinta en un banner arriba de la página, lejos del botón (VIVO-2).
- «Suplente del control» solo ofrece «Sin suplente» por **cuatro causas encadenadas**, no una (VIVO-1).
- Tras un «No disponible» **sí existe** camino para reemplazar: en `/cronograma/[id]/puestos` («Reemplazar») y, con la reunión en curso, el reemplazo en vivo. Falta solo enlazarlo desde la tarjeta (ver CONF, nota inicial).
- «Interrumpir y reanudar» **existe** como «Interrumpir jornada» / «Reanudar la jornada» / «Cerrar jornada».
- Nada impide **2 Responsables** por equipo en la base (DB-1): relevante para la decisión pendiente.

---

# Parte 1 — Commit 754f434

## Con riesgo para el uso real

- [x] **La confirmación depende de JavaScript** *(T1, 15/11/2026: `fieldset disabled` hasta hidratar; el `confirmed=1` del servidor sigue pendiente)* (`code-review`, corrección). `src/components/confirm-form.tsx`: si se toca «Eliminar nota y respuestas» o «Quitar del equipo» antes de que la página termine de cargar (conexión lenta en el celular), el formulario envía la acción directo y borra sin preguntar. Opciones: dejar el botón deshabilitado hasta que cargue, o confirmar también del lado del servidor (paso intermedio).
- [x] ~~**Faltan `docs/STATUS.md` y `rls-reviewer`** (`code-review`, convenciones). `CLAUDE.md` pide actualizar `docs/STATUS.md` con cada cambio de estado y usar el agente `rls-reviewer` en cambios de acceso a datos. El commit `754f434` toca la función con permisos `create_member_link` (migración `20261201090000`) y no hizo ninguna de las dos cosas.~~ Hecho en T0 (15/11/2026): `rls-reviewer` aprobó sin bloqueos y STATUS anotado.

## Calidad de las pruebas

- [x] ~~**Test real de `ConfirmForm`** (`code-review`, cobertura). `tests/confirm-form.test.tsx` solo comprueba el HTML estático. Falta cubrir: cancelar no envía, confirmar envía una sola vez, y se conserva el botón que envió (`submitter`).~~ Hecho en T0 (15/11/2026): `tests/confirm-form.test.ts` sobre `src/lib/confirm-submit.ts`; el `.tsx` anterior no corría (Vitest solo incluye `.ts`/`.mjs`).

## Alcance del arreglo

- [ ] **Otros borrados sin confirmar** (`code-review`, altura; `simplify`). Siguen borrando de un toque: «Eliminar plantilla» de bloque, «Eliminar tipo» y «Eliminar» en `src/app/(interno)/cronograma/catalogos/page.tsx`. Conviene un camino común (opción `confirm` en los botones «danger» o una lista de acciones destructivas con su test) en vez de envolver formularios uno por uno.

## Limpieza

- [ ] **Un diálogo por integrante** (`code-review`, eficiencia; `simplify`). En `src/app/(interno)/personas/page.tsx` hay un `ConfirmForm` por integrante y por equipo, cada uno con su propio estado de diálogo. Probar con un solo diálogo compartido por la lista.
- [ ] **Texto duplicado** (`simplify`). Las consecuencias de «Quitar del equipo» están en la descripción del diálogo y en el párrafo visible de abajo. Dejar una constante.
- [ ] **Simplificar `ConfirmForm`** (`simplify`). El reinicio de `approved.current` está dos veces (al inicio de `onSubmit` y en el `finally`), y el cast `submitter as HTMLElement | undefined` es innecesario.

## Ya resuelto en el mismo commit

- Los jueces A y B (Sonnet 5.5) detectaron que `ConfirmForm` perdía el botón que envió y podía dejar la marca de «confirmado» puesta si el navegador rechazaba el envío: corregido antes de commitear.

---

# Parte 2 — Auditoría de todo el código (14/11/2026)

## A. En vivo (`src/components/live`, `src/lib/live`, `en-vivo/`)

- [ ] **VIVO-1** (code-review · corrección · **alta**) `live-console.tsx:1087-1101, 541-551` y `en-vivo/[id]/actions.ts:174-196` — «Suplente del control» solo ofrece «Sin suplente»: (1) el selector se muestra con `canStartClose || canLead` pero `live_control_candidates` y `set_live_substitute` exigen más (Forbidden), y `readLiveCandidates` devuelve `[]` sin decirlo (`if (error) return []`); (2) la lista sale de `live_handover_eligible` (cesión) pero el servidor valida con `user_is_live_delegate` (otra regla): incluye Responsables de otros equipos (dan «Invalid substitute») y deja afuera a Integrantes de Programa sin confirmar; (3) los candidatos se cargan solo en `onFocus` y solo si la lista está vacía; (4) la misma lista se reutiliza para «Ceder a…» y no se refresca. Costo: no se puede designar suplente y la oferta de relevo nunca se activa. Verificado (SQL y código).
- [ ] **VIVO-2** (code-review · corrección · **alta**) `live-console.tsx:1255-1310, 904-908, 563-578` — «Tomar el control» parece no hacer nada: el servidor rechaza («Confirmation required…» / Forbidden) y `controlLive` lo traduce, pero el mensaje va al banner `message` del principio de la página, lejos del botón y fuera de pantalla en el celular. `changeControl` nunca borra `message`. El snapshot no trae «puede tomar», así que el botón se muestra siempre a `canOperate`. Verificado el flujo; que sea la causa de lo que vio el propietario es inferencia.
- [ ] **VIVO-3** (code-review · corrección · media) `live-console.tsx:1322-1348`, `actions.ts:216-224` — «Ceder a…»: la lista incluye a quien cede (elegirse devuelve `ok` sin efecto); un Integrante confirmado que controla ve el desplegable pero la RPC le da Forbidden y el mensaje es genérico; `candidates` se cachea para siempre. Verificado.
- [ ] **VIVO-4** (code-review · corrección · media) `live-console.tsx:297-431`, `actions.ts:105-110,258,291` — el efecto principal depende de `initial.serverNow`; cada `revalidatePath` re-renderiza, desmonta y re-suscribe los canales Realtime y reinicia intervalos: el reloj retrocede unos cientos de ms tras cada «Siguiente» y se pierden broadcasts en el hueco. Verificado en el código.
- [ ] **VIVO-5** (code-review · corrección · media) `src/lib/live/model.ts:188-195`, `live-console.tsx:403-407`, `20261028090000_live_broadcast.sql:34-41` — el esquema del broadcast rechaza `status: "interrupted"` (enum solo `running|finished`): el aviso de interrupción se descarta por el camino rápido. Tampoco hay broadcast para solicitud de interrupción, cesión ni cambios pendientes: pueden tardar ~45–50 s por el sondeo.
- [ ] **VIVO-6** (code-review · corrección · media) `live-console.tsx:183-296` — `refresh` encadena lecturas y escribe estado sin controlar cuál es la más nueva: un refresh viejo puede pisar el control recién tomado (parpadeo «Tenés el control» / «Otra persona tiene el control»). Inferencia (falta de guarda verificada).
- [ ] **VIVO-7** (code-review · corrección · media) `live-console.tsx:759-778, 1858` — en la vista escenario, `advance` no exige `holdsControl`: quien mira ve «Siguiente…» habilitado y recibe error. El servidor protege.
- [x] **VIVO-8** *(T4-a, 15/11/2026: `runLiveAction` borra el aviso al empezar cada acción; el «Sin conexión» de lectura sigue sin borrarse solo al recuperarse)* (code-review · corrección · media) `live-console.tsx:140-147, 287-295, 384-387, 304-306` — `message` solo se borra en `operate`: un «Sin conexión…» o «No se pudo sincronizar…» queda como alerta roja toda la reunión aunque se recupere.
- [ ] **VIVO-9** (code-review · corrección · baja) `live-console.tsx:1364-1397`, `relay.ts:36-47` — «Vence en N s» de la cesión usa `secondsLeft` crudo: el contador de 120 s queda congelado y salta cada 5 s; al llegar a 0 el botón no aparece hasta la próxima lectura.
- [ ] **VIVO-10** (code-review · corrección · baja) `actions.ts:156-178, 66-69, 92-104` — `accept` traduce todo error a «Revisá tu conexión» (oculta «Confirmation required»); `liveSnapshot.parse` (no `safeParse`) puede lanzar después de confirmada la transición.
- [ ] **VIVO-11** (simplify · eficiencia · media) `live-console.tsx:183-296, 322-339, 408-410, 524-540` — cada refresh son hasta 5 RPC en serie; `focus` y `visibilitychange` llaman a `refresh` dos veces; `live_control` refresca sin jitter (todos los dispositivos a la vez en el momento crítico); el sondeo de relevo de 5 s repite `get_live_relay`.
- [x] **VIVO-12** *(T4-a, 15/11/2026: `act` + `runLiveAction` en 8 acciones; `understoodLoss` ahora comprueba `online`)* (simplify · altitud · baja) `live-console.tsx:488-651` — nueve acciones repiten el mismo bloque (`pending/online/try/refresh/finally`) con diferencias accidentales (VIVO-8; `understoodLoss` no comprueba `online`). Un helper `runAction`.
- [ ] **VIVO-13** (simplify · reuso · baja) `src/lib/live/presentation.ts:11-14` vs `model.ts:~219-224` — `startOffsetLabel` reimplementa `startDeviationLabel`; `startDeviationLabel`, `deviationLabel` y `LIVE_LOST_AFTER_SECONDS` no se usan en `src`. El cálculo «Cierre respecto al plan» está inline en el JSX.
- [ ] **VIVO-14** (code-review · corrección · baja) `use-wake-lock.ts:15-36` — `acquire` no es reentrante: dos locks si `visibilitychange` llega con `request` pendiente; el primero se filtra. Inferencia.
- [ ] **VIVO-15** (code-review · cobertura · baja) `tests/take-control.test.ts`, `tests/live-presentation.test.ts`, `tests/e2e-auth/live-control.spec.ts` — ninguna prueba cubre el selector con la RPC en Forbidden, la lista que incluye a quien cede, la discordancia de reglas ni la visibilidad del error de «Tomar el control».
- Nota: si `get_live_resume_options` falla, la sección «Reanudar / Cerrar jornada» desaparece sin error (`live-console.tsx:243-247`): parece que «no hay forma de reanudar».

## B. Componentes del editor (`src/components/editor`)

- [ ] **EDIT-1** (code-review · corrección · **alta**) `meeting-editor.tsx:570-642, 212-216` — `requestPublish` captura `snapshot` y publica con `persist(current, current, true)` después de varios `await` y del diálogo; el autosave sigue activo. Si el diálogo se lee más de 4 s, el autosave sube la versión y la publicación sale con la vieja → conflicto: `optimisticSave` deja en pantalla el snapshot viejo, con `error` (frena el autosave) y sin publicar; los guardados siguientes chocan hasta recargar. Verificado (que el diálogo tarde >4 s es inferencia razonable).
- [ ] **EDIT-2** (code-review · corrección · **alta**) `meeting-editor.tsx:238-247, 1205-1206, 258-263, 2066` — el autosave no se suspende con la hoja «Editar actividad» abierta (celular). Al «Cancelar», se restaura `editBefore` con la versión vieja: «Cancelar» no cancela (el servidor ya tiene lo editado), el snapshot queda sucio y el siguiente guardado da conflicto «otra persona modificó»; además aparece «¿Descartar?» sin cambios nuevos. Verificado.
- [ ] **EDIT-3** (code-review · corrección · media) `meeting-editor.tsx:1206`, `transaction.ts` — «Guardar actividad» usa como `before` el estado previo; si falla la red, `optimisticSave` hace `commit(before)` y borra lo escrito en la hoja. Inconsistente con el resto de los guardados.
- [ ] **EDIT-4** (code-review · corrección · media) `review-panel.tsx:65-92` — `send()` y `giveBack()` hacen `setWorking(true)` sin `try/finally`: si la acción rechaza, los botones quedan deshabilitados para siempre y el error no se muestra.
- [ ] **EDIT-5** (code-review · corrección · media) `meeting-editor.tsx:281-303`, `responsible-picker.tsx:184-191` — `createPerson` sin `try/catch`: un fallo de red no muestra nada, y cada reintento manda un `requestId` nuevo (la idempotencia no protege de crear dos veces).
- [ ] **EDIT-6** (code-review · corrección · media) `meeting-editor.tsx:295, 581, 1654` con `212-216` — `error` es un único estado compartido: errores que no son de guardado (crear persona, vista previa, justificar) apagan el autosave hasta guardar a mano.
- [ ] **EDIT-7** (code-review · corrección · media) `meeting-editor.tsx:212-216, 708, 1303-1306` — el autosave pone `busy` y deshabilita los `fieldset`, incluido el campo con foco: en el celular se cierra el teclado y se pierden teclas. Inferencia (comportamiento del navegador no ejecutado).
- [ ] **EDIT-8** (code-review · corrección · baja) `src/lib/editor/recovery.ts:44-48` — tras error de red se da por «aterrizado» el guardado si el servidor tiene `version === sent.version + 1`, sin comprobar el contenido: si otra persona guardó en ese mismo `+1`, se descartan mis ediciones sin aviso. Inferencia.
- [ ] **EDIT-9** (code-review · corrección · baja) `meeting-editor.tsx:324-347` — `removeWithUndo` siempre selecciona el primer bloque, aunque el borrado no sea el seleccionado: el panel de detalle cambia de actividad sin querer.
- [ ] **EDIT-10** (simplify · reuso · baja) `meeting-editor.tsx:1787-1930`, `editSub` en `364-374` — el helper lo usan 3 de los 8 campos; el resto repite el `map` a mano (~6 copias).
- [ ] **EDIT-11** (simplify · reuso · baja) `block-type-form.tsx:19-133`, `custom-fields.tsx:24-166` — dos mini-formularios «agregar campo» casi idénticos (estado, parseo de opciones, `fieldDefinition.safeParse`, clave duplicada) que ya divergen.
- [ ] **EDIT-12** (simplify · eficiencia · baja) `meeting-editor.tsx:208, 242, 217-236, 1197` — `dirty` hace dos `JSON.stringify` del snapshot en cada render; el estado de arrastre vive en el componente raíz (2148 líneas) y cada `onDragOver` re-renderiza todo. Inferencia (no medido).
- [ ] **EDIT-13** (simplify · eficiencia · baja) `meeting-editor.tsx:577, 587` — `loadPublishPreview` y `loadPublishedBlocks` en serie; con `Promise.all` baja la espera y la ventana de EDIT-1.
- [ ] **EDIT-14** (simplify · simplificación · baja) `meeting-editor.tsx:116-2148` — un solo componente de 2148 líneas: cuatro copias de `setSnapshot` de metadata, tres grupos «Agregar actividad / Tiempo libre / Encabezado» (escritorio y celular, ambos en el DOM) y un panel de detalle de ~850 líneas inline. Extraer `DetailPanel`, `AddActions`, `setMeta(patch)`.
- [ ] **EDIT-15** (code-review · corrección · baja) `parts-editor.tsx:119-126` — el campo «Minutos» redondea y guarda `Number(valor)||0`: «1,5» salta a 2 y borrar lo fuerza a 0; una parte de 30 s se muestra como 1 min.
- Cobertura: no hay test de autosave contra publicación (EDIT-1) ni contra la hoja de edición (EDIT-2).

## C. Administración y personas (`administracion/`, `personas/`, `components/directory`)

- [x] **ADM-1** *(T5-a, 15/11/2026: la ficha reenvía como campos ocultos los cargos de equipos archivados y los muestra en una nota; sin migración, la base ya los acepta; falta el aviso al reactivar un equipo y ADM-2/ADM-3)* (code-review · corrección · **alta**) `administracion/personas/[userId]/page.tsx:56-61,168-181`, `actions.ts:9-11`, migración `20261112120000` — guardar la ficha borra **todos** los `area_roles` de la cuenta, pero el formulario solo lista equipos activos: los cargos en equipos archivados (incluido un Responsable) se pierden sin aviso; si luego se reactiva el equipo nadie lo gestiona. Verificado (la reactivación es inferencia).
- [ ] **ADM-2** (code-review · corrección · media) `personas/[userId]/page.tsx:43-84,111-112`, `actions.ts:31-38` — la ficha envía el estado completo de áreas como reemplazo total, sin versión: si la persona aceptó una propuesta mientras tanto, el guardado viejo borra el cargo recién concedido. Inferencia.
- [ ] **ADM-3** (code-review · corrección · media) `administracion/page.tsx:130-133,423-436`, `actions.ts:88-134` — la lista de «Permisos finos» muestra y permite revocar grants derivados (`source='area_role'`): la persona sigue como Responsable en la ficha pero ya no puede gestionar el equipo hasta el próximo `save_member_access`.
- [ ] **ADM-4** (simplify · eficiencia · media) `administracion/page.tsx:47-137` — ~9 consultas secuenciales independientes antes del `Promise.all`; `directory_access_requests` se pide dos veces con el mismo filtro; la página que se revisa a diario paga ~10 idas y vueltas en cadena.
- [ ] **ADM-5** (simplify · eficiencia · media) `personas/page.tsx:483-493, 274-348` — `AddMembers` recibe la lista completa de personas por cada equipo y hay `filter/find` por persona (cuadrático): con 100 personas y 20 equipos el payload repite 2000 objetos. Indexar con `Map`.
- [ ] **ADM-6** (simplify · reuso · baja) `administracion/page.tsx:307-310` vs `src/lib/area-roles.ts:17-20` — `levelNames` rotula `collaborator` como «Colabora» y el resto de la app «Integrante»: la misma persona con dos nombres.
- [ ] **ADM-7** (simplify · altitud · baja) 6 páginas de `administracion/` y `personas/` — el bloque `requireAccess` + `has_permission(administer)` + `notFound()` está copiado; en las acciones ya existe `requireAdmin` (`src/lib/auth.ts:54`) y no hay `layout.tsx` de administración.
- [ ] **ADM-8** (simplify · simplificación · baja) `personas/page.tsx:97-210, 239-245` — dos esperas en serie (`loadNavContext`, `memberships`) que caben en el lote; `adminResult` y `mayAssign/mayEditTeams/canAdmin` duplicados.
- [ ] **ADM-9** (code-review · corrección · baja) `personas/page.tsx:224-231,245`, `directory-view.tsx:161-170,207-209` — «accesos pendientes» en Personas no coincide con el número de Administración (otra definición).
- [ ] **ADM-10** (code-review · corrección · baja) `administracion/historial/page.tsx:46-62,111-113` — con `?pagina=N` mayor que la última queda «No hay acciones» sin paginación para volver.
- [ ] **ADM-11** (simplify · reuso · baja) `administracion/inline-actions.ts`, `personas/actions.ts`, `invitaciones-actions.ts`, `create-actions.ts` — el patrón `.then(r => r, () => ({error:true}))` y el chequeo «Volvé a ingresar» se repiten ~10 veces; `createPerson` y `sendDirectoryRequest` tragan la excepción de `sendDirectoryInvitation` sin registrarla: un fallo del correo no deja rastro.
- [ ] **ADM-12** (simplify · simplificación · baja) `personas/actions.ts:179-223` — `addTeamMember` no verifica que la persona esté activa y `addTeamMembers` sí: desde escritorio se puede agregar una persona inactiva y desde el celular no.
- [ ] **ADM-13** (simplify · reuso · baja) `directory-view.tsx:88-111`, `reportes/page.tsx`, `diagnostico/page.tsx` — comparador de orden y `Figure`/`figures()`/zona copiados.
- [ ] **ADM-14** (simplify · simplificación · baja) `administracion/page.tsx:394-412`, `reportes/page.tsx:70-82` — dos consultas de reportes en serie, lista de permisos redefinida en cada `.map`, y la revocación muestra la clave cruda (`read_people`) en vez de la etiqueta.
- [ ] **ADM-15** (code-review · cobertura · baja) `tests/member-access-action.test.ts` — sin prueba de que guardar la ficha conserve o avise los roles de equipos archivados (ADM-1) ni de que un grant derivado no se pueda revocar (ADM-3).
- Coherente con la decisión del 14/11/2026: `save_member_access` otorga Responsable directo, cancela propuestas pendientes y notifica.

## D. Mi área, inicio, disponibilidad, ensayos y confirmaciones

- Nota: tras un «No disponible» **sí existe** camino de reemplazo (`/cronograma/[id]/puestos`, «Reemplazar»; en vivo, `liveReplacement`). Falta solo ofrecerlo desde la tarjeta de Confirmaciones.
- [ ] **CONF-1** (code-review · corrección · media) `inicio/page.tsx:261-273, 608-679` — la tarjeta «Tu próxima participación» no filtra por estado: a quien ya confirmó o dijo «no puedo» le sigue mostrando «Por confirmar»; tocar «Confirmo» sobre una fila `unavailable` la deja confirmada sin darse cuenta. `personalSteps` (línea 240) sí filtra.
- [ ] **CONF-2** (code-review · corrección · media) `ensayos/actions.ts:122-125`, `inicio/page.tsx:60-66` — `respondInvitation` redirige con `?ensayo=aceptado|rechazado|error` pero Inicio no lee ese parámetro: la tarjeta desaparece sin mensaje y un error no se nota.
- [ ] **CONF-3** (code-review · corrección · media) `disponibilidad/page.tsx:342-347` — `toLocaleTimeString("es-AR")` sin `timeZone`: en Vercel (UTC) «Respuesta guardada» sale desfasada y con «a. m./p. m.». Usar `timeLabel(value, "America/Argentina/Buenos_Aires")` (`src/lib/date-label.ts:41`).
- [ ] **CONF-4** (code-review · corrección · media) `ensayos/[id]/page.tsx:73,110,114-117` — `manager = !snapshot.error` toma cualquier error como «no gestiona» (un fallo transitorio muestra la vista de solo lectura sin aviso); `inv.error` se ignora; un ensayo `finished`/`cancelled` dice «Publicado».
- [ ] **CONF-5** (code-review · corrección · media) `inicio/page.tsx:361-367, 835-861` — las entradas de `attention` comparten `href` y la lista usa `key={entry.href}`: claves duplicadas (React puede reordenar mal).
- [ ] **CONF-6** (code-review · corrección · media) `disponibilidad/equipo/page.tsx:23-27` vs `availability/dates.ts:49-55` — `errorMessages` no define `asignada` ni `noconsultada`: «Reenviar consulta» sin efecto no muestra nada.
- [ ] **CONF-7** (code-review · corrección · baja) `mi-area/actions.ts:354-363` — `saveMemberFaculties` llama una por una y redirige al primer fallo sin revertir: queda un estado mezclado.
- [ ] **CONF-8** (code-review · corrección · baja) `inicio/page.tsx:302-308, 636-656` — «Confirmo» manda todas las filas de la reunión sin aplicar `splitRows`/`MEETING_POST` de Confirmaciones. Inferencia.
- [ ] **CONF-9** (code-review · convenciones · baja) `ensayos/[id]/page.tsx:93-102`, `ensayos/actions.ts:17` — imprime `query.ok`/`query.error` tal cual vienen de la URL: se puede suplantar texto con la voz de la app (React escapa; no hay XSS).
- [ ] **CONF-10** (simplify · eficiencia · media) `inicio/page.tsx` (varias líneas) — ~15 esperas secuenciales después del `Promise.all`; agrupar en 2 o 3 lotes baja la espera a ~3 rondas.
- [ ] **CONF-11** (simplify · eficiencia · baja) `confirmaciones/page.tsx:214-261` — 4 o 5 viajes en serie; `get_meeting_staffing` (snapshot completo) solo para un booleano `canStaff`.
- [ ] **CONF-12** (simplify · reuso · baja) `inicio/page.tsx:178,243-245,267-269`, `area-prep.ts:219-221` — «hoy en Buenos Aires» por tres rutas; existe `argentinaDate` (`src/lib/schedule-list.ts:5`).
- [ ] **CONF-13** (simplify · simplificación · baja) `inicio/page.tsx:247-254, 344-348`, `staffing/coverage.ts:14-55` — `pendingDates` calculado dos veces; `coverageProgress` y `matrixSummary` repiten la regla de «crítico».
- [ ] **CONF-14** (code-review · corrección · baja) `availability/add-days-form.tsx:16-29`, `disponibilidad/actions.ts:44` — el formulario controlado no se limpia tras guardar: un segundo «Guardar días» duplica el rango. Inferencia.
- [ ] **CONF-15** (simplify · simplificación · baja) `mi-area/page.tsx`, `mi-area/actions.ts`, `ensayos/actions.ts` — `flag` con `Object.keys(...).find`; `level` opcional que luego se rechaza; casts `as never` que ocultan el contrato de la RPC.
- Cobertura: ningún test ejercita CONF-1, CONF-2, CONF-5 ni CONF-6 (inferencia).

## E. Cronograma y `src/lib/editor`

- [ ] **CRONO-1** (code-review · corrección · media) `cronograma/actions.ts:384-394` — si falla `copy_template_area_prep`, redirige a `?plantilla=tareas`, que ninguna página lee: las tareas de área no se copian y la persona no se entera (tampoco ve el toast `creada=1`).
- [ ] **CRONO-2** (code-review · corrección · media) `cronograma/[id]/participantes/page.tsx:74-85` vs `puestos/page.tsx:141-143` — usan orden inverso (`published ?? draft` frente a `draft ?? published`): un bloque nuevo del borrador no aparece en «Participantes». Criterio verificado; consecuencia inferida.
- [ ] **CRONO-3** (code-review · corrección · media) `cronograma/[id]/resumen/page.tsx:174-178` — `s.live` puede ser `interrupted`, pero el Resumen solo distingue `running`/`finished` y dice «Todavía no empezó».
- [x] **CRONO-4** *(T1, 15/11/2026: tipo de actividad, plantilla y tipo de reunión comprueban la fila borrada; `deleteBlockTemplate` usa una RPC y queda aparte)* (code-review · corrección · media) `cronograma/catalogos/actions.ts:80-85,183-188,298-303,281-288` — borrados y update sin comprobar filas afectadas: si RLS filtra o el id no existe, dice «Cambio guardado» sin haber hecho nada. `contenidos/actions.ts:204-211` sí lo hace.
- [ ] **CRONO-5** (code-review · corrección · media) `cronograma/actions.ts:44,169-171,204-206,252,510`, `contenidos/actions.ts:115`, `catalogos/actions.ts:240` — llaman `editorContext()` (que lanza) o `.parse()` sin capturar, contra lo que declara el propio módulo: sesión vencida durante «Crear reunión» o «Guardar» da el error genérico de React; `saveMeeting` lanza ZodError en vez de `{ok:false}`.
- [ ] **CRONO-6** (code-review · corrección · baja) `contenidos/upload.ts:76-86,119-124,151-160` — `discardUploaded` lanza si falla el encolado y se pierde el aviso `cleanup=1`; el archivo queda en el bucket sin cola de limpieza.
- [ ] **CRONO-7** (code-review · corrección · baja) `contenidos/actions.ts:121-131` — al renombrar una serie el servidor lee su propio `count` y lo pasa como `p_expected_count`: la guarda siempre coincide.
- [ ] **CRONO-8** (simplify · altitud · baja) `participantes/actions.ts:63-70`, `puestos/actions.ts:60-78`, `equipos/[teamId]/actions.ts:37-47` — «justificar no disponibilidad y luego asignar» reimplementado en 4 sitios con validación distinta y dos RPC no atómicos.
- [ ] **CRONO-9** (simplify · eficiencia · media) `participacion/page.tsx:54-62` — `for…of teams` con `await rpc` en el bucle: un RPC en serie por equipo (casi todos Forbidden). `Promise.all` como en `puestos/page.tsx:169-179`.
- [ ] **CRONO-10** (simplify · eficiencia · baja) `puestos/page.tsx`, `[id]/page.tsx`, `ver/page.tsx`, `resumen/page.tsx` — ~10 y ~9 lecturas independientes encadenadas; `ver` pide las notas de todo el org y filtra en cliente.
- [ ] **CRONO-11** (simplify · simplificación · baja) `puestos/actions.ts` (6 `await import`), `equipos/[teamId]/actions.ts` (bloque ×5), `participantes/page.tsx:87-123` (`const production = true` con ramas muertas).
- [ ] **CRONO-12** (simplify · reuso · baja) `editor/model.ts:417`, `publish-preview.ts:13`, `presentation.ts:132`, `cronograma/actions.ts:79-88` — tres helpers de plural y `PublishPreview` duplicado a mano como `previewSchema`.
- [ ] **CRONO-13** (code-review · corrección · baja) `catalogos/page.tsx:93,100-107,119-129` — listados truncados en silencio a 50 series y 100 reuniones, y hasta 50 RPC `series_summary` por render.
- [ ] **CRONO-14** (code-review · corrección · baja) `[id]/page.tsx:36`, `puestos/page.tsx:73`, `participantes/page.tsx:44`, `puestos/actions.ts:91,291` — validan el id con `/^[0-9a-f-]{36}$/i` (acepta 36 guiones) en vez de `z.uuid()`: error genérico/500 en lugar de 404.

## F. Contenidos y comunicación (repertorio, canciones, material, recursos, avisos, notas, cobertura, feedback, calendario, pedidos, agenda)

- Sin XSS ni inyección en URLs de canciones y recursos (CHECK https en la base + `safeUrl`); las menciones respetan los equipos elegidos.
- [x] **MC-1** *(T7, 15/11/2026: `;` se escapa como `\;` en el .ics y el test ya no fija el error)* (code-review · corrección · media) `src/lib/calendar/ics.ts:24`, `tests/ics.test.ts:43` — `.replace(/;/g, "\;")` no escapa: en JS `"\;"` es `";"`, así que sale `;` sin barra (RFC 5545 pide `\;`). Un título con `;` puede romper el parseo del calendario. El test fija el error.
- [ ] **MC-2** (code-review · corrección · media) `feedback/page.tsx:80,92-93,137` vs `feedback-form.tsx:26-29,74-76` y AGENTS.md — textos contradictorios sobre quién lee el feedback («solo administradores» / «administración y vos» / «no podés ver lo que escribiste»; la regla dice autora, administradores y mencionados): promesa de privacidad incorrecta justo donde se decide escribir algo sensible.
- [ ] **MC-3** (code-review · corrección · media) `cobertura/personas/page.tsx:36` — `monthRange(month)` sin `try/catch` (sí lo tiene `cobertura/page.tsx:29-34`): `?month=foo` da 500 en vez de 404.
- [ ] **MC-4** (code-review · corrección · media) `notas/page.tsx:32-37,53-58` + `20261118110000_team_notes_review_fixes.sql` — pide candidatos con todos los equipos activos sin tope; la RPC da Forbidden si pasan de 6: si algún día hay más de 6 equipos, el formulario «+ Nueva nota» desaparece sin mensaje. Latente.
- [ ] **MC-5** (code-review · corrección · baja) `material/[id]/page.tsx:106-121` — «Revisé la letra» / «Actualicé en ProPresenter» se muestran sin mirar `canMark` ni `locked`: UI engañosa (la base protege).
- [ ] **MC-6** (code-review · corrección · baja) `cobertura/personas/page.tsx:86-92` — `.slice(0, 30)` recorta puestos vacíos sin avisar.
- [ ] **MC-7** (simplify · eficiencia · media) `repertorio/page.tsx:26-37` — hasta 12 `get_repertoire` (letras de hasta 20000 caracteres, cifrados, notas) solo para contar canciones.
- [ ] **MC-8** (simplify · eficiencia · media) `src/lib/agenda/server.ts:176-212`, `material/[id]/page.tsx:50-64` — cascadas de RPC en serie que son independientes (`personId` ya se conoce).
- [ ] **MC-9** (simplify · eficiencia · baja) `calendario/page.tsx:71-156` — ~5 etapas en serie y dos bucles `for…await`; el mapeo `startLocalTime/teamName` está escrito dos veces.
- [ ] **MC-10** (simplify · eficiencia · baja) `canciones/page.tsx:169` — `song_last_played(p_org)` agrega toda la historia del org en cada carga para mostrar ≤50 canciones; no acepta `p_ids`.
- [ ] **MC-11** (simplify · reuso · baja) `agenda-view.tsx:118,190`, `agenda/server.ts:351`, `agenda/model.ts:246` — `durationSeconds / 60` crudo («7.5 min») mientras `PrintSheet` usa `minutesLabel`: dos formatos para el mismo dato.
- [ ] **MC-12** (code-review · corrección · baja) `src/lib/media-links.ts:28,53-55` — `songUrl("youtube")` y `playlistUrl` rechazan `m.youtube.com`, que es lo que suele pegarse desde el navegador del celular.
- [ ] **MC-13** (simplify · reuso · baja) `pedidos/page.tsx:13-16`, `repertorio/[id]/page.tsx:55-58,90,143`, `material/[id]/page.tsx:35` — `titleHasDate` copiada, comentario huérfano y chequeo de id `/^[0-9a-f-]{36}$/i` ×3 (el resto usa `z.uuid()`).
- [ ] **MC-14** (simplify · simplificación · baja) `avisos/actions.ts:57-69,132-144,172-184` — consulta de `assignment_notifications` + `safeParse` + chequeo copiados tres veces.
- [x] **MC-15** *(T1, 15/11/2026: `formNoValidate` en «Confirmar»)* (code-review · corrección · baja) `avisos/page.tsx:208-224` — el campo «motivo» con `minLength={3}` bloquea «Confirmar» cuando se escribieron 1 o 2 caracteres (falta `formNoValidate`).
- Código muerto: `canciones/page.tsx:150-152` mantiene el fallback «filtro no disponible (migración pendiente)» para una migración ya versionada.

## G. `src/lib` y componentes compartidos

- [x] **COMP-1** *(T6, 15/11/2026: `saveSnapshot` hace un solo `put`; la copia anterior sobrevive si falla; `authorize` después del `await` sigue sin hacerse)* (code-review · corrección · **alta**) `src/lib/offline/store.ts:22-29`, `sync.ts:56-58` — `saveSnapshot` hace `clear()` y luego `put()` en dos transacciones, y el grant se autoriza antes de guardar: si `put` falla, se pierde la copia buena anterior (el comentario de `sync.ts:5-7` promete lo contrario). Arreglo: una sola transacción y `authorize` después del `await`.
- [ ] **COMP-2** (code-review · corrección · media) `sync.ts:49-57` — tras el último chequeo de revocación hay `authorize()` y `await saveSnapshot`: si el logout ocurre durante `clear()`, el `put` pendiente recrea la base y la copia privada queda guardada después del cierre de sesión. Inferencia.
- [x] **COMP-3** *(T7, 15/11/2026: `parseNoticeList` descarta filas inválidas una por una; lo usan Avisos y el banner del vivo)* (code-review · corrección · media) `src/lib/notifications/model.ts:3-60,96-105`, `avisos/page.tsx:63-65` — `assignmentNoticeList.safeParse` es todo-o-nada con enum cerrado: un `kind` nuevo en Postgres antes del deploy tira abajo la bandeja entera. Descartar filas inválidas una por una.
- [ ] **COMP-4** (code-review · corrección · media) `team-request-form.tsx:48,117-126` — el contenido del diálogo depende de `result` y no de `dismissed`: con `?notice=enviado` en la URL, «Revisar solicitud» muestra el resultado viejo y no deja reenviar.
- [ ] **COMP-5** (code-review · corrección · media) `live-message-banner.tsx:72-79,27-44` — `acknowledge` oculta el mensaje y hace `await update` sin revisar el error: sin conexión no se guarda `read_at` y reaparece; con varios mensajes solo se muestra el más nuevo y el siguiente no carga hasta un INSERT; no expira a los 15 min.
- [ ] **COMP-6** (code-review · corrección · media) `overflow-menu.tsx:14`, `menu-dismiss.tsx:4-9` — `OverflowMenu` no lleva `data-menu`: no cierra con Escape ni al tocar fuera (accesibilidad de teclado).
- [ ] **COMP-7** (code-review · corrección · media) `share-program/share-program.tsx:130-155` — `navigator.share` se llama tras `await file()` (activación transitoria vencida): en Safari/iOS falla con «No se pudo generar el PDF» aunque se generó, sin fallback de descarga.
- [ ] **COMP-8** (code-review · corrección · media) `src/lib/share-program/server.ts:39-48,118-119,164-173` — los nombres del PDF de equipo salen de tablas vivas (no de una foto de la publicación): tras reasignar, «Versión publicada n.º N» muestra el estado actual; un Responsable sin permiso `assign` recibe bloques sin personas, sin aviso. Inferencia.
- [ ] **COMP-9** (code-review · corrección · baja) `src/lib/reports.ts:4,13-14`, `action-history.ts:44,66-67` — `desde`/`hasta` solo con regex: «2026-02-31» o `desde > hasta` pasan y Postgres falla; la regex está duplicada en 4 archivos y `dateLabel` ya valida round-trip.
- [ ] **COMP-10** (code-review · corrección · baja) `action-form.tsx:25-32,40` — un rechazo dentro de `startTransition` descarta los campos tipeados; `new FormData` omite el botón de envío; al deshabilitar el `fieldset` se pierde el foco.
- [ ] **COMP-11** (code-review · corrección · baja) `use-nav-context.ts:76-79`, `shell.tsx:88-91,153-162` — ante cualquier error el hook deja `access: "loading"` y el Shell lo trata como invitado: modo avión o red mala muestra «Ingresar» a un miembro logueado. Inferencia.
- [ ] **COMP-12** (simplify · reuso · baja) `notifications/model.ts:114-125`, `date-label.ts:66-79`, `date-tile.tsx:4-6`, `public-agenda.tsx:33` — «quitar del título el segmento de fecha» copiado; `Intl.DateTimeFormat` creado por llamada y formateadores locales repetidos.
- [ ] **COMP-13** (simplify · simplificación · baja) `ui/confirm-dialog.tsx`, `ui/reason-dialog.tsx` — dos hooks gemelos con una divergencia real de foco (`opener.current = null` solo en uno); el mínimo de 3 caracteres aparece en 3 sitios sin constante.
- [ ] **COMP-14** (simplify · altitud · baja) `offline/store.ts:30-47`, `offline/model.ts:8,40`, `public/offline-reader.js:6-7,97-100` — `readSnapshot` solo lo usan tests; el lector real reimplementa TTL de 7 días y SKEW de 5 min: pueden divergir. Prueba de paridad o quitarlo.
- [ ] **COMP-15** (code-review · corrección · baja) `install-app.tsx:162-163,253-254`, `client-beacon.ts:5-27`, `diagnostics-queue.ts:27-32` — el texto «No habilita… acceso sin conexión a datos privados» contradice la copia offline de solo lectura; al vaciar la cola offline el throttle de 60 s deja pasar solo el primer `client_error` por área.
- [ ] **C-1** (code-review · convenciones · baja) `src/lib/share-program/pdf.ts:8-11` — `BLUE/INK/MUTED/RULE` son colores literales fuera de `tokens.css` (`designTokens` ya se usa en `share-program.tsx:45`); `tests/design-tokens.test.ts` no los detecta. Interpretación de la regla: inferencia.

## H. Ingreso y sesión

- [x] **AUTH-1** *(T7, 15/11/2026: `minLength` solo al elegir contraseña, no en el login)* (code-review · corrección · media) `auth-form.tsx:94` — `minLength={10}` también rige en el login: quien tiene una contraseña vieja más corta no puede ingresar (el navegador bloquea el envío) pese a que `loginInput` dice que debe poder. Verificado.
- [ ] **AUTH-2** (code-review · corrección · media) `src/lib/auth.ts:28-39` — `accessContext` usa `.single()` y lanza si no hay fila en `profiles` (los demás usan `.maybeSingle()`): una cuenta sin perfil rompe todas las páginas, incluso `/salida`. Inferencia.
- [ ] **AUTH-3** (code-review · seguridad · media) `auth/actions.ts:114-138`, `actualizar-clave/page.tsx:9-13` — el modo `update` solo exige una sesión cualquiera, sin sesión de recuperación ni contraseña actual (a diferencia de `changePassword`): una sesión abierta o robada fija una contraseña nueva sin reautenticar. Lo que cubra «secure password change» de Supabase no se pudo ver.
- [ ] **AUTH-4** (code-review · corrección · baja) `auth/actions.ts:153-157` — `confirmLink` trata cualquier error de `verifyOtp` como «enlace inválido» y no distingue caída de Supabase (5xx/429).
- [ ] **AUTH-5** (code-review · corrección · baja) `src/proxy.ts:35-39` — ante `authUnavailable` responde 503 en texto plano para todas las rutas, incluidas las públicas.
- [ ] **AUTH-6** (code-review · corrección · baja) `pendiente/page.tsx:46-48` — el render GET ejecuta `claim_my_invitation` (puede aprobar la cuenta): una escritura ligada al render, repetible por prefetch o recarga. La RPC valida del lado de la base.
- [x] **AUTH-7** *(T6, 15/11/2026: `signOut` oculta la copia sin conexión aunque el servidor falle, sin redirigir a «Sesión cerrada»)* (code-review · corrección · baja) `auth/actions.ts:160-168` — `signOut` lanza si falla, sin limpiar las cookies offline ni redirigir a `/salida`: la limpieza del servidor que prometen los comentarios no corre.
- [ ] **AUTH-8** (simplify · eficiencia · media) `proxy.ts:25-33`, `auth.ts:13` — `getUser()` dos veces por página (proxy y `accessContext`), incluida la agenda pública. La alternativa (`getClaims` local) es inferencia.
- [ ] **AUTH-9** (simplify · simplificación · baja) `mas/page.tsx:44-52` — `navigationFor` llamado dos veces con los mismos argumentos.
- [ ] **AUTH-10** (simplify · altitud · baja) `configuracion/page.tsx`, `configuracion/actions.ts`, `auth.ts:48-53` — guards repetidos por página con `try/catch` que traga caídas de auth; un `requireApproved()` común.
- [ ] **AUTH-11** (simplify · simplificación · baja) `src/lib/auth-validation.ts:21-28` — `safeRedirect` no tiene llamadores en `src`: parece una defensa contra redirecciones abiertas pero nada la usa.
- [ ] **AUTH-12** (code-review · convenciones · baja) `cambiar-clave/page.tsx:9-11` — falta `export const dynamic = "force-dynamic"` como en las páginas hermanas; `/mas` redirige al anónimo a `/` en vez de `/ingresar`. Convención interna, no citable.
- Revisado sin hallazgos: `/auth/confirm` solo redirige a rutas fijas y valida `type`/`token_hash`; `adminClient` solo lo usa la ruta del worker con comparación en tiempo constante; sin redirecciones abiertas ni bypass del guard.

## I. CSS y tokens (`globals.css`, `tokens.css`, `offline.css`)

- [x] **ESTILOS-1** *(T3, 15/11/2026: `globals.css:3320` ahora `none`; `tests/editor-phase1.test.ts` lo fija)* (code-review · corrección · **alta**) `globals.css:3316-3320` (pisa `1138-1141`) — `.shell .editor-timeline .editor-block .drag-handle` pone `touch-action: manipulation` y gana en especificidad a `.drag-handle { touch-action: none }`: en Chrome Android el navegador toma el gesto y llega un `pointercancel`; el arrastre táctil se rompe en el editor. Es la causa ya identificada del ítem del arrastre. Verificado (el efecto en Chrome Android se infiere).
- [ ] **ESTILOS-2** (simplify · simplificación · media) `globals.css:806-5238` — 77 selectores `.shell[data-preview="mobile"]` copian a mano los bloques `@media (max-width: 700px)`: cada cambio móvil se hace dos veces y si se olvida el espejo, la vista previa móvil de escritorio difiere del celular real.
- [ ] **ESTILOS-3** (code-review · corrección · media) `globals.css:296, 1387, 2209, 3093, 4863, 4968` — puntos de corte incoherentes (700/701, 767, 720, 1023/1024): entre 701 y 767 px conviven reglas de «móvil» y de «escritorio».
- [ ] **ESTILOS-4** (simplify · simplificación · media) `globals.css:1255-1261, 2528, 5379, 5478` — 14 `!important`; los de `.parallel-activity` y `.live-bar` ganan por especificidad, `.note-to` parece innecesario. Los de impresión y `prefers-reduced-motion` son idiomáticos y conviene dejarlos.
- [ ] **ESTILOS-5** (simplify · simplificación · media) `globals.css:3931, 4150, 4968` (`.admin-tabs`); `.agenda-row` en 665, 2179, 2403, 2476; `.editor-toolbar` en 976, 1658, 3789 — selectores redefinidos 3 o 4 veces: las últimas declaraciones tapan a las primeras y editar la primera no tiene efecto.
- [ ] **ESTILOS-6** (simplify · simplificación · media) `globals.css:273, 349, 504, 760, 861, 1438, 1785-1790, 1808, 2148, 2760, 3911-3923, 5496-5498` — 12 clases sin uso en `src/`: `desktop-tools`, `status-line`, `preview-toggle`, `footer-note`, `sidebar-signout`, `live-controls`, `directory-stats`, `directory-scope`, `editor-detail-actions`, `live-stage-label`, `live-status`, `invite-what` (~40 líneas). `.live-status` se retiró a propósito (`tests/live-console-layout.test.ts:129`). Las `avatar-sm/md/lg` NO están muertas (`avatar-${size}`).
- [ ] **ESTILOS-7** (simplify · reuso · baja) `globals.css:98-104, 2453, 3340-3342, 4929, 5137, 5474, 5561` — el anillo de foco global está copiado en 6 reglas locales (las de `outline-offset: -2px` del calendario sí son legítimas).
- [ ] **ESTILOS-8** (code-review · corrección · baja) `globals.css:3608-3614, 5432, 5551, 3364` — controles bajo 44 px: enlaces 32 px, `.agenda-folded`, `.editor-insert-row button` (32 px) y `.block-meta` en 24 px con `cursor: pointer`. No hay tratamiento específico apaisado (`landscape|orientation`: 0), así que el cronograma apaisado no se midió.
- [ ] **ESTILOS-9** (code-review · eficiencia · baja) `globals.css:2696-2705, 4015-4020` — `.shell:has(.editor-actionbar) …` obliga a reevaluar cada cambio del DOM del editor y depende de `> span:last-child`; `100vh` en `4018` donde el resto usa `dvh`. Inferencia.
- [ ] **ESTILOS-10** (simplify · reuso · baja) `globals.css:2840, 2881, 2255-2256, 3711-3720, 1276, 1611` — `.confirm-dialog` y `.team-request-dialog` son clones casi idénticos; `32px` literal mezclado con `var(--space-6)`.
- [ ] **ESTILOS-11** (simplify · reuso · baja) `globals.css:5318-5320, 5557, 3132-3135` y 25 `z-index` — `font-size` literales fuera de la escala `--text-*` y `z-index` sin tokens (el par 60/61 se repite).
- [ ] **ESTILOS-12** (simplify · altitud · baja) `globals.css` (5.611 líneas, 440 clases) — un solo archivo mezclando editor, vivo, calendario y admin con el espejo móvil; partirlo por pantalla reduciría los choques de orden (ESTILOS-1, 5). `tests/design-tokens.test.ts` ya recorre `src/**/*.css`.
- Sin violaciones de la regla de colores: `globals.css` y `offline.css` cumplen y el test las vigila; modo oscuro cubierto con `light-dark()`; `:focus-visible` global presente.

## J. Base de datos, scripts y service worker

- Negativos verificados: ninguna función `security definer` vigente carece de `set search_path`; las públicas no son ejecutables por `anon` (salvo `public_agenda` y `public_now`; cubierto por `tests/integration/security-definer.test.ts`); los contactos, cumpleaños y notas pasan por `can_read_person_private`; los buckets son privados; los scripts abortan si la API no es `127.0.0.1:54321` y no hay referencias a caja-chica ni docu-media-us.
- [ ] **DB-1** (code-review · corrección · media) `20261123110000_team_responsible_acceptance.sql:165-167` (y 88-130), `20261112120000_pastor_combinable.sql:90` — nada impide **dos Responsables** en el mismo equipo: aceptar una propuesta agrega una fila sin quitar la anterior, `save_member_access_core` acepta cualquier cantidad y no hay índice único parcial sobre `area_roles(team_id) where level='responsible'`; `team_manager_label` muestra solo uno. Relevante para la decisión pendiente (¿se permiten 2?).
- [ ] **DB-2** (simplify · altitud · media) 33 migraciones con `pg_get_functiondef` — ~51 funciones se parchean con `replace()` en tiempo de migración: el texto vigente no está en ningún archivo y un `create or replace` posterior copiado de una definición vieja revierte el parche en silencio (13 casos de función parcheada y luego redefinida). Solo se comprobó `hand_over_live_control`.
- [ ] **SW-1** (code-review · seguridad · media) `public/sw.js:20-27`, `src/proxy.ts:40-45`, `logout-cleanup.tsx:25-33`, `offline-reader.js:6` — la copia offline (IndexedDB `crono-offline` y cachés) solo se borra en el cierre de sesión hecho desde la pantalla «Sesión cerrada»: cuando el servidor cierra la sesión (72 h de inactividad, 168 h, suspensión, otro dispositivo) los datos quedan en disco hasta 7 días. Además `deleteDatabase` resuelve también con `onblocked`. Inferencia (no se leyó `store.ts`). Coincide con el pendiente «datos sin conexión».
- [ ] **DB-3** (code-review · corrección · media) `20261030100100_area_preparation.sql:8-15` vs `20261117090000...:39-43`, `20261125110000...:28-33` — `can_manage_area` y `area_level` no filtran `teams.active` (otros predicados sí): el Responsable de un equipo desactivado sigue gestionando en 28 funciones; Administración puede asignar `responsible` sobre un equipo inactivo.
- [ ] **DB-4** (simplify · reuso · media) `leads_team`, `is_responsible_of`, `is_team_responsible`, `is_any_team_responsible`, `can_manage_area`, `user_is_program_responsible` — al menos 6 predicados casi idénticos de «es Responsable de equipo» (46 funciones leen `area_roles`); DB-3 es la consecuencia de esa divergencia.
- [ ] **DB-5** (code-review · seguridad · baja) `20261122150000_cross_team_request.sql:82-88` — `resolve_team_request` responde «Request not found» antes del permiso (el mismo patrón que `create_member_link`): oráculo de existencia sobre un uuid. No hay otra función con el patrón.
- [ ] **DB-6** (code-review · eficiencia · baja) `20261124200000_task_delete_restore.sql:22-30` — la política `area_tasks.read_rows` usa `auth.uid()` desnudo (el único que queda): reaparece `auth_rls_initplan` y nada lo detecta (`tests/rls-initplan.test.ts` solo fija una migración).
- [ ] **TEST-1** (code-review · cobertura · baja) `tests/integration/security-definer.test.ts:17,44` — el contrato recorre solo funciones `security definer` en `public`: las envolturas `security invoker` (`has_permission`, `set_person_birthday`, `set_person_note`, `approve_directory_access`, `search_song_library`) quedan fuera, y la «guarda» acepta cualquier llamada `private.x(`.
- [ ] **DB-7** (code-review · corrección · baja) `20261129100000_create_team_person.sql:34-44` — duplicados por select-then-insert sin lock ni índice único (un doble toque crea dos personas); la coincidencia por nombre compara contra todo el org, la de correo solo contra las visibles. Inferencia.
- [ ] **DB-8** (simplify · simplificación · baja) migraciones — funciones redefinidas completas muchas veces (`write_editor_revision` y `get_live_snapshot` 7 veces, `editor_snapshot` 6, `save_member_access` 6+2…): dejar el cuerpo en una `private.*` y cambiar solo la envoltura.
- [ ] **DB-9** (code-review · convenciones · baja) `20261126100000_feedback_mentions.sql:94-103` (commit `cae569f`) y `20261129100000_create_team_person.sql` (commit `7e2238e`) — dos migraciones editadas después de su primer commit (agregan funciones); si el primero se aplicó, producción no tendrá lo nuevo y se viola «nunca editar una migración versionada» (AGENTS.md/CLAUDE.md). Inferencia. Además `docs/STATUS.md:20` admite migraciones con fecha anterior a la última aplicada (`supabase db push --include-all`) y `:113` que `supabase migration up` aborta local.
- [ ] **SCR-1** (code-review · altitud · baja) `scripts/fixtures/preview-demo-2026-10-17.sql:1-2` vs `docs/MODO-EN-VIVO-V2.md:8` — el script dice «Preview-only» pero el proyecto Supabase es compartido con Producción (según el doc) y no hay guarda mecánica. Inferencia (basada en docs).
- [ ] **SCR-2** (simplify · reuso · baja) `scripts/fixtures/local-roles.mjs`, `pasada-android.mjs`, `scripts/load/lib.mjs`, `run-concurrency-local.mjs`, `stress/probe.mjs` — la guarda «solo Supabase local» copiada con rigor distinto; `pasada-android.mjs` fija `DB=…:54322`; ya existe `localStack()` en `scripts/load/lib.mjs`.

## Límites de la auditoría

- Cada agente leyó su área por muestreo en archivos grandes. No alcanzaron: `person-create-panel.tsx` (584 líneas), `team-functions-form.tsx`, parte de `directory-view.tsx`; el cuerpo de las RPC de repertorio, material y pedidos; las políticas RLS de `assignment_notifications`; `transition_live`, `get_live_snapshot` y `hand_over_live_control` completos; la mayoría de los tests; y `src/lib/offline/store.ts` en detalle.
- Ningún agente ejecutó la app ni las pruebas: todo lo marcado «inferencia» está sin reproducir. Las 538 funciones SQL se analizaron por script y muestreo, no línea por línea.
- Lo ya conocido no se repitió: dependencia de JavaScript en `ConfirmForm`, borrados «danger» sin confirmar, plantilla de invitación en producción.
