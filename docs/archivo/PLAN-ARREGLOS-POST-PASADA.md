# Plan de arreglos tras la pasada Android (19/11/2026)

Origen: [informe final](https://github.com/damianjure/Crono-Docu/blob/main/informes/PASADA-ANDROID-2026-11-19.md), [F1–F9](https://github.com/damianjure/Crono-Docu/blob/main/informes/pasada-android-2) y [CHECKLIST](https://github.com/damianjure/Crono-Docu/blob/main/informes/pasada-android-2/CHECKLIST.md). Base: `main` en `e4a44ff`. Gestiona el plan Opus; el código lo escriben sesiones Sonnet 5.5 (una por tanda, ver §4). Este documento no cambia código.

**Estado: aprobado por el propietario (19/11/2026) con las correcciones de §7**, tras una revisión crítica que verificó el plan contra el código. Las rutas `archivo:línea` están verificadas contra `main` salvo donde dice «ubicar»: ahí la tanda busca el archivo con `grep` antes de editar y anota la ruta real en su commit.

## 0. Lo que tenés que hacer vos, primero

Ninguna de estas cosas la puede hacer una sesión de código. La parte del celular la guía la sesión principal paso por paso.

1. **Pegar la plantilla de invitación en el Supabase de producción (F1-01, alta).** Es lo único que hoy deja a una persona invitada sin poder entrar. El archivo es `supabase/templates/invite.html` (ya corregido en el repo): copiarlo al panel de Supabase de producción → Authentication → Email Templates → «Invite user». Antes de invitar a alguien real. En local no se puede probar: cae a la plantilla inglesa.
2. **Responder F1-18 y F1-19 (§3).** Solo frenan la T6.
3. **Con el teléfono en la mano:** X1 (Spotify/YouTube), S31 (TalkBack), rotación y modo oscuro a mano, S9 (gesto Inicio), bloqueo de pantalla con el vivo abierto, PWA desde el menú de Chrome. Lista completa en [PARA-EL-PROPIETARIO.md](https://github.com/damianjure/Crono-Docu/blob/main/informes/pasada-android-2/PARA-EL-PROPIETARIO.md).
4. **iPhone/Safari (E12):** S14, S17, S22, S24, S28.

## 1. Lista priorizada de lo arreglable en código

| # | Gravedad | Hallazgo | Tanda |
|---|---|---|---|
| 1 | Alta | Cancelar sin texto en confirmar/eliminar (F4-05, F5-11, F9-15) | T1 |
| 2 | Alta | Barra inferior con letra grande: «Más» inalcanzable (F8-04) | T4 |
| 3 | Media | Atrás del sistema con diálogo abierto sale de la pantalla (F3-10, F4-06, F4-11, S2/S18) | T1 |
| 4 | Media | Sin servidor alcanzable: «En línea» y «Fue un problema nuestro» (F6-08, F7-15) | T2 |
| 5 | Media | Guardar plantilla de bloque no avisa (F9-07, S16) | T3 |
| 6 | Media | Menú de cuenta queda abierto al navegar (F9-05, S21) | T1 |
| 7 | Media | Objetivos táctiles chicos, **solo donde se vio** (F9-11, S29/S32) | T4 |
| 8 | Media | Editor a 133 % y 200 %: título partido, «Publicar»/«Guardar ahora» cortados (F8-03, F8-05) | T4 |
| 9 | Media | Atrás en vista escenario del vivo (F7-12, F9-12) | T2b |
| 10 | Media | Oferta de equipo repetida y «Aceptada» mal mostrada (F1-18) | T6 |
| 11 | Baja | Atrás con menú «⋯» abierto (F9-04, S20) | T1 |
| 12 | Baja | `variant="ghost"` sin borde **en los diálogos y en `/mi-area`** (F4-07, F4-14) | T4 |
| 13 | Baja | «AHORA» partido a 375 px en la vista escenario (F7-14) | T4 |
| 14 | Baja | «Respuesta no recibida» no se quita al sincronizar (F7-17) | T2 |
| 15 | Baja | Se pierde lo escrito tras `?error=`; selector de pedidos ofrece cerradas (F6-03, F6-05) | T5a |
| 16 | Baja | Asa de arrastre con teclado abierto no reordena (F3-20, S5) | T4 |
| 17 | Baja | Esqueleto del editor genérico (F9-09, S25) | T3 |
| 18 | Baja | Formularios de clave: «Mostrar contraseña» y campos vaciados (F1-05, F1-06, F1-07) | T5b |
| 19 | Baja | `/cuenta` dice «ningún equipo» junto a «ya participás» (F1-24) | T5b |
| 20 | Baja | `send_assignment_reminders` usa `current_date` UTC (F2-14) | T6 |
| 21 | Info | «Marcar todo como leído» sin mensaje (F6-01), Fecha de «Nuevo ensayo» sin pista (F6-09), «Guardar letra» bajo el teclado (F5-16), `/confirmaciones` abre en reunión pasada (F2-16) | T5b |
| 22 | Info | Corrida automática pendiente: C1, C8, M6 por spec; F3-15; fixture del feedback | T7 |

**Sin tanda** (no son arreglos de esta ronda; el orquestador los deja anotados en `PENDIENTES.md`):

| Hallazgo | Por qué |
|---|---|
| F1-03 (cuenta pendiente no cambia la clave) | **Retirado:** `DECISIONS.md:991` ya decide que no se abre `/cuenta` a quien no está aprobado (guarda en `src/app/cuenta/page.tsx:42`). Es el diseño. |
| F8-06 (editor en horizontal con poca altura) | Decisión de diseño de las tres franjas fijas; no se toca ahora. |
| F5-15 (`PENDIENTES.md` dice que falta «Cargar letra») | Doc desactualizada: la corrige el orquestador al cerrar. |
| F4-08 (destello de tema claro antes de hidratar) | Info; arreglarlo pide un script en el `<head>`, riesgo mayor que el beneficio. |
| F1-25, F1-26 (aviso al ya ser Responsable; camino a «Mi equipo» tras aceptar) | Info; dependen de la decisión de F1-18. |
| F2-15 (`/inicio` no lista avisos), F7-19 (agenda pública sin aviso de copia) | Info de producto. |
| F9-08 (la hoja de detalle no se cierra deslizando) | Info; hoy no existe y no se pidió. |
| F2-17, F8-00, F3-07/F4-02, F7-20, F7-25 | No son defectos (comportamiento correcto, método o del navegador). |

## 3. Decisiones de producto (con recomendación)

| Decisión | Estado |
|---|---|
| Texto sin conexión (F6-08) | **Fijado:** «Sin conexión con el servidor. Probá de nuevo en un momento.» (sin prometer que lo escrito se conserva; eso solo es cierto en notas y pedidos). |
| Barra, flechas de mover, ghost, editor a 133/200 %, «AHORA» | **Aprobado** con los wireframes (§7). |
| Oferta repetida / «Aceptada» a quien rechazó (F1-18) | **Falta tu respuesta.** Recomiendo: al aceptar o rechazar una oferta se cierran las otras de la misma persona y equipo, y el historial dice «Rechazada». |
| Sesión vencida (F1-19) | **Falta tu respuesta.** Recomiendo: `/ingresar?aviso=sesion` con «Tu sesión venció. Volvé a ingresar.» |
| «Mi cuenta» al salir con datos escritos (S23) | Recomiendo no avisar (se vuelve a escribir en segundos). |
| Ícono unificado `song-provider-icon` (F5-14) | Después de T1–T5, en una tanda propia (toca tokens de marca y tres pantallas). |

## 4. Tandas con archivos disjuntos

**Regla de disjunción:** ningún archivo aparece en dos tandas de la misma ola. `src/app/globals.css`, `src/components/editor/sortable-block.tsx` y `src/components/editor/meeting-editor.tsx` son de **T4 únicamente**. `live-console.tsx` es de T2 y después de T2b (en serie). `action-form.tsx` y `src/app/cuenta/*` los comparten T5a y T5b: **en serie, T5a primero**. **No se agregan dependencias** (`package.json` y el lockfile no se tocan: es riesgo de ítem 5 y choque entre tandas). `STATUS.md`, `PENDIENTES.md` y `DESIGN.md` **no los toca ninguna sesión**: los actualiza el orquestador al final con lo que cada tanda reporte.

**Cómo se testea (todas las tandas):** el repo no tiene jsdom ni testing-library (`tests/live-message-banner.test.ts:4` lo muestra). Los tests son **máquinas de estado puras** (funciones exportadas y testeadas directamente) y **regex sobre el texto del fuente o del CSS** (patrón de `tests/touch-targets.test.ts:1-12`). Nada de renderizar componentes ni de `history.length`.

### T1 — Diálogos y atrás del sistema (ítems 1, 3, 6, 11)

**Archivos propios:** `src/components/ui/confirm-dialog.tsx`, `src/components/ui/reason-dialog.tsx`, `src/components/ui/detail-sheet.tsx`, nuevo `src/components/ui/use-back-dismiss.ts`, `src/components/menu-dismiss.tsx`, `src/components/editor/position-actions.tsx`, `src/components/confirm-form.tsx`, tests nuevos.

| Cambio | Dónde | Test (RED primero) | Hecho cuando |
|---|---|---|---|
| «Cancelar» por defecto: `cancelLabel` opcional en `ConfirmOptions` (`confirm-dialog.tsx:11`) y el botón usa el valor por defecto (`:70`); lo mismo en `ReasonOptions`. Exportar `resolveCancelLabel(label?: string)` | `confirm-dialog.tsx:11,70`; `confirm-form.tsx:28,41-46`; `reason-dialog.tsx` | Unitario de `resolveCancelLabel` (vacío/indefinido → «Cancelar») y regex sobre el fuente: ningún `AlertDialog.Cancel` pinta `options?.cancelLabel` sin pasar por la función. **No** renderizar el diálogo: `useConfirm` arranca cerrado (`confirm-dialog.tsx:17`) | Ningún botón de cancelar sale vacío |
| `useBackDismiss`: máquina de estados pura `backDismissReducer` (eventos `open`, `popstate`, `close-cancel`, `close-confirm`) y el hook que la conecta. Al abrir empuja una entrada marcada (`cronoDialog`); `popstate` cierra; cerrar con Cancelar/overlay retira la entrada con `history.back()`; **cerrar confirmando NO llama `history.back()`** (un `ConfirmForm` suele redirigir): usa `history.replaceState` para marcar la entrada como consumida | `use-back-dismiss.ts` nuevo; usado en `confirm-dialog.tsx` y `reason-dialog.tsx` | Tabla de transiciones del reducer (incluida «confirmar no emite back»); regex: el fuente de `confirm-dialog.tsx` no contiene `history.back` fuera del hook | Atrás con «¿Publicar los cambios?», «Quitar del equipo» y «Devolver» cierra el diálogo y queda en la pantalla |
| Diálogo dentro de una hoja: `useConfirm` se abre dentro de `DetailSheet` (`detail-panel.tsx:7-8,86`); el `popstate` de la hoja (`detail-sheet.tsx:57-97`) debe **ignorar** el evento cuando la entrada de arriba es `cronoDialog`, para que el atrás cierre solo el diálogo y no la hoja | `detail-sheet.tsx:57-97` | Función pura `topEntryOwner(state)` y su tabla (hoja sola, hoja + diálogo, diálogo cerrado) | Atrás con «Eliminar» abierto dentro de la hoja cierra el diálogo, la hoja sigue |
| Menús: `MenuDismiss` cierra los `details[data-menu]` al cambiar la ruta (`usePathname`) y **el menú empuja su propia entrada de historial al abrirse** (`toggle`), de modo que el atrás lo cierra y no sale de la pantalla; marcar con `data-menu` el `<details>` de `position-actions.tsx`. El menú de cuenta del shell (`shell.tsx:165`, ya `data-menu`) se arregla desde acá sin tocar `shell.tsx` | `menu-dismiss.tsx:14-45`; `position-actions.tsx` | Reducer puro del menú (abrir empuja, `popstate` cierra, navegar cierra y limpia la entrada) y regex de `data-menu` en `position-actions.tsx` | Tocar «Mi cuenta» deja el menú cerrado; atrás con el menú de puestos lo cierra |

Fuera: S23 (se decidió no avisar) y el `window.confirm` nativo de N1–N3.

### T2 — Conexión (ítems 4, 14)

**Archivos propios:** nuevo `src/lib/connectivity.ts`, nuevo endpoint de latido `src/app/api/latido/route.ts` (o reusar uno existente: ubicar con `grep -rn "api/" src/app`), `src/components/offline-banner.tsx`, `src/components/loading-watchdog.tsx`, `src/components/error-state.tsx`, `tests/states.test.ts`, `src/components/live/live-console.tsx`, tests nuevos.

| Cambio | Dónde | Test (RED primero) | Hecho cuando |
|---|---|---|---|
| **Diagnóstico corregido:** el vivo ya pasa a «sin conexión» al primer fallo del sondeo (`live-console.tsx:343`), pero con Realtime activo el sondeo corre cada 45 s (`:81,368`): por eso F7-15 tardó. Latido **propio de ~10 s** (`fetch` a `/api/latido`, respuesta 204 sin datos ni cookies de sesión) con **un fallo basta** para marcar inalcanzable y un éxito para volver; `navigator.onLine === false` gana siempre. Función pura `nextReachability(prev, { ok, onLine })` | `src/lib/connectivity.ts`; el vivo y `offline-banner.tsx:44-47` consumen el mismo estado | Tabla de transiciones de `nextReachability` (1 fallo → inalcanzable, 1 éxito → alcanzable, `onLine=false` gana) | Con el servidor caído y el teléfono «conectado», la franja aparece en ≤ 15 s y se va al volver (F7-15) |
| Texto de error de red: `error-state.tsx:23` (hoy «Fue un problema nuestro…») muestra «Sin conexión con el servidor. Probá de nuevo en un momento.» cuando el estado es inalcanzable o `navigator.onLine` es false. **No** detectar por `error.message` (Next lo oculta en producción). La copia genérica se mantiene para los demás errores | `error-state.tsx:23`; `tests/states.test.ts:34` (ajustar la aserción) | Test de la función `errorCopy({ reachable, onLine })` y regex de que `error-state.tsx` no inspecciona `error.message` | F6-08: sin red la pantalla dice que no hay conexión |
| «Respuesta no recibida» (`live-console.tsx:542`) se limpia cuando una lectura vuelve a andar o termina «Sincronizar ahora» | `live-console.tsx:542` y el handler de sincronizar | Función pura del mensaje (`clearStale(msg, syncOk)`) | F7-17 |

### T2b — Vista escenario del vivo (ítem 9), después de T1 y T2

**Archivos propios:** `src/components/live/live-console.tsx` y tests. Usa `use-back-dismiss.ts` de T1 (hook y reducer ya existen y están testeados).

| Cambio | Dónde | Test | Hecho cuando |
|---|---|---|---|
| El atrás cierra la vista escenario y queda en `/en-vivo`: al abrir (`:96,916`) empuja entrada y `popstate` hace `setStage(false)`; salir de pantalla completa del navegador no cuenta como cierre | `live-console.tsx:96,501,916,1795` | Reducer de T1 reutilizado + regex de que el escenario usa `useBackDismiss` | F7-12 y F9-12 |

### T3 — Editor: avisos y esqueleto (ítems 5, 17)

**Archivos propios:** `src/components/editor/detail-panel.tsx`, `src/app/(interno)/cronograma/[id]/page.tsx` (esqueleto con `Suspense`) y tests. **No** crear `cronograma/[id]/loading.tsx`: afectaría en-vivo, cierre, equipos y puestos.

| Cambio | Dónde | Test (RED primero) | Hecho cuando |
|---|---|---|---|
| Aviso visible al guardar plantilla de bloque: el toast de `detail-panel.tsx:161` queda bajo la hoja modal; mostrar además un aviso dentro de la hoja (`.notice`, `role="status"`). Evitar la creación doble con un estado local `saving` (`busy` no cambia durante la llamada; hoy 3 toques = 3 plantillas) | `detail-panel.tsx:155-167` | Función pura `templateSaveState(prev, event)` (idle → saving → saved/error; un segundo toque en `saving` no genera llamada) y regex de que el aviso usa `.notice` | F9-07: se ve el aviso y un toque crea una sola plantilla |
| Esqueleto del editor (cabecera, barra de acciones y 4–5 filas de bloque) solo para la pantalla del editor, con `Skeleton` de `ui/skeleton.tsx` | `cronograma/[id]/page.tsx` | Regex: el esqueleto incluye cabecera y filas y no existe `loading.tsx` en `[id]` | F9-09 |

### T4 — Editor, barra inferior y botones (ítems 2, 7, 8, 12, 13, 16)

Aprobado con wireframes. **Única tanda que toca** `src/app/globals.css`, `src/components/editor/sortable-block.tsx` y `src/components/editor/meeting-editor.tsx`. **Archivos propios:** esos tres, `src/components/ui/button.tsx`, `src/components/shell.tsx` (solo la barra inferior, `:192`), `src/app/(interno)/inicio/page.tsx`, `src/components/personas/*`, nuevo `src/components/editor/block-move-menu.tsx`, tests (`tests/touch-targets.test.ts`, `tests/css-mobile-density.test.ts`, `tests/editor-phase1.test.ts`, nuevos).

| Cambio | Dónde | Test (RED primero) | Hecho cuando |
|---|---|---|---|
| **Flechas de mover → menú (opción C).** Sacar las flechas visibles (`sortable-block.tsx:231-247`, `.move-actions`) y dejar solo el asa de arrastre. «Subir/Bajar» pasan a un menú que se abre desde el bloque (`block-move-menu.tsx`, un `<details data-menu>` como el resto de los menús, para heredar el atrás de T1), conservando `disabled` en primero/último (`index === 0`, `index === count - 1`) y los `aria-label` actuales «Mover {nombre} arriba/abajo». Libera ancho en la fila | `sortable-block.tsx:231-247`; `block-move-menu.tsx` nuevo | Regex: el fuente conserva los dos `aria-label` y las dos condiciones `disabled`, y ya no pinta `.move-actions` visible; reducir `tests/editor-phase1.test.ts` donde pinche las flechas | Reordenar sin arrastre sigue posible desde el menú; la fila no tiene las flechas |
| **Barra inferior: entran las 5 columnas.** Revertir `grid-auto-columns: minmax(min-content, 1fr)` (U2, `globals.css:482`) a `minmax(0, 1fr)`; etiqueta con elipsis y `min-width: 0`. Ojo con `.bottom-nav a { white-space: nowrap; }` (`globals.css:5415`) y con `tests/editor-phase1.test.ts:57-61,147`, que pinchan el comportamiento viejo: actualizar esos tests a lo nuevo | `globals.css:469-507,482,5415`; `shell.tsx:192` | Regex de CSS: `.bottom-nav` con `minmax(0` y `.bottom-nav a` con `min-width: 0` | «Más» tocable a 200 %; a 133 % igual que hoy |
| **Táctiles de 44 px solo donde se vio**, con selectores locales y **sin cambiar `.icon-button` ni el ghost globalmente**: «+ agregar después» (clase de la fila `.editor-insert-row`, `meeting-editor.tsx:1190`; `.block-move` y `.add-after` **no existen**: ubicar la clase real del botón), título de tarjeta de `/inicio`, enlaces de `/personas` (`touch-link`) | `meeting-editor.tsx:1190`; `inicio/page.tsx`; `components/personas/*`; `globals.css` | `touch-targets.test.ts`: cada selector con `min-height: 44px` | F9-11 medida de nuevo en esas pantallas |
| **Editor a 133/200 %.** Título completo (columna con `min-width: 0` y `overflow-wrap: anywhere`, sin partir dentro de la palabra); «Guardar ahora» y «Publicar» en **su propia fila de 44 px**; selector Preparar/En vivo/Cierre sin partir «En vivo» | `globals.css` (reglas del bloque y de la barra de acciones: ubicar por clase) | `css-mobile-density.test.ts`: reglas presentes | F8-03 y F8-05 |
| **Ghost con borde fino y la misma altura** que los demás botones, solo en los diálogos y en `/mi-area` (selector local; el ghost global no cambia) | `button.tsx:10` (`button-ghost`); `globals.css` | Regex: el selector local define `border` y `min-height`; `tests/design-tokens.test.ts` en verde | F4-07, F4-14 |
| **«AHORA» en una línea** (`white-space: nowrap`) con insignia compacta «+2 min» en vez del texto largo de adelanto | `globals.css` (`.live-stage-*`, ubicar) y la cadena de la insignia en `live-console.tsx` **no se toca** (es de T2b): usar solo CSS y, si hace falta el texto corto, anotarlo para T2b | Regex de CSS | F7-14 |
| **Asa con teclado abierto:** si hay un campo enfocado, `blur()` y seguir el arrastre en el mismo gesto. El asa está en `sortable-block.tsx:102-124` con los `listeners` de dnd-kit: **componer** el handler (llamar al original después del `blur`), no pisarlo con un `onPointerDown` propio | `sortable-block.tsx:102-124` | Función pura `shouldBlurBeforeDrag(activeElement)` y regex de que el handler compuesto invoca `listeners.onPointerDown` | F3-20 |

Nunca `prettier --write` sobre `globals.css`; editar en bloques mínimos y revisar `git diff --stat`. Colores solo con variables de `tokens.css`. T4 reporta al orquestador los cambios de UI para que él los registre en `DESIGN.md`.

### T5a — Borradores de notas y pedidos (ítem 15)

**Archivos propios:** `src/app/(interno)/pedidos/page.tsx` y `actions.ts`, `src/app/(interno)/notas/page.tsx` y `actions.ts`, `src/lib/team-notes.ts`, nuevo `src/lib/form-draft.ts`, `src/components/action-form.tsx`, `src/components/logout-cleanup.tsx`, tests.

| Cambio | Dónde | Test (RED primero) | Hecho cuando |
|---|---|---|---|
| Conservar lo escrito tras `?error=` en notas y pedidos con un borrador en `sessionStorage`. **Clave por usuario** (`crono:draft:<userId>:<formulario>`), nunca el texto en la URL, borrado al éxito, y **barrido de todas las claves `crono:draft:*` al cerrar sesión** (mismo patrón que `revokeOfflineIdentity`, `src/lib/offline/identity.ts:71`, llamado desde `logout-cleanup.tsx:20`, y c77c220) para que otra cuenta en el mismo teléfono no lo vea | `form-draft.ts`, `action-form.tsx`, `logout-cleanup.tsx` | Funciones puras `saveDraft/readDraft/clearDraft/sweepDrafts` sobre un almacén falso: la clave lleva el usuario; `sweepDrafts` borra todas; el éxito borra la propia | F6-03, F6-05 y, en notas y pedidos, el caso sin red |
| Selector de reunión de `/pedidos` sin reuniones **cerradas** (las canceladas ya se filtran: `pedidos/page.tsx:37`) | `pedidos/page.tsx:37` | Test de la función de filtro con una reunión cerrada | F6-05 |

**Pasa por `rls-reviewer`:** el filtro de pedidos (es acceso a datos: confirmar que no cambia lo que lee cada rol).

### T5b — Formularios de clave, cuenta e informativos (ítems 18, 19, 21), después de T5a

**Archivos propios:** `src/components/auth-form.tsx`, `src/components/change-password-form.tsx`, `src/components/form-feedback.tsx`, `src/app/pendiente/*`, `src/app/cuenta/*` (comparte con T5a: por eso en serie), `src/app/(interno)/avisos/*`, `src/app/(interno)/ensayos/*`, `src/app/(interno)/confirmaciones/*`, `src/app/(interno)/canciones/*`, tests.

| Cambio | Dónde | Test (RED primero) | Hecho cuando |
|---|---|---|---|
| «Mostrar contraseña» no se destilda tras un error y «Cambiar contraseña» con la actual incorrecta no vacía los nuevos. **Nunca devolver contraseñas en el estado de `useActionState`** (viajan al cliente y quedan en memoria): conservar solo el estado visual del casillero y dejar los campos sin controlar | `auth-form.tsx`, `change-password-form.tsx` | Regex: el estado devuelto por las acciones no incluye claves de contraseña; reducer puro del casillero «mostrar» | F1-05, F1-07 |
| `/cuenta` coherente con la lista de equipos («Todavía no estás en ningún equipo» vs «ya participás») y `/pendiente` sin campos de clave llenos tras el registro | `src/app/cuenta/*` (consulta de equipos propios), `src/app/pendiente/*` | Función pura que arma el texto de equipos con una membresía activa | F1-24, F1-06 |
| Informativos: mensaje al «Marcar todo como leído»; pista de formato en Fecha de «Nuevo ensayo»; «Guardar letra» visible con el teclado (`scrollIntoView` al enfocar); `/confirmaciones` abre en la próxima reunión, no en la pasada | `avisos/*`, `ensayos/*`, `canciones/*`, `confirmaciones/*` | Un test por mensaje o atributo | F6-01, F6-09, F5-16, F2-16 |

**Pasa por `rls-reviewer`:** F1-24 (la consulta de equipos propios en `/cuenta` lee membresías) y el cambio de `/confirmaciones` si toca la consulta.

### T6 — Ofertas, cron y sesión vencida (ítems 10, 20), sola y al final

Solo después de tu respuesta a F1-18 y F1-19. **Archivos propios:** nueva migración `supabase/migrations/20261212090000_offer_dedupe.sql` (el nombre debe ser **posterior a `20261211090000`**, la última que existe; aditiva, nunca editar una versionada; `20261122110000_invitation_offer_responses.sql` es la base), `src/app/(interno)/invitation-offer-actions.ts`, `src/components/invitation-offers.tsx`, `src/components/invitation-history.tsx`, `src/app/ingresar/*`, `src/app/auth/*`, `tests/rls/*`.

| Cambio | Test (RED primero) | Hecho cuando |
|---|---|---|
| Al aceptar o rechazar una oferta se cierran las otras pendientes de la misma persona y equipo; el historial dice «Rechazada» donde hoy dice «Aceptada» | Prueba RLS/SQL: dos ofertas, aceptar una → la otra queda cerrada; rechazar → «Rechazada» | F1-18 |
| `send_assignment_reminders()` con el día de Buenos Aires (`(now() at time zone 'America/Argentina/Buenos_Aires')::date`), como sus hermanas | Prueba SQL con `now()` simulado a las 22:00 ART | F2-14 |
| Sesión vencida: `/ingresar?aviso=sesion` con «Tu sesión venció. Volvé a ingresar.» (con tu OK) | Función pura del redireccionador y del texto | F1-19 |

**Requiere `rls-reviewer`:** ambas migraciones y la prueba de ofertas (que no cambie `security definer` ni `search_path`). No se aplica nada al Supabase real sin tu OK.

### T7 — Verificación (sin cambios de código)

Correr `confirm-delete.spec.ts` (C1), `flows.spec.ts` (C8) y `live-stage.spec.ts` (M6) y marcar «Cubierto por emulación» solo lo que dé verde; repetir F3-15 con red cortada hasta después de cerrar; fixture con participante con cuenta en «Reunión cerrada hace 10 min» (`scripts/fixtures/pasada-android.mjs`). Un E2E a la vez; Colima apagado al terminar. Después de T1–T5b, volver a medir en el teléfono: Cancelar con texto, atrás con diálogos y menús, barra a 200 %, táctiles, plantilla de bloque, menú de mover.

## 5. Orden recomendado y revisión de RLS

1. **Hoy:** tu §0 (plantilla de invitación; celular guiado por la sesión principal) y las respuestas a F1-18 y F1-19.
2. **Ola 1, en paralelo:** T1, T3, T5a, T4 (archivos disjuntos: `sortable-block.tsx`, `meeting-editor.tsx` y `globals.css` solo en T4).
3. **Ola 2, en serie:** T2 después de T1; T5b después de T5a; T2b después de T1 y T2.
4. **Ola 3:** T6 sola y al final con `rls-reviewer`; luego T7 y una vuelta corta con el teléfono.

**`rls-reviewer` obligatorio en:** T6 (ambas migraciones y la prueba de ofertas), T5a (filtro del selector de pedidos) y T5b (F1-24 en `/cuenta`, y `/confirmaciones` si cambia la consulta). T1–T4 y T2b no tocan acceso a datos ni migraciones.

Cada tanda termina con `npm run check` y `npm run build` en verde antes de fusionar. Fusión y push son decisión tuya; nada se empuja en las tandas.

## 6. Briefs para las sesiones Sonnet 5.5

**Encabezado común** (se pega al principio de cada brief):

> Repositorio `/Users/damian/Documents/ChatGPT/cronounidos-merge`, rama nueva desde `main` con nombre `fix/<tanda>` y, si podés, un worktree propio. Leé primero `AGENTS.md`, `CLAUDE.md`, `docs/STATUS.md` y la sección de tu tanda en `docs/archivo/PLAN-ARREGLOS-POST-PASADA.md`. Reglas: sin `git push`; sin `Co-Authored-By` ni atribución a IA; un commit convencional en español por unidad (`fix(ui): …`), con test y docs al lado del cambio; colores solo en `src/app/tokens.css` (lo vigila `tests/design-tokens.test.ts`); migraciones solo aditivas (nunca editar una versionada); no tocar los Supabase de caja-chica ni docu-media-us; datos de semilla ficticios; **RED primero** (escribí el test, miralo fallar, después arreglá). **No hay jsdom ni testing-library y no se agregan dependencias** (`package.json` y el lockfile no se tocan): los tests son máquinas de estado puras y regex sobre el fuente o el CSS. No edites archivos fuera de los de tu tanda. No corras `prettier --write` sobre `src/app/globals.css`. **No toques `docs/STATUS.md`, `docs/PENDIENTES.md` ni `DESIGN.md`**: el orquestador los actualiza. Al terminar: `npm run check` y `npm run build` en verde. Reportá: commits, tests agregados, salida resumida de `check`/`build`, los cambios de UI para `DESIGN.md` y cualquier hallazgo nuevo (no lo arregles).

**Brief T1:** «Tanda T1 — Diálogos y atrás. Archivos tuyos: `ui/confirm-dialog.tsx`, `ui/reason-dialog.tsx`, `ui/detail-sheet.tsx`, nuevo `ui/use-back-dismiss.ts`, `menu-dismiss.tsx`, `editor/position-actions.tsx`, `confirm-form.tsx` y tests. (1) `resolveCancelLabel` con «Cancelar» por defecto (`confirm-dialog.tsx:11,70`, `confirm-form.tsx:28,41-46`, `reason-dialog.tsx`); testealo como función y por regex, no renderizando (`useConfirm` arranca cerrado, `:17`). (2) `useBackDismiss` con `backDismissReducer` puro: abrir empuja una entrada `cronoDialog`; el atrás cierra; Cancelar/overlay retira la entrada con `history.back()`; **confirmar NO llama `history.back()`** (un `ConfirmForm` puede redirigir) y marca la entrada con `replaceState`. (3) `DetailSheet` (`detail-sheet.tsx:57-97`) ignora el `popstate` si la entrada de arriba es `cronoDialog`, porque `useConfirm` se abre dentro de la hoja (`detail-panel.tsx:7-8,86`). (4) `MenuDismiss` cierra los `details[data-menu]` al cambiar la ruta y **el menú empuja su propia entrada de historial al abrirse**; marcá con `data-menu` el menú de `position-actions.tsx`. No uses `history.length` en tests.»

**Brief T2:** «Tanda T2 — Conexión. Empezá con T1 ya mergeada. Archivos tuyos: nuevo `src/lib/connectivity.ts`, nuevo endpoint de latido `src/app/api/latido/route.ts` (204 sin datos ni sesión; ubicá si ya hay uno), `offline-banner.tsx`, `loading-watchdog.tsx`, `error-state.tsx`, `tests/states.test.ts`, `live/live-console.tsx`. El vivo ya pasa a offline al primer fallo del sondeo (`live-console.tsx:343`) pero con Realtime el sondeo es cada 45 s (`:81,368`): sumá un latido propio de ~10 s, un fallo alcanza; `nextReachability` pura, `navigator.onLine === false` gana. `error-state.tsx:23` muestra «Sin conexión con el servidor. Probá de nuevo en un momento.» cuando no hay conexión (por `navigator.onLine` o el latido; **no** por `error.message`, Next lo oculta en producción); ajustá `tests/states.test.ts:34`. «Respuesta no recibida» (`live-console.tsx:542`) se limpia al sincronizar.»

**Brief T2b:** «Tanda T2b — Vista escenario. Después de T1 y T2. Archivo tuyo: `live/live-console.tsx`. Al abrir la vista escenario (`:96,916`) usá `useBackDismiss` de T1 para que el atrás la cierre y quede en `/en-vivo` (F7-12, F9-12); testealo con el reducer y regex. Si T4 necesita un texto corto de adelanto («+2 min») en la insignia, el orquestador te lo pasa.»

**Brief T3:** «Tanda T3 — Editor: avisos y esqueleto. Archivos tuyos: `editor/detail-panel.tsx`, `src/app/(interno)/cronograma/[id]/page.tsx` y tests. (1) Plantilla de bloque (`detail-panel.tsx:155-167`): aviso visible dentro de la hoja con `.notice` y `role="status"` además del toast, y estado local `saving` con `templateSaveState` puro (`busy` no cambia durante la llamada, por eso hoy tres toques crean tres plantillas). (2) Esqueleto del editor solo en `[id]/page` con `Suspense`; **no crees `loading.tsx` en `cronograma/[id]`** (afectaría en-vivo, cierre, equipos y puestos). Sin CSS: usá clases existentes.»

**Brief T4:** «Tanda T4 — Editor, barra inferior y botones (wireframes aprobados). Sos la única sesión que edita `globals.css`, `editor/sortable-block.tsx` y `editor/meeting-editor.tsx`. Archivos también tuyos: `ui/button.tsx`, `shell.tsx` (solo la barra inferior), `inicio/page.tsx`, `components/personas/*`, nuevo `editor/block-move-menu.tsx`, tests. (1) Sacá las flechas visibles de `sortable-block.tsx:231-247` (`.move-actions`), dejá solo el asa y pasá «Subir/Bajar» a un menú `details[data-menu]` desde el bloque, conservando `disabled` en primero/último y los `aria-label` «Mover … arriba/abajo». (2) Barra inferior: 5 columnas con `minmax(0,1fr)` (revierte `globals.css:482`), elipsis y `min-width: 0`; ojo `.bottom-nav a { white-space: nowrap }` en `:5415` y `tests/editor-phase1.test.ts:57-61,147`. (3) 44 px **solo** en «+ agregar después» (`meeting-editor.tsx:1190`, `.editor-insert-row`; `.block-move`/`.add-after` no existen), título de tarjeta de `/inicio` y enlaces de `/personas`; **no cambies `.icon-button` ni el ghost globalmente**. (4) Editor a 133/200 %: título completo y «Guardar ahora»/«Publicar» en su propia fila de 44 px. (5) Ghost con borde fino y misma altura solo en diálogos y `/mi-area`. (6) «AHORA» en una línea (solo CSS). (7) Asa con teclado: `blur()` y seguir el arrastre **componiendo** los `listeners` de dnd-kit (`sortable-block.tsx:102-124`). Nunca `prettier --write` sobre `globals.css`; `git diff --stat` antes de cada commit.»

**Brief T5a:** «Tanda T5a — Borradores de notas y pedidos. Archivos tuyos: `pedidos/page.tsx` y `actions.ts`, `notas/page.tsx` y `actions.ts`, `src/lib/team-notes.ts`, nuevo `src/lib/form-draft.ts`, `components/action-form.tsx`, `components/logout-cleanup.tsx`, tests. Guardá lo escrito tras `?error=` en `sessionStorage` con clave **por usuario** (`crono:draft:<userId>:<formulario>`), nunca en la URL, borrado al éxito y **barrido de todas las `crono:draft:*` al cerrar sesión** (patrón de `revokeOfflineIdentity`, `src/lib/offline/identity.ts:71`, usado desde `logout-cleanup.tsx:20`). El selector de `/pedidos` sin reuniones cerradas (las canceladas ya se filtran, `pedidos/page.tsx:37`). Antes de dar por terminada la tanda, el orquestador corre `rls-reviewer` sobre el filtro.»

**Brief T5b:** «Tanda T5b — Formularios de clave y cuenta. Empezá con T5a ya mergeada (comparten `action-form.tsx` y `cuenta/*`). Archivos tuyos: `auth-form.tsx`, `change-password-form.tsx`, `form-feedback.tsx`, `src/app/pendiente/*`, `src/app/cuenta/*`, `avisos/*`, `ensayos/*`, `confirmaciones/*`, `canciones/*` y tests. (1) «Mostrar contraseña» no se destilda tras un error y «Cambiar contraseña» con la actual incorrecta no vacía los nuevos: **no devuelvas contraseñas en el estado de `useActionState`**. (2) `/cuenta` no dice «ningún equipo» si hay una membresía activa (F1-24). (3) Mensaje al marcar todo como leído, pista de formato en Fecha de «Nuevo ensayo», «Guardar letra» visible con el teclado, `/confirmaciones` abre en la próxima reunión. **No toques la guarda de `src/app/cuenta/page.tsx:42`**: `DECISIONS.md:991` decide que `/cuenta` no se abre a quien no está aprobado. El orquestador corre `rls-reviewer` sobre F1-24 antes de fusionar.»

**Brief T6 (con el OK del propietario a F1-18 y F1-19):** «Tanda T6 — Ofertas, cron y sesión vencida. Migración nueva y aditiva `supabase/migrations/20261212090000_offer_dedupe.sql` (posterior a `20261211090000`): cerrar las otras ofertas del mismo equipo y persona al aceptar o rechazar una, historial «Rechazada», y `send_assignment_reminders()` con día de Buenos Aires. Aviso «Tu sesión venció. Volvé a ingresar.» en `/ingresar?aviso=sesion`. Archivos: la migración, `invitation-offer-actions.ts`, `invitation-offers.tsx`, `invitation-history.tsx`, `src/app/ingresar/*`, `src/app/auth/*`, `tests/rls/*`. Corré `rls-reviewer` sobre las migraciones y pegá su veredicto en el commit de cierre. No apliques nada al Supabase real: pedí OK.»

**Brief T7:** «Tanda T7 — Verificación. Sin cambios en `src/`. Corré `confirm-delete.spec.ts`, `flows.spec.ts` y `live-stage.spec.ts` (de a uno) y marcá en `CHECKLIST.md` «Cubierto por emulación» solo lo que dé verde; arreglá el fixture `scripts/fixtures/pasada-android.mjs` para que «Reunión cerrada hace 10 min» tenga un participante con cuenta. Al terminar apagá Colima.»

## 7. Correcciones aprobadas el 19/11/2026

Decisiones del propietario: (a) flechas de mover bloque fuera de la fila, «Subir/Bajar» en un menú desde el bloque; (b) T4 limitado a donde se vio el problema, sin cambiar `.icon-button` ni el ghost globalmente, y barra inferior de 5 columnas. Correcciones de la revisión crítica: F1-03 retirado (`DECISIONS.md:991`); T1 sin `history.back()` al confirmar, con diálogo dentro de la hoja y menú con su propia entrada de historial; tests sin jsdom ni dependencias nuevas; T2 con latido propio de ~10 s, copia en `error-state.tsx` y sin detectar por `error.message`; T3 sin `loading.tsx` en `[id]`; T4 dueña de `sortable-block.tsx`, `meeting-editor.tsx` y `globals.css`; T5 partida en T5a/T5b con barrido al cerrar sesión; T6 con migración posterior a `20261211090000` y la vista escenario movida a T2b; `STATUS.md`, `PENDIENTES.md` y `DESIGN.md` los actualiza el orquestador; hallazgos sin destino listados; citas corregidas.
