# Pendientes — Crono US

Revisado contra el código de `main` el 29/11/2026 (commit `bd5be00`). Quedan solo los ítems que faltan, están a medias, esperan decisión o requieren comprobación manual. Lo ya hecho se quitó. El texto completo y el historial anterior están en [PENDIENTES-HISTORIAL.md](PENDIENTES-HISTORIAL.md); cada entrada cita su línea original (`h:N`).

**Resumen:** 311 abiertos (78 faltan, 50 a medias, 43 decisiones, 104 manuales, 36 sin confirmar); 23 ya estaban hechos y se retiraron.

**Primero:** correr `supabase migration list --linked` para saber qué migraciones `20261215`–`20261216` siguen sin aplicar a producción (varios ítems manuales dependen de eso).

**Camino elegido para turnos (29/11/2026):** no se hace «turnos de equipo». Se extiende lo existente: calendario con nombres desde `team_offered_days` (hecho) y botón en Puestos para cargar a quienes ofrecieron en puestos vacíos (pendiente, ver abajo). Respaldo de la rama vieja: `~/Documents/ChatGPT/respaldos/team-shift-plan-2026-11-29.bundle`.

## Falta construir o corregir (78)


### 3. Lo que el acta pide y hoy falta o está a medias

- [ ] **E17, carreras reales** — tests/concurrency solo cubre vivo/tarea/canje/oferta _(h:122)_
- [ ] **Pantalla para resolver una asignación «en revisión»** — Solo texto de aviso; no hay UI _(h:134)_
- [ ] **Advertir al publicar** — describepublish sin campo; solo Reintentar carga _(h:139)_

### 4. Verificación que falta

- [ ] **Blindar las funciones RPC (hallazgo de `rls-reviewer`, E14)** — Ningún test cross-org de SECURITY DEFINER _(h:168)_

### 5. Documentos que hay que poner al día

- [ ] **`DECISIONS.md`** — Sin entrada en DECISIONS.md _(h:185)_
- [ ] **`STATUS.md`** — Sigue Pendiente para después (STATUS.md:651) _(h:188)_

### 7. Cómo construirlo

- [ ] **Confirmar las 19 rutas «a confirmar»** — Plan mantiene marcas a confirmar _(h:235)_

### Pendientes de la pasada en Android (14/11/2026)

- [ ] **Etapa 1: caché del lector offline** — sw.js sigue en v7 _(h:424)_
- [ ] **Etapa 6.2: completar la descripción del rol** — person-create-form.ts:43 sigue Colabora _(h:432)_

### Pasada en el celular, versión eficiente (18/11/2026)

- [ ] **Íconos de Spotify y YouTube** — No existe SongProviderIcon ni tokens de marca en src _(h:562)_
- [ ] **Reestructurar la página de entrada** — Sin evidencia de cambio en / ni /ingresar _(h:563)_
- [ ] **Mejorar la carga de páginas y el pedido de datos** — Sin evidencia; falta medir TTFB y LCP _(h:564)_

### Auditoría de sensación nativa (18/11/2026)

- [ ] **H2. `window.confirm` nativo mezclado con el `AlertDialog` propio** — window.confirm en use-unsaved-changes.ts:38, meeting-editor.tsx:244, person-create-panel.tsx:58 _(h:573)_
- [ ] **H3. Falta `viewportFit: "cover"`, mientras `env(safe-area-inset-*)` se usa en 10+ sitios** — Sin viewportFit en src/app/layout.tsx _(h:574)_
- [ ] **H4. Sin estado «apretado» y destello gris por defecto** — Sin tap-highlight ni :active _(h:575)_
- [ ] **H5. `ConfirmForm` sale deshabilitado desde el servidor hasta hidratar, sin explicar** — confirm-form.tsx:64 sigue disabled hasta hidratar _(h:576)_
- [ ] **H6. Objetivos táctiles: quedan separaciones de 4 px y enlaces de texto chicos** — Separaciones y enlaces chicos sin cambios verificados _(h:577)_
- [ ] **Los toasts quedan debajo de cualquier `<dialog>` abierto con `showModal()`** — Toaster global; sin aviso dentro de diálogos _(h:583)_
- [ ] **Formularios sin aviso de cambios sin guardar** — Solo meeting-editor y person-create-panel avisan _(h:584)_
- [ ] **El manifest no tiene variante oscura (splash crema con el sistema en oscuro)** — manifest.ts:13-14 solo tokens claros _(h:585)_
- [ ] **18 carpetas de `(interno)` sin `loading.tsx` propio** — Solo 3 loading.tsx en (interno) _(h:586)_
- [ ] **Teclado: `enterKeyHint` y `autoCapitalize`** — Cero usos de enterKeyHint _(h:588)_
- [ ] **Limpieza sin UX** — ui/calendar.tsx sin importadores _(h:590)_
- [ ] **Tercera pasada de lectura del informe (§9)** — Lectura pendiente sin entregable _(h:591)_

### Preparación de la pasada sin celular (18/11/2026)

- [ ] **Revertir `supabase/config.toml` al terminar la pasada** — config.toml:158,196,205,208 con comentarios PASADA _(h:597)_
- [ ] **Contraste (axe, grave): 20 hallazgos `color-contrast` en `/inicio`, `/mi-area`, `/pendiente` (termina en `/inicio`) y `/en-vivo/[i** — Sin corrección de color-contrast en tokens.css _(h:599)_
- [ ] **Dos pasos del fixture siguen «omitidos»** — Sin revisión del fixture _(h:600)_

### Pasada F1 (18/11/2026)

- [ ] **Cuenta pendiente atrapada (media)** — Sin cambio en completar-perfil _(h:610)_
- [ ] **Detalles de formularios de clave (baja)** — Sin evidencia de cambio _(h:612)_

### Arreglos antes de seguir con el teléfono (18/11/2026)

- [ ] **3 formularios más sin estado pendiente** — forms-pending-guard.test.ts:43 KNOWN_GAPS lista 3 archivos _(h:634)_
- [ ] **`viewport-fit=cover` (H3)** — Sin viewportFit; requiere iPhone _(h:637)_
- [ ] **`accessContext.membership` no filtra por organización (baja, aviso de la revisión)** — Sin acotar a ACCESS_REQUEST_ORG_SLUG _(h:640)_

### Pasada F3+F4 (19/11/2026)

- [ ] **Tema claro antes de hidratar en modo oscuro del sistema (info; F4-08)** — Sin evidencia de cambio _(h:650)_

### Pasada F5+F6 (19/11/2026)

- [ ] **Sin red al enviar un formulario (media; F6-08)** — Sin mensaje de sin conexión en editor _(h:663)_
- [ ] **Ícono unificado `song-provider-icon` (media; F5-14)** — No existe song-provider-icon _(h:665)_
- [ ] **«Marcar todo como leído» sin mensaje (info; F6-01)** — Marcar leídos sin mensaje (notice-inbox.tsx:290) _(h:668)_
- [ ] **«Quitar» canción del repertorio sin confirmación ni deshacer (por probar; F5)** — repertorio/[id]/page.tsx:486 Quitar sin confirmación _(h:670)_
- [ ] **Fixture: participante con cuenta en «Reunión cerrada hace 10 min»** — Sin cambio en fixture _(h:671)_

### Pasada F7 (19/11/2026)

- [ ] **Agenda pública `/` sin red sin aviso de copia (info; F7-19)** — Sin aviso de copia en agenda pública sin red _(h:681)_

### Pasada F8 y F9 (19/11/2026)

- [ ] **Objetivos táctiles chicos (media; F9-11, S29/S32)** — Tamaños táctiles no corregidos _(h:692)_

### Hallazgos menores de la revisión de la ola 2 (19/11/2026, sin verificar en dispositivo)

- [ ] **Latido viejo pisa uno nuevo** — connectivity.ts beat() sin generación _(h:767)_
- [ ] **Entrada de historial huérfana si el vivo se desmonta con la vista escenario abierta, y `popstate` que tarda má** — use-back-dismiss.ts retire() conserva timeout 500 ms _(h:769)_
- [ ] **`my-teams.ts:18` no filtra `teams.active`; `cuenta/page.tsx:125` puede mostrar «También participás en X.» sin** — cuenta/my-teams.ts:24 _(h:770)_

### Hallazgos de la segunda pasada corta F10 (20/11/2026, build 165eb3c, Brave Android)

- [ ] **Cerrar «Agregar actividad» con la «X» usa un `confirm` nativo del navegador** — meeting-editor.tsx:244 _(h:776)_

### Verificación contra el código (20/11/2026)

- [ ] **Datos y permisos** — ownMembership sin org; my-teams sin active; set_primary_function sin people.active _(h:788)_
- [ ] **Canciones y Confirmaciones** — sin SongProviderIcon; sin enlace a reemplazo; sin desarchivar _(h:791)_
- [ ] **Móvil y editor** — sin viewportFit; 3 window.confirm _(h:793)_
- [ ] **Otros** — mi-area/equipo/page.tsx:337; calendar.tsx sin uso; config.toml de la pasada _(h:795)_
- [ ] **Documentos** — DECISIONS 21.4 sin anotar _(h:796)_

### UI en el celular: lo elegido el 24/11/2026

- [ ] **Personas de la reunión: la **foto** de cada persona (la lectura `get_meeting_staffing` no la trae; hoy inicial** — team-faces.tsx:25-26 _(h:839)_
- [ ] **Mi equipo, «Puestos 3/5»** — sin tarjeta _(h:844)_
- [ ] **Equipo abierto, «Hacer responsable» en la hoja del integrante** — sin coincidencias _(h:847)_
- [ ] **Mi cuenta** — sin coincidencias _(h:848)_
- [ ] **Más** — more-counts.ts roleLine _(h:849)_
- [ ] **Pedidos, «Me piden / Pedí yo»** — entre-equipos.ts:96 _(h:854)_
- [ ] **Pedidos, «Ya está»** — sin acción _(h:855)_
- [ ] **Pedidos, «De Multimedia»** — pedidos/page.tsx:119 _(h:856)_
- [ ] **Notas, «De Música»** — sin equipo _(h:857)_
- [ ] **Contenidos** — sin cálculo _(h:860)_
- [ ] **Historial** — admin-tabs.tsx _(h:864)_
- [ ] **No encontrado / sin acceso** — sin botón _(h:866)_
- [ ] **Cerrar sesión** — src/app/salida existe _(h:867)_
- [ ] **Avisos** — sin agrupar _(h:873)_
- [ ] **Invitaciones** — sin Hola _(h:874)_
- [ ] **Plantillas** — sin acciones _(h:875)_
- [ ] **Cierre (recap)** — sin botones _(h:876)_
- [ ] **Cuenta suspendida: falta «Pedir que revisen mi caso»** — sin RPC _(h:886)_
- [ ] **Confirmar correo no muestra el correo** — /auth/confirm _(h:887)_
- [ ] **Aprobar una cuenta no envía correo** — sin proveedor _(h:888)_
- [ ] **No se hicieron las Mezclas no elegidas** — no construidas _(h:890)_

### Etapa 6.1 de la Crono reordenada: Formaciones y «Equipo listo» (27/11/2026)

- [ ] **Retirar la redirección de `/disponibilidad/equipo`** — sigue enlazado en availability-view.tsx:301 y actions.ts _(h:914)_

### Etapa 7.1–7.3 de la Crono reordenada: Recursos, Música y Material (27/11/2026)

- [ ] **Saltos de dirección al guardar** — canciones/actions.ts:22-57 y upload.ts _(h:930)_
- [ ] **`npm run knip`** — sigue en canciones/ _(h:931)_

### Pedido del propietario: «Alabanza» se arma desde Música y el programa solo la muestra (27/11/2026) — CONSTRUIDO el 27/11/2026

- [ ] **«Letras» no tiene identificación estable** — roles sin columna clave _(h:991)_
- [ ] **E2E** — sin specs _(h:1003)_
- [ ] **«Letras» sin clave estable** — igual que 991 _(h:1008)_
- [ ] **Guardar una letra desde el panel de salida** — actions.ts:57 _(h:1010)_

### Ver quién estará cada fecha y cargarlo en Puestos (29/11/2026)

- [ ] **Cargar en los puestos vacíos desde Puestos** — sin botón _(h:1027)_

## A medias (50)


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
- [ ] **Bloque «Te toca» en la reunión y resumen del equipo en Puestos** — te-toca.tsx existe; resumen en Puestos no verificado _(h:396)_
- [ ] **QR para sumar en persona** — QR construido; sin aplicar _(h:402)_
- [ ] **«Mi servicio»** — mi-servicio existe; disponibilidad movida no verificada _(h:407)_
- [ ] **Enlaces viejos a `/ensayos*` (correos ya enviados, marcadores, `respond_rehearsal_invitation` desde Inicio ya** — Enlaces viejos /ensayos 404 aceptado _(h:412)_
- [ ] **Construir Crono reordenada** — Crono reordenada 8 etapas varias hechas _(h:420)_
- [ ] **Etapa 1: estados «No tenés acceso» / «No se pudo cargar»** — No tenés acceso hecho en algunas _(h:425)_

### Agrupación y navegación (16/11/2026)

- [ ] **Canciones: letra, íconos y «Cargar letra»** — Cargar letra existe; ícono unificado no hallado _(h:514)_
- [ ] **Pantalla «Respuestas»** — Respuestas tres pestañas hecha _(h:524)_
- [ ] **Personas y equipos en una pantalla** — Personas y equipos hecha _(h:527)_
- [ ] **Entre equipos en una pantalla** — Entre equipos hecha _(h:529)_
- [ ] **Mi cuenta en una pantalla** — Mi cuenta repuntado _(h:530)_

### Recorrido por rol 18/11/2026

- [ ] **Preparar → Personas sin resumen** — N de M confirmados hecho en Puestos; falta estado por equipo _(h:543)_
- [ ] **Tarjeta de Respuestas: la nota del encargado no dice quién la dejó** — Estado repetido arreglado; falta autor de la nota y que Inicio diga Aún no lo sé _(h:544)_
- [ ] **Inicio enlaza a las rutas viejas** — Inicio apunta a /respuestas; confirmaciones/page.tsx:102 redirige solo a quien no gestiona otros _(h:546)_

### Auditoría de sensación nativa (18/11/2026)

- [ ] **H1. El atrás y `beforeunload` no protegen el editor con cambios sin guardar** — use-editor-backup hecho; use-unsaved-changes sin popstate _(h:572)_
- [ ] **H9. El atrás del sistema no cierra `AlertDialog`, `BlockPicker`, `TeamRequestForm` ni la consola en vivo** — use-back-dismiss en varios; block-picker y team-request-form sin verificar _(h:580)_
- [ ] **`:hover` sin guarda `@media (hover: hover)`** — Hay guardas hover; líneas citadas no verificadas _(h:587)_

### Arreglos antes de seguir con el teléfono (18/11/2026)

- [ ] **Respaldo local del editor, lo que sigue abierto (avisos de la revisión nativa, no bloqueantes)** — Copia local hecha; restaurar pisa ediciones _(h:642)_

### Pasada F3+F4 (19/11/2026)

- [ ] **Atrás del sistema con un diálogo abierto (media; F3-10, F4-06, F4-11, S2/S18)** — use-back-dismiss cubre varios diálogos _(h:647)_

### Pasada F7 (19/11/2026)

- [ ] **Atrás en la vista escenario del vivo (media; F7-12, S19)** — useBackDismiss(stage); sin prueba celular _(h:677)_

### Pasada F8 y F9 (19/11/2026)

- [ ] **Vista escenario del vivo (baja; F9-12)** — useBackDismiss; sin prueba _(h:694)_

### Hallazgos menores de la revisión de la ola 2 (19/11/2026, sin verificar en dispositivo)

- [ ] **Tests débiles: `connectivity.test.ts` (solo regex del efecto `wasReachable`) y `confirmations-page.test.ts` (n** — confirmations-page.test.ts no verifica p_meeting _(h:771)_

### Hallazgos de la segunda pasada corta F10 (20/11/2026, build 165eb3c, Brave Android)

- [ ] **Pasar el nuevo vocabulario (Avisos / Notificaciones y nombres cortos de la barra) a `DESIGN.md`, `docs/PRD.md`** — DESIGN.md:72 sigue Respuestas; PRD sin menciones _(h:781)_

### Verificación contra el código (20/11/2026)

- [ ] **Mensajes que faltan** — faltan cuenta eliminada y oferta repetida _(h:790)_
- [ ] **Reunión por momento / asignación** — sin estado por equipo ni autor de nota _(h:792)_
- [ ] **Auditoría de sensación nativa (H1 a H6) casi sin tocar** — faltan --touch-min enterKeyHint popstate loading.tsx manifest oscuro _(h:794)_

### UI en el celular: lo elegido el 24/11/2026

- [ ] **Parte 1** — quedan detalles _(h:825)_
- [ ] **Parte 2** — pantallas 5 y 12 con recortes _(h:827)_
- [ ] **Parte 3** — recortes de Avisos/Invitaciones/Cierre _(h:828)_
- [ ] **Parte 4** — dos recortes _(h:829)_
- [ ] **Canciones** — buscador sigue con botón _(h:859)_

### De la pasada de knip (25/11/2026)

- [ ] **Decidir sobre código sin uso que dejó knip** — account-provisioning.ts ya no existe; adminInput sigue usado solo por tests _(h:899)_

### Pedido del propietario: «Alabanza» se arma desde Música y el programa solo la muestra (27/11/2026) — CONSTRUIDO el 27/11/2026

- [ ] **Al tocarla se despliega** — letra sí; youtubeUrl/spotifyUrl no se renderizan _(h:949)_

## Esperan una decisión del propietario (43)


### 0. Decisiones del propietario que desbloquean trabajo

- [ ] **Paleta y tarjeta oscura de énfasis** — tokens --emphasis-* existen; queda revisión visual del propietario _(h:23)_

### 2. Defectos y pulido ya identificados

- [ ] **E15 T10, límite conocido** — Decidir si se ofrece ventana exclusiva _(h:85)_

### 3. Lo que el acta pide y hoy falta o está a medias

- [ ] **Confirmar el corte de 24 h** — now()+24h; falta cotejar con acta _(h:133)_
- [ ] **`open_meeting` impide eliminar o restaurar tareas** — Confirmar si es lo deseado _(h:136)_

### Pendientes nuevos de E20 (13/11/2026)

- [ ] **E20-a** — E20-a repetir canción en mismo repertorio _(h:279)_
- [ ] **E20-b** — E20-b Base del repertorio previo _(h:280)_

### Pendientes de la pasada en Android (14/11/2026)

- [ ] **Etapa 4.1 pendiente de la pantalla** — Lista de pasos carrusel _(h:381)_
- [ ] **Decidir si la ficha suma «Agregar a una reunión» (está en la decisión del 25/11/2026): hoy solo se agrega desd** — Agregar a una reunión _(h:389)_
- [ ] **Confirmar con el propietario el formato de secciones del cifrado, hoy una línea que empieza con `#` («# Intro»** — Formato secciones cifrado _(h:390)_
- [ ] **Tramo 3** — Tramo 3 pegar letra con acordes _(h:391)_
- [ ] **Etapa 2: «Avisos y recordatorios»** — Avisos y recordatorios a Notificaciones _(h:427)_
- [ ] **Etapa 2: confirmar las formas derivadas** — Formas derivadas de vocabulario _(h:428)_
- [ ] **Etapa 5.2: «Veces este año» por participación efectiva** — Veces este año _(h:430)_
- [ ] **Etapa 3.4: decisiones derivadas a confirmar** — Recap de equipo _(h:444)_

### Arreglos tras recorrer producción (18/11/2026)

- [ ] **Quedan «Administración» como nombre de quien actúa** — Requiere migración nueva que redefina private.person_label _(h:555)_

### Auditoría de sensación nativa (18/11/2026)

- [ ] **H8. Las hojas móviles no se cierran deslizando hacia abajo** — Gesto de cierre de hojas sin implementar _(h:579)_
- [ ] **H10. Cada arranque en frío necesita red** — sw.js no cachea documentos a propósito _(h:581)_

### Preparación de la pasada sin celular (18/11/2026)

- [ ] **Censo de modales, toasts y `?error=`** — Spec dedicado o celular _(h:601)_
- [ ] **«Tarea que vence en <15 min» del plan no es posible** — due_date es fecha; decisión de alcance _(h:602)_

### Pasada F2 (18/11/2026)

- [ ] **`/inicio` no lista avisos (info)** — Si Inicio muestra el último aviso _(h:625)_

### Arreglos antes de seguir con el teléfono (18/11/2026)

- [ ] **H2 y H9, sin decidir ni hacer** — window.confirm sigue; opciones sin decidir _(h:636)_

### Pasada F5+F6 (19/11/2026)

- [ ] **X1 (Spotify/YouTube nativos)** — X1 del propietario _(h:672)_

### Pasada F8 y F9 (19/11/2026)

- [ ] **Decidir S23** — S23 Mi cuenta descartar _(h:695)_

### Para una próxima actualización (pedido del propietario, 19/11/2026)

- [ ] **Acceso directo a «Crear programa» en el Inicio (mejora de flujo)** — Acceso directo Crear programa _(h:702)_

### Idea para una versión superadora (propietario, 19/11/2026)

- [ ] **Cargar cronogramas y programas con lenguaje natural, quizá por Telegram (idea, sin decidir)** — Lenguaje natural idea _(h:710)_

### Correcciones de la revisión crítica de la ola 1 (rama `claude/fix-ola1-correcciones`, 19/11/2026)

- [ ] **Bajo 12 (sin resolver)** — editor-content.tsx:51,74 _(h:750)_

### Hallazgos de la segunda pasada corta F10 (20/11/2026, build 165eb3c, Brave Android)

- [ ] **Mover una actividad en el celular: solo arrastrando** — block-move-menu oculto en móvil _(h:775)_
- [ ] **Barra inferior a letra muy grande** — decidir icono+aria-label o fuente menor _(h:780)_

### UI en el celular: lo elegido el 24/11/2026

- [ ] **Arrastre de filas en el editor (parte 1, pantallas 4 y 5): en la Fase 2 **se mantuvo la agarradera ⠿** (la que** — decidir y probar en teléfono _(h:834)_
- [ ] **Calendario: la leyenda del wireframe dice «Principal · Equipo · Otra»; se implementó con los **tipos reales**** — confirmar clasificación _(h:840)_
- [ ] **Mi equipo, botón «Equipo»** — confirmar si se saca _(h:845)_
- [ ] **Personas, mezcla** — exponer teléfono requiere decisión _(h:846)_
- [ ] **Agenda pública** — requiere decisión _(h:865)_
- [ ] **Disponibilidad, diferencia con la descripción del plan** — confirmar _(h:872)_

### Etapa 6.1 de la Crono reordenada: Formaciones y «Equipo listo» (27/11/2026)

- [ ] **Decisión del propietario, si corresponde** — hoy solo responsable _(h:912)_
- [ ] **«Armando · n de m» cuenta solo los puestos requeridos** — ya cuenta solo requeridos _(h:913)_

### Etapa 7.1–7.3 de la Crono reordenada: Recursos, Música y Material (27/11/2026)

- [ ] **Decisión del propietario si corresponde** — meeting-nav.ts:293 exige songs>0 _(h:927)_
- [ ] **Sin función principal única** — meeting-nav.ts:299-305 _(h:928)_
- [ ] **Material en la reunión** — meeting-nav.ts:311-318 _(h:929)_

### Pedido del propietario: «Alabanza» se arma desde Música y el programa solo la muestra (27/11/2026) — CONSTRUIDO el 27/11/2026

- [ ] **Título del borrador** — nombre del tipo _(h:1006)_
- [ ] **Hora del borrador** — start_time 10:00 _(h:1007)_
- [ ] **Todo Multimedia o solo sus Responsables** — hoy Responsables + Letras _(h:1009)_
- [ ] **El líder marcado por Música** — meeting_worship_team _(h:1011)_

## Falta comprobar a mano (celular, producción, cuenta real, migraciones) (104)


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
- [ ] **Etapa 0.3 🔒: aplicar la limpieza de Producción al Supabase real** — Aplicar limpieza Producción _(h:416)_
- [ ] **E2E de la etapa 0** — E2E etapa 0 _(h:418)_
- [ ] **Etapa 1: revisión visual de la paleta «Tinta y celeste»** — Paleta Tinta y celeste visual _(h:423)_
- [ ] **Etapa 2: E2E sin correr** — E2E sin correr _(h:429)_
- [ ] **Etapa 5.2: E2E sin correr** — E2E sin correr _(h:431)_
- [ ] **Etapa 3.5 🔒: aplicar `20261216090000_meeting_summary_team_scope` al Supabase real** — Aplicar 20261216090000 _(h:436)_
- [ ] **Etapa 3.6 🔒: aplicar `20261216100000_participation_coordinator_scope` al Supabase real** — Aplicar 20261216100000 _(h:439)_
- [ ] **Etapa 3.6 🔒 (sin equipo): aplicar `20261216110000_non_team_participation` al Supabase real** — Aplicar 20261216110000 _(h:441)_
- [ ] **Etapa 4.1 🔒: aplicar `20261216120000_meeting_teams` al Supabase real** — Aplicar 20261216120000 _(h:445)_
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
- [ ] **Repertorio: «Quitar» una canción (sin confirmación ni deshacer); un `?ok=` real de ensayos (invitar equipo, pu** — Celular _(h:730)_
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

- [ ] **Aplicar al Supabase real las tres migraciones nuevas** — depende de supabase migration list --linked _(h:908)_
- [ ] **Revisión nativa de la migración y del cambio de permisos** — sin evidencia _(h:909)_
- [ ] **Ver en pantalla real** — sin evidencia de navegador _(h:910)_
- [ ] **E2E** — v2-axe.spec.ts:85 usa dirección vieja _(h:911)_

### Etapa 7.1–7.3 de la Crono reordenada: Recursos, Música y Material (27/11/2026)

- [ ] **Ver en pantalla real** — sin evidencia _(h:926)_

### Pedido del propietario: «Alabanza» se arma desde Música y el programa solo la muestra (27/11/2026) — CONSTRUIDO el 27/11/2026

- [ ] **Ver en pantalla real** — sin evidencia _(h:1002)_
- [ ] **Aplicar las 7 migraciones nuevas** — remoto solo con migration list _(h:1004)_
- [ ] **Revisión nativa** — sin evidencia _(h:1005)_

## Probablemente pendiente, sin confirmar en código (36)


### Pendientes nuevos de E20 (13/11/2026)

- [ ] **E20-c** — E20-c sin E2E de observación (no verificado) _(h:281)_
- [ ] **E20-d** — E20-d reenvío email feedback (no verificado) _(h:282)_
- [ ] **E20-e** — E20-e actividad de observación texto libre (no verificado) _(h:283)_

### Defectos del recorrido en navegador (13/11/2026)

- [ ] **R-14 · «Equipo del área» · sev. 1** — R-14 textos Admin título vacío (no verificado) _(h:304)_
- [ ] **R-16 · Mi equipo · sev. 1** — R-16 etiqueta Vencida (no verificado) _(h:306)_
- [ ] **R-23 · Personas con aviso · sev. 1** — R-23 nodo Cargando contenido Personas (no verificado) _(h:313)_

### Pendientes de la pasada en Android (14/11/2026)

- [ ] **4. [ ] **Datos sin conexión y cierres de sesión** (E9, subido a seguridad): auditar qué guarda `src/lib/offlin** — IndexedDB borrado al cerrar sesión (no verificado) _(h:355)_
- [ ] **5. [ ] **Pruebas RLS del directorio de personas**: para un Integrante, con «ver personas» encendido y apagado,** — Pruebas RLS directorio Integrante (no encontradas) _(h:356)_
- [ ] **6. [ ] **Vivo robusto** (un solo paquete, E7)** — Vivo robusto (no verificado) _(h:357)_
- [ ] **9. [ ] **Paralelo, plantilla y duplicar** (E4): avisar al crear programa paralelo, preguntar si copiar persona** — Paralelo plantilla duplicar E4 (no verificado) _(h:367)_
- [ ] **10. [ ] **Persona en uso** (M9): «Eliminar» da un error genérico; decir dónde se usa** — Persona en uso mensaje (no verificado) _(h:368)_
- [ ] **Confirmaciones: tras «No disponible», enlazar el reemplazo** — Enlazar reemplazo tras No disponible (no verificado) _(h:375)_
- [ ] **Inicio: tu asignación antes que el equipo** — Asignación propia antes que equipo Inicio (no hallado) _(h:378)_
- [ ] **Renombrar «Programa» a «Coordinación»** — Renombrar Programa a Coordinación (teams.name sigue Programa) _(h:393)_
- [ ] **Formaciones del Responsable y «Equipo listo»** — Formaciones y Equipo listo (no verificado; PENDIENTES línea 903 dice construido) _(h:398)_
- [ ] **Descripción del rol al elegirlo** — Descripción del rol al elegirlo (no verificado) _(h:400)_
- [ ] **Etapa 1: cablear «Ahora» y «Sigue» en `src/app/globals.css`** — Cablear Ahora/Sigue globals.css (no hallado) _(h:422)_
- [ ] **Etapa 2: menciones de Feedback** — Menciones Feedback nombre de área (no verificado) _(h:426)_
- [ ] **Etapa 3.1: borrar las rutas viejas** — Borrar rutas viejas 3.1 (referencias según doc) _(h:433)_
- [ ] **Etapa 3.1: la pestaña «Personas» del encabezado no aparece para quien solo confirma por terceros** — Pestaña Personas confirma por terceros (no verificado) _(h:434)_
- [ ] **Etapa 3.2: «Te toca» vuelve a Respuestas** — Te toca vuelve a Respuestas (no verificado) _(h:435)_
- [ ] **Etapa 3.5: dos avisos de la revisión** — Dos avisos revisión meeting_summary (tests faltan) _(h:437)_
- [ ] **`tests/integration/offer-dedupe.test.ts` es inestable** — offer-dedupe.test inestable (no corregido) _(h:438)_
- [ ] **Etapa 3.6: dos avisos de la revisión** — Dos avisos revisión 3.6 (no verificado) _(h:440)_
- [ ] **Etapa 3.6 (sin equipo): aviso de la revisión** — Aviso participation_excluded (no verificado) _(h:442)_
- [ ] **Etapa 3.4: borrar las rutas viejas** — Borrar rutas viejas 3.4 (según doc) _(h:443)_
- [ ] **Etapa 4.1: cuatro avisos de la revisión** — Cuatro avisos revisión 4.1 (no verificado) _(h:446)_
- [ ] **`tests/integration/assignment-card.test.ts` falla después de las 21:00 locales** — assignment-card.test fecha local (según doc) _(h:447)_
- [ ] **Specs `tests/e2e-auth/demo/editor-desktop.spec.ts:184` omitido sin condición** — Demo editor-desktop.spec omitido _(h:448)_
- [ ] **Historial y diagnóstico** — Historial y diagnóstico lenguaje claro _(h:451)_
- [ ] **Accesibilidad** — Accesibilidad E10 _(h:452)_
- [ ] **Notas** — Notas filtros y homónimos _(h:453)_
- [ ] **Ficha de persona** — Ficha persona retirar de equipo _(h:454)_
- [ ] **Bajas del informe sin ítem propio** — Bajas del informe _(h:455)_
- [ ] **Pruebas que faltan** — Pruebas que faltan informe 7 _(h:457)_

### Pasada en Android físico del 16/11/2026 (hallazgos)

- [ ] **A7** — A7 pruebas no hechas _(h:505)_

