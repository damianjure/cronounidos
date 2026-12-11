# Correcciones prioritarias de Crono Unidos
Branch `codex/crono-prioridades` · base `8edc536` (`origin/main`) · local work units, no publishing · separate from the approved Reuniones canvas.
Verification: Vitest/PGlite, project-local browser E2E as applicable. Forecast: four reviewable slices, roughly 400 authored lines total or more, delivery strategy `ask-on-risk` only if publishing is requested.

## Specs

- **S1** — «Privacidad» (primero en la opción elegida). Decisión vigente: predicador oculto (`docs/PENDIENTES.md`, decisión del 10/12; `docs/DECISIONS.md` y `docs/ROLES-V2.md`). Verificación: matriz RLS del predicador con Responsable de Multimedia excluido, accesos permitidos conservados.
- **S2** — «primer ingreso y retorno desde enlaces». Verificación: reproducir el flujo de perfil inicial y el acceso por enlace; comprobar transición completa y retorno a un destino interno permitido.
- **S3** — «accesibilidad de Personas». Verificación: reproducir el hallazgo `aria-prohibited-attr` en Personas de una reunión, identificar el nodo y comprobar su corrección en los perfiles afectados.
- **S4** — «Avisos, Notificaciones e Inicio». Verificación: separación entre acción propia e información, contadores con alcance claro, enlaces y permisos vigentes para cada rol.
- **S5** — «esto para después». Calendario y Lista quedan fuera de esta implementación. El lienzo ya aprobado queda en el worktree original; no se publica ni se aplica una migración al Supabase real.

## Tasks

- **T1 → S1, S5** · done · RED/GREEN, independent verification (risk item 2), 2,104 RLS tests, native review approved and acknowledged · commit: `ba17808`.
- **T2 → S2, S5** · blocked · RED/GREEN, 154 focused tests, authenticated Chromium 2/2, independent verify S2/S5 met; native review (`review-67febf5c21643048`) stopped: reviewer provider quota exceeded, no retry · commit: `ccac3ed`.
- **T3 → S3, S5** · done · node `positions-team.tsx:105` (empty named div when closed and no lead) → `role="group"`; RED/GREEN 16/16; axe-core Chromium 1→0 violations · commit: `71e7fa7`.
- **T4 → S4, S5** · done · three approved hunks; 6,165 tests + build, authenticated Chromium 2/2, independent verify 34/34, unchanged detail-card HTML, approved native review and design handoff · commit: `1232393`.

## Log

**L1 — 10/12/2026** — «Y bueno, ahora después empecé a construir como planteaste vos esto para después, pero lo otro que le habías dado prioridad, construirlo. Y te hago una pregunta más: ¿le hiciste todos los cambios a calendario y lista de esos que propusiste al principio?»

**L2 — 10/12/2026** — opción seleccionada: «Todo el bloque prioritario, en orden» («Privacidad → primer ingreso y retorno desde enlaces → accesibilidad de Personas → Avisos, Notificaciones e Inicio.»).

**L3 — 10/12/2026** — Git fetch confirmó `origin/main` en `8edc536`. La rama existente `fix/predicador-sin-multimedia` tiene `5302f41` (parche de privacidad) y `7abf3dd` (pruebas más amplias, fuera del alcance de T1). No se toca esa rama. Rama separada para proteger el lienzo y la decisión sin commitear del worktree original.

**L4 — 10/12/2026** — `npx vitest run tests/integration/hidden-preacher.test.ts`: RED (exit 1, 2 fallos esperados, 14 pasan) sin migración; GREEN (exit 0, 16 pasan) con migración. La verificación independiente está en curso; RDD activo por configuración global.

**L5 — 10/12/2026** — `gentle-ai-verify` repitió RED/GREEN en una copia aislada y confirmó S1/S5. No se comprobó la definición desplegada ni se aplicó a producción. Se actualizaron las dos referencias documentales obsoletas. Suite `npm run test:rls` iniciada.

**L6 — 10/12/2026** — «mostrame un wireframe de como quedaria la parte de avsio noti y inicio». Maqueta T4 aparte, en el árbol original: `design/inicio-avisos-notificaciones/01-tres-pantallas.html`. Muestra un solo lugar para contestar y separa pendientes de notificaciones sin leer; no implica aprobación ni implementación.

**L7 — 10/12/2026** — «Implement the design artboard design/inicio-avisos-notificaciones/01-tres-pantallas.html». Selección del lienzo «Tres pantallas, tres preguntas» para implementación con componentes y tokens existentes. Se inició el mapeo de T4 antes de editar.

**L8 — 10/12/2026** — T1 `npm run test:rls`: exit 0, 194 archivos y 2104 pruebas, 263,23 s. Commit local `ba17808`. Assess nativo de T1: `high`, `high_risk`, revisión debida; cerrada y reconocida como aprobada (`review-f3b62ae61785a666`). No se hizo push ni se aplicó al Supabase real.

**L9 — 10/12/2026** — `home-assignment` aceptado y aplicado: la tarjeta en Inicio abre la tarjeta de Avisos de esa reunión; no se toca la respuesta del detalle. RED: 3 fallos esperados de 17. GREEN: `npx vitest run tests/home-actions.test.ts tests/respuestas-confirmar-unico.test.ts tests/answer-button.test.ts` = 27/27, `git diff --check` limpio. `notice-assignment` y `response-counts` esperando decisión.

**L10 — 10/12/2026** — `notice-assignment` y `response-counts` aceptados y aplicados. RED: 2 fallos esperados de 5. GREEN: 8 archivos, 50 pruebas enfocadas. E2E actualizado para comprobar que leer no cambia `pending`, y que el enlace llega al formulario que sí guarda la respuesta. `npm run verify` iniciado.

**L11 — 10/12/2026** — Verificación general inicial: 3 expectativas antiguas de Inicio fallaron (6.162 pasan, 13 saltadas). Actualizadas sólo para la acción aprobada; 46/46 en los tres archivos afectados. Segunda verificación: lint (37 avisos, 0 errores), tipos, formato, cobertura (6.165 pasan, 13 saltadas), build y auditoría bien. La orden salió con 1 por la política de árbol sin commit. Prueba autenticada: el socket Docker por defecto no existe; Colima está activo y se lanzó de nuevo con el socket documentado.

**L12 — 10/12/2026** — La configuración de subpath no selecciona `notices.spec.ts`; no ejecutó pruebas. Con la configuración autenticada local correcta, Chromium pasó 2/2 (escritorio y móvil); marcar leído conservó la asignación pendiente y responder desde la tarjeta exacta la confirmó. Verificador independiente: 34/34 y S4/S5 conformes al alcance aprobado. Diferencial de `AssignmentCard` con `volver="aqui"`: el primer arnés necesitó el mock `server-only`; corregido eso, el HTML de formulario y enlace de respaldo fue idéntico a `ba17808`, con ambos exit 0 y stderr idéntico.

**L13 — 10/12/2026** — T4 commit local `1232393`. RDD: `high`, riesgo 3, aprobada y reconocida (`review-d6bb49bc34edd543`). Sugerencias no bloqueantes: probar la conexión del aviso de lectura incompleta con el encabezado a nivel página y recuperar el caso de orden por reunión más próxima sin depender del botón removido. Handoff marcado implementado en el alcance aprobado. Sin despliegue ni push.

**L14 — 10/12/2026** — T2 baseline móvil (Colima autenticado, `editor-permissions.spec.ts`, exit 1): la cuenta recién creada llegó a `/completar-perfil` y la prueba esperaba `/inicio`. El flujo real de «Guardar y continuar» se conserva y la prueba lo recorre. En el login sin sesión la ruta no se propagaba: RED de proxy + `requireAccess` (2 fallan, 146 pasan); GREEN después de conservar la URL de origen por cabecera interna (148/148), sin mostrar aviso de sesión vencida en primer ingreso. Se incorporó prueba de retorno a `/personas?view=por-aprobar` y se lanzó el E2E autenticado en ambos proyectos.

**L15 — 10/12/2026** — Chromium autenticado `editor-permissions.spec.ts`: exit 0, 2/2 (desktop y mobile). La vuelta mantiene `/personas?view=por-aprobar`, no muestra el aviso de sesión vencida sin sesión anterior y el editor pasa por «Completá tus datos» antes de Inicio. Se actualizó STATUS local y se inició verificación independiente.

**L16 — 10/12/2026** — Verificador independiente: S2 y S5 cumplidos, sin bloqueos. Se aplicaron sus dos sugerencias: el test «quien nunca ingresó» ahora afirma la URL exacta y se agregaron 5 casos de ruta insegura más una prueba unitaria de `signInUrl(..., false)`; 154/154. Commit `ccac3ed`. Corte de ~400 líneas superado (440 en 3 commits): T1 + T4 forman el primer corte, T2 el segundo. Revisión nativa `review-67febf5c21643048` bloqueada: el proveedor del revisor agotó su cuota semanal (`provider-unavailable`, sin reintento automático).

**L17 — 10/12/2026** — «hacer todo inline porquee estan sin criditos los ahgentes». El worker de T3 falló por cuota antes de editar; T3 se hizo inline. Nodo: `src/components/meeting/positions-team.tsx:105`, `<div aria-label>` sin rol. Queda vacío con la reunión cerrada y sin responsable elegido, y ahí axe lo marca. RED: 1 fallo; GREEN: 16/16 en 3 archivos. `v2-axe.spec.ts` pasó 2/2, pero no visita Personas de una reunión, así que no prueba este nodo. Prueba directa con axe-core 4 en Chromium: div vacío sin rol = 1 violación `aria-prohibited-attr`; con `role="group"` = 0. Commit `71e7fa7`. Total 461 líneas en 4 commits; cortes: (T1+T4), (T2+T3).

**L19 — 10/12/2026** — «Hace la revisión inline, pero con deep seek, el modelo que está ahora.» Revisión inline del diff de T2 (no reemplaza la nativa): la ruta sale del request, se valida dos veces, el aviso de sesión vencida sólo si venció, sin tokens en `volver`. Hallazgo: «Completá tus datos» sólo se pedía en Inicio y Pendiente, así que un enlace interno lo salteaba (contradice P6). Opción elegida: «Primero los datos, después el enlace».

**L20 — 10/12/2026** — Implementado: la puerta de perfil pasó a `requireAccess` (todas las páginas internas; exentas `/completar-perfil` y `/salida`; desconocido no bloquea), se quitó la de Inicio y al guardar se continúa a `volver` validado con `afterLoginPath`. RED observado en cada regla. E2E reveló dos defectos: (1) `/completar-perfil` mandaba a `/cuenta` a quien ya tenía datos: ahora continúa a `volver`; (2) bucle Inicio ↔ Completá tus datos tras guardar. Un primer intento con `revalidatePath` se descartó por error (el test no mockeaba `next/cache`); una relectura fresca no alcanzó. Registros temporales en el servidor probaron la causa: el perfil ya figuraba completo y el servidor no redirigía; las únicas redirecciones fueron precargas anteriores al guardado (`fresh:false`), que el router del navegador reutilizaba. Arreglo: `revalidatePath("/", "layout")` al guardar con éxito, con mock y 2 pruebas. Registros quitados. 155 pruebas unitarias; E2E editor + home + ux-hardening 20/20 (×2, desktop y mobile). `npm run verify` en curso.

**L21 — 10/12/2026** — Primera verificación: 1 falla de 6.194 (`tests/inicio-degraded.test.ts` fijaba la redirección vieja en Inicio). Se actualizó para el contrato nuevo: la puerta vive en `requireAccess`. Commit `d45ddd0`. `npm run verify` sobre el árbol limpio (exit 0): lint, tipos, formato, pruebas y cobertura, build y auditoría OK. Pendiente: revisión nativa de `ccac3ed` y `d45ddd0`, los dos del inicio de sesión. El revisor no tiene cuota hasta las 11:00. Push y PR bloqueados por esa revisión. Seis commits, 643 líneas; cortes: (T1+T4), (T2+T3+L20).

**L18 — 10/12/2026** — «los 3»: OK para (1) revisión nativa de T2 cuando vuelva la cuota, (2) push y PR, (3) migración en Supabase real. Lectura previa en producción: la función incluía `t.area_key in ('program', 'multimedia')`, el texto exacto que reemplaza la migración. Última versión remota: `20270104120000`. Se aplicó `20270105090000_predicador_sin_multimedia.sql` en una transacción, registrando la versión con el nombre del archivo. Verificado después: sólo `program`, sin `multimedia`, versión registrada (1). El permiso de ejecución para `authenticated` sigue en false; `create or replace` conserva los grants. `origin/main` sigue en `8edc536`. Build previo al push iniciado. El push queda a la espera de la revisión de T2 (guardia de RDD).

**L22 — 11/12/2026** — Revisión independiente del PR #367 (`eeea6cc`, evidencia estática, cero pruebas): hallazgo alto de consentimiento — guardar el perfil canjeaba una invitación que solo se había guardado para ingresar. Reproducido con RED público y corregido en `3a6a120` exigiendo consentimiento explícito de la cuenta actual y coincidencia exacta del token; verificación independiente 31/31 + 6/6. También corregidos en el mismo commit: el total de pendientes subestimado (contaba ocho reuniones y descartaba fallos de propuestas; ahora 42/42 offline con lotes de ocho y aviso de lectura incompleta), la notificación que quedaba sin leer al responder (58/58 offline, incluida la secuencia B→A) y la pérdida de destino en `/cuenta` y `/mas` al pedir sesión (RED 2, GREEN 42). Limitación abierta: la RPC `confirmation_meetings` devuelve las 100 filas más antiguas, así que al alcanzar el límite se advierte pero no se recuperan reuniones posteriores. Corte: 1.778 líneas en 8 commits desde `origin/main`.
