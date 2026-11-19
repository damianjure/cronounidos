# Plan de arreglos tras la pasada Android (19/11/2026)

Origen: [informe final](informes/PASADA-ANDROID-2026-11-19.md), [F1–F9](informes/pasada-android-2/) y [CHECKLIST](informes/pasada-android-2/CHECKLIST.md). Base: `main` en `e4a44ff`. Gestiona el plan Opus; el código lo escriben sesiones Sonnet 5.5 (una por tanda, ver §4). Este documento no cambia código.

Las rutas `archivo:línea` de §4 están verificadas contra `main` salvo donde dice «ubicar»: ahí la tanda debe buscar el archivo con `grep` antes de editar y anotar la ruta real en su commit.

## 0. Lo que tenés que hacer vos, primero

Orden por urgencia. Ninguna de estas cosas la puede hacer una sesión de código.

1. **Pegar la plantilla de invitación en el Supabase de producción (F1-01, alta).** Es lo único que hoy deja a una persona invitada sin poder entrar. El archivo es `supabase/templates/invite.html` (ya corregido en el repo): copiarlo al panel de Supabase de producción → Authentication → Email Templates → «Invite user». Hacelo antes de invitar a alguien real. En local no se puede probar: cae a la plantilla inglesa.
2. **Decidir cuatro cosas de producto** (abajo, §3). Ninguna frena las tandas 1–5; solo frenan la tanda 6.
3. **Con el teléfono en la mano (cuando quieras):** X1 (Spotify/YouTube), S31 (TalkBack), rotación y modo oscuro a mano, S9 (gesto Inicio), bloqueo de pantalla con el vivo abierto, PWA desde el menú de Chrome. Lista completa en [PARA-EL-PROPIETARIO.md](informes/pasada-android-2/PARA-EL-PROPIETARIO.md). Mejor después de las tandas 1–4: así lo mirás ya arreglado.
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
| 7 | Media | Objetivos táctiles chicos (F9-11, S29/S32) | T4 |
| 8 | Media | Editor a 133 % y 200 %: título partido, «Publicar»/«Guardar ahora» cortados (F8-03, F8-05) | T4 |
| 9 | Media | Atrás en vista escenario del vivo (F7-12, F9-12) | T2 |
| 10 | Media | Oferta de equipo repetida y «Aceptada» mal mostrada (F1-18) | T6 |
| 11 | Baja | Atrás con menú «⋯» abierto (F9-04, S20) | T1 |
| 12 | Baja | `variant="ghost"` no se ve como botón (F4-07, F4-14) | T4 |
| 13 | Baja | «AHORA» partido a 375 px en la vista escenario (F7-14) | T4 |
| 14 | Baja | «Respuesta no recibida» no se quita al sincronizar (F7-17) | T2 |
| 15 | Baja | Se pierde lo escrito tras `?error=`; selector de pedidos ofrece cerradas (F6-03, F6-05) | T5 |
| 16 | Baja | Asa de arrastre con teclado abierto no reordena (F3-20, S5) | T3 |
| 17 | Baja | Esqueleto del editor genérico (F9-09, S25) | T3 |
| 18 | Baja | Formularios de cuenta: «Mostrar contraseña» y campos vaciados (F1-05, F1-06, F1-07) | T5 |
| 19 | Baja | `/cuenta` dice «ningún equipo» junto a «ya participás» (F1-24) | T5 |
| 20 | Baja | Cuenta pendiente no puede cambiar la clave (F1-03, media) | T5 |
| 21 | Baja | `send_assignment_reminders` usa `current_date` UTC (F2-14) | T6 |
| 22 | Info | «Marcar todo como leído» sin mensaje (F6-01), Fecha de «Nuevo ensayo» sin pista (F6-09), «Guardar letra» bajo el teclado (F5-16), agenda pública sin aviso de copia (F7-19), `/confirmaciones` abre en reunión pasada (F2-16) | T5 |
| 23 | Info | Corrida automática pendiente: C1, C8, M6 por spec; F3-15; feedback F2 con fixture | T7 |

No son arreglos: F2-17 (comportamiento correcto, ya investigado), F8-00 (la letra del sistema no llega a las páginas: método), F3-07/F4-02 (título nativo del `confirm`, en producción muestra el dominio), F7-20, F7-25 (del navegador).

## 3. Decisiones de producto (van aparte, con recomendación)

| Decisión | Recomendación en una línea |
|---|---|
| Texto sin conexión (F6-08) | Usar «Sin conexión con el servidor. Lo que escribiste sigue acá; probá de nuevo en un momento.» (la T2 lo implementa con ese texto; se cambia en un solo lugar si querés otro). |
| Sesión vencida (F1-19) | Sí: `/ingresar?aviso=sesion` con «Tu sesión venció. Volvé a ingresar.» y conservar lo escrito donde se pueda; hoy es silencio. |
| Oferta repetida del mismo equipo / «Aceptada» a quien rechazó (F1-18) | No ofrecer dos veces: al aceptar o rechazar una oferta se cierran las otras del mismo equipo y persona; mostrar «Rechazada» donde hoy dice «Aceptada». |
| «Mi cuenta» al salir con datos escritos (S23) | No avisar: son campos que se vuelven a escribir en segundos; el aviso agrega un diálogo más que ya falla con el atrás (resuelto en T1 igual). |
| Ícono unificado `song-provider-icon` (F5-14, plan §7) | Hacerlo después de T1–T5, en una tanda propia: toca tokens de marca y tres pantallas; no es un defecto. |

F1-18 y F1-19 necesitan tu OK antes de la T6; las otras dos, no frenan nada.

## 4. Tandas con archivos disjuntos

Regla de disjunción: ningún archivo aparece en dos tandas. `src/app/globals.css` lo toca **solo T4** (las demás no necesitan CSS nuevo: reusan clases existentes; si una sesión cree que necesita CSS, lo anota en `docs/PENDIENTES.md` y sigue). `docs/STATUS.md`, `docs/PENDIENTES.md` y `DESIGN.md` se actualizan **al final de cada tanda en un commit aparte**, y se resuelven en el merge (son solo texto, conflictos triviales). Las tandas T1–T5 pueden correr en paralelo, cada una en su worktree; T6 va sola.

### T1 — Diálogos y atrás del sistema (ítems 1, 3, 6, 11)

**Archivos propios:** `src/components/ui/confirm-dialog.tsx`, `src/components/ui/reason-dialog.tsx`, nuevo `src/components/ui/use-back-dismiss.ts`, `src/components/menu-dismiss.tsx`, `src/components/editor/position-actions.tsx`, `src/components/confirm-form.tsx`, tests nuevos `tests/confirm-dialog-defaults.test.ts`, `tests/back-dismiss.test.ts`, `tests/menu-dismiss.test.ts` (y los `confirm-*.test.ts` existentes si pinchan el tipo).

| Cambio | Dónde | Test (RED primero) | Hecho cuando |
|---|---|---|---|
| Valor por defecto «Cancelar»: `cancelLabel` pasa a opcional en `ConfirmOptions` (`confirm-dialog.tsx:12`) y el botón usa `options?.cancelLabel ?? "Cancelar"` (`:70`); lo mismo en `reason-dialog.tsx` (`ReasonOptions.cancelLabel`) | `confirm-dialog.tsx:12,70`; `confirm-form.tsx:27,43` ya lo pasa opcional | Render de `useConfirm` sin `cancelLabel` y comprobar que el botón de cancelar tiene texto «Cancelar» (aserción sobre el HTML renderizado); ídem `useReasonPrompt` | Ningún `AlertDialog.Cancel` queda vacío: test que recorre los llamadores de `useConfirm`/`ConfirmForm` y falla si un botón sale sin texto |
| El atrás del sistema cierra el diálogo: hook `useBackDismiss(open, onClose)` que empuja un estado de historial al abrir y escucha `popstate` para cerrar; al cerrar por botón retira el estado con `history.back()` sin recursión. Mismo patrón que `detail-sheet.tsx:31-97` (que marca `cronoDetail` y preserva el estado de Next): **reusar su manera de preservar `history.state`, no reescribirla** | `confirm-dialog.tsx` (dentro de `AlertDialog.Root`), `reason-dialog.tsx` | Con `jsdom`: abrir → `history.length` +1 → disparar `popstate` → el diálogo se cierra y resuelve `false`/`null`; cerrar con el botón deja `history.length` igual que antes; abrir dos diálogos seguidos no apila de más | Atrás con «¿Publicar los cambios?», «Quitar del equipo», «Devolver» y «Eliminar tipo» cierra el diálogo y queda en la pantalla (F3-10, F4-06, F4-11) |
| El menú «⋯» de puestos y los `details[data-menu]` se cierran con atrás y al navegar: `MenuDismiss` suma `usePathname` para cerrar los menús abiertos al cambiar la ruta y un `popstate` que cierra un menú abierto antes de salir. **El menú de cuenta del shell se arregla desde acá, sin tocar `shell.tsx`** (`shell.tsx:165` ya tiene `data-menu`) | `menu-dismiss.tsx:14-45`; `position-actions.tsx`: marcar su `<details>` con `data-menu` | Test del hook: menú abierto + cambio de `pathname` → `open === false`; menú abierto + `popstate` → cerrado y sin cambio de ruta | Tocar «Mi cuenta» deja el menú cerrado al llegar (F9-05); atrás con el menú de puestos abierto lo cierra (F9-04) |

Fuera de la tanda: S23 (se decidió no avisar); el `window.confirm` nativo de N1–N3 (no se puede estilizar; el atrás ya lo cierra como «Cancelar»).

### T2 — Conexión y vivo (ítems 4, 9, 14)

**Archivos propios:** nuevo `src/lib/connectivity.ts`, `src/components/offline-banner.tsx`, `src/components/loading-watchdog.tsx` (solo si hace falta compartir el estado), `src/app/(interno)/error.tsx`, `src/app/error.tsx`, `src/components/error-state.tsx`, `src/components/live/live-console.tsx`, tests nuevos `tests/connectivity.test.ts`, `tests/error-offline-copy.test.ts` y los `live-*.test.ts` que haya que ampliar.

| Cambio | Dónde | Test (RED primero) | Hecho cuando |
|---|---|---|---|
| Estado de conexión «alcanzable»: además de `navigator.onLine`, un latido liviano que marca «sin conexión» tras N fallos seguidos (N = 2) del sondeo que **ya existe** en el vivo (`live-console.tsx:339-372`, hoy `setOnline(navigator.onLine)`); fuera del vivo, el banner de `offline-banner.tsx:44-47` consume el mismo estado y se pinta con la franja existente | `src/lib/connectivity.ts` (función pura `nextReachability(prev, ok)` + store) | Tabla de transiciones: 1 fallo no cambia, 2 fallos pasan a «inalcanzable», 1 éxito vuelve; `navigator.onLine=false` gana siempre | En el vivo con el servidor caído y el teléfono «conectado» aparece «Sin conexión…» en ≤ 25 s y se va al volver (F7-15) |
| Mensaje de red en los errores: si `error.tsx` aparece con la red caída o por fallo de `fetch`, el texto es el de §3 («Sin conexión con el servidor…») y no «Fue un problema nuestro»; el botón sigue siendo «Volver a intentar». La copia de «Fue un problema nuestro» queda solo para errores que no son de red | `src/app/(interno)/error.tsx`, `src/app/error.tsx` (`error.tsx:19-28` es el patrón); detectar por `error.message` de `fetch`/`Failed to fetch` y por el estado de `connectivity` | `error-offline-copy.test.ts`: con estado inalcanzable el HTML contiene «Sin conexión con el servidor» y no «Fue un problema nuestro» | F6-08: sin red, la pantalla de error dice que no hay conexión |
| Conservar lo escrito al enviar sin red: **no en esta tanda** (queda como parte de T5, §T5 «borrador tras error»); T2 solo corrige el mensaje | — | — | — |
| Atrás en la vista escenario: al abrirla (`live-console.tsx:96,916`) empujar un estado de historial y, en `popstate`, `setStage(false)`; salir de pantalla completa con el atrás no debe contar como el cierre | `live-console.tsx:96, 501, 916, 1795` (usar `use-back-dismiss.ts` de T1 **solo cuando T1 esté mergeada**; si no, implementar el empuje de historial local y que T6 lo unifique) | Test de `live-console` con `jsdom`: abrir escenario → `popstate` → escenario cerrado y `/en-vivo` sigue | F7-12 y F9-12: el primer atrás cierra la vista escenario y queda en el vivo |
| «Respuesta no recibida» se limpia cuando la lectura vuelve a andar o tras «Sincronizar ahora» exitoso | `live-console.tsx:541` (mensaje) y el handler de sincronizar | Test: tras `sync` OK el mensaje desaparece (F7-17) | El aviso se va al sincronizar |

Dependencia: usa `use-back-dismiss.ts` de T1. Si T1 no está mergeada al empezar la T2, se lanza T2 con la copia local indicada y T6 la unifica; o se lanza T2 después de T1 (recomendado, §5).

### T3 — Editor (ítems 5, 16, 17)

**Archivos propios:** `src/components/editor/detail-panel.tsx`, `src/components/editor/sortable-block.tsx`, `src/app/(interno)/cronograma/[id]/loading.tsx` (ubicar; si no existe, crearlo), tests nuevos `tests/detail-panel-template-notice.test.ts`, `tests/sortable-handle-keyboard.test.ts`, `tests/editor-skeleton.test.ts`.

| Cambio | Dónde | Test (RED primero) | Hecho cuando |
|---|---|---|---|
| Aviso visible al guardar plantilla de bloque: el toast de `detail-panel.tsx:161` queda tapado por la hoja modal; mostrar además un aviso **dentro de la hoja** (`.notice`, `role="status"`) con `result.message`, y evitar la creación repetida (deshabilitar el botón mientras `busy` y mostrar «Plantilla guardada» durante la sesión de la hoja). Hoy hubo 3 plantillas «Ensayo corto» por tres intentos | `detail-panel.tsx:155-167` | Render de la hoja con `saveBlockTemplate` simulado OK → aparece el texto del resultado en el DOM de la hoja; segundo toque con `busy` no llama dos veces | F9-07: se ve el aviso y un solo toque crea una sola plantilla |
| Asa de arrastre con teclado abierto: en `onPointerDown` del asa, **si hay un campo enfocado**, hacer `blur()` y continuar el arrastre en vez de gastar el toque | `sortable-block.tsx` (zona del asa, cerca de `:235-243`) | Test de lógica: función pura `shouldBlurBeforeDrag(activeElement)`; con campo enfocado → blur + inicia | F3-20: un solo gesto cierra el teclado y reordena |
| Esqueleto del editor parecido al editor (cabecera, barra de acciones y 4–5 filas de bloque) | `cronograma/[id]/loading.tsx` con `Skeleton` de `ui/skeleton.tsx` y clases existentes | Test de render: el esqueleto contiene la estructura (cabecera + filas), no la lista genérica | F9-09: con red lenta se ve un editor, no una lista de tarjetas |

Fuera de la tanda: el tamaño de los botones de mover (21 px) es de T4 (solo CSS).

### T4 — Táctil, letra grande y botones (ítems 2, 7, 8, 12, 13)

**Archivos propios (única tanda que toca CSS):** `src/app/globals.css`, `src/components/ui/button.tsx`, `src/components/shell.tsx` (solo la barra inferior, `:192`), `src/app/(interno)/inicio/page.tsx`, `src/components/personas/*`, `src/components/editor/block-icon.tsx` (si el título del bloque lo exige), tests `tests/touch-targets.test.ts`, `tests/css-mobile-density.test.ts` (existentes, se amplían) y nuevos `tests/bottom-nav-large-text.test.ts`, `tests/button-ghost-visible.test.ts`.

| Cambio | Dónde | Test (RED primero) | Hecho cuando |
|---|---|---|---|
| Barra inferior con zoom ≥ 200 %: columnas `minmax(0,1fr)`, etiqueta con `text-overflow: ellipsis`/`min-width: 0`, y un `overflow-x: auto` de respaldo; «Más» siempre dentro de la pantalla | `globals.css:469-507` (`.bottom-nav`, `.bottom-nav a`), `shell.tsx:192` | Test de CSS por regex (patrón de `touch-targets.test.ts:1-12`): `.bottom-nav` con `grid-auto-columns: minmax(0` y `.bottom-nav a` con `min-width: 0` y `overflow: hidden`/ellipsis | Con zoom de Chrome 200 % «Más» es tocable (F8-04); a 133 % queda igual |
| Objetivos táctiles ≥ 44 px: «Mover … arriba/abajo» y «+ agregar después» (`sortable-block.tsx:235-243` define las clases, el CSS está en `globals.css`), título de tarjeta de `/inicio`, enlaces de `/personas` (`touch-link` de `globals.css`, usado en `inicio/page.tsx`) | `globals.css` (reglas de `.block-move`/`.add-after`, ubicar por clase); `inicio/page.tsx`; `components/personas/*` | `touch-targets.test.ts`: reglas con `min-height: 44px` para cada selector; los enlaces de `personas` llevan `touch-link` | F9-11 medida de nuevo: ningún objetivo < 44 px en las cuatro pantallas |
| Editor a 133 %/200 %: columna del título con `min-width: 0` y `overflow-wrap: anywhere` en vez de partir dentro de la palabra; barra de acciones con `flex-wrap` para que «Publicar» y «Guardar ahora» no se corten; selector Preparar/En vivo/Cierre sin partir «En vivo» (`white-space: nowrap`) | `globals.css` (reglas del bloque y de `.editor-actions`, ubicar por clase) | `css-mobile-density.test.ts`: reglas presentes | F8-03 y F8-05: «Publicar» visible a 200 % |
| `variant="ghost"` legible como botón: borde sutil y color de acción de tokens, sin colores literales | `button.tsx:10` (`button-ghost`) y `globals.css` (`.button-ghost`) | `button-ghost-visible.test.ts`: la regla define `border` y `color: var(--…)`; `tests/design-tokens.test.ts` sigue en verde | F4-07/F4-14: «Quitar del equipo» y «Cancelar tarea» se ven como botón |
| Vista escenario a 375 px: «AHORA» sin partir y la insignia de adelanto en una línea | `globals.css` (`.live-stage-*`, ubicar por clase) | test de CSS: `.live-stage-…` con `overflow-wrap: normal`/`white-space: nowrap` | F7-14 |

Si cambia lo aprobado de UI: registrar en `DESIGN.md` en el mismo commit del cambio (regla del proyecto). Nunca `prettier --write` sobre `globals.css`; editar en bloques mínimos y revisar `git diff --stat`.

### T5 — Formularios y cuentas (ítems 15, 18, 19, 20, 22)

**Archivos propios:** `src/app/(interno)/pedidos/page.tsx` y `actions.ts`, `src/app/(interno)/notas/page.tsx` y `actions.ts`, `src/app/(interno)/avisos/*`, `src/app/(interno)/ensayos/*`, `src/app/cuenta/*`, `src/app/pendiente/*`, `src/components/auth-form.tsx`, `src/components/change-password-form.tsx`, `src/components/form-feedback.tsx`, `src/components/action-form.tsx`, `src/lib/team-notes.ts`, `src/app/(interno)/canciones/*`, tests nuevos por hallazgo.

| Cambio | Dónde | Test (RED primero) | Hecho cuando |
|---|---|---|---|
| Conservar lo escrito tras `?error=`: en pedidos y notas, el redirect lleva los campos (no el texto privado en la URL: **guardarlos en `sessionStorage` por formulario y rehidratar**, borrar al éxito) | `pedidos/page.tsx`, `notas/page.tsx`, `action-form.tsx` | Test del helper de borrador: guarda, lee, borra al éxito; el texto no aparece en la URL | F6-03, F6-05, y el caso sin red de F6-08: lo escrito sigue |
| Selector de reunión de `/pedidos` sin reuniones cerradas ni canceladas | `pedidos/page.tsx` (la consulta que arma el selector; ubicar) | Test de la función de filtro con una reunión cerrada | F6-05: el selector ya no ofrece cerradas |
| «Mostrar contraseña» no se destilda tras un error y «Cambiar contraseña» con la actual incorrecta no vacía los nuevos | `auth-form.tsx`, `change-password-form.tsx` (reset de formulario de React 19: devolver los valores en el estado de `useActionState`) | Test del reducer del formulario: con error, los campos no vacíos se conservan | F1-05, F1-07 |
| `/cuenta` coherente con la lista de equipos y `/pendiente` sin campos de clave llenos tras registro | `src/app/cuenta/*` (la consulta de equipos propios), `src/app/pendiente/*` | Test de la función que arma el texto «ningún equipo» con una membresía activa | F1-24 |
| Cuenta pendiente puede cambiar la clave: permitir `/cuenta` solo con la sección de clave, sin salirse a `/completar-perfil` | `src/app/cuenta/*` y la guarda de rutas pendientes (ubicar: probablemente `src/lib/access*.ts`; **si toca la guarda de acceso, pasa por `rls-reviewer`**) | Test de ruta: pendiente → `/cuenta` renderiza el cambio de clave | F1-03 |
| Info: mensaje al «Marcar todo como leído»; pista de formato en Fecha de «Nuevo ensayo»; «Guardar letra» visible con el teclado (`scrollIntoView` al enfocar) | `avisos/*`, `ensayos/*`, `canciones/*` | Un test por mensaje/atributo | F6-01, F6-09, F5-16 |

No incluye F1-18 ni F1-19 (esperan decisión, T6). F2-16 (`/confirmaciones` abre en reunión pasada) y F7-19 se anotan en `PENDIENTES.md` como menores; entran si sobra tiempo, sin test propio nuevo si ya existe uno que los cubre.

### T6 — Accesos, ofertas y base de datos (ítems 10, 21 y lo decidido en §3)

Solo después de tu OK a F1-18 y F1-19. **Archivos propios:** `supabase/migrations/<fecha de hoy>_offer_dedupe.sql` (nueva, aditiva), `src/app/(interno)/invitation-offer-actions.ts`, `src/components/invitation-offers.tsx`, `src/components/invitation-history.tsx`, `src/app/ingresar/*` y `src/app/auth/*` (aviso de sesión vencida), `src/lib/auth-redirect*.ts` (ubicar), tests y `tests/rls/*`.

| Cambio | Test (RED primero) | Hecho cuando |
|---|---|---|
| Al aceptar/rechazar una oferta se cierran las otras ofertas pendientes de la misma persona y equipo; el historial dice «Rechazada» en vez de «Aceptada» (`20261122110000_invitation_offer_responses.sql` es la base: **migración nueva, no editar esa**) | Prueba RLS/SQL: dos ofertas, aceptar una → la otra queda cerrada; rechazar → estado «Rechazada» | F1-18 |
| `send_assignment_reminders()` con `current_date` de Buenos Aires (`(now() at time zone 'America/Argentina/Buenos_Aires')::date`), como las otras dos funciones | Prueba SQL con `now()` simulado a las 22:00 ART: mira el mismo día que las hermanas | F2-14 |
| Sesión vencida: redirigir a `/ingresar?aviso=sesion` con «Tu sesión venció. Volvé a ingresar.» (pide tu OK, §3) | Test de la función de redirección y del texto | F1-19 |
| Unificar la vista escenario con `use-back-dismiss.ts` si T2 usó la copia local | Los tests de T2 siguen verdes | — |

**Requiere `rls-reviewer`:** la migración de ofertas y la de `send_assignment_reminders` (es función `private`, pero revisar que no cambie `security definer` ni `search_path`).

### T7 — Verificación pendiente (sin cambios de código)

Correr `confirm-delete.spec.ts` (C1), `flows.spec.ts` (C8) y `live-stage.spec.ts` (M6) y, si dan verde, marcar «Cubierto por emulación» en `CHECKLIST.md`; repetir F3-15 con red cortada hasta después de cerrar; fixture con participante con cuenta en «Reunión cerrada hace 10 min» (`scripts/fixtures/pasada-android.mjs`). Una corrida de E2E a la vez; Colima apagado al terminar. Después de T1–T5, volver a medir en el teléfono: Cancelar con texto, atrás con diálogos y menús, «Más» a 200 %, táctiles, plantilla de bloque, y cerrar los pendientes de `CHECKLIST.md`.

## 5. Orden recomendado y revisión de RLS

1. **Hoy:** tu paso 1 de §0 (plantilla de invitación) y las decisiones de §3.
2. **Ola 1, en paralelo:** T1, T3, T4, T5 (archivos disjuntos, ninguna depende de otra).
3. **Ola 2:** T2 después de mergear T1 (usa `use-back-dismiss.ts`); T6 después de tu OK a §3.
4. **Ola 3:** T7, y una vuelta corta con el teléfono.

`rls-reviewer` es obligatorio en: T6 (ambas migraciones y la prueba de ofertas) y en T5 **solo si** el cambio de F1-03 toca la guarda de acceso o una política. T1–T4 no tocan acceso a datos ni migraciones: no lo necesitan.

Cada tanda termina con `npm run check` verde y `npm run build` verde antes de fusionar. La fusión y cualquier push son decisión tuya; nada se empuja en las tandas.

## 6. Briefs para las sesiones Sonnet 5.5

Todos los briefs llevan este **encabezado común** (se pega al principio de cada uno):

> Repositorio `/Users/damian/Documents/ChatGPT/cronounidos-merge`, rama nueva desde `main` con nombre `fix/<tanda>` y, si podés, un worktree propio. Leé primero `AGENTS.md`, `CLAUDE.md`, `docs/STATUS.md` y la sección de tu tanda en `docs/PLAN-ARREGLOS-POST-PASADA.md`. Reglas: sin `git push`; sin `Co-Authored-By` ni atribución a IA; un commit convencional en español por unidad (`fix(ui): …`), con test y docs al lado del cambio; colores solo en `src/app/tokens.css` (lo vigila `tests/design-tokens.test.ts`); migraciones solo aditivas en `supabase/migrations/` (nunca editar una versionada); no tocar los Supabase de caja-chica ni docu-media-us; datos de semilla ficticios; **RED primero** en cada cambio (escribí el test, miralo fallar, después arreglá); no edites archivos fuera de los de tu tanda; no corras `prettier --write` sobre `src/app/globals.css`. Al terminar: `npm run check` y `npm run build` en verde, actualizar `docs/STATUS.md` y tachar en `docs/PENDIENTES.md` lo hecho (commit aparte, solo esos dos archivos y `DESIGN.md` si cambió UI aprobada). Un solo `npm run test:e2e` a la vez. Reportá: commits, tests que agregaste, salida resumida de `check`/`build`, y cualquier hallazgo nuevo (no lo arregles, anotalo en `PENDIENTES.md`).

**Brief T1:** «Tanda T1 — Diálogos y atrás del sistema. Archivos tuyos: `src/components/ui/confirm-dialog.tsx`, `src/components/ui/reason-dialog.tsx`, nuevo `src/components/ui/use-back-dismiss.ts`, `src/components/menu-dismiss.tsx`, `src/components/editor/position-actions.tsx`, `src/components/confirm-form.tsx` y tests nuevos. Hacé, en este orden: (1) `cancelLabel` por defecto «Cancelar» en `confirm-dialog.tsx:12,70` y `reason-dialog.tsx`, con test que recorra los llamadores; (2) `useBackDismiss(open, onClose)` que cierre diálogos con el atrás del sistema, reusando la forma de preservar `history.state` de `src/components/ui/detail-sheet.tsx:31-97` y sin dejar entradas de historial de más al cerrar con el botón; úsalo en ConfirmDialog y ReasonDialog; (3) `MenuDismiss` cierra los `details[data-menu]` al cambiar de ruta y con el atrás, y marcá con `data-menu` el menú de `position-actions.tsx`. Criterio de hecho: ningún botón de cancelar vacío; atrás con «¿Publicar los cambios?», «Quitar del equipo» y «Devolver» cierra el diálogo y no sale de la pantalla; el menú de cuenta queda cerrado al llegar a «Mi cuenta». Tres commits como mínimo.»

**Brief T2:** «Tanda T2 — Conexión y vivo. Empezá solo cuando T1 esté mergeada en tu base (usás `use-back-dismiss.ts`). Archivos tuyos: nuevo `src/lib/connectivity.ts`, `src/components/offline-banner.tsx`, `src/components/loading-watchdog.tsx`, `src/app/error.tsx`, `src/app/(interno)/error.tsx`, `src/components/error-state.tsx`, `src/components/live/live-console.tsx` y tests. Hacé: (1) estado de conexión alcanzable con latido: tras 2 fallos seguidos del sondeo del vivo (`live-console.tsx:339-372`) pasa a «sin conexión», aunque `navigator.onLine` sea true; el banner lo usa; (2) en `error.tsx` y la versión de `(interno)`, si el error es de red muestra «Sin conexión con el servidor. Lo que escribiste sigue acá; probá de nuevo en un momento.» y no «Fue un problema nuestro»; (3) vista escenario: el atrás cierra la vista y queda en `/en-vivo` (`live-console.tsx:96,501,916,1795`); (4) «Respuesta no recibida» (`:541`) se limpia al sincronizar. La función de transición debe ser pura y testeada. No toques CSS: reusá la franja `.offline-banner` existente.»

**Brief T3:** «Tanda T3 — Editor. Archivos tuyos: `src/components/editor/detail-panel.tsx`, `src/components/editor/sortable-block.tsx`, `src/app/(interno)/cronograma/[id]/loading.tsx` y tests. Hacé: (1) al guardar plantilla de bloque (`detail-panel.tsx:155-167`) mostrá un aviso dentro de la hoja además del toast, y evitá crear la plantilla dos veces con toques repetidos; (2) en el asa de arrastre, si hay un campo enfocado, hacé `blur()` y seguí con el arrastre en el mismo gesto (función pura testeable); (3) esqueleto del editor con cabecera, barra de acciones y filas de bloque. No toques CSS: usá clases existentes (`.notice`, `Skeleton`). Si falta una clase, anotalo en `PENDIENTES.md`.»

**Brief T4:** «Tanda T4 — Táctil, letra grande y botones. Sos la única sesión que edita `src/app/globals.css`: hacelo en bloques mínimos, nunca `prettier --write`, y mirá `git diff --stat` antes de cada commit. Archivos tuyos: `globals.css`, `src/components/ui/button.tsx`, `src/components/shell.tsx` (solo la barra inferior), `src/app/(interno)/inicio/page.tsx`, `src/components/personas/*` y tests. Hacé, en orden: (1) la barra inferior con zoom de Chrome ≥ 200 % (`globals.css:469-507`): columnas `minmax(0,1fr)`, etiqueta con elipsis, «Más» siempre visible; (2) objetivos táctiles ≥ 44 px: «Mover … arriba/abajo», «+ agregar después», título de tarjeta de `/inicio`, enlaces de `/personas` (ampliá `tests/touch-targets.test.ts`); (3) editor a 133 %/200 %: título que no se parte dentro de la palabra, barra de acciones con `flex-wrap`, selector Preparar/En vivo/Cierre sin partir; (4) `variant="ghost"` con borde y color de acción de tokens; (5) vista escenario a 375 px sin partir «AHORA». Colores solo con variables de `tokens.css`. Si cambia algo aprobado de UI, registralo en `DESIGN.md` en el mismo commit.»

**Brief T5:** «Tanda T5 — Formularios y cuentas. Archivos tuyos: `src/app/(interno)/pedidos/*`, `notas/*`, `avisos/*`, `ensayos/*`, `canciones/*`, `src/app/cuenta/*`, `src/app/pendiente/*`, `src/components/auth-form.tsx`, `change-password-form.tsx`, `form-feedback.tsx`, `action-form.tsx`, `src/lib/team-notes.ts` y tests. Hacé: (1) conservar lo escrito tras `?error=` en pedidos y notas con un borrador en `sessionStorage` (nunca el texto en la URL), borrado al éxito; (2) el selector de reunión de `/pedidos` sin cerradas ni canceladas; (3) «Mostrar contraseña» y campos de clave se conservan tras un error (`auth-form.tsx`, `change-password-form.tsx`); (4) `/cuenta` no dice «ningún equipo» si hay una membresía activa; (5) la cuenta pendiente puede cambiar la clave en `/cuenta` sin que la mande a `/completar-perfil`: si para eso hay que tocar la guarda de acceso o una política, **frená y avisame**, porque pasa por `rls-reviewer`; (6) mensaje al marcar todo como leído, pista de formato en Fecha de «Nuevo ensayo», «Guardar letra» visible con el teclado. No toques CSS ni `ConfirmForm`.»

**Brief T6 (después del OK del propietario a §3):** «Tanda T6 — Ofertas, fechas de cron y sesión vencida. Una migración nueva, aditiva, con la fecha de hoy, para: cerrar las otras ofertas del mismo equipo y persona al aceptar o rechazar una, y mostrar «Rechazada» en el historial; y `send_assignment_reminders()` con día de Buenos Aires. Aviso «Tu sesión venció. Volvé a ingresar.» en `/ingresar?aviso=sesion`. Archivos: la migración, `src/app/(interno)/invitation-offer-actions.ts`, `src/components/invitation-offers.tsx`, `invitation-history.tsx`, `src/app/ingresar/*`, `tests/rls/*`. Antes de fusionar corré el agente `rls-reviewer` sobre las migraciones y pegá su veredicto en el commit de cierre. No apliques la migración al Supabase real: pedí OK primero.»

**Brief T7:** «Tanda T7 — Verificación. Sin cambios en `src/`. Corré `confirm-delete.spec.ts`, `flows.spec.ts` y `live-stage.spec.ts` (de a uno, `npm run test:e2e`) y marcá en `CHECKLIST.md` «Cubierto por emulación» solo lo que dé verde; arreglá el fixture `scripts/fixtures/pasada-android.mjs` para que «Reunión cerrada hace 10 min» tenga un participante con cuenta. Al terminar apagá Colima.»
