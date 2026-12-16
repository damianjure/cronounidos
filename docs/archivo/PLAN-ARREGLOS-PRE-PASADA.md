# Plan: arreglos antes de seguir con el teléfono (18/11/2026)

Rama de trabajo: `claude/arreglos-pre-pasada-c30422` (worktree propio, sin push). Gestiona Opus; el código lo escriben subagentes Sonnet 5.5, una unidad por vez salvo unidades con archivos disjuntos. Línea base: `npx vitest run` = 3924 pasan, 8 omitidos, 0 fallan (verificada el 18/11/2026 en este worktree).

## 1. Hallazgos verificados contra el código (no contra los informes)

| ID | Veredicto | Evidencia |
|---|---|---|
| F1-02 | **Bug confirmado.** | `globals.css:2807-2814`: `.confirm-dialog, .team-request-dialog { display: grid }`. `team-request-form.tsx:109` es un `<dialog>` nativo (`showModal`); el estilo de autor `display:grid` gana al `display:none` del navegador para `dialog:not([open])`. `confirm-dialog.tsx:50` y `reason-dialog.tsx:55` son Radix (`div role=alertdialog`, solo existe montado): no tienen el problema. |
| F1-01 | **Bug confirmado.** | `invite.html:14`: `{{ .Data.* }}` dentro de `<!-- -->`; el parser de plantillas de GoTrue evalúa las acciones aunque estén en un comentario HTML y `.Data.*` no es una expresión válida. Las otras 3 plantillas no tienen `{{` en comentarios (comprobado con awk). |
| 9 formularios sin `pending` | **Confirmado los 9.** | `responsible-proposals.tsx:35-50`, `invitation-offers.tsx:41-56`, `mi-area/page.tsx:472-487` (botones planos Aceptar/Rechazar), `respuestas/confirm-tab.tsx:197-210`, `confirmaciones/page.tsx:156-170`, `editor/parallel-programs.tsx:46-58`, `editor/block-type-form.tsx` (`<Button>` ×3), `editor/team-custom-fields.tsx:41`, `editor/team-responsibles.tsx:79-137`. El patrón ya existe: `components/submit-button.tsx` (`useFormStatus`, deshabilita todos los botones del formulario, `aria-busy` y texto en el botón tocado, soporta `name`/`value`). |
| F1-03 | **Decisión de producto** (con un defecto: enlace muerto). | `cuenta/page.tsx:42`: «Before approval the first-time screen is still «Completá tus datos»»: redirigir es intencional. El defecto es que `/completar-perfil` ofrece «Cambiar o agregar contraseña» hacia una ruta que rebota. Arreglo posible: (a) sacar el enlace mientras no esté aprobada, (b) permitir en `/cuenta` solo el bloque de clave a no aprobados. |
| F1-04 | **Defecto parcial + producto.** | `auth.ts:40`: `accessContext` solo devuelve `pending`/`approved`; `memberships.status='suspended'` cae en `pending` (el filtro es `status='approved'`). `request_access` (`foundation.sql:56`) hace `on conflict do nothing`: no reactiva, y `requestAccess` (`auth/actions.ts:197`) redirige a `?solicitado=1` igual → «Solicitud registrada» es falso. Qué ve y puede hacer una cuenta suspendida es decisión del propietario. |
| F1-05 | **Bug.** | «Mostrar contraseña» es un checkbox sin control (`change-password-form.tsx`, `auth-form.tsx`): `useActionState` hace reset del `<form>` (React 19) y el checkbox se destilda, pero `show` sigue en `true`. Arreglo: `checked={show}` controlado. |
| F1-06 | **Producto + algo de bug.** | `/pendiente` ofrece «Solicitar acceso» aunque ya haya membresía pendiente porque `accessContext` no distingue «sin membresía» de «pendiente». |
| F1-07 | **Bug.** | `change-password-form.tsx` usa `useActionState` con `<form action>`: el reset borra los campos nuevos tras un error. Ya existe `components/action-form.tsx` (acta L1566) que conserva campos. |
| F1-08 | Info, cosmético; va a F9/UI. | — |
| F2-17 | **Hipótesis fuerte, sin DB para confirmar.** | `confirmation_meetings` solo lista reuniones con asignaciones `private.confirmation_current(a.id)`, que para asignaciones de bloque exige que el bloque esté en `coalesce(published_revision_id, draft_revision_id)`. «Domingo con cambios» está publicada y tiene un borrador distinto (`pasada-android.mjs:741-752`): una asignación de un bloque que solo vive en el borrador (o re-creado con otro id al guardar el borrador) no es «actual». Segunda candidata: `MAX_MEETINGS = 8` en `respuestas.ts:67`. Verificar con SQL en la base local (unidad U6). Lo más probable es **comportamiento correcto** (no se confirma algo no publicado) y no del SQL a mano. |
| H1 | **Confirmado.** | Editor: solo `beforeunload` + `window.confirm` (`use-unsaved-changes.ts:38`, `meeting-editor.tsx:232`); sin `popstate`. |
| viewport-fit (H3 en el informe; el pedido lo llamó H2) | **No es trivial ni seguro.** | `layout.tsx:30` no declara `viewportFit`, pero el CSS no tiene **ningún** `env(safe-area-inset-top)` (solo `-bottom`, 10 usos) y la PWA usa `statusBarStyle: "default"`. Con `cover` en iPhone el encabezado, el banner del vivo (`top:8px`) y el toast (`--toast-top`) quedarían bajo la muesca. Solo se activa junto con los insets superiores y probado en iPhone (E12). |
| H2 del informe (`window.confirm` mezclado) | Va con H1. | — |
| H9 | **Hipótesis** | Radix AlertDialog, `<dialog>` (BlockPicker, TeamRequestForm) no empujan historial: el atrás sale de la pantalla. Falta confirmarlo en el aparato; el costo es de producto (comportamiento de navegación). |

## 2. Unidades para Sonnet (orden y reglas)

Reglas comunes (van en cada brief): leer `CLAUDE.md` y `AGENTS.md`; colores solo en `tokens.css`; no `prettier --write` sobre `globals.css` (bloques mínimos, revisar `git diff --stat`); un RED por regla antes de arreglar; tests por interfaz pública; `use server` exporta solo funciones async; no commitear ni hacer push (git lo maneja Opus); no tocar archivos fuera de «archivos permitidos»; scratch fuera del worktree (`mktemp -d`); al terminar: `npx vitest run <los tests de la unidad>` + `npm run lint` + `npx tsc --noEmit`, y reportar `comando: resultado`. El worktree usa `node_modules` enlazado al repo principal.

| U | Qué | Archivos permitidos | Prueba | Cómo se verifica sin celular |
|---|---|---|---|---|
| U1 | F1-02: `display:grid` solo con el `<dialog>` abierto | `src/app/globals.css` (bloque 2807-2814), `tests/team-request-dialog-css.test.ts` (nuevo), `DESIGN.md` solo si cambia un valor visual (no debería) | Test de CSS: ninguna regla de autor da `display` distinto de `none` a `dialog.team-request-dialog:not([open])`; y `.confirm-dialog` (Radix) sigue en grid. RED primero | Vitest. Humo opcional con Playwright emulando Pixel 7 contra la build (`/completar-perfil` requiere sesión: queda para F1 en el teléfono) |
| U2 | F1-01: plantilla de invitación | `supabase/templates/*.html`, `tests/supabase-templates.test.ts` (nuevo) | Test: ningún `{{` dentro de `<!-- -->` en ninguna plantilla; `{{ if }}`/`{{ with }}`/`{{ range }}` balanceados con `{{ end }}`; solo variables de GoTrue conocidas (`.Data.*`, `.Email`, `.RedirectTo`, `.TokenHash`, `.SiteURL`, `.ConfirmationURL`, `.Token`, `.NewEmail`). RED con el `invite.html` actual | Vitest. Pegar en el Supabase real **no** (lo hace el propietario): anotarlo en `PENDIENTES.md` (lo anota Opus) |
| U3 | Estado pendiente en los 9 formularios | los 9 archivos del inventario (arriba), `tests/forms-pending-guard.test.ts` (nuevo) | Guard: todo `<form action={…}>` con botón de envío en `src/` usa `SubmitButton`/`ActionForm`/`useFormStatus` (con una lista de excepciones justificadas); RED = los 9. Sin jsdom en el repo: no se agrega; el guard + SSR | Vitest + revisión del diff de Opus; el comportamiento real (doble toque con red lenta) se prueba una vez en `tests/e2e-auth` con `route` retrasada, cuando se levante la base |
| U4 | F1-05 y F1-07 (bugs puros de formularios de clave) | `src/components/change-password-form.tsx`, `src/components/auth-form.tsx`, sus tests (`tests/change-password.test.ts`, `tests/auth-form.test.ts`) | Checkbox «Mostrar contraseña» controlado; con clave actual incorrecta los campos nuevos se conservan (reutilizar `action-form.tsx`/mecanismo existente, no inventar otro) | Vitest. Sin cambios de texto visibles |
| U5 | H3 viewport-fit: **solo planificado** | — | — | — |
| U6 | F2-17: investigación con SQL | ninguno (solo lectura); evidencia en [Crono-Docu: informes/pasada-android-2/F2-17.md](https://github.com/damianjure/Crono-Docu/blob/main/informes/pasada-android-2/F2-17.md) | `select` sobre la base local con `confirmation_current`, `confirmation_meetings`, bloques de ambas revisiones | Requiere Colima + `supabase start` (se levanta solo para esta unidad y para U8 y se apaga) |
| U7 | Reparación de los 20 specs `mobile-auth` | solo `tests/e2e-auth/*.spec.ts` | Ver §4 | Playwright proyecto `mobile-auth`, base local |

Orden: **U1 ∥ U2** (archivos disjuntos) → **U3** → **U4** → decisiones de producto (§3) → **U6** → **U7**. Opus revisa cada diff (`git diff --stat`, lectura, re-corre el test) antes de commitear con Conventional Commits. `npm run check` completo al cierre de U3, de U4 y de U7 (no por unidad: tarda ~5 min).

## 3. Lo que NO se implementa sin el propietario

1. **F1-03:** ¿la cuenta pendiente puede cambiar su clave? (a) sacar el enlace muerto (barato), (b) permitir solo el bloque de clave en `/cuenta` para no aprobados.
2. **F1-04 / F1-06:** ¿qué ve una cuenta suspendida? Propuesta: pantalla propia «Tu acceso está suspendido. Hablá con Admin», sin botón «Solicitar acceso»; y en `/pendiente`, si la membresía ya está pendiente, «Solicitud enviada» en lugar del botón. Requiere que `accessContext` exponga `suspended` y `requested` (toca `auth.ts`, el contrato de varias páginas → item 3 de riesgo alto; pasa por `rls-reviewer` si se toca SQL).
3. **H1/H2:** salir del editor con cambios. Opciones: (A) reemplazar `window.confirm` por el AlertDialog propio y empujar una entrada de historial mientras haya cambios, para que el atrás del sistema lo intercepte (patrón de `useDetailStack`), riesgo medio (puede dejar al usuario «atrapado» si el estado de historial se desincroniza; es el flujo más delicado); (B) guardado automático de borrador local y avisar al volver («Recuperamos tus cambios»), sin tocar la navegación; (C) no hacer nada y que F9 lo mida en el teléfono. Recomiendo B primero (sin tocar historial) y A después si el teléfono lo pide. Estimación: A ≈ 1 sesión Sonnet + e2e; B ≈ 1 sesión.
4. **H9:** que el atrás cierre AlertDialog/BlockPicker/TeamRequestForm. Misma familia que H1(A); se decide junto. Estimación 0,5 sesión por modal con un hook común.
5. **viewport-fit=cover:** activar junto con `env(safe-area-inset-top)` en encabezado, `.live-message-banner`, `.live-stage` y `--toast-top`, y probarlo en iPhone. No se hace antes de E12 (Safari/iPhone).

## 4. Los 20 specs rotos de `mobile-auth` (clasificación; se confirma al correrlos en U7)

Clasificación a partir de la lista de `PENDIENTES.md:526` y comprobaciones en el código (textos verificados: «Respuestas guardadas.» en `respuestas/page.tsx:39`; «Compartir por WhatsApp» existe en `share-whatsapp`; «Agregar canciones» ya no existe en `src/`):

- **Texto desactualizado (arreglar el test):** `availability`, `flows:945` (título «Respuestas» y «Respuestas guardadas.»), `consultation:187`, `flows:58`, `flows:530` (enlace del directorio), `mobile-consultation:128`, `ui-second-pass:75`, `ux-hardening:48` (sin selector «Tema»), `ui-second-pass:3`, `unified-person`, `ux-followup:14` y `:134`, `flows:189` («Agregar canciones» ya no existe), `flows:711`, `swaps`, `live-control:210`, `recorrido-roles:215` ×3 (el menú ahora lista `/cobertura`), `feedback:38`.
- **Posible bug real a descartar al correr:** `live-control:210` (el botón de WhatsApp está en `share-program`; si no se ve en la ruta del test es de navegación) y `feedback:38` (el comentario privado llega en la respuesta: confirmar que no es filtración; si lo es, es de seguridad y va a `rls-reviewer`).
- Procedimiento U7: levantar la base (`DOCKER_HOST=unix://$HOME/.colima/default/docker.sock`, `colima start`, `supabase start`), correr `npm run test:e2e:auth:local -- --project=mobile-auth` **una vez**, guardar la salida, y por cada spec rojo: leer error, abrir la pantalla actual (`tests/e2e-auth/F1-handover.md` explica la sesión), decidir texto vs. bug, arreglar solo texto/selector contra la pantalla; lo que parezca bug se lista sin tocar. Un spec por vez, repetir ese spec hasta verde, no el proyecto completo. Meta: de 51/86 a 71/86 más 15 omitidos. Apagar Colima al terminar.

## 5. Paso 4: pide OK del propietario (no se hace)
1. ~~Reescribir el historial local de `main` para sacar las capturas 31/32 (commit `940f17f`)~~: **descartado el 19/11/2026**, el propietario vio las capturas y confirmó que no muestran datos personales. No hace falta reescribir nada.
2. Push de `main` y de esta rama.
3. Aplicar cualquier cosa en el Supabase real (incluida la plantilla `invite.html` corregida).

## 6. Pasada F3+ con lo aprendido
- Orden nuevo: arreglos (este plan) → **F3+F4 fusionadas** (editor, personas, equipos, admin: «una instancia real por componente»; ya recortadas) → **F5+F6 fusionadas** (música, contenido, avisos, notas, pedidos) → F7 → F8 → **F9 al final**, con las filas S que se pueden medir sin dedo movidas a un script (tamaños de toque) y las de iPhone a E12.
- Antes de cada sesión del teléfono: base local con `scripts/fixtures/pasada-android.mjs` corregido (fechas locales), `npm run check` verde, y el spec `mobile-auth` verde como red.
- Lo que el teléfono debe seguir probando: gesto atrás, teclado real, red lenta/sin red, PWA, apps nativas. Todo lo demás, emulación.

## 7. Resultado (18/11/2026)
| U | Estado | Commit | Verificación |
|---|---|---|---|
| U1 dialog cerrado | hecho | `cece07d` | `tests/team-request-dialog-css.test.ts` (RED→GREEN). Sin verlo en el teléfono |
| U2 plantilla de invitación | hecho en el repo; **falta pegarla en el Supabase real (propietario)** | `5996187` | `tests/supabase-templates.test.ts` (RED→GREEN) |
| U3 pending en 9 formularios | hecho (+3 formularios más en `KNOWN_GAPS`) | `7f57aea` | `tests/forms-pending-guard.test.ts` (RED→GREEN) |
| U4 formularios de clave | hecho; la revisión nativa aprobó y marcó el GET previo a hidratar, corregido con `method="post"` | `c163f90`, `c6deb2b` | tests nuevos + revisión nativa aprobada ×2 |
| U6 F2-17 | **no es bug** | `cd3b84d` | SQL de solo lectura en la base local |
| U7 mobile-auth | 71 pasan, 0 fallan, 15 omitidos (antes 51/20/15) | `c65404e` | corrida completa en Playwright, base local |
| U8 `/personas` sin permiso | hecho: responde el 404 unificado en vez del error de carga | `55dce88` | `tests/personas-sin-permiso.test.ts` (RED→GREEN) |
| U10 cuenta suspendida (F1-03/04/06) | hecho: pantalla «Acceso suspendido», sin solicitud repetida; se quitó el enlace de contraseña de `/completar-perfil`. `accessContext` suma `membership` (no por organización: anotado en PENDIENTES) | `15013c2` | `tests/pendiente-suspendida.test.ts`, `tests/auth.test.ts` |
| U11 respaldo local del editor (H1, opción B) | hecho y ajustado el 19/11/2026: clave por persona `crono:editor-backup:<userId>:<meetingId>`, barrido de todas las copias al cerrar sesión, aviso «Otra persona guardó cambios; tu copia no se puede restaurar» con Descartar, claves viejas borradas, prueba propia del hook. No toca navegación ni historial | `2b4fda0`, `c77c220`, `17a5e59` | `tests/editor-backup.test.ts`, `tests/use-editor-backup.test.ts`, `tests/offline-sync-identity.test.ts`; revisión nativa (riesgo y fiabilidad) aprobada. Falta el flujo en navegador (abrir hoja, editar, recargar, restaurar) |
`npm run check` completo sobre la rama final (19/11/2026): lint 0 errores, 4004 tests pasan (8 omitidos), build OK; `mobile-auth` sobre ese HEAD: 71 pasan, 0 fallan, 15 omitidos (6,6 min) (el primer intento del build falló por el aviso intermitente de Next; el reintento pasó, ya resuelto en `main`). Antes de la corrida de e2e se apagaron Supabase y Colima.

**No se implementó (decisión o prueba en teléfono):** H9 (gesto atrás y modales), H2 (`window.confirm`), `viewport-fit=cover` (necesita insets superiores y prueba en iPhone, E12). Quedan 3 formularios en `KNOWN_GAPS` de `tests/forms-pending-guard.test.ts`.

## 8. Orden recomendado para retomar el teléfono
1. Traer `main` (trae Next actualizado) a esta rama o fusionarla.
2. Pegar la plantilla de invitación corregida en el Supabase real y probar una invitación real.
3. F1 (lo que falta): ver el diálogo de `/completar-perfil`, «Mostrar contraseña» y campos tras error, oferta de equipo, `/unirse`, enlace de un solo uso, sesión vencida.
4. **F3+F4 fusionadas**, luego **F5+F6 fusionadas**, F7, F8 y **F9 al final**; las filas S medibles sin dedo van a un script de tamaños de toque; las de iPhone a E12.
