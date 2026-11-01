# Estado actual — Crono US

## Rediseño · PR 1.3 — pantalla de cuenta pendiente · local, sin PR

- La pantalla pendiente ahora muestra «Estamos revisando tu cuenta», sin campo de organización ni navegación interna. Se mantienen «Solicitar acceso», «Ver agenda pública» y «Cerrar sesión».
- La organización sale de la variable de servidor `ACCESS_REQUEST_ORG_SLUG`, leída dentro de la acción (`src/lib/access-request.ts`); el formulario no aporta ningún valor. Un primer intento la ligaba con `.bind`, pero esos argumentos viajan por el navegador y pueden alterarse. Sin un valor válido la pantalla avisa y no ofrece la solicitud, y la acción no llama a la RPC. Local: `unidos-demo` (la seed). **Antes de desplegar, Production necesita `ACCESS_REQUEST_ORG_SLUG=unidos` en Vercel**; sin ella, las cuentas pendientes no pueden pedir acceso. `.env.example` no se actualizó: la política de seguridad del agente bloqueó editarlo.
- Pruebas: RED observado (6 fallas) y GREEN en `tests/auth.test.ts` 53/53, incluidos valor configurado, formulario manipulado, valor ausente o inválido y error de la RPC; ESLint focalizado y `tsc` limpios. No se verificó la pantalla en navegador con una cuenta pendiente. La revisión nativa sigue bloqueada: el relé no tiene modelo para `review-risk`.

## Rediseño · PR 1.1 — navegación de invitado y cuenta pendiente · PR [#53](https://github.com/damianjure/cronounidos/pull/53) fusionado

- Invitados y sesiones pendientes ya no reciben navegación interna en el shell. Invitados ven marca e «Ingresar»; la pantalla pendiente conserva sus acciones de agenda pública y cierre de sesión, sin barras lateral/inferior. El estado de acceso se confirma en cliente antes de mostrar enlaces internos; ante carga/error se ocultan. El acceso directo a «Más» redirige invitados a la agenda pública y cuentas pendientes a `/pendiente`.
- Cambios locales en `src/lib/nav.ts`, `src/lib/nav-context.ts`, `src/components/use-nav-context.ts`, `src/components/shell.tsx`, `src/app/mas/page.tsx`, `src/app/globals.css` y pruebas unitarias/E2E. Se conserva el fallback de `navigationFor(null)` para llamadas sin estado explícito; el logo público se fuerza visible en desktop solamente en el shell guest. RED observado para guest/pending, fallback y clasificación de sesión; 28 pruebas focalizadas pasan.
- Verificación final: `npm run check` pasa; `npm run test:rls` pasa (448 tests); navegación focalizada 28/28; suite E2E completa pasa (94 passed, 18 skipped). Las dos fallas previas eran una aserción E2E antigua que esperaba texto distinto al ya mostrado por el registro; se corrigió solo esa expectativa, sin cambiar la UI.
- Sin verificación manual con cuentas de Supabase: `.env.local` no existe y no se inició ni alteró Supabase. No hubo cambios de permisos, datos ni migraciones. El PR [#53](https://github.com/damianjure/cronounidos/pull/53) se fusionó a `main`; no se registró despliegue. Los archivos preexistentes/no relacionados en `.claude/` y `design/` siguen intactos.
- Durante la sesión se observó HEAD en `68402b1` (`fix(ui): add spacing between sibling panels under the page content`), que contiene tanto el override CSS guest como una regla de espaciado de paneles ajena a PR 1.1. No ejecuté un comando de commit; dejé ese commit y la regla tal como estaban.

## Rediseño · PR 1.2 — pantalla unificada de acceso denegado · corrección verificada, integración autorizada

- `src/components/access-denied.tsx` unifica título, motivo y «Volver a Inicio» en Administración (incluye Personas), Reportes, Diagnóstico, Feedback admin, En vivo y rutas del editor. `EditorPermissionDeniedError` distingue el permiso editorial del error genérico.
- En En vivo, la clasificación compartida separa `Forbidden` (acceso denegado) de reuniones no publicadas/no disponibles y errores técnicos tanto en la acción de servidor como en el polling cliente. IDs inválidos y recursos ausentes conservan `notFound()`; no se cambiaron Auth, reglas de autorización, RLS ni migraciones.
- Verificación: `npm run check` pasa después de la integración; `npm run test:rls` pasa (**451 tests en 42 archivos**); suite focalizada de guards/Live **46/46**; integración PGlite de roles y pantalla **19/19**; E2E pública **94 passed, 18 skipped**; `git diff --check` limpio. PGlite carga las migraciones en una base efímera, asigna Consulta/Colabora/Producción con `save_member_access`, consulta `has_permission(administer)` y renderiza el componente real de Administración.
- La E2E autenticada de navegador para esos roles está añadida y se ejecutó después en job-53, con fallos descritos abajo; al cierre inicial Supabase local estaba apagado. En el cierre inicial no se inició Supabase; job-53 usó después un stack local aislado, sin datos reales/remotos. La verificación manual de roles queda diferida hasta la pasada final del propietario. La revisión independiente no encontró bloqueos y consideró cumplida la cobertura automatizada; la suite focalizada de navegador pasa ahora 10/10 (job-59); las suites completas siguen fallidas y no se presentan como aprobadas.
- La cadena ya está commiteada y pusheada: tracker [#55](https://github.com/damianjure/cronounidos/pull/55) (`Closes #54`, base `main`) → core [#56](https://github.com/damianjure/cronounidos/pull/56) → role-proof [#57](https://github.com/damianjure/cronounidos/pull/57) → Live [#58](https://github.com/damianjure/cronounidos/pull/58); los hijos usan `Refs #54`. Los cuatro PRs siguen en borrador; GitHub Actions no inició `foundation` ni `authenticated-local` por el bloqueo de facturación/límite de gasto de la cuenta (sin pasos ni logs), mientras Vercel pasa. El propietario indicó que no resolverá ese bloqueo y pidió saltear Actions: sus pruebas quedan **sin ejecutar, no aprobadas**. Posteriormente el propietario autorizó una excepción puntual para esta cadena y su merge a `main`, con conocimiento del posible despliegue: ver [DECISIONS](DECISIONS.md#pr-12--excepción-puntual-de-integración-5558). La excepción requiere resolver los fallos atribuibles a PR 1.2; no cambia la política general. La integración aún no se ejecutó en este corte. El assess inicial del worktree viejo fue `unassessable`; los ASSESS por slice fueron medium con `reviewDue=false` (`under_budget`), sin inspección ni captura. `.claude/` y `design/` permanecen intactos.

### Verificación local equivalente a CI — candidato `4b94aaf`

- Job-48 terminó con código 0: lint, tipos, cobertura (**1206 tests / 153 archivos**), `npm audit --omit=dev` (**0 vulnerabilidades**), build y E2E pública (**94 aprobadas, 18 omitidas**). Cada comando terminó con código 0. Cobertura global: sentencias 88,77%, ramas 83,20%, funciones 84,97%, líneas 89,56%.
- **Resultado final del intento corregido job-53:** E2E autenticada **28 aprobadas / 43 fallidas / 1 omitida** (código 1); `/crono` **6 aprobadas / 2 fallidas** (código 1). Por tanto, la verificación integral **no está aprobada**. Los casos de Colabora y Producción pasan en móvil/escritorio; Consulta falla en ambos por un selector que encuentra dos copias del motivo de acceso denegado. Otros fallos incluyen selectores ambiguos, textos distintos, timeouts y una expectativa de recurso 404 que recibió 200; su causa y atribución al cambio no están establecidas. No se corrigieron expectativas ni se aflojaron aserciones para obtener verde.
- El primer intento job-49 había fallado por omitir las plantillas de correo en la preparación; el propietario autorizó corregirlo y detener temporalmente el stack anterior sin borrar volúmenes. Job-53 inició un stack separado con las plantillas requeridas. Al finalizar, el stop del stack de pruebas, reinicio de los 11 contenedores originales y controles de salud terminaron con código 0: **`crono-audit-01a18602` restaurado y saludable**, volúmenes conservados. No se tocó Supabase remoto ni se hizo merge. La corrección acotada se autorizó y verificó después (ver sección siguiente); los reportes privados permanecen en `tmp/pr12-verification/auth-results` y `subpath-results` (ignorados por Git).

### Corrección acotada y comparación con la base — jobs 57, 59 y 60

| Prueba | Resultado observado | Alcance |
| --- | --- | --- |
| Base sin cambios `873b743`, autenticada (job-57) | 24 aprobadas / 41 fallidas / 1 omitida; código 1 | Referencia anterior a PR 1.2, no un resultado verde |
| Base sin cambios `873b743`, `/crono` (job-57) | 5 aprobadas / 3 fallidas; código 1 | Referencia de prefijo anterior al cambio |
| Candidato corregido, roles/Editor/Feedback (job-59) | **10 aprobadas; código 0**, escritorio y móvil | Las tres specs corregidas; no toda la suite autenticada |
| Candidato corregido, lint/tipos/unitarios (job-60) | **1206 tests / 153 archivos**, todos los comandos código 0 | No cambió código de aplicación, permisos, RLS ni migraciones durante esta corrección |
| Stop de stack de pruebas, restauración y salud (job-59) | **Todos código 0** | Los 11 contenedores originales en ejecución/saludables; volúmenes conservados |

- Los duplicados del motivo de acceso estaban en el contenedor de streaming oculto `DIV#S:0`, no en dos paneles accesibles. Las specs de roles/Editor comprueban un único `region` accesible, título, párrafo exacto y enlace a `/inicio`; no usan `.first()` para ocultar duplicados visibles.
- Feedback conservaba una expectativa antigua de permiso 404: ahora comprueba el 200 de la pantalla solicitada, motivo exacto y enlace. Conserva la comprobación de `Forbidden` del RPC y de ausencia del comentario privado en respuesta/DOM. Su helper local apunta al panel «Acciones en vivo» y a su `summary` directo, sin confundir controles de streaming ni el `summary` anidado «Cerrar reunión».
- Los jobs intermedios no se ocultan: job-55 falló lint sobre JavaScript de reportes generados bajo `tmp`; se movieron los artefactos a directorios ya ignorados por ESLint, sin modificar su política. Job-56 pasó lint/tipos/29 guards. Job-57 focalizado dio 9/10 y job-58 8/10 por los selectores del helper de Feedback; se corrigieron después de observar cada fallo y job-59 dio 10/10.
- **Atribución y límites:** de los 45 escenarios fallidos originales (43 autenticados + 2 prefijo), 38 también fallan en la base. 32 comparten categoría amplia de error; seis se detienen en etapas distintas. Esto acredita fallos previos, no una equivalencia exacta ni causalidad individual para todos los errores. Los cuatro escenarios específicos de roles/Editor quedaron verdes con la corrección. Para los otros tres escenarios originales que no fallaron en el mismo dispositivo de la base hay evidencia del mismo fallo en el otro dispositivo: contraste `#6f8491` en Sprint 3 (`base-auth-results/flows-Sprint-3-*mobile-auth`), alta que queda en `/cronograma/nueva` (`flows-reunión-*desktop-auth`) y búsqueda duplicada bajo prefijo (`base-subpath-results/prefix-prefijo-login-*mobile-auth`). No se cambian ni se dan por reparados estos problemas de base/estabilización; las seis diferencias de etapa impiden declarar regresión integral completamente descartada.
- Las suites completas del candidato **no se volvieron a ejecutar ni se consideran verdes**. La evidencia nueva valida el alcance específico de PR 1.2; no certifica el resto del rediseño. La autorización del propietario acepta expresamente este cierre acotado y la limitación de Actions. La revisión manual por rol sigue diferida al propietario.
- Evidencia local privada: `tmp/pr12-verification/{auth-results,subpath-results}` y `.next-pr12-remediation/{base-auth-results,base-subpath-results,candidate-denial-results}`; reportes HTML en `playwright-report-pr12-*`. Ningún artefacto ni secreto se sube. ASSESS de la corrección: medium, `reviewDue=false`, `under_budget`, auto-verificación, sin reviewer adicional exigido.

### Rediseño: qué falta después de PR 1.2

| Bloque | Pendiente y límite |
| --- | --- |
| Acceso e interfaz | Continuar los PR 1.3–1.6 y las fases 2–5 del [plan por pantalla](redisenio-2026-10/HANDOFF.md#6-el-plan-pr-por-pr): pendiente, menú por rol, pantallas diarias, editor/administración, vivo y pantallas restantes. PR 1.2 no certifica el resto del rediseño. |
| Visual y accesibilidad | Revisar en claro/oscuro las tarjetas «Ahora»/«Sigue», `.live-note`, `.live-file` y el aviso previo; confirmar que el calendario no dependa solo del color. Auditar contraste de la paleta azul PDF antes de decidir, **tras el piloto**, si se migra `tokens.css`; no está autorizada esa migración ahora. |
| Módulos y decisiones | Integrar los módulos que siguen solo locales o documentados según la matriz de roles; resolver antes de construir los contratos y decisiones V2-0 abiertos en [ROADMAP-V2](ROADMAP-V2.md) y [Continuidad](CONTINUIDAD-CODEX-2026-10-28.md), sin inferir permisos ni tocar datos remotos. |
| Aceptación | E2E focalizada de PR 1.2 con Supabase **local** 10/10 (job-59); las suites completas autenticada/prefijo fallaron y no se declaran verdes; las pruebas manuales de Consulta/Colabora/Producción quedan para la pasada final del propietario. Quedan recorridos en móvil/escritorio, PWA/dispositivo físico, escenario en monitor, piloto y validación cloud/release conforme a los [límites del handoff](redisenio-2026-10/HANDOFF.md#9-lo-que-nadie-verificó-todavía). Nada de esto queda acreditado por el check de Vercel. |

**Continuidad de esta sesión (proyecto `crono unidos` en Engram):** PRs [#55](https://github.com/damianjure/cronounidos/pull/55)–[#58](https://github.com/damianjure/cronounidos/pull/58) abiertos como borradores y sin merge; `npm run check`, RLS 451/451, guards/Live 46/46, PGlite roles 19/19 y E2E pública 94 aprobadas/18 omitidas, más revisión independiente sin bloqueos de alcance automatizado. E2E autenticada y `/crono` completas fallidas en job-53 y en la base de job-57; corrección focalizada 10/10 en job-59, lint/tipos/1206 unitarios verdes en job-60; validación manual de roles pendiente; Actions sin ejecutar por facturación. Excepción puntual del propietario autoriza integrar esta cadena a `main` con estas limitaciones; integración todavía pendiente en este corte. No se tocó Supabase real, datos, secretos, permisos ni migraciones. El siguiente trabajo de implementación sale del handoff y requiere decidir su alcance por PR; este registro no autoriza esas fases por sí solo.

- **Traspaso del último sprint:** [documento para Claude](ULTIMO-SPRINT.md), corte29/10: inventario local, cambios aún sin commit, migraciones/contratos, pruebas, pendientes y preparación de Production. No hubo despliegue en ese cierre.


## Carga con esqueleto — 30/10/2026 · rama `feat/skeleton-loading`

- Nuevos `loading.tsx` en `(interno)` (genérico), `inicio` y `cronograma` con `PageSkeleton` reutilizable: misma estructura que la página real (`.page-heading`, `.panel`, `.member-list`) para que nada salte. Brillo lento de 1,8 s; con `prefers-reduced-motion` queda estático. Colores en `--skeleton`/`--skeleton-shine`.
- `LoadingWatchdog`: aviso a los 8 s y botón «Volver a intentar» a los 20 s (cuenta desde la hidratación). Los errores siguen en `error.tsx`.
- Probado contra build de producción con red limitada (50 KB/s, 400 ms): esqueleto a ~4 s, antes de cargar el JS; mobile 390 px y desktop sin saltos.

## Contraste de color — 30/10/2026 · PR [#44](https://github.com/damianjure/cronounidos/pull/44)

- Auditoría WCAG de los pares de `tokens.css` en claro y oscuro. Fallas corregidas solo en tokens: `--status-gray` (claro) `#5b6b80`, `--live-now-line`/`--live-next-line` (claro) `#4a7fcf`/`#5a8ba0` y `--warning-line` `#a67f1f`/`#94803f`.
- Sin cambios: texto y botones ya cumplían 4,5:1; el color nunca es la única señal (hay etiqueta o mensaje). Pendiente: verificación visual de tarjetas «Ahora»/«Sigue» y aviso previo al inicio en ambos temas.
- **Pendientes de esta pasada (atacar juntos cuando los PR estén integrados):**
  1. Verificación visual en claro y oscuro de `.live-note`, `.live-file`, tarjetas «Ahora»/«Sigue» y aviso previo al inicio, con datos reales de una reunión en vivo.
  2. Confirmar que el gris de `calendar-month.tsx` (`--status-gray`) lleva etiqueta de texto y no solo color.
  3. Repetir esta auditoría de contraste sobre la paleta azul PDF de [DESIGN.md](../DESIGN.md) **antes** de migrar `tokens.css` (hoy solo se auditó la paleta servida).
  4. El hook de pre-push falla de forma intermitente por «Hook timed out in 30000ms» en `tests/integration/*` (preparación de la base local); pasa al reintentar. Subir `hookTimeout` o investigar la causa.
  5. Los checks `foundation` y `authenticated-local` del PR #44 figuraban en rojo; no se investigaron.

## Sistema de diseño unificado — 30/10/2026

- [DESIGN.md](../DESIGN.md) es ahora el único documento de diseño y UI; `design-system/MASTER.md` quedó como puntero. Los valores servidos siguen en `src/app/tokens.css`. Se actualizaron `AGENTS.md`, `docs/README.md`, `GUIA-VISUAL`, `visual-guide-v1/README` y el README de `crono-azul-pdf`.
- El propietario confirmó **azul PDF** como identidad vigente (A61–A65). `tokens.css` aún sirve petróleo/celeste: la migración de la paleta no está hecha ni autorizada (se decide tras el piloto, ver abajo). Las entradas anteriores que dicen «DESIGN.md no aplicado al código» siguen siendo ciertas.
- DESIGN.md también corrige el dato de tipografía (la app carga Nunito Sans, no solo Avenir Next/Segoe UI) y registra duplicados semánticos de color.
- Escalas en `tokens.css` (`--text-lg`, `--weight-*`, `--space-7`, `--radius-sm/pill`) y 364 literales de `globals.css` reemplazados por token solo donde el valor era idéntico. Comprobado: revertir los tokens a sus valores da un `globals.css` idéntico al anterior. Después se ajustó el espaciado fuera de escala (hasta 4 px de diferencia por sitio; empates redondeados al paso mayor: 20→24, 10→12, 6→8, 14→16). También pesos 650/800, radios 10/14/6/5px y 14 tamaños de fuente intermedios, al paso más cercano (detalle en DESIGN.md, sección Escalas). Vitest 1159/1159 y lint sin errores; sin revisión visual completa de todas las pantallas.

## Arrastre táctil inmediato — 30/10/2026 · PR [#42](https://github.com/damianjure/cronounidos/pull/42)

- Pasada apple-design sobre el timeline: el sensor táctil arranca con 4 px de movimiento en lugar de esperar 180 ms (el handle tiene `touch-action: none`, nunca scrollea) y el handle se marca al apoyar el dedo. Wires `drag-wires.*`. E2E del editor 16/4 omitidos.
- Integración de #40, #41 y #42 validada junta antes del merge: lint, typecheck, Vitest 1159/1159, build limpio, E2E pública 94/18 omitidas y autenticada 65/1 omitida, 0 fallos.
- PR #22 (sistema azul) cerrada y rama borrada: era anterior a `tokens.css`. Su paleta quedó en el comentario de cierre para rehacerla como edición de tokens si se aprueba tras el piloto.

## `next dev` vuelve a hidratar — 30/10/2026 · rama `fix/dev-csp-eval`

- La CSP no permitía `eval`, que React necesita solo en desarrollo; en `next dev` la app no respondía a clics. Se agrega `'unsafe-eval'` únicamente con `NODE_ENV=development`. Verificado: header de dev con `'unsafe-eval'` y diálogo del editor abre; build de producción sigue con `script-src 'self' 'unsafe-inline'`.

## Menú por rol sin persona vinculada — 30/10/2026 · rama `fix/nav-org-fallback`

- Bug: el menú del cliente tomaba la organización de `profiles.org_id`, que solo se completa al vincular la cuenta con una persona. Un admin aprobado sin esa vinculación veía el menú genérico, sin «En vivo» ni «Personas». Ahora toma la organización de su membresía aprobada (RLS permite leer la propia).
- Test nuevo en `tests/nav-context.test.ts` (RED observado). Verificado con el admin ficticio en el stack local: barra Inicio · Crono · En vivo · Personas · Más con reunión publicada hoy. Capturas `nav-admin-before/after.jpg`. Vitest 1159/1159, lint y typecheck.

## Pulido de UI con tokens — 30/10/2026 · PR [#39](https://github.com/damianjure/cronounidos/pull/39)

- Pasada con las skills de Emil Kowalski y Make Interfaces Feel Better. Tokens nuevos en `tokens.css`: movimiento (`--ease-out`, `--duration-press`, `--scale-press`) y botón primario (`--primary-bg`, `--primary-text`, más saturado en oscuro).
- Base: suavizado de fuente, `text-wrap: balance` en títulos y `pretty` en párrafos; botones con escala 0.96 al presionar (sin efecto con movimiento reducido); tabs sin `transition-all`.
- Fila del editor: hora e ícono alineados a la primera línea del título cuando este ocupa dos. Capturas antes/después en `.impeccable/mocks/polish-2026-10-30/`.
- Se conservan las marcas laterales de estado (ver DECISIONS). Revisados sin cambios: checkboxes (label de 44px), handle de arrastre, `/demo/cronograma`.
- Revisión autenticada con cuenta ficticia sobre el stack local `crono-audit-01a18602` (build de producción; en `next dev` la CSP bloquea `eval` y la app no hidrata). Editor sin actividades: «15:20–— · 0 min» pasa a «15:20 · sin actividades» (test nuevo). Inicio: «Primeros pasos» con color, separador y flecha (antes parecían texto). Atajos del editor entran a 375px; modo en vivo previo e iniciado sin cambios.
- Inicio: con el vivo en curso (`meeting_live_state.status = running`) la tarjeta dice «Reunión en curso · En curso» y, para quien edita, el título abre el modo en vivo; el resto sigue yendo a «Ver». Si la lectura falla, queda la etiqueta planificada.
- Observado sin corregir: «En vivo» en la barra depende de `feat/role-nav` (no mergeada).
- Tercera crítica Impeccable (heurísticas de Nielsen, mismo método): **27/40** (antes 25), sin P0 (`.impeccable/critique/2026-10-30T19-00-00Z__src.md`). Corregidos: «Buscar» de Crono con borde (un solo primario); en «Ver», «En vivo» pasa a primario mientras el vivo corre; «Ver matriz de cobertura» como link con flecha; mes «Anterior · Este mes · Siguiente» en una línea (aria-label completo); Más con íconos propios para Repertorio/Administración y grupo «Tu cuenta»; datos del cronómetro del vivo sin cortes internos. Capturas antes/después en la misma carpeta. «Calendario» repetido en Más queda para `feat/role-nav`.
- Pasada make-interfaces-feel-better: trazo de íconos por token (`--icon-stroke` 1.5 junto a texto regular, `--icon-stroke-strong` 2 en botones y etiquetas semibold), escala al presionar en filas de Más y botones de ícono (no en el handle ni con movimiento reducido), hover de atajos del editor solo con mouse. Wires antes/después en `mifb-wires.html`/`.jpg`. No verificado visualmente en la app tras el cambio.
- Verificación: lint, typecheck, Vitest 1158/1158; E2E pública 94/18 omitidas/0 fallos (build limpio sin Supabase) y autenticada 65/1 omitida/0 fallos contra `crono-audit-01a18602`. El test de «Mi espacio» en Más se actualizó al grupo «Tu cuenta».

## Modo en vivo: jerarquía mobile — 30/10/2026 · PR [#33](https://github.com/damianjure/cronounidos/pull/33)

- Origen: crítica Impeccable 22/40 (`.impeccable/critique/`), P0 del vivo. Sin deploy hasta el merge.
- Inicio en dos pasos («Iniciar reunión y primera actividad» → «Confirmar inicio»), barra de acciones dentro del margen a 375px, sincronización como punto de estado («En línea» / «Actualización cada 10 s» / sin conexión), aviso previo en amarillo con botón «Ver», primera actividad como tarjeta principal con hora grande, «Sigue» en petróleo (sin violeta), «Cronograma» oculto en mobile y versión operativa dentro de «Planificado vs. real».
- Verificación: Vitest 1134/1134, lint y typecheck; E2E autenticada 65/1 omitida/0 fallos y `/crono` 8/8 contra el stack descartable `crono-audit-01a18602`. `tests/latency` actualizado, no ejecutado.
- Iteración 3 (durante la reunión): el número grande es el tiempo restante y, al pasarse, el excedente en rojo; transcurrido y plan pasan a una línea secundaria; desvío de inicio como etiqueta; título limitado a 2 líneas en mobile. Vitest 1134/1134 y los 8 E2E del vivo aprobados; la suite completa no se repitió para esta iteración.

## Editor: fila en dos líneas y estado del borrador — 30/10/2026 (Argentina)

- P1 de la crítica de UI: fila de actividad en dos líneas (hora + título / datos + duración), pill «Borrador · sin publicar / hay versión publicada» con nota, «Finalización prevista» en mobile, accesos del editor como botones de 44px y barra «Guardar borrador» / «Publicar cambios».
- Sin número de versión publicada en los datos: el pill no muestra «v3». Sin cambios de DB ni de reglas de publicación.
- Verificado: lint, typecheck, Vitest, e2e públicos del editor y revisión visual de `/demo/editor` a 375/1280 px en claro y oscuro. Accesos de `/cronograma/[id]` verificados con login en el preview de Vercel (375 px: 106×57; 1280 px: 44 px de alto; sin desborde). E2E autenticada no corrida.

## PRs abiertos resueltos — 29/10/2026 (Argentina)

Verificación local completa (sin GitHub Actions) sobre el commit exacto mergeado: `npm ci`, lint, typecheck, `test:coverage` (88,8 % líneas), `npm audit --omit=dev` (0), build y `test:e2e` (94 pasan, 18 saltados). E2E autenticada no corrida: el stack de auditoría local ocupa 54321/54322.

- [#13](https://github.com/damianjure/cronounidos/pull/13) `next` y `eslint-config-next` 16.4.3: recreado sobre `main` (`dd3adb1`), mergeado como `d8a6979`. Vercel `dpl_ABpruSoVr5rdujxipXoumaFTuUb3` Ready.
- [#19](https://github.com/damianjure/cronounidos/pull/19) referencias viejas a Serwist: rebaseado (`ab5124c`, solo docs), mergeado como `586d862`. Vercel `dpl_AFuLAeLu3Cu9E8DyTsv8PrVEkjqw` Ready, alias `unidos.digital`. Smoke anónimo: `/crono` 308, `/crono/`, `/crono/ingresar` y manifest 200.
- [#16](https://github.com/damianjure/cronounidos/pull/16) `temporal-polyfill` 1.0.6: cerrado. `@schedule-x/calendar` 4.9.1 exige exactamente `0.3.2`.
- [#15](https://github.com/damianjure/cronounidos/pull/15) ESLint 10: cerrado. `eslint-plugin-react` 7.37.5, `-import` y `-jsx-a11y` (vía `eslint-config-next`) limitan el peer a ESLint 9.
- [#14](https://github.com/damianjure/cronounidos/pull/14) TypeScript 7: cerrado. `typescript-eslint` no soporta TS 7 (`eslint .` falla).
- [#22](https://github.com/damianjure/cronounidos/pull/22) sistema visual azul: cerrado el 30/10 (anterior a `tokens.css`); paleta conservada en el comentario de cierre.

## Navegación por rol — 30/10/2026 · rama `feat/role-nav`, solo local

- «Cronograma» pasa a «Crono» en el menú. Producción: barra Inicio · Crono · Pedidos; Admin: Inicio · Crono · Personas. «Mi área» va primero en «Más» solo si además tienen un área. Más empieza con Calendario y Confirmaciones.
- «En vivo» en la barra el día de una reunión publicada: Producción y Admin siempre; el resto solo si está asignado (`my_assignment_calendar`). Los otros días Producción/Admin tienen «Próxima» en «Más» (vivo si está publicada, editor si es borrador). «Hoy» se calcula con la zona horaria de cada reunión.
- Corrección previa: el menú leía roles de toda la organización cuando el usuario era Admin (RLS permite leerlos); ahora filtra por la propia persona y detecta Admin también en el cliente.
- Barra inferior de 3 a 5 columnas en una línea; «Personas» abreviado en la barra.
- Verificación: Vitest 1144/1144; E2E pública 94/18 omitidas; `/crono` 8/8; autenticada 63/1 omitida con 2 fallas del conteo de POST (acotado al origen de la app, 2/2 al repetir; suite completa no repetida). «En vivo»/«Próxima» sin verificación visual (no hay reunión de hoy en el stack).
- Pendiente para la próxima compilación: «Reus» en la barra cuando no entra «Calendario».

## Release en producción — 29/10/2026 23:30 (Argentina)

- Sin uso real todavía (arranca la semana del 02/11), así que se publicó sin ventana. Respaldo previo tomado y verificado (ver gates A/B).
- `supabase db push --linked`: dry-run con **exactamente las 23** migraciones; aplicadas; ledger **106**. Firmas verificadas: `confirm_participant(4)`, `remove_block_participant(2)`, `save_repertoire(4)`, `mark_material_prepared(3)`; `block_parts` sin SELECT para `authenticated`. Conteos intactos (11 reuniones, 7 usuarios, 21 personas). Esquema de la API recargado.
- PR [#31](https://github.com/damianjure/cronounidos/pull/31) mergeado: `main` = `54784bb`. Vercel `dpl_6G7kVgnuNK1hjgtytiN6WpiuNjtS` Ready, SHA `54784bb`, alias `unidos.digital`.
- Smoke anónimo: `/crono` → `/crono/` (308), `/crono/ingresar`, manifest y SW 200; endpoint interno de feedback 405 a GET. Logs de Postgres sin errores y API en 200 tras el deploy.
- **Pendiente:** smoke autenticado del propietario (editor, participantes, repertorio, material, vivo, PWA). GitHub Actions no se usa por decisión del propietario.

## Preparación del release — 29/10/2026 · solo lectura remota y ensayo local

- PR [#31](https://github.com/damianjure/cronounidos/pull/31) en draft; Actions bloqueado por facturación, `ci.yml` reproducido localmente en verde.
- [Gates A/B](GATES-AB-PRODUCCION-2026-10-29.md): producción en `d756c11`, ledger 83 = `main`, 23 pendientes. Respaldo tomado 29/10 23:01 y restaurado con conteos idénticos; falta una copia fuera de la Mac.
- Upgrade ensayado sobre los **datos reales restaurados**: 23 migraciones en 0,3 s sin cambios de conteos. El dump no trae triggers de `auth.users`, políticas de Storage/Realtime ni cron: documentados como pasos extra de restauración.
- [Runbook](RUNBOOK-VENTANA-RELEASE.md): upgrade 83→106 ensayado en 0,5 s conservando los conteos de las 101 tablas; orden migrar-primero (la app vieja sobre la base nueva solo pierde confirmar/quitar participantes); app-primero descartado (30 RPC ausentes).

## Pendientes locales cerrados — 29/10/2026 · exclusivamente local

- [Cierre de pendientes locales](CIERRE-PENDIENTES-LOCALES-2026-10-29.md), SHA `a60d971`: teardown E2E reconstruido y verificado dos veces, E2E autenticada **65/1 omitida/0 fallos**, `/crono` **8/8**, pública **94/18 omitidas/0 fallos**, Vitest **1132/1132** con cobertura sin cambios, lint/typecheck/build y `npm audit` en 0. Sin push, CI remoto ni deploy.
- Stack dedicado descartable `crono-final-koly4c`; `crono-audit-01a18602` se pausó con autorización del propietario y se reactivó. La base local `cronounidos` está desalineada con esta rama y no se tocó.

## Cierre integral en curso — 29/10/2026 · exclusivamente local

- Propietario autorizó revisión independiente, suite completa, respaldo/restauración y piloto físico; no autorizó push, deploy ni migraciones remotas. Se conserva encendido el stack anterior con sus volúmenes.
- Revisor independiente detectó dos P2 adicionales: sincronizaciones offline concurrentes podían desalinear cookie/copia, y quitar un enlace podía modificar material de reuniones cerradas. Correcciones locales y regresiones focalizadas aprobadas; re-revisión sin bloqueos P0/P1/P2 en ese diff (no sustituye la suite completa).
- Offline serializa entre pestañas mediante Web Locks la respuesta HTTP y la publicación de cookie/grant/IndexedDB. Sin `navigator.locks`, deshabilita deliberadamente la copia privada offline; no se promete disponibilidad offline universal.
- Nueva migración `20261031100600_closed_material_link_guard` bloquea primero la reunión y rechaza quitar enlaces en `finished`/`cancelled`. Aplicada únicamente al stack local respaldado, sin tocar Vault ni remoto.
- Chrome aislado abierto por el propietario permite conexión CDP opcional, explícita y restringida a loopback. Android físico autorizado por USB y puertos locales reenviados; instalación/offline/reconexión todavía pendientes.
- [Evidencia de los cinco pasos y límites](CIERRE-CINCO-PASOS-LOCAL-2026-10-29.md): suite global **1128/140** y cobertura aprobadas; E2E pública **94 aprobadas/18 omitidas/0 fallos/0 flaky**. Auth inicial **62 aprobadas/1 omitida/3 fallos** de pasos obsoletos; corregidos y repetición focalizada **6/6** aprobada. Falta corrida completa final y variante `/crono`.
- Respaldo lógico local restaurado en otra base: conteos117 tablas, políticas, funciones y permisos efectivos coinciden. No incluye roles globales, cron/net/Vault ni bytes Storage; no es recuperación externa/PITR ni respaldo durable.
- Propietario confirmó instalar y abrir la PWA desde el ícono. La captura física tras modo avión/desconectar USB/cerrar/reabrir muestra sincronización17:22 y el programa ficticio01/11 con actividad10:00/20min: lectura offline aprobada en ese recorrido. Se corrige el informe inicial «sin programa»: el vacío era solo de asignaciones personales. También confirmó volver a Inicio al reconectar y ausencia del programa al salir/reabrir offline. Cambio a una segunda cuenta física no ejecutado; no declarar cierre integral.

## Limpieza final y regresión funcional — 29/10/2026 · aprobadas localmente

- Se elimina únicamente `move`, una cadena SQL no referenciada en `check-team-function-update-concurrency.mjs`; no corresponde a funcionalidad pendiente. El otro runner conserva y ejecuta su propia prueba de mover un rol de equipo.
- TypeScript con `--noUnusedLocals --noUnusedParameters` no reportó símbolos locales sin uso. No se eliminan exports, rutas dinámicas, funciones preparadas para pendientes, ramas ni worktrees por inferencia.
- README documental y cabecera del PRD aclaran que la pausa del 28/10 fue superada, sin reescribir cierres históricos ni confundir cambios locales con Production.
- [Cierre y explicación del gate de publicación](CIERRE-LIMPIEZA-REGRESION-2026-10-29.md): lint 0 errores/0 warnings, TypeScript estricto sin símbolos locales sin uso, ambos runners de concurrencia aprobados en PostgreSQL real (cuatro carreras).
- Fixture `51ce1db9`: siete grupos de regresión por Auth/PostgREST/SQL reales con 11 cuentas, dos organizaciones y anon. Editor/permisos de área, operación/control/partes/cierre del vivo, aislamiento borrador/publicado, feedback privado e idempotencia, y cola de email con ACK ficticio aprobados.
- `pg_cron` ejecutó realmente el dispatcher con `succeeded`: sin solicitudes antes de +10 min, fixture envejecido a +11 min despachado y sin duplicación al repetir. No se cambió el reloj global ni se enviaron emails reales. No equivale a entrega por proveedor, a E2E de toda la UI ni a Realtime multidispositivo.
- Nuevo harness explícito `tests/real-local/`, con guards para proyecto descartable/loopback/cola vacía y cuatro tests unitarios de seguridad. Una firma mal escrita del harness no cuenta como rechazo de permisos. Volúmenes con evidencia conservados; preparar otro stack dedicado antes de repetir su cola.
- Validación final: **1114 pruebas/139 archivos**, cobertura sobre umbrales sin cambios, lint **0 errores/0 warnings**, TypeScript noUnused y build en copia fría aislada aprobados. Escaneo conservador inventaría 11 componentes base shadcn y `domain.ts` sin camino desde rutas actuales; se conservaron por sus pruebas/historia o por requerir decisión de scaffolding, no se los presenta como funciones pendientes.
- Recursos de esta tanda: tras dos bloqueos EPERM del stop, el propietario decidió explícitamente **dejar encendido por ahora** `crono-audit-01a18602`. No queda un pedido de cierre manual pendiente; no detenerlo por inferencia ni borrar volúmenes. No se cambió autostart.
- Continúan fuera de alcance el deploy, datos remotos y emails a destinatarios reales. El punto 5 es revisión independiente + respaldo/restauración verificables + release app/SQL compatible; se explicó, no se ejecutó.

## Verificación con navegador y API reales — 29/10/2026 · solo local

- [Informe completo y límites](VALIDACION-LOCAL-AUDITORIA-2026-10-29.md): stack **descartable separado** `crono-audit-01a18602`, PostgreSQL 17; creación con 83 migraciones y actualización con las 22 pendientes (**105 total**) conservando personas y participación previa con historial Baseline. Sin reset, sin tocar proyectos existentes ni Supabase remoto.
- PostgREST/Auth reales: login/embed explícito, tabla de partes denegada a Admin/anon, editor filtrado, versiones/historial de participantes, repertorio y huella de material comprobados por HTTP. No equivale a toda la matriz de permisos ni a toda carrera concurrente.
- Playwright MCP: **36 controles del lector offline aprobados**, 9 escenarios × raíz/`/crono` × escritorio/móvil emulado, con cookies/IndexedDB/SW y red offline reales (identidad fixture). Test reproducible agregado al runner habitual.
- Recorrido conectado de escritorio: formulario de login → páginas autorizadas 200 → publicación con confirmación → copia publicada real sin nota privada → lectura sin red → logout real con limpieza confirmada, otra pestaña oculta y API sin sesión 401. Sin mocks de Auth/API ni emisión manual de grant en este recorrido.
- Recursos de prueba cerrados: stack descartable detenido con `backup: true` y servidores 3156/3157/3158 detenidos. Volúmenes conservados; Colima y proyectos ajenos sin modificar.
- **No declarar cerrado todo E2E:** Chrome desde CLI sigue abortando antes de los tests; el comando dirigido registró dos fallos de infraestructura. El MCP funciona y permitió los recorridos anteriores. PWA/celular físico, suite autenticada completa, piloto multidispositivo y operación remota siguen pendientes.

## Aislamiento offline — 29/10/2026 · reparado y verificado localmente

- Reparación del siguiente punto aprobado: el lector estático no muestra una copia sin coincidencia de usuario/sincronización entre snapshot, cookie emitida con acceso aprobado y habilitación local. Cookies/storage denegados, marcadores ambiguos y copias anteriores sin habilitación quedan ocultos; requieren nueva sincronización online.
- Formularios de acceso/salida revocan antes del viaje al servidor; Auth actions/callbacks y proxy revocan también en servidor. Generaciones local y de cookie evitan que respuestas pendientes vuelvan a habilitar la copia tras cambiar de sesión. Un 401 rota la generación y borra la copia cuando no apareció una sesión local más nueva.
- Vista abierta revalidada con storage/foco/visibilidad/pageshow y cada segundo; contenido oculto al esconder/salir de página. IndexedDB cierra conexiones ante `versionchange`. SW `v6` actualiza el lector, sin cachear contenido autenticado.
- RED inicial: 6 regresiones fallan/4 pasan por ausencia de binding/revocación; otro RED detectó que una excepción al guardar la generación podía impedir quitar la habilitación. GREEN enfocado final: **112 pruebas/9 archivos**, incluidas las comprobaciones de cuentas distintas, logout con respuesta tardía, revocación desde otra pestaña, transición Auth sin evento storage, pérdida de aprobación, almacenamiento denegado y caducidad de una vista abierta.
- Harness local: JS estático real ejecutado en VM con DOM/eventos simulados; sincronizador React con efectos simulados y backend en memoria. **No es E2E con navegador, cookies HTTP reales ni IndexedDB físico.** Validación global final: **1110 pruebas/138 archivos**, incluyendo cobertura V8 (sentencias 88,09%, ramas 82,50%, funciones 84,43%, líneas 88,79%; umbrales sin cambios), typegen y TypeScript aprobados. Lint: 0 errores y 1 warning previo en el script de concurrencia de funciones; se quitaron 5 variables catch sin uso en el lector tocado. Build de producción aprobado en copia aislada de fuentes, sin dotenv/secretos ni Supabase conectado. E2E y PWA física siguen pendientes por las limitaciones de entorno ya registradas abajo.
- Se mantiene la caducidad de siete días y el allowlist de campos; no se cifra la copia ni se promete revocación remota instantánea sin red o borrado forense. No declarar aceptación de PWA física ni compatibilidad con pestañas de código anterior sin actualizar.
- Una unidad de seguridad cohesiva (protocolo servidor/cliente/lector y sus tests), mayor a la guía de 400 líneas: se conserva junta para no presentar una mitad del protocolo como arreglo completo. Sin cambios de esquema; revertirla reabre el hallazgo y no constituye rollback seguro. Sin push, deploy, Docker/Colima ni acceso a datos remotos. Se preservan `.clauderules` y `.impeccable/` externos sin seguimiento.

## Estabilización por auditoría — 29/10/2026 · en curso, solo local

- **Validación final de esta tanda local:** 1090 pruebas/136 archivos aprobados, también con cobertura V8: sentencias 88,16%, ramas 82,39%, funciones 84,10%, líneas 88,81% (umbrales existentes superados, sin reducirlos). Lint global sin errores (6 warnings previos), generación de tipos y TypeScript aprobados. Build de producción sin conectar Supabase aprobado en copia aislada de archivos versionados, sin archivos de entorno ni secretos. Estas cifras NO prueban PostgREST real, cuentas reales, E2E autenticadas ni PWA física. No se inició Colima.
- **A27 aclarado por el propietario:** Colabora/Solo ve de Música/Multimedia puede consultar repertorio/material de todas las reuniones del área, sin tarea por reunión; se conservan límites de organización y contenido privado. Regresión nueva: 31 pruebas/2 suites aprobadas. No hizo falta ampliar código de permisos.
- **Avisos (P2, verificado localmente):** fallo devuelto o lanzado al marcar leído ya no se oculta; una respuesta principal guardada se informa como éxito parcial, sin repetirla. Marcar todo fallido informa error; logging sin identificadores ni payloads privados. Regresión enfocada: 10 pruebas aprobadas, incluidas en la suite final.
- **Limpieza offline (P2, parcial):** borrar IndexedDB devuelve si se confirmó el borrado; bloqueo/error ya no se presenta como limpieza exitosa. Salida avisa, pide cerrar otras pestañas y ofrece reintentar. Esta tanda histórica no certificaba aislamiento del lector; la reparación local posterior está en la sección «Aislamiento offline» de arriba. Pruebas físicas/PWA siguen pendientes. No se borran cachés de otras apps.

- **Integración:** se incorporó localmente el QA `c219c7a` (merge `5ec7226`), preservando los arreglos de áreas/letras y su worktree. No se fusionaron PR en GitHub. Baseline integrada: 64 pruebas/4 suites aprobadas.
- **H4, repertorio:** `20261031100300_repertoire_version` agrega versión de edición; el formulario conserva la que se mostró y `save_repertoire` compara bajo lock antes de reemplazar la lista. La antigua implementación queda privada, sin ejecución API (no hay bypass público sin versión). RED: 2 fallos; GREEN inicial: 51 pruebas/4 suites. Release coordinado de app/RPC requerido, sin aplicación remota.
- **H5, material:** `20261031100400_material_content_version` identifica canciones/letras/notas y enlaces visuales con una huella de contenido; «Preparado» compara la huella mostrada bajo el mismo lock de invalidación. Las notas privadas musicales no forman parte de la huella. Se invalida también al agregar/quitar enlaces visuales; la firma pública anterior sin huella desaparece. RED: regresión falla por versión ausente; GREEN inicial: 58 pruebas/5 suites. Migración no aplicada al remoto; incluida en la validación global local de arriba.
- **H6, feedback:** `20261031100500_program_feedback_capture` incorpora participantes individuales vigentes y responsables de partes a la captura idempotente existente al iniciar/cerrar, y captura altas/reconfirmaciones durante el vivo. Quitar después no borra la identidad ya capturada; rechazados no se capturan. No se expande un grupo a identidades desconocidas ni se decide por inferencia que su referente deba recibir feedback. RED: captura de participante ausente; GREEN: 48 pruebas/4 suites, incluidas regresiones del worker. No se enviaron correos ni se probó scheduler remoto.

Autorizado por el propietario: reparar por prioridad y verificar por unidad. Rama `codex/audit-hardening`, base `d756c11`. Sin fusionar PR remotos, push, deploy ni aplicación de migraciones al Supabase compartido. Integración exclusivamente local del QA `c219c7a` en esta rama, preservando su worktree y sus correcciones. Se preservan los worktrees y el QA local de #24/#25; no se incorpora `.impeccable/`.

- **H1, privacidad de partes:** regresión nueva reproduce que un lector con `read_content` podía leer `note` y `area_notes` directamente (RED: 1 fallo/9 aprobadas). Migración `20261031100000_block_parts_rpc_only` revoca la lectura de tabla a roles API; editor y vivo siguen usando sus RPC con proyección autorizada. GREEN: 84 pruebas en 4 suites (`block-parts`, `security-definer`, `editor`, `live`) con PGlite, incluidas en la validación global local. PostgREST/E2E pendientes; no se declara aplicado en Production.
- **H2, participantes:** `20261031100100_participant_integrity` agrega historial privado (altas, respuestas y bajas; baseline sin inventar pasado), versión por participación y bloqueo de reunión antes de modificar. Confirmar/quitar rechazan reuniones finalizadas/canceladas y versiones viejas; el historial de respuestas se consulta en la pantalla autorizada. RED: 4 fallos/8 aprobadas; GREEN inicial: 43 pruebas/7 suites, typegen y TypeScript aprobados. **Cambio de contrato local:** las RPC confirmar/quitar exigen `p_expected_version`; los clientes antiguos no pueden mutar sin versión. Requiere release coordinado de app y migración, NO autorizado/aplicado; no prometer rollback a la UI anterior sin adaptación. Las bajas conservan snapshot en auditoría privada, sin nueva pantalla de bajas históricas.
- **Orden siguiente:** (1) verificar actualización desde el esquema previo, PostgREST real y E2E autenticadas en un stack descartable; (2) aceptar físicamente el aislamiento offline local de la sección superior en dispositivos compartidos/PWA; (3) verificar respaldo externo y restauración, y reconciliar documentación operativa; (4) revisión independiente y plan de release compatible; (5) piloto físico. H1–H6 tienen correcciones y regresiones locales, no despliegue ni certificación integral de funcionamiento.
- **H3, disponibilidad/cruces (verificado localmente):** `20261031100200_participant_availability` incorpora participantes individuales y responsables de partes a `private.staffing_slots`, reutilizando fingerprints y excepciones motivadas existentes. La selección de personas marca esas ocupaciones como `busy` y excluye rechazos de participación vigentes. Altas/reconfirmaciones de participantes y responsables de partes respetan indisponibilidad; una excepción explícita usa el registro existente (no otro bypass). Los grupos no se expanden a personas ni se supone que su referente realiza todas sus actividades. RED: 3 regresiones fallan; GREEN: 99 pruebas/7 suites, TypeScript y lint enfocado aprobados; incluidas en la validación global final. Los cruces se consultan/justifican en Puestos; no se inventa bloqueo total de todos los solapamientos.
- **Compatibilidad de release pendiente:** `confirm_participant` exige 4 argumentos, `remove_block_participant` 2, `save_repertoire` 4 y `mark_material_prepared` 3, incluyendo versión/huella esperada. Las firmas antiguas sin control desaparecen deliberadamente. No aplicar estas migraciones a una app antigua ni prometer rollback de UI sin adaptación; coordinar código y base tras las verificaciones pendientes.
- **E2E bloqueadas por el host:** Chromium se descargó, pero no pudo iniciarse (errores de AppKit/SystemAppearance y, al reintentar con autorización, MachPortRendezvousServer con permiso denegado). La instalación además encontró un lock de limpieza; no se forzó ni eliminó. Ninguna prueba E2E se ejecutó/aprobó; no se atribuye el fallo de arranque a la app. Sin PostgreSQL/PostgREST físico ni pruebas de Wi-Fi/múltiples dispositivos.
- **Entorno:** CLI Supabase 2.101.0 termina con SIGKILL incluso al pedir ayuda (también fuera del sandbox). La migración se creó manualmente y se ordenó después del QA pendiente de #24/#25 (`20261030120300`); no se editan migraciones ya liberadas. No se inició Docker/Colima.

## QA 29/10/2026 — correcciones sobre #24 y #25 (rama `claude/qa-fixes-24-25-9bb3da`, sin empujar)

- Rebasada sobre `main` (`d756c11`, incluye PR #23 de compartir programa). Único conflicto: `docs/DECISIONS.md`, se conservaron ambos lados.
- **A11:** compartir un repertorio idéntico ya no reinicia las áreas; el reinicio queda retenido (`review_pending`) hasta que el Responsable o Admin use `set_area_state`; los Responsables afectados reciben el aviso `area_reset` con lo que cambió.
- **A35:** Producción ya no cierra tareas sin responsable designado (decisión del propietario).
- **`songs.lyrics`:** solo escritores de Música; el resto de las columnas conserva sus políticas.
- **Embeds:** `postgrest-embeds.test.ts` cubre todos los embeds sin nombre de `agenda/server.ts` y `share-program/server.ts`. Es un espejo en PGlite de la búsqueda de relaciones de PostgREST, no una prueba contra PostgREST real.
- **Migraciones nuevas (sin aplicar):** `20261030120000_area_reset_notice_kind`, `…120100_area_reset_sticks`, `…120200_songs_lyrics_music_writers`, `…120300_task_close_needs_responsible`. Orden completo de #24/#25: `20261030100000…100400`, `110000`, `110050`, `110100`, `110200`, `110300`, `110400`, `110500`, `120000`, `120100`, `120200`, `120300`.
- **No verificado:** migraciones contra el Supabase real, PostgREST real y pantallas en navegador.

## Release U1 + Paso 6 — 28/10/2026, fusionado en `main` y migraciones aplicadas

- PR #27, #28, #29 y #30 fusionados en la rama de U1; [PR #21](https://github.com/damianjure/cronounidos/pull/21) fusionado en `main` (`13ecc98`). El PR #26 quedó cerrado, reemplazado por #27–#30. Vercel desplegó desde `main`.
- **Aplicadas al Supabase compartido (`ivmhgizuofxdvvvzdxnl`)**, en orden y cada una en su transacción: `20261028091000_area_roles` y `20261029090000` … `20261029090700`. Verificado con `list_migrations`: las 9 quedaron registradas con el número del archivo. Según la sesión que las aplicó, los hashes de 16 funciones coinciden con las migraciones locales y solo `public_agenda` y `public_now` se ejecutan como `anon` (intencional). No se hizo respaldo previo: son aditivas (tablas nuevas y funciones reescritas, sin borrar datos).
- **Incidente en Production (28/10/2026, ~23:54–00:05):** después del release, todas las páginas con sesión devolvían 500 («No se pudo consultar la membresía»). `area_roles` tiene FK a `memberships` y a `organizations`, así que PostgREST encontró dos relaciones para el embed `organizations(name)` de `accessContext` y lo rechazó con `PGRST201`. La agenda pública no se vio afectada. Los tests no lo detectaron porque PGlite no pasa por PostgREST. Arreglo: `452edf8` nombra la FK (`organizations!memberships_org_id_fkey(name)`) y un test la fija. Verificado en Production con la sesión de Admin: Inicio, `/administracion/personas`, `/cobertura/personas` y Calendario cargan, y Vercel no registra errores después del deploy. El resto de los embeds del código se resolvió sin ambigüedad contra la API. **Aprendizaje:** una tabla nueva con FK a dos tablas ya relacionadas puede romper embeds existentes; conviene probar los embeds contra PostgREST después de cada migración.
- Los checks `foundation` y `authenticated-local` de GitHub figuran como fallidos sin ejecutar ningún paso (facturación de Actions). La verificación fue local: lint, typecheck, 815 tests, `test:rls` (281) y build.
- **Pendiente:** asignar roles en `/administracion/personas` (las tablas de áreas y roles arrancan vacías, así que quien no es Admin no tiene acceso nuevo hasta entonces); cerrar la reunión de prueba que sigue «en vivo» desde el 23/10 (NP2026.2); piloto con dos dispositivos; pantallas en celular y escritorio y E2E; reordenar las migraciones de los PR #24 y #25, que tienen conflicto con `main`.

## Paso 6 · Programa y vivo (U5, U6, U13, U11, U12, U14) — 28/10/2026 (rama `claude/step6-program-live-7ade43`, fusionado en `main` por el PR #21)

Construido: 6 migraciones, aplicadas en el release de arriba (`20261029090000` … `090500`), páginas `/cronograma/[id]/participantes` y `/cobertura/personas`, editor con bloques predefinidos y «Dividir en partes», «Siguiente parte» en el vivo, cesión de control, «Ahora» público y resumen de primera entrada. Feature: [odd/tasks/step6-program-live.md](../odd/tasks/step6-program-live.md). Detalle en [DATABASE](DATABASE.md), [DECISIONS](DECISIONS.md) y [MODO-EN-VIVO-V2](MODO-EN-VIVO-V2.md).

- Verificado en PGlite (`npm run test:rls`): partes y `next_part` (reintento con el mismo `requestId` no avanza dos veces, versión vieja conflictúa, solo el controlador, avanzar sin partes falla), participantes y grupos (quién agrega, quién confirma, registro de quién confirmó, un grupo = un puesto, nombres solo para Producción/`read_people`/la propia persona), matriz Personas y puestos vacíos (excluye «No disponible», marca `busy`), calendario por rol, cesión de control solo a Producción/Admin, `public_now` sin fugas para `anon`, resumen de bienvenida, aislamiento entre organizaciones y contrato SECURITY DEFINER.
- Verificado con tests unitarios: secuenciación de partes, catálogo de bloques predefinidos, cobertura con participantes, modelo de la matriz, «Ahora» público, copia de reuniones con partes.
- **No verificado:** páginas y consola en un navegador (celular y escritorio); E2E (no se corrieron los Playwright); el vivo con dos dispositivos reales.
- **Cerrado después (rama `claude/step6-pendientes-b`, migraciones `20261029090600` y `090700`, aplicadas):** participantes en «Quiénes intervienen» (vivo y escenario) con la regla de nombres; indicador de parte en la vista escenario; fila «Participantes» en el reporte de Admin; aviso de cobertura por código `42501`; enlaces a la página de participantes desde Inicio y Confirmaciones. Una persona que solo es participante llega al enlace por la tarjeta de primera entrada (una vez) o por el enlace directo; no hay aún una lista permanente «mis participaciones» (haría falta un RPC nuevo).
- **Límites conocidos:** «+3 min» (A29) y la ficha inferior de bloques publicados no se implementaron (decisiones pendientes). `take_live_control` sigue como antes (cualquier `operate_live`); la regla A25 vale para la cesión nominada.
- **Supuestos confirmados por el propietario (28/10/2026):** (1) «Libre» = disponible y en un equipo con algún puesto vacío; «No asignado» = disponible sin puesto vacío en su equipo. (2) Los participantes cuentan como un puesto `required` (nunca crítico) con la etiqueta «Participantes». (3) «Producción asignada» = cuenta con rol especial Producción o Admin.

## Paso 5 · Música, material de Multimedia, avisos y pedidos (U15, U8, U9, U10, U7) — 28/10/2026 (rama `claude/step5-music-material-d2f42d`, PR #25 apilado sobre #24, sin fusionar)

Construido sobre U1: biblioteca única Coro/Música con quién cargó cada canción y coincidencias al escribir el título (`/canciones`, `/repertorio/[id]`); playlist de Spotify o YouTube en el repertorio (`playlistUrl`); «Compartir repertorio» solo para el Responsable de Música (y Admin), independiente del programa y bloqueado al empezar el vivo; Multimedia ve canción y letra «En preparación» desde que se agregan, sin cifrados ni notas; pestaña Material por bloque con Nuevo/Preparado (`/material/[id]`); enlaces (Canva, Drive, archivos) en las notas por bloque; pedidos mínimos (`/pedidos`); avisos en la campana para repertorio compartido o actualizado, material nuevo, pedido recibido y respondido. Feature: [odd/tasks/step5-music-material.md](../odd/tasks/step5-music-material.md).

- **Migraciones (no aplicadas al Supabase remoto):** `20261030110000_music_library`, `20261030110050_music_notice_kinds`, `20261030110100_shared_repertoire`, `20261030110200_multimedia_material`, `20261030110300_minimal_requests`, `20261030110400_block_links`. Posteriores a las del paso 4 (`20261028100xxx`) para poder fusionar en cualquier orden: los helpers de rol (`is_production`, `area_level`, `my_person_id`) se crean con `create or replace` y cuerpo idéntico.
- **Verificado:** `npm run lint` (0 errores), `npm run typecheck`, `npm test` (832), `npm run test:rls` (PGlite, incluye 5 suites nuevas: biblioteca, repertorio compartido, material, pedidos y enlaces) y `npm run build`, todo local. La CI de GitHub no corre (facturación).
- **Probado en RLS:** Multimedia nunca ve cifrados, notas ni tonos; las otras áreas solo la copia compartida; `anon` nada; aislamiento entre organizaciones; contrato SECURITY DEFINER (`search_path`, sin ejecución para `anon`); cambios privados de Música no reinician el material.
- **A11/A36/A39 (reinicio del área a Pendiente):** `20261030110500_music_change_resets_area` reescribe `private.on_music_relevant_change(org, meeting)`: al compartir o volver a compartir un repertorio **con cambios** (corregido el 29/10), Música y Multimedia pasan de Lista/No interviene a Pendiente en `meeting_area_state` (Sonido y Stream no). No borra tareas; desde el 29/10 avisa a los Responsables afectados (`area_reset`). Cambios de cifrados o de material fuera de «compartir» todavía no disparan el reinicio.
- **Puesta al día con `main` (29/10/2026):** apilado sobre el slice Multimedia; migraciones renumeradas de `20261028110xxx` a `20261030110xxx` (después del slice y de lo aplicado). Ya no redefine `private.is_production`, `area_level` ni `my_person_id`: la de `main` también cuenta a Admin y las otras son idénticas a las del slice. `shell.tsx` y «Más» usan `src/lib/nav.ts`, que suma «Repertorio y material» y «Pedidos». Embeds de PostgREST sin ambigüedad (`tests/integration/postgrest-embeds.test.ts`).
- **No verificado:** las migraciones contra el Supabase real, las pantallas en un navegador y el recorrido con cuentas reales. El repertorio vive por reunión en tablas propias: todavía no se muestra dentro del programa principal ni del vivo (paso 6). Grupos y especiales con referente (S9) usan hoy a la persona asignada al bloque; el modelo de grupos llega con el paso 6.

## Slice vertical Multimedia — 28/10/2026 (rama `claude/area-slice-multimedia-ba6759`, PR #24, sin fusionar; #21 ya está en `main`)

Construido sobre U1: **U2** menú por rol (`src/lib/nav.ts`, lateral de escritorio con todo lo autorizado, «Más» solo en móvil), **U4** indicaciones por área y por bloque con autor (la general sigue en `live_note` y se refleja con autor; «Copiarlas / Empezar vacías» al crear desde plantilla), **preparación del área** (tareas Necesaria/Opcional con varias asignadas y una responsable de cierre, estado Pendiente/Lista/No interviene aparte de la cobertura, avisos en campana, «Listo · Producción»), **U3** «Equipo del área» y las pantallas `/mi-area`, `/mi-area/equipo` y la tarjeta «Preparación por área» de Producción/Admin en Inicio. Feature: [odd/tasks/area-slice-multimedia.md](../odd/tasks/area-slice-multimedia.md); reglas y tabla de permisos en [DATABASE.md](DATABASE.md) y [DECISIONS.md](DECISIONS.md).

- Migraciones (**no aplicadas al Supabase remoto**): `20261030100000_area_task_notice_kinds`, `20261030100100_area_preparation`, `20261030100200_block_indications`, `20261030100300_area_team_members`, `20261030100400_area_blocks`.
- **Puesta al día con `main` (29/10/2026):** migraciones renumeradas de `20261028100xxx` a `20261030100xxx` para quedar después de lo aplicado en Production; `20261030100100` ya no redefine `private.is_production` (existe desde `20261029090100`, y esa versión también cuenta a Admin). Embeds de PostgREST revisados: ninguno de `src/` es ambiguo (`meeting_blocks→teams`, `area_roles→teams`, `team_memberships→people`, etc. tienen una sola relación); `tests/integration/postgrest-embeds.test.ts` lo fija y reproduce la ambigüedad conocida de `memberships→organizations`. Sigue sin probarse contra PostgREST real.
- Verificado: `npm test` 103 archivos/816 pruebas, `npm run test:rls` 27 archivos/292 pruebas (aislamiento entre organizaciones, `anon` sin acceso, Colabora sin gestión, Producción sin cambio de estado, contrato SECURITY DEFINER), typecheck, lint (0 errores) y build.
- **No verificado:** las pantallas en un navegador real y los E2E de Playwright (no hay navegadores instalados en este entorno); las migraciones contra el Supabase real; el recorrido con cuentas reales.
- Fuera de alcance, pendiente: reinicio del área por cambio de canción/letra/material (A11, A37–A39), tareas de plantilla en series, pantalla para escribir tareas/indicaciones en plantillas, repetir el modelo en Música, Sonido y Stream.

## U1 · Roles por área y ficha de Admin — 28/10/2026 (rama `claude/u1-area-roles-779de7`, fusionado en `main` por el PR #21)

Construido: migración `20261028091000_area_roles.sql` (aplicada en el release U1 + Paso 6), RPC `save_member_access`, helper `src/lib/area-roles.ts` y pantallas `/administracion/personas` («Con pendientes») y `/administracion/personas/[userId]` («Aprobar ficha» con resumen Puede ver / publicar / conducir / hasta cuándo). Feature: [odd/tasks/u1-area-roles.md](../odd/tasks/u1-area-roles.md); mapeo en [DATABASE.md](DATABASE.md).

- Verificado en PGlite: quién asigna (solo Admin), Responsable y Producción rechazados, `anon` sin acceso, aislamiento entre organizaciones, grants manuales intactos, contrato SECURITY DEFINER.
- No verificado: las pantallas en un navegador y el recorrido completo con cuentas reales. La ficha no modifica menús ni permisos de pantallas de otras unidades.

## Compartir programa (PDF público y del equipo) — 28/10/2026 · fusionado en `main` (PR #23)

Paso 2 del roadmap de unificación (A42–A49, A56–A58). Rama `claude/share-program-pdf-3fabcc`, PR #23 **fusionado en `main`** (`d756c11`, 28/10/2026; Vercel despliega desde `main`). Feature: [odd/tasks/share-program-pdf.md](../odd/tasks/share-program-pdf.md).

- Nueva pantalla **Compartir programa** (`/cronograma/[id]/compartir`), con acceso desde el cronograma publicado. Tipo de PDF Público/Equipo, grupos plegables Encabezado/Bloques/Pie (uno abierto a la vez) con el preset A57, vista previa y luego **Descargar**, **Imprimir** y **Compartir** (Web Share API con el archivo si el navegador lo permite; si no, descarga el PDF). El PDF público ofrece además el enlace manual por WhatsApp que ya existía.
- **PDF público:** solo bloques públicos con nombre, hora y duración (libre como «Libre»), mismas cuentas que `public_agenda`. Sin nombres, bloques internos, subactividades, canciones ni título interno.
- **PDF del equipo:** todos los bloques publicados con los campos de A56; por defecto A57 (título, tipo, fecha, inicio, finalización prevista, duración total; por bloque nombre, ambas horas, duración, personas y función; pie con fecha/hora de generación y «Uso interno»). Nunca notas, indicaciones de área, contactos, feedback ni borradores: la consulta al servidor no pide esas columnas.
- **Solo versión publicada:** sin versión publicada o con la reunión cancelada, la pantalla lo explica y no ofrece nada.
- **Permiso (supuesto):** Admin y Producción se mapean a `can_edit_meetings` (grant de organización `plan` + `read_people` + `read_content` + `assign`/`edit_schedule`; `administer` lo cumple), verificado en el servidor antes de leer datos. Compatible con el rol especial Producción del PR #21 (U1). Los líderes por equipo no acceden.
- **Todos los campos apagados (decisión):** el nombre del bloque queda siempre visible; el resto se puede apagar. Así el PDF del equipo nunca queda vacío: como mínimo es la lista ordenada de bloques.
- **Archivo PDF sin dependencias nuevas:** escritor propio mínimo (`src/lib/share-program/pdf.ts`, Helvetica estándar WinAnsi, logo opcional como JPEG). Imprimir usa la vista previa con estilos de impresión.
- Sin migraciones ni RPC nuevos; nada aplicado al Supabase remoto.
- Verificado: `npm test` 97 archivos/731 pruebas, `npm run test:rls` 226 pruebas, typecheck, lint (0 errores) y build. PDF de ejemplo validado con `pdftotext` y renderizado. **No probado** en navegador real, iPhone/Android (Web Share con archivos) ni contra Supabase en la nube.

## Diagnóstico automático para el piloto — 28/10/2026

[PR #20](https://github.com/damianjure/cronounidos/pull/20) fusionado en `main` (`33b9072`) el 28/10/2026; Vercel despliega a Production desde `main`. La app registra sola fallas y tiempos del vivo y Admin los ve en **Administración → Ver diagnóstico** (`/administracion/diagnostico`). Feature: [odd/tasks/diagnostics-backlog.md](../odd/tasks/diagnostics-backlog.md).

- Migración `20261028090900_diagnostic_events` **aplicada al Supabase compartido (`ivmhgizuofxdvvvzdxnl`) el 28/10/2026 antes del merge**, en una transacción con el SQL exacto del archivo y registrada en `supabase_migrations` con el número del archivo. Verificado en remoto: tabla con RLS y sin grants API, ambas funciones SECURITY DEFINER con `search_path` vacío, sin ejecución para `anon`, md5 de los cuerpos igual al archivo; advisors sin hallazgos nuevos fuera del patrón existente. Aditiva: tabla privada sin usuario ni texto libre, escritura por RPC con membresía aprobada, lectura agrupada solo con `administer`. Verificador independiente: PASS, sin bloqueantes.
- Eventos automáticos: errores de pantalla, Tiempo real caído/recuperado, botón → respuesta del operador, pantalla muestra el bloque nuevo (desde el instante real del servidor), reconexión tras perder la red, volver a la app tras bloquear (≥ 2 s en segundo plano), desfase del cronómetro, acciones del vivo rechazadas por motivo y antigüedad de la copia sin conexión.
- Service worker a `v5` para que llegue el lector offline nuevo.
- **Probado en Production el 28/10/2026:** sin sesión el endpoint responde 401; con la sesión de Admin `/administracion/diagnostico` carga, y un evento de prueba (`client_error`, área `prueba_manual`, `SmokeTest`) se guardó y apareció agrupado como «Computadora». La fila de prueba se borró después (id 1); la tabla quedó vacía para el piloto. Métricas del vivo sin probar todavía: requieren una reunión en vivo.
- Verificado: `npm test` 94 archivos/708 pruebas, `npm run test:rls` con 23 archivos, typecheck, lint (0 errores) y build. **No probado** en un navegador real ni contra Supabase en la nube.
- Avisos: sin purga automática ni límite de tasa propio del endpoint.

## Piloto físico preparado — 28/10/2026

El propietario autorizó retomar: commitear la documentación de unificación (`d5333f7`, sin `.clauderules` ni `.impeccable/`) y preparar el piloto físico sobre lo que ya está en Production. Kit en [PILOTO-FISICO-2026-10-28.md](PILOTO-FISICO-2026-10-28.md): preparación, recorrido de 13 pasos, medición de latencia por video y planilla de resultados. **El piloto todavía no se hizo**; los resultados se registran acá. Límite: la interfaz no permite apagar Broadcast, así que se mide con Broadcast y se compara con la línea base local del 23/10. Sin cambios de código, datos remotos ni despliegue. U1–U15 siguen sin implementar.

## Diagramas explicativos entregados — 28/10/2026

Completado el pedido de [grafo por roles y mapa en ocho paneles](diagramas/crono-roles-2026-10-28/README.md), con dos PNG finales `-v2`, fuente editable de roles/flujo, sidecars y hashes. El formato de la imagen adjunta no incorpora mezcla de audio, metrónomo ni controles de dirección musical. Se revisaron etiquetas de permisos y publicado/borrador/vivo. La base existente se distingue del objetivo por construir. El pendiente histórico de generar el grafo queda cumplido; la implementación continúa postergada. Sin código, migraciones, datos o deploy; sin investigación externa en Reddit/GitHub.

## Cierre documental — 28/10/2026 · IMPLEMENTACIÓN POSTERGADA

> **Superado el 29/10/2026:** el propietario retomó la construcción. U1, el paso 6 y compartir programa (#23) están en `main`; el slice Multimedia (#24) y el paso 5 (#25) esperan QA y aplicar sus migraciones. Lo que sigue como «sin implementar» se refiere al resto de U2–U15 fuera de esos PR; ver el estado por sección arriba.

**Pedido final del propietario: documentar/actualizar lo acordado y dejar la implementación para otro momento.** No reanudar programación, migraciones, datos remotos, commit/push o deploy por inferencia. La autorización anterior de construir quedó suspendida por esta instrucción posterior.

### Fuente vigente para retomar

1. [CONTINUIDAD-CODEX-2026-10-28.md](CONTINUIDAD-CODEX-2026-10-28.md): resumen completo de acuerdos, límites y pendientes.
2. [UNIFICACION-CODEX.md](UNIFICACION-CODEX.md): A01–A65, existente/objetivo/postergado y trazabilidad.
3. [DESIGN.md](../DESIGN.md) y [paleta objetivo](design/crono-azul-pdf/paleta-objetivo.json): azul convencional de PDF, lateral con el fondo general, claro/oscuro y jerarquías elegidas; no aplicados al código.
4. [Referencias conservadas](design/crono-azul-pdf/README.md): 8 maquetas con alcance y 2 copias idénticas de PDFs fuente, con manifest de hashes. Coral en imágenes anteriores es histórico: composición aprobada, color reemplazado.
5. [ROADMAP-UNIFICACION-CODEX.md](ROADMAP-UNIFICACION-CODEX.md): alcance de continuidad, incluyendo tareas y exportación antes del piloto; secuencia técnica orientativa, sin autorización de ejecución.

### Corrección final A65

Calendario/elegir reunión autorizada abre el cronograma publicado; Editar abre borrador; En vivo abre las pantallas de operación ya iteradas. La consulta publicada no se transforma automáticamente en consola aunque la reunión esté transcurriendo. Ficha inferior de consulta aún propuesta, sin permiso de agregar cronómetros/operación a esa ficha. Guardar borrador no publica. Publicado no significa público.

### Lo que se hizo y lo que no

Se consolidaron DECISIONS, PRD, DATABASE (nota de alcance, sin inventar esquema), índice, sistema de diseño y registro de unificación; los planes/documentos fechados anteriores se conservan como historia y se contrastan con el código al retomar. El nuevo alcance no está implementado. No hubo cambios de `src/`, `supabase/`, tests, dependencias, datos ni despliegues en esta fase. No se ejecutaron pruebas nuevas de app; validación documental: enlaces, JSON, referencias, hashes y diff. Las pruebas/cifras de entradas anteriores son históricas.

**Pendiente explícito:** diagrama de flujo por roles con imagen. Está solicitado, pero no generado; no se atribuye búsqueda en Reddit/GitHub que no se realizó. También faltan los contratos técnicos y validaciones descritos en Continuidad. La primera prueba sigue prevista para Admin, Producción y responsables, cuando se implemente y se autorice probar.

`.clauderules` preexistía sin seguimiento y no fue editado. El servidor localhost de revisión es temporal, no un despliegue ni el soporte único de estas decisiones.

## Publicado/borrador: cabecera y ficha propuesta — 28/10/2026, diseño

A64 en [Unificación Códex](UNIFICACION-CODEX.md): logo menor y nombre en vez de avatar únicamente en Publicado/Borrador. Se muestra además una ficha inferior de bloque de solo consulta, todavía propuesta; no amplía permisos ni hace editable la versión publicada. Sin código. Diagrama de roles solicitado pendiente para después de esta revisión.

## Tema oscuro aprobado — 28/10/2026, diseño

A63 en [Unificación Códex](UNIFICACION-CODEX.md): aprobada propuesta oscura de fondo carbón unificado y azul convencional; registrados roles de color objetivo en DESIGN.md y paleta documental. Sidecar de imagen marcado como aprobado visualmente. Sin cambios en app; contraste, estados y dispositivos reales pendientes de validar. Implementación sigue pausada.

## Fondo unificado del lateral — 28/10/2026, revisión visual

A62 en [Unificación Códex](UNIFICACION-CODEX.md): lateral con el mismo fondo general `#F3F0ED`, no azul independiente. Se mantiene acento azul de los PDFs `#1B4F89`. DESIGN.md y paleta objetivo actualizados; tinte azul de selección aún propuesto. Solo maquetas/documentación; la app no cambió.

## Acento azul de los PDFs — 28/10/2026, revisión visual

A61 en [Unificación Códex](UNIFICACION-CODEX.md): el propietario cambia coral por azul convencional de los PDFs; no se usa petróleo. Azul dominante muestreado `#1B4F89`. Componentes, jerarquía y colores semánticos se mantienen. Lateral claro `#EDF3F9` y selección `#DCE8F5` propuestos, todavía sin confirmar. DESIGN.md y paleta objetivo señalan la revisión; sin cambios en CSS ni app.

## Base del sistema de diseño consolidada — 28/10/2026, documentación

Creado [DESIGN.md](../DESIGN.md) como semilla de la dirección aprobada, no como escaneo de un diseño nuevo implementado. Incluye gris cálido/coral, jerarquías, navegación por rol, escritorio sin Más y referencias elegidas. Paleta objetivo en [approved-palette.json](design/crono-gris-calido-coral/approved-palette.json), sin importarla a CSS. No se inventan medidas, paleta oscura ni componentes activos: tipografía final, contraste, breakpoints/estados y el sidecar `.impeccable/design.json` quedan para validar/extractar después de implementar. Sin cambios de app, SQL, datos o deploy.

## Escritorio sin «Más» — 28/10/2026, diseño

A60 en [Unificación Códex](UNIFICACION-CODEX.md): aprobada distribución lista/detalle en escritorio, con corrección de mostrar directamente las opciones autorizadas en el lateral y quitar «Más» cuando hay espacio. Móvil conserva «Más». Maqueta ajustada `tareas-escritorio-media-v2.png`; no se implementó código ni se modificaron permisos.

## Cierre de revisión móvil y muestra de escritorio — 28/10/2026, diseño

A58–A59 en [Unificación Códex](UNIFICACION-CODEX.md): configuración PDF agrupada y detalle de tarea validados para continuar. Se presenta la adaptación de tareas a escritorio con lista/detalle lado a lado; aún pendiente de aprobación. La implementación sigue pausada: solo maquetas, metadatos y documentación.

## Preset del PDF del equipo — 28/10/2026, documentación

A57 en [Unificación Códex](UNIFICACION-CODEX.md): por defecto título/tipo/fecha, inicio/fin previstos y duración total; por bloque nombre, ambas horas (inicio y fin previsto), duración, personas y función; pie con fecha de generación y Uso interno. El resto de campos elegidos queda opcional y desactivado inicialmente. Solo programa publicado; el PDF público no hereda campos internos ni personas. Sin implementación.

## Campos elegibles del PDF del equipo — 28/10/2026, documentación

A56 en [Unificación Códex](UNIFICACION-CODEX.md): el propietario seleccionó campos configurables de encabezado, bloques y pie, incluidos personas/función, subactividades, títulos de canciones, versión publicada, marca de uso interno y enlace público. La selección reemplaza la configuración limitada/fija de A49; los valores por defecto siguen sin decidirse. No se amplía el acceso público ni se incluyen notas/indicaciones/contactos/feedback/borradores. Pantalla y exportación no implementadas.

## Jerarquía móvil validada — 28/10/2026, diseño

A54–A55 en [Unificación Códex](UNIFICACION-CODEX.md): Tareas B ajustada con resumen intermedio; Inicio de Producción con cobertura por puestos separada de preparación y fuente mayor en «Abrir reunión» sin ampliar botón/tarjeta. Referencias y sidecars de aprobación en `.impeccable/mocks/decision/crono-mobile/`. Solo revisión visual, sin implementación ni deploy. Se conserva la pausa de código solicitada para definir primero el sistema de diseño.

## Diseño visual con Impeccable — 27/10/2026

Implementación pausada a pedido del propietario para definir primero el sistema de diseño con ejemplos, no todos los wireframes. A50–A53 en [Unificación Códex](UNIFICACION-CODEX.md): paleta gris cálido/coral (sin azul petróleo); ejemplos de Cronograma y conducción de Producción; móvil con Ahora arriba y Sigue grande debajo con nota visible; bloques cerrados del cronograma contraídos y reabribles, nunca por mero paso de hora. Solo imágenes de exploración y documentación; sin cambios de aplicación. Diseño de escritorio y contrato completo del sistema siguen por validar.

## Configuración de PDF del equipo — 27/10/2026, solo documentación

Registradas A47–A49 en [Unificación Códex](UNIFICACION-CODEX.md): PDF del equipo únicamente desde programa publicado, con fecha/hora de generación. Configuración permite mostrar/ocultar logo, título personalizado y personas asignadas; bloques, horarios y duración siempre presentes. Se precisan los pendientes de exportación de la entrada anterior; sin código ni generación funcional implementada.

## Programa para compartir y cambios por área — 27/10/2026, solo documentación

Registradas [A37–A46](UNIFICACION-CODEX.md#48-cambios-por-área-versiones-y-programa-para-compartir): reinicio por cambios de Sonido/Stream/Música, contenido de copia compartida de repertorio, PDF de 19 páginas como referencia de Domingo por área y ampliaciones complementarias. Antes del piloto se suma PDF y enlace compartible manualmente por WhatsApp, sin integración. Dos PDFs: público y equipo; el del equipo incluye bloques internos, horarios/duración/personas, sin notas ni indicaciones; configurable/previsualizable, con título/logo y acciones descargar/imprimir/compartir. Ambos generados solo por Admin/Producción; equipo con marca «Uso interno». Fuente/versionado del PDF del equipo y opciones exactas de configuración siguen pendientes. Sin código, cambios efectivos de acceso ni deploy.

## Decisiones adicionales de Unificación Códex — 27/10/2026, solo documentación

Registradas [A25–A36](UNIFICACION-CODEX.md#47-revisión-de-permisos-matriz-piloto-y-versiones): facultades globales de Admin, acceso por tarea asignada, privacidad pastoral, ajuste de tiempo +3 min con desfase visible, matriz selecciona personas desde puesto vacío, participantes de la primera prueba, uso de ambos PDFs, escenario pastoral en celular, versión compartida estable y acceso anticipado de Multimedia, casos de «Listo · Producción» y reinicio solo del área afectada (incluido al salir de No interviene). Decisiones documentales de producto, no implementadas.

## Tareas de preparación por área — 27/10/2026, solo documentación

Registrados [A16–A24](UNIFICACION-CODEX.md#46-administración-y-tareas-de-preparación-por-área): Admin puede realizar todas las acciones, incluso conducir y cambiar estados; responsables mantienen las tareas; plantillas copian tareas vacías, quitarlas no altera la plantilla; tareas sin vencimiento con título/nota opcional; asignación múltiple con una persona responsable; colaboradores ven todas y completan solo asignadas; al modificar una tarea Lista vuelve a Pendiente con aviso; avisos al asignar/quitar personas. Acuerdos para el producto, sin implementación.

## Preparación y repertorio en Unificación Códex — 27/10/2026, solo documentación

Registradas [A10–A15](UNIFICACION-CODEX.md#45-preparación-de-áreas-y-repertorio--acuerdos-posteriores): responsable cambia el estado del área; Producción solo consulta. Cambios que afectan a un área Lista la devuelven automáticamente a Pendiente y avisan qué cambió. Multimedia ve canción y letra «En preparación» desde la carga/edición por Música, sin cifrados ni notas internas; las demás áreas esperan a compartir. Solo el responsable de Música comparte, y al volver a compartir el aviso detalla canciones agregadas, quitadas o cambiadas. Acuerdos de producto, sin código ni cambios de permisos efectivos.

## Elecciones sobre Unificación Códex — 27/10/2026, solo documentación

Registradas [A01–A09](UNIFICACION-CODEX.md#44-elecciones-del-propietario--revisión-uno-a-uno): menús y pantallas distintos por rol (opción A), bloques simples con partes opcionales, preparación Pendiente/Lista/No interviene separada de cobertura, pedidos Pendiente/Respondido con material aparte, resumen de cambios, aviso offline con última actualización, cruces con excepción motivada y acceso a próxima participación. Las mejoras quedan aprobadas como producto, no implementadas. No se abren módulos nuevos ni se autoriza código, migración o deploy. Otras sugerencias siguen pendientes.

## Unificación Códex — 27/10/2026, documentación

Creada [UNIFICACION-CODEX.md](UNIFICACION-CODEX.md) con las fuentes seleccionadas y aprobadas por el propietario: PDFs como objetivo, código como evidencia actual y Markdown para reglas. Separa existente, aprobado por construir, postergado/reemplazado, contradicciones y sugerencias sin aprobar. El roadmap contiene U1–U15; las menciones anteriores a 14 unidades son un desfase documental. Sin cambios de aplicación, SQL, permisos, PDFs ni despliegue.

## Roadmap del piloto — 27/10/2026, documentación

[ROADMAP-PILOTO-2026-10-27.md](ROADMAP-PILOTO-2026-10-27.md) convierte lo diseñado y decidido hoy en 14 unidades para construir (U1 áreas como rol por persona … U14 ingreso), con dependencias, tamaño y riesgo, entre el paso 2b y el piloto físico del plan del 26/10. Sin código.

## Menú por rol — 27/10/2026, wireframe

Canvas nuevo [«Menú por rol»](https://claude.ai/artifact/CFtzYLUrH79bhioYN3nnij) con el mapa del menú principal en celular para Producción, responsable de área, colaborador, pastor y Admin: barra de abajo, lo que va en «Más» y lo que no le aparece. Avisos en la campana para todos. Producción ve Personas en solo lectura (en DECISIONS). Inicio, Mi área, Pedidos, Equipo y Reunión del responsable de Sonido en alta fidelidad; Inicio, Reuniones, Pedidos y Personas (solo lectura) de Producción en alta fidelidad. Propuesta para iterar: hoy el menú es igual para todos (`src/components/shell.tsx`). Decididos en DECISIONS participantes del programa y grupos con referente opcional, dibujados en el editor de Producción (bloque y agregar) e Inicio del participante con cuenta y del referente del coro, cómo Multimedia recibe la canción y la letra, y un programa nuevo completo de ejemplo (Dom 8/11) agregar bloque predefinido y Bautismo con partes, también en el vivo de Producción y de Multimedia; vista pública del Dom 8/11; Inicio y Mi área de la colaboradora de Música; repertorio con «Compartir» del responsable de Música; Personas y aprobación de ficha de Admin; Avisos y Más comunes a todos; Matriz por personas y Calendario de Producción; Inicio y Mi material del pastor; fila «Canciones, playlist y enlaces» (repertorio con playlist de Spotify/YouTube, agregar canción con sugerencias de la biblioteca mientras se escribe el título o nueva, biblioteca única de Coro y Música, nota de Multimedia con enlaces de Canva/Drive). Sin código.

## Ingreso y modo escenario en el celular — 27/10/2026, wireframe

Seis pantallas nuevas en el wireframe «Domingo por área» (ahora 25). Ingreso: entrar con correo o Google (solo si está habilitado), cuenta pendiente de aprobación con acceso a la agenda pública, y primera entrada con el resumen de áreas y la próxima asignación para confirmar. Modo escenario en el celular: selector Lista/Escenario en el vivo de cada área, con Ahora, el cronómetro grande, el mensaje de Producción, la indicación de su área y Sigue; colaboradores ven «Lo tuyo»; también en horizontal. Sin pantalla de escenario para TV. Sin decisiones nuevas en DECISIONS; sin código.

## Roles y vistas del piloto — 27/10/2026, wireframe cerrado

Wireframe «Domingo por área» cerrado con 20 pantallas (antes del domingo, en vivo y personas). [Resumen para el equipo](RESUMEN-ROLES-Y-VISTAS-2026-10-27.md) con las decisiones del día, qué existe y qué hay que construir. Sin código; los commits de docs del 27/10 están en `codex/presentacion-proxima-fase`, sin push.

## Modelo simplificado de acceso y wireframe por área — 27/10/2026, documentación

Confirmados con el propietario: tres preguntas por persona (nivel, rol por área, pases temporales), visibilidad en cuatro capas (Pública, Reunión, Mi área, Privada), pastor como Consulta + pedidos, repertorio con letras en la capa Reunión y botón único "Compartir repertorio" antes del programa general. Registrado en [DECISIONS](DECISIONS.md) y la [matriz](MATRIZ-MODULOS-Y-PERMISOS-2026-10-26.md). Wireframe de media densidad de un domingo ficticio por área (Sonido, Stream, Multimedia, colaborador) publicado como artifact para iterar. Versículos de la prédica quedan del pastor y se piden con un pedido; los pedidos mínimos se descongelan como paso 2b del plan, antes del piloto. Sin código, SQL ni cambios de permisos; los pases temporales siguen congelados.

## Plan de próximos pasos — 26/10/2026, propuesta

[PLAN-PROXIMOS-PASOS-2026-10-26.md](PLAN-PROXIMOS-PASOS-2026-10-26.md) consolida tres revisiones de solo lectura (dos agentes, cinco subagentes y un debate de tres con benchmark de mercado): higiene y observabilidad, arreglos del domingo (bump de versión al iniciar, `/inicio` por tarjeta, Broadcast), uso sin conexión de "lo mío", piloto con voluntarios reales, V2-3 con resumen de cambios, menos fricción (motivo al rechazar, tomar/ceder control, compartir por WhatsApp) y Música mínima. Congelados: iteraciones C##, conductor por tramos, permisos por encuentro, publicación en cinco áreas, correo por publicación, Escenario módulo y cues. Cinco decisiones del propietario pendientes. Sin código asociado.

Lo que queda por hacer, en orden: [PENDIENTES-2026-10-27.md](PENDIENTES-2026-10-27.md).

## Motivo de rechazo en el historial — 27/10/2026 ([PR #12](https://github.com/damianjure/cronounidos/pull/12), mergeado)

- Cada rechazo conserva su motivo: `private.assignment_decline_reasons` pasa a una fila por rechazo (columna `id`) y ya no se borra al volver a confirmar. El historial de Confirmaciones muestra «Motivo: …» y `declineReason` sigue siendo el vigente. Responder «No disponible» otra vez sin cambiar de estado corrige el motivo vigente (o lo crea si no había fila).
- **Migración `20261028090800_decline_reason_history` aplicada al Supabase compartido (Production) el 27/10/2026 antes del merge**; es compatible con la interfaz anterior (no cambia firmas). Registro de `supabase_migrations` alineado con el archivo. Verificado: la columna `id` existe y la tabla tenía 0 filas, así que el relleno de filas viejas no tocó datos.
- Revisión nativa (riesgo y fiabilidad) aprobada tras corregir un hallazgo crítico. Avisos no bloqueantes: el relleno solo alinea el último evento «No disponible» y el historial une motivo y evento por marca de tiempo exacta. 682 tests, tipos y lint en verde.
- **No probado con un usuario real en Production**; falta rechazar y reconfirmar una vez desde la URL publicada.

## Cierre de pendientes — 27/10/2026, rama `chore/coverage-threshold`

- **Mergeados a `main`:** [PR #9](https://github.com/damianjure/cronounidos/pull/9) (Mío / Mi equipo) y [PR #10](https://github.com/damianjure/cronounidos/pull/10) (un fallo de red ya no se trata como sesión cerrada). Ambos con `foundation`, `authenticated-local` y Vercel en verde.
- **Supabase compartido (`ivmhgizuofxdvvvzdxnl`, también Production):** se aplicó `20261028090700_agenda_relevance` (`get_agenda_relevance`), que faltaba y que la vista «Mío / Mi equipo» necesita. Además se alinearon las versiones de `supabase_migrations` con los nombres de los archivos para las ocho migraciones `20261028090000` a `20261028090700` (solo la tabla de registro, sin tocar el esquema). Verificado releyendo la tabla; **no se corrió `supabase db push`** ni se probó la función con un usuario real.
- **Cobertura:** umbral de ramas de 75 % a 80 % (`vitest.config.ts`). Medido en `main`: ramas 80,69 %, líneas 84,9 %, 679 tests; el margen es menor a un punto.
- **Dependabot** activado (`.github/dependabot.yml`): npm, semanal, máximo 3 PRs abiertos, menores y parches agrupados. No se probó hasta que la rama esté en `main`.
- **`AGENTS.md`:** `agentRules: false` en `next.config.ts` para que `next dev` deje de reescribirlo. Tipado en verde y `next dev` unos 25 s sin modificar el archivo; no se probó el caso sin la opción.
- **Decisiones cerradas** (detalle en [DECISIONS.md](DECISIONS.md)): el motivo de rechazo se conservará en el historial (pendiente de implementar), el Broadcast sigue como aviso hasta medir en el piloto, correos apagados, Escenario por notas de bloque.
- **Pendiente:** piloto físico de esta semana y el motivo de rechazo en el historial. Lista completa en [PENDIENTES-2026-10-27.md](PENDIENTES-2026-10-27.md).

## Vista «Mío / Mi equipo» — 27/10/2026, rama `feat/mio-mi-equipo` ([PR #9](https://github.com/damianjure/cronounidos/pull/9), mergeado)

- En la consulta del cronograma (`/cronograma/[id]/ver`), cuando la cuenta está vinculada a una persona, aparece el selector **Todo / Mío / Mi equipo** con la cantidad de actividades de cada uno. Por defecto, Todo; la elección es local a la pantalla y no va en la URL.
- **Mío:** asignación vigente propia (no rechazada ni reemplazada) o actividad paralela a mi nombre. **Mi equipo:** actividad de un equipo al que pertenezco (por el equipo del bloque o de una asignación vigente), además de lo mío. Si coinciden, gana «Mío». Cada fila lleva la etiqueta escrita («Mío» / «Mi equipo»), no solo color.
- Con filtro activo se avisa «Se ocultan N actividades, por eso los horarios pueden saltar» y hay un botón «Volver a Todo». El orden horario no cambia.
- Migración `20261028090700_agenda_relevance` (**sin aplicar**): `get_agenda_relevance(p_meeting)` devuelve, por actividad de la revisión consultada, solo hechos de quien consulta (`mine`, `teamIds`). Hace falta porque un miembro común no puede leer `block_assignment_links` (pide «assign»): la CI lo mostró con la primera versión, que leía las asignaciones desde la consulta y no marcaba nada como propio. No expone personas, estados ni motivos de otros. Es aditiva: puede aplicarse antes del deploy sin romper la interfaz publicada. La copia sin conexión sigue con su lista de campos permitidos: no incluye nada de esto.
- Pruebas: `tests/agenda-scope.test.ts`, 3 tests de integración SQL de `get_agenda_relevance` (en rojo primero; rechazada y reemplazada no cuentan como propias, anon y otra organización rechazados) y `tests/e2e-auth/mio-mi-equipo.spec.ts` (E2E; **no se corrió en local** porque Docker estaba apagado, la valida la CI).
- Fuera de alcance: «Necesita a mi equipo» (depende de las dependencias V2-2) y las vistas por tarea (V2-4).

## Release a Production — 27/10/2026, PR #7 fusionado y migraciones aplicadas

- Se fusionó el [PR #7](https://github.com/damianjure/cronounidos/pull/7) en `main` (`1834d8d`) con la CI en verde; Vercel publicó en Production (`unidos.digital/crono`) y el despliegue quedó `READY`.
- Aplicadas al Supabase compartido (`ivmhgizuofxdvvvzdxnl`) **después** del deploy, con el SQL exacto de los archivos: `20261028090200_live_control`, `20261028090300_decline_reason`, `20261028090500_live_control_name`, `20261028090600_confirmations_decline_reason`. En `supabase_migrations` quedaron con la fecha de aplicación (`20261027040902`, `…040926`, `…040947`, `…040950`), no con el número del archivo (mismo desfase que las tres anteriores).
- Verificación en la base: una sola firma de `get_live_control`, `take_live_control`, `release_live_control`, `get_meeting_confirmations`, `transition_live`, `respond_assignments` (5 argumentos) y `confirm_assignment` (3 argumentos); `anon` sin ejecución en ninguna; `authenticated` sí; `live_control`, `live_control_events` y `assignment_decline_reasons` con RLS y sin `select` para `authenticated`. Huellas (md5 de `pg_get_functiondef`, 8 primeros caracteres): `get_live_control` 875522f9, `take_live_control` b0ff0d49, `release_live_control` 38c658ec, `transition_live` 12d095d0, `respond_assignments` f6d81968, `confirm_assignment` 58b9d2a9, `get_meeting_confirmations` c3994d72.
- Hubo una ventana de unos minutos entre el deploy y las migraciones en la que la interfaz nueva esperaba las funciones nuevas. No se probó el flujo en Production con datos reales: queda para el piloto.
- Pendiente: reconciliar los nombres de `supabase_migrations` con los archivos antes de usar `supabase db push`.

## Cierre del PR #7 — 27/10/2026

- **CI:** la E2E autenticada fallaba por tres pruebas desactualizadas, no por el producto: `availability` y `flows` (el motivo de rechazo ahora es obligatorio: «No puedo» y «No disponible» piden el motivo antes de enviar) y `unified-person` (las etiquetas obligatorias llevan « *», y `getByLabel(..., { exact: true })` ya no coincidía; ya fallaba en `main`). La prueba de subruta `/crono` también necesitaba `offline-reader.js` en la lista de caché. Cada fallo se reprodujo antes de corregirlo (la de `unified-person` en local; las demás en el log de la CI). `foundation` y la E2E autenticada pasaron en `496207b`; la corrida de subruta se corrigió en `aa0558b`.
- **CI:** el job `authenticated-local` pasó de 20 a 35 minutos de tope: la suite más la prueba de subruta tarda unos 20 y una corrida se canceló por tiempo.
- **Verificación independiente** (subagente con lectura y ejecución, sin editar nada) del control del vivo y del motivo de rechazo: **0 bloqueantes**. Los bloqueos por reunión (`for update`) serializan tomar/ceder/avanzar sin riesgo de deadlock, los permisos y el `search_path` están bien, el contrato de `respond_assignments`/`confirm_assignment` es consistente en todos los llamadores. Avisos: el control no vence ni tiene latido (se resuelve tomándolo con confirmación); con el control liberado cualquier operador puede avanzar (`p_version` evita el doble avance); volver a rechazar sobrescribe el motivo sin avisar de nuevo; el motivo se borra al volver a confirmar (el historial conserva el estado, no el motivo); un mismo motivo se aplica a todo el lote; el motivo llega a planificación por el aviso, no «solo a administradores» como dice `AGENTS.md` para el texto privado (decisión ya registrada en DECISIONS).
- **E2E nuevas** (`tests/e2e-auth/live-control.spec.ts`): ceder el control, que otra persona lo tome, y recuperarlo con confirmación (con cancelar); el botón de WhatsApp abre `wa.me` con el enlace público. El formulario de motivo quedó cubierto en `flows` y `availability`.
- **Quién controla el vivo:** `get_live_control` devuelve `controllerName` (nombre visible del perfil; el id sigue sin salir). Migración `20261028090500`, **sin aplicar** (va con el release junto a `090200` y `090300`).
- **Motivo en Confirmaciones:** `get_meeting_confirmations` devuelve `declineReason` mientras la respuesta es «No disponible» y la fila lo muestra. Migración `20261028090600`, **sin aplicar**. Para persona que responde; planificación sigue recibiéndolo por el aviso.
- Pendiente de este cierre: la vista «Mío / Mi equipo» (V2-3) y la duración de sesión; sacar el PR de borrador y fusionar queda a decisión del propietario.

## Implementación del plan de próximos pasos — 26/10/2026, pasos 0 a 2 ([PR #7](https://github.com/damianjure/cronounidos/pull/7), borrador)

Rama `claude/plan-proximos-pasos-bb4b5e`. **Actualización 27/10/2026:** el propietario autorizó aplicar al Supabase compartido `live_broadcast`, `live_start_keeps_editor_version` y `notice_change_summary` (aplicadas y verificadas: trigger, política de `realtime.messages`, permisos de `anon`, sin avisos nuevos). `live_control` y `decline_reason` quedan sin aplicar hasta el release porque rompen la interfaz de Production. Nada aplicado a Vercel.

- **Paso 0:** `src/lib/log.ts` (JSON de una línea, sin PII) y log en el `catch` del worker de feedback; beacon de errores de cliente y de caída a polling (`/api/client-event`, solo sesión aprobada, limitado a 1 por minuto y evento); hook `.githooks/pre-push` (se activa solo con `npm install` vía `prepare`); `serwist` y `@serwist/next` quitados; cobertura ampliada a `src/lib/**`, `src/app/api/**` y acciones de auth con umbral 80/75/75/80 (cobertura real: líneas 86 %, ramas 80 %); corregidos PRD.md:2, DATABASE.md y STATUS.md (línea de Next.js 16.4.2).
- **Paso 1:** `/inicio` degrada por tarjeta (ya no lanza); Broadcast privado `live_state` con `{version, status, activeBlockId, serverNow, startedAt}` desde un trigger sobre `meeting_live_state` (migración `20261028090000_live_broadcast.sql`, política en `realtime.messages`), la consola lo escucha con jitter de 400 ms y el polling sigue de respaldo — **prototipo: el payload dispara la lectura, todavía no reemplaza el snapshot; falta medir latencia en el piloto**; flake de `feedback.spec.ts` con `expect.poll` (**no se pudo correr la E2E en esta máquina**); **Decisión 1 (quitar el bump)** resuelta por el propietario: migración `20261028090100_live_start_keeps_editor_version.sql` (ver DECISIONS.md).
- **Paso 2 (decisión 3 = propuesta del plan):** copia de solo lectura en IndexedDB `crono-offline`, un único registro por usuario, esquema estricto (sin notas, personas ajenas, invitados, anuncios ni enlaces), vence a los 7 días y se borra al leer vencida, al cambiar de usuario, ante 401, en `/salida` y en `LOGOUT` del service worker (caché `v4`). Se muestra en `offline.html` con «Última sincronización». El vivo sigue en línea. Verificado en navegador real (render, escape de HTML, vencimiento y borrado de la base).
- **Verificador independiente (Paso 2, riesgo de seguridad):** 0 bloqueantes. Avisos aplicados: la copia ajena se borra antes de sincronizar, una respuesta tardía tras cerrar sesión no se escribe y se tolera 5 min de reloj. Quedan como avisos: el lector de `offline.html` no compara el usuario (se mitiga con el borrado previo), un usuario no aprobado no dispara el borrado por 401, `/api/offline/snapshot` sin límite de tasa, y `LOGOUT` borra la caché del shell sin recrearla hasta reinstalar el service worker (ya ocurría antes).
- **Limitación conocida:** si la sesión caduca sin cerrar sesión explícitamente, la copia permanece hasta su vencimiento de 7 días o hasta que otra persona inicie sesión y sincronice.

Verificación: lint (0 errores), tipos, `npm test` **643 tests/86 archivos** (incluye 203 de integración SQL), build en verde. Pendiente: aplicar migraciones al Supabase compartido, E2E autenticada y paso 3 (piloto físico).

## Implementación del plan de próximos pasos — 26/10/2026, paso 5 parcial (local, sin push)

Cinco migraciones nuevas en total (`20261028090000` a `20261028090400`), **aplicadas el 27/10/2026 solo `090000`, `090100` y `090400`**; `090200` y `090300` esperan al release a Production.

- **Compartir por WhatsApp:** botón en la vista de consulta de una reunión publicada. Abre `wa.me` con título, fecha y el link a la agenda pública existente (`/reuniones/<id>`); no es una integración y no comparte datos que la agenda pública no muestre.
- **Tomar y ceder control del vivo** (`20261028090200_live_control.sql`): quien inicia queda como único controlador; otro operador debe tomarlo con confirmación; ceder deja el control libre. Tabla privada `private.live_control` (sin exponer ids de usuario) y registro `private.live_control_events`. `transition_live` rechaza con «Another operator has control». RPC `get_live_control`, `take_live_control`, `release_live_control`; la consola muestra un cartel y avisa por Broadcast (`live_control`). Pruebas SQL: 4 casos nuevos (único controlador, traspaso con registro, liberar, permisos).
- **Motivo obligatorio al rechazar** (`20261028090300_decline_reason.sql`): «No disponible» exige 3 a 300 caracteres, en Confirmaciones y en Avisos; el servidor lo impone (`Reason required`, también en `confirm_assignment`). El motivo se guarda en `private.assignment_decline_reasons` y viaja solo al aviso de planificación («Motivo: …»). **Cambio de contrato:** `respond_assignments` y `confirm_assignment` ganan un parámetro `p_reason` opcional; sin motivo, `unavailable` falla. El motivo no aparece todavía en el historial de Confirmaciones.
- **Resumen de cambios de V2-3 (paso 4)** (`20261028090400_notice_change_summary.sql`): el aviso «Cambió tu actividad» ahora también se genera, y dice qué cambió, cuando varían el orden, la duración o las canciones (título y tonalidad) entre revisiones publicadas. Los estados guardados antes de la migración no tienen `blockOrder` y solo se comparan por fecha y hora hasta el próximo reconcilio, así que no hay avisos falsos al activarla. Solo cubre asignaciones anclas a una actividad, no puestos. Todavía no existe la vista «Mío / Mi equipo»: eso sigue pendiente.

Verificación: lint (0 errores), tipos, `npm test` **659 tests/88 archivos** (212 de integración SQL). Sin verificador independiente para este tramo (riesgo: contratos de RPC y concurrencia del vivo) y sin E2E del navegador para los nuevos controles.

## Módulos, perfiles y control del vivo — 26/10/2026, investigación y definición

**Iteración 22 — Categorías compartidas y revisión:** C61–C62 confirman indicaciones operativas publicadas, responsables y estado de preparación compartidos entre áreas del encuentro autorizado; archivos, materiales del mensaje, notas privadas y solicitudes específicas excluidos. Revisor puede comentar/pedir correcciones sin editar ni aprobar publicación. Clasificación técnica e historial/visibilidad de comentarios pendientes. Propuesta/matriz/DECISIONS/índice actualizados; solo documentación.

**Iteración 21 — Revisión y lectura entre áreas:** C59–C60: personas autorizadas solo a revisar borradores; información operativa publicada compartida entre áreas del encuentro autorizado, materiales restringidos. Catálogo de campos compartidos y comentarios del revisor pendientes. Actualizados propuesta/matriz/DECISIONS/índice; sin implementación.

**Iteración 20 — Visibilidad confirmada:** C57–C58: integrante ve todo el programa publicado del encuentro autorizado, con detalles/materiales según permisos; producción consulta lo operativo publicado de todas sus áreas. No abre borradores ni privados ajenos. Actualizados propuesta, matriz, DECISIONS e índice; solo documentación, sin implementación.

**Iteración 19 — Alcance y vigencia de colaboradores:** C54–C56: área completa o actividades/partes seleccionadas; audiencia configurada, cambio con permiso adicional; fecha máxima y fin anticipado por cierre/revocación del alcance, conservando permisos independientes. Matriz/fichas/DECISIONS actualizadas; aplicación técnica, granularidad y acceso histórico pendientes. Sin implementación o envíos.

**Iteración 18 — Colaboradores:** C51–C53 confirman concesión/retirada por administración, productores autorizados y responsable de área con facultad explícita; solo por eventos/reuniones seleccionados, no permanente. Se extiende edición/publicación a Música/Sonido conservando límites de cada módulo. Matriz y cinco fichas actualizadas; duración, alcance fino y elección de audiencia pendientes. Sin implementación, permisos efectivos o envíos.

**Iteración 17 y consolidación:** C48–C50 confirman Escenario antes/durante vivo, avisos completos como Sonido/Stream y activación/desactivación por producción o responsable de Escenario expresamente autorizado. [Matriz transversal](MATRIZ-MODULOS-Y-PERMISOS-2026-10-26.md) reúne módulos, perfiles y límites sin completar por inferencia colaboración de Música/Sonido, delegación o detalles técnicos pendientes. Fichas/DECISIONS actualizados; solo documentación local, sin implementación, envíos, commits/despliegues o QA funcional nueva.

**Iteración 16 — Escenario:** C46–C47 confirman activación según necesidad del encuentro y preparación/publicación por responsable/colaboradores autorizados, sin modificar programa general. [Ficha inicial](ESCENARIO-MODULO-ALCANCE-2026-10-26.md); avisos, publicación durante vivo y quién activa pendientes. No confundir con retorno; sin código, envíos ni nuevas pruebas funcionales.

**Iteración 15 — Multimedia:** C44–C45 confirman avisos como Sonido/Stream y publicación por responsable/colaboradores antes/durante vivo; no equivale a proyectar/reproducir ni modificar programa general. Ficha/DECISIONS y escenarios documentales actualizados; sin implementación, envíos ni pruebas funcionales nuevas.

**Iteración 14 — Multimedia:** C42–C43 confirman módulo propio conectado con Stream y preparación/publicación por responsable/colaboradores autorizados, sin horarios/programa general ni control de ProPresenter. [Ficha inicial](MULTIMEDIA-MODULO-ALCANCE-2026-10-26.md); avisos y momento de publicación pendientes. Sin implementación ni ampliación de formatos de subida, envíos o pruebas funcionales.

**Iteración 13 — Stream:** C40–C41 confirman política de avisos como Sonido y edición/publicación por colaboradores autorizados, sin extender facultades a todos por pertenencia. Ficha y escenarios documentales actualizados; designación/alcance de colaboradores pendientes. Sin código, envíos ni pruebas funcionales nuevas.

**Iteración 12 — Stream:** C38–C39 confirman transmisión/cámaras/audio en un módulo y publicación autónoma de información técnica antes/durante vivo, sin cambios de horario ni control de emisión/hardware. [Ficha inicial](STREAM-MODULO-ALCANCE-2026-10-26.md); avisos, audiencia y colaboración pendientes. Solo documentación local, sin implementación, envíos ni pruebas funcionales nuevas.

**Iteración 11 — Sonido:** C35–C37: responsable elige convocados/equipo completo, avisos automáticos Crono/email con cada publicación (no edición), publicación técnica antes/durante vivo sin cambiar horarios ni controlar hardware. Ficha y DECISIONS actualizados; esta regla difiere de Música. Versionado, destinatarios habilitados y entrega requieren diseño/pruebas futuros. Sin código, envíos ni cambios de permisos.

**Iteración 10 — Sonido:** C33–C34: sala/monitores en Sonido, audio del stream en Stream; responsable publica información técnica de su área autónomamente, sin modificar el programa general ni controlar hardware. [Ficha inicial](SONIDO-MODULO-ALCANCE-2026-10-26.md). Audiencias, avisos y publicación durante vivo siguen abiertos; sin código, permisos, envíos ni pruebas funcionales nuevas.

**Iteración 9 — Música:** C31–C32 confirman avisos automáticos con cada actualización publicada, no edición/autoguardado, y publicación musical solo antes de iniciar el vivo en esta primera fase. Ficha/DECISIONS actualizados; añadidos escenarios futuros de carrera publicación/inicio y catálogos compartidos. Son escenarios documentados, no pruebas ejecutadas; sin implementación ni envíos reales.

**Iteración 8 — Música:** C26–C30 confirman publicación autónoma del repertorio/materiales por el responsable musical antes de confirmar el programa general, sin cambios de horarios ni publicación de borradores ajenos. Audiencia elegible convocados/equipo completo, avisos en Crono/email. [Ficha de alcance](MUSICA-MODULO-ALCANCE-2026-10-26.md); primera fase repertorio/tonalidades/BPM/enlaces, visor/secciones después. Esta precisión no equivale a permiso global de producción. Disparador de avisos, cambios durante el vivo, versiones y acceso prepublicación siguen pendientes; sin código, permisos ni envíos reales.

**Iteración 7:** C24–C25 confirmados: producción responde/deriva solicitudes con registro de actor/destinatarios; mecanismo compartido entre áreas según permisos, no exclusivo del pastor. Añadida sección transversal y escenario de prueba documental; ciclo de estados e historial tras derivar pendientes. Sin implementación ni nuevas pruebas funcionales.

**Iteración 6:** C21–C23 confirmados para solicitudes del pastor: texto visible al pastor, destinatarios habilitados y producción del encuentro; recepción/respuesta del equipo por responsables y operadores designados; solicitudes con respuestas/estado, no chat general. Ficha inicial y escenarios de prueba actualizados, sin implementarlos; estados/transiciones y facultades de gestión de producción pendientes. Solo documentación.

**Iteración 5:** C18–C20 confirmados: producción temporal en evento completo o selección de reuniones/jornadas; cierre explícito del evento; suspensión de conducción delegada al vencer/revocar su productor temporal, ratificable por otro productor vigente. Añadidos escenarios de prueba documental, sin ejecutarlos; vigente/pendiente separado en propuesta y DECISIONS. Solo documentación local.

**Iteración 4:** C15–C17 confirmados: solo productores inician; un evento puede agrupar varias reuniones/jornadas; productores con permiso de publicación publican y el editor prepara el borrador. Propuesta/DECISIONS actualizados; eventos agrupados y separación de publicación requieren implementación futura, no están entregados por este registro. Alcance/cierre del evento y vigencias derivadas siguen abiertos.

**Iteración 3:** C12–C14 confirmados: cualquier productor vigente del encuentro retira conducción; producción temporal con período máximo y fin anticipado por cierre/revocación; el conductor termina su tramo y producción inicia la siguiente actividad. Inicio y concesiones derivadas/eventos multirreunión siguen abiertos. Actualizados DECISIONS y propuesta; solo documentación.

**Iteración 2:** tres respuestas adicionales confirman C09–C11: conducción delegada avanza/finaliza actividades, nunca cierra la reunión; mensajes solo a destinatarios habilitados; alcance por actividades/tramo o toda la reunión. Inicio, frontera de tramo, revocación y vigencia siguen pendientes. Requisitos actualizados en DECISIONS/propuesta, sin implementación.

[Primera propuesta para iterar](MODULOS-ROLES-Y-PERMISOS-2026-10-26.md): investigación de roles de eventos y permisos en fuentes primarias; módulos conectados, perfiles/funciones, visibilidad, brechas frente al código actual y escenarios de prueba futuros. Seis respuestas del propietario precisan Pastor, Escenario, productores múltiples, habilitación de conducción, productores temporales por encuentro y facultad de designación; requisitos confirmados en DECISIONS, pendientes finos separados. Solo documentación local: sin nuevos permisos, código, SQL, cuentas, commits/despliegues ni QA runtime. La investigación no es una auditoría visual ni certificación de paridad remota.

## Mapa visual de funciones actuales — 26/10/2026, documentación local

[Lámina de ocho paneles](design/mapa-crono-us-2026-10-26/README.md) con mapa, consulta del equipo, operación, permisos, gestión, arquitectura, flujo y hoy/futuro. Generada con herramienta de imágenes a partir del estilo/composición del adjunto musical; texto y prompt editables conservados. Revisión visual del resultado: no presenta metrónomo, cifrado sincronizado ni control de monitores como funciones de Crono. Es un esquema, no captura de UI ni implementación. Solo PNG/documentación local; sin cambios funcionales, SQL, permisos, datos, despliegues o nueva QA runtime; no se presume subida al PR #6.

## Próxima fase y publicación documental — 26/10/2026

[Análisis para decidir la próxima fase](PROXIMA-FASE-ANALISIS-2026-10-26.md): separa aceptación/confiabilidad, funciones pendientes del Roadmap v2 y sugerencias nuevas (preparación por equipo, cambios entre publicaciones y seguimiento de pendientes con privacidad). Conserva la presentación existente y enlaza ambos documentos. El propietario autorizó commit y publicación en GitHub de esta documentación; no implementación, cambios de base ni promoción a Production. Validación documental de enlaces y diff; sin nueva QA funcional. La evidencia de publicación se confirma en la entrega con enlace al commit/PR, no se presupone por crear los archivos.

## Presentación para técnica y producción — documentación, 26/10/2026

[Hoja de presentación de Crono US](PRESENTACION-TECNICA-Y-PRODUCCION-2026-10-26.md): propuesta de valor, funciones verificadas en fuente, ventajas por equipo, ejemplo ficticio y límites comerciales. Distingue capacidades actuales de vistas/cues futuros y estado local de evidencia histórica de Production. Revisión transversal de código/documentación, no auditoría línea por línea ni nueva QA runtime. Solo documentación; sin cambios de aplicación, SQL, datos, permisos, cuentas o despliegues.

## Mensajes de error y campos obligatorios — 26/10/2026, fusionado en `main`

Rama `fix/error-feedback`, fusionada en `main` el 26/10/2026 junto con `test/load-concurrency` y `docs/tidy-readme-status`. Sale de la revisión de modales y mensajes de error:

- **Puestos:** con datos inválidos las acciones lanzaban el error y en producción el mensaje no llegaba al navegador, así que se veía «No pudimos cargar esta página». Ahora vuelven a la página con un código que ella explica (`justificacion`, `confirmar`, `datos`). Commit `3a4efa9`.
- **404:** la página general decía «No encontramos esta reunión» para cualquier dirección. Ahora es genérica («No encontramos esta página»); la agenda pública, el cronograma y el modo en vivo conservan su página de reunión. Commit `3a4efa9`.
- **Campos obligatorios:** asterisco rojo en la etiqueta de cada campo obligatorio (oculto para lectores de pantalla) y la leyenda «Los campos marcados con * son obligatorios.» arriba de cada formulario; los opcionales mantienen «(opcional)». 21 formularios. Commit `5a42659`. Decisión registrada en [DECISIONS](DECISIONS.md).

Verificación: unit+SQL 569, lint (1 warning preexistente), tipos y E2E base 89 OK / 15 omitidas, con build nuevo. **Sin verificar en E2E las pantallas detrás del login** (Puestos, Personas, Contenidos): la suite autenticada no se corrió.

Verificación del `main` fusionado: unit+SQL 599, lint (1 warning preexistente), tipos, build y E2E base 92 OK / 18 omitidas. Revisión nativa de 4 lentes aprobada sin bloqueos; avisos no bloqueantes a retomar: `editorAccess` devuelve al navegador cualquier `Error.message` de `editorContext` sin registrarlo en el servidor (R1-001/R4-001), y el chequeo de asteriscos en E2E cubre solo las pantallas de acceso (R3-003). Pendientes de la revisión de modales, sin hacer: variante destructiva de botón, «Volver» en «Cancelar reunión» y el texto de la página de error general.

## Carga y concurrencia — prueba local, 26/10/2026

[Resultados](CARGA-Y-CONCURRENCIA-2026-10-26.md). Arnés en [`scripts/load/`](../scripts/load/README.md). Se corrió solo contra `next start` y Supabase local, con datos ficticios.

- **Carga:** con 10 a 50 usuarios simultáneos hubo 0 errores y p95 de ~100 ms. Con 100: p95 211 ms y 1 HTTP 500 en 2490 pedidos (reset de conexión Kong→PostgREST que `/inicio` no tolera). Realtime entregó 100 % de los avances, p95 ~0,5 s.
- **Escrituras concurrentes:** siempre gana una sola, 0 deadlocks y las lecturas nunca se bloquean. Más de 8 s de lock termina en `statement_timeout`.
- **Editor (P1, corregido):** quien perdía un guardado veía `Minified React error #441`. Ahora `saveMeeting` devuelve el error en lugar de lanzarlo y aparece «Otra persona modificó la reunión…». Verificado en un build de producción con Chrome y unit+SQL 586/586.
- **Pendiente:** iniciar el vivo invalida los editores abiertos.
- **Logins:** 100 ingresos simultáneos agotaron las conexiones locales (43 fallaron con HTTP 500). Falta verificar en la nube.

Los hallazgos P2–P3 esperan decisión. Fusionado en `main` el 26/10/2026.

## Auditoría SECURITY DEFINER/RLS — 26/10/2026, migración aplicada al Supabase compartido

Auditoría read-only del Supabase compartido (advisors + SQL): sin hallazgos críticos. RLS activo en las 40 tablas de `public` sin acceso `anon`; las 114 funciones `SECURITY DEFINER` fijan `search_path` vacío; las 65 ejecutables por `authenticated` tienen guarda y se revisó a mano la lógica de las 5 RPC de membresía. Hallazgo menor: `private.require_resource_file` y `private.queue_resource_file_cleanup` conservaban el `EXECUTE` de `PUBLIC` (inalcanzable hoy: `private` no está expuesto por la API, según `config.toml`, y `anon` no tiene `USAGE`). Migración `20261027090000_private_definer_revoke_public` y test de contrato nuevo. **Aplicada al Supabase compartido el 26/10/2026** por SQL en una transacción, registrada con la misma versión en `supabase_migrations.schema_migrations` (el CLI devolvió 403 con la sesión actual). Verificado después: 0 funciones `SECURITY DEFINER` de `private` ejecutables por PUBLIC, las dos funciones quedan solo con `postgres=X`, el trigger sigue activo y los advisors de seguridad no cambiaron (13 INFO, 1 WARN anon intencional, 65 WARN authenticated con guarda, contraseñas filtradas). Verificación: unit+SQL 584/76, eslint y tsc. Pendientes sin cambio: `public_agenda` no filtra por organización (relevante solo con varias organizaciones) y la protección de contraseñas filtradas sigue apagada (decisión del propietario/plan).

## Release a Production — 23/10/2026 (2), tope de invitados y Puntualidad

[PR #4](https://github.com/damianjure/cronounidos/pull/4) fusionado en `main` como **`b9d4430`**; Vercel marcó el despliegue como exitoso y `/crono/ingresar` responde 200. Sale de la revisión de código de los commits de tiempo libre e invitados:

- El editor respeta el tope de 20 invitados por actividad y omite nombres repetidos, en vez de fallar al guardar.
- Puntualidad lista el tiempo libre como «Libre»; los bloques suman el total planificado. El tiempo libre no cuenta en «actividades cumplidas» ni «a tiempo».
- Migración `20261026090000_timing_report_free` aplicada al Supabase compartido el 23/10/2026: el `md5` del cuerpo de `timing_report` coincide con el archivo probado y quedó registrada. Solo cambia la definición de la función.

Verificación: `tsc`, `eslint`, unit+SQL 583 tests (76 archivos) y los 6 checks de CI. `authenticated-local` falló una vez (`feedback.spec.ts`, espera de «Responder feedback») y pasó al relanzar el job; el mismo commit había pasado en la corrida de push. Causa no investigada: puede repetirse.

Pendiente: probar a mano en Production el reporte de Puntualidad con una reunión cerrada que tenga tiempo libre, y el aviso del tope de invitados. Repositorio (23/10/2026): pasó a **privado** por decisión del propietario y se borraron las ramas `codex/*` ya fusionadas y `fix/guest-cap`; ahora GitHub borra la rama de cada PR al fusionar. **`main` queda sin protección de rama**: se aplicó (PR obligatorio, check `foundation`, sin force-push) mientras era público, pero en privado GitHub devuelve 403 y pide el plan Pro. Se retoma si se pasa a GitHub Pro. Licencia: sin definir. La nota anterior de que el repositorio era público (entrada de modo en vivo v2) ya no vale.

## Release a Production — 23/10/2026 (1), unidos.digital/crono

[PR #3](https://github.com/damianjure/cronounidos/pull/3) fusionado en `main` como **`02b6fcf`**: tiempo libre, invitados de una sola vez, Roadmap v2, investigación de producto y línea base de latencia. Vercel desplegó ese commit a Production (`READY`); `/crono/ingresar` responde 200.

Verificación previa a la fusión: lint (1 warning preexistente), tipos, unit+SQL **581/76**, build, E2E autenticada local **59** OK / 1 omitida y los 6 checks de CI en verde. Las migraciones `20261024090000_free_time` y `20261025090000_one_time_guests` ya estaban aplicadas en el Supabase compartido.

Pendiente: comprobar a mano en Production el botón «Tiempo libre» y el campo «Persona o invitado» del editor. La revisión nativa cubrió solo el arnés de latencia, no los commits de tiempo libre e invitados. Línea base de latencia local en [LATENCIA-EN-VIVO-BASELINE.md](LATENCIA-EN-VIVO-BASELINE.md): mediana 1,9 s y p95 3,0 s botón → pantalla, sin cambios de código.

## Consolidado para decidir — documentación, 23/10/2026

[Documento de cambios, capacidades existentes y soluciones propuestas](investigacion/crono-us/17-consolidado-para-decidir-crono-us-2026-10-23.md): reúne investigación competitiva, mapa AS-IS, seis propuestas L1/L2/L3, flujo y checklist. Incluye 20 capacidades existentes con evidencia local/histórica diferenciada, 26 paquetes de solución y correspondencia con las 68 operaciones; bloques para decidir, criterios futuros de aceptación y roadmap v2 separado. Dos hallazgos de fuente **sin reproducción runtime ni reparación**: marcado de avisos que ignora errores (`avisos/actions.ts`) y salida que no distingue fallo de limpieza de finalización (`salida/page.tsx`). No equivalen a fallos de confirmación/Auth ni filtración demostrados. Reutilizar idempotencia del vivo y aprovisionamiento seguro existentes. Propuestas no aprobadas para implementación; investigación y paridad remota conservan sus límites. Solo Markdown, índice y STATUS; sin cambios funcionales, SQL, datos, configuración, cuentas, tests de aplicación o despliegues.

## Cuatro estados del flujo propuesto — gaps documentales, 23/10/2026

[Checklist H/Loading/Empty/Error](investigacion/crono-us/16-estados-documentados-crono-us-2026-10-23.md): 68 operaciones críticas con referencias a pasos 3–140 y decisiones D01–D113; alcance y ambigüedades clasificados aparte. Distingue definido/parcial/no especificado/no aplica; no exige vacíos a toda escritura ni Loading interactivo a jobs. **Revisión documental del proyecto + navegación propuesta, no bugs ni ausencia de código demostrados.** Contraste puntual confirma patrones existentes de pendientes, progreso, vacíos y errores, sin QA completa, tests ni navegador. Gaps detectados sin resolverlos. Etapa 15 avanzada como auditoría, no diseño completo ni cierre de etapa 16. Solo Markdown/checklist/índice/STATUS; sin código, SQL, datos, configuración remota, despliegues ni PDF.

## User flow con navegación propuesta — documentación, 23/10/2026

Conservada la [respuesta anterior de sugerencias L1/L2/L3](investigacion/crono-us/07-propuesta-navegacion-crono-us-2026-10-23.md), a pedido del propietario. Creado [user flow numerado](investigacion/crono-us/08-user-flow-crono-us-2026-10-23.md) separando acciones de usuario, respuestas del sistema y ramas condicionales, usando esa agrupación propuesta sobre las operaciones existentes. Incluye acceso/público, directorio/cuentas, bibliotecas, reuniones/plantillas, asignaciones/confirmaciones/intercambios, operación/cierre, feedback/reportes, preferencias y salida; ambigüedades al final. No es implementación del menú ni cierre de las etapas de investigación intermedias; recursos por reunión y mezcla publicado/borrador requieren contrato preciso. Google se documenta solo como alternativa condicional previamente autorizada, no se habilita; cues/dependencias/vistas futuras quedan fuera. Solo cuatro Markdown (propuesta, flujo, índice y STATUS); sin código, datos, SQL, cuentas, despliegues ni PDF.

## Arquitectura actual L1/L2/L3 — mapa de código local, 23/10/2026

[Mapa AS-IS y comparación con C1/C2/C3](investigacion/crono-us/06-arquitectura-actual-crono-us-2026-10-23.md): siete entradas del lateral desktop frente a Inicio/Cronograma/Calendario/Más en móvil; destinos secundarios, niveles de reunión/actividad y personas/equipos, público y autorización separados. Evidencia en shell, Más, rutas y componentes actuales; no convierte el roadmap v2 en implementado ni propone otro menú. **Etapa 7 documentada en código local, sin validación visual ni paridad remota**; Git no disponible por falta de herramientas Xcode, sin instalaciones. Comparación basada en el informe competitivo previo, con sus límites intactos; sin nueva navegación externa. Solo Markdown/índice/STATUS; sin cambios funcionales, SQL, datos, permisos, despliegues, tests de app ni PDF reexportado.

## Navegación competitiva — investigación documental, 23/10/2026

Por pedido explícito, [análisis de C1 Planning Center Services, C2 Tecnoiglesia One y C3 provisional Planning by WorshipTools](investigacion/crono-us/05-navegacion-competitiva-crono-us-2026-10-23.md): webs/ayuda oficiales, seis fichas de tiendas y lectura cualitativa de reseñas e hilos públicos. Jerarquías L1/L2/L3 y niveles extra, inferencias de negocio/usuarios, patrones y huecos condicionados; **sin propuestas de mejora**. C3 interpreta el nombre aportado «Tech Worship Tools», no una identidad exacta confirmada. Se reutiliza la referencia histórica de Tecnoiglesia; su menú global vigente sigue sin comprobarse. El navegador integrado falló al iniciar (OpenSSL); el propietario eligió fuentes web accesibles y no Playwright: **capturas de tiendas localizadas, no inspeccionadas visualmente**. Planning Center ya tiene LIVE e informes de tiempos; no son huecos generales. Identificación/fuentes de etapa 3 y análisis documental parcial de etapa 6 avanzados; sin muestra exhaustiva, cierre de etapas intermedias ni PDF de esta entrega. El checkpoint y PDFs de etapa 2 que siguen debajo se conservan como históricos. Solo documentación, sin cambios funcionales, cuentas, SQL, datos, permisos, despliegues, Actors o gasto contratado.

## Revisión de producto e IA — etapa 2 preparada, 23/10/2026

A pedido del propietario, guía aplicada a Crono US: **etapa 1 (contexto/alcance) elaborada; etapa 2 (procedimientos/herramientas) preparada documentalmente**. [Índice vigente](investigacion/crono-us/00-indice-crono-us-2026-10-23.md) · [Guía](investigacion/crono-us/guia-revision-crono-us-2026-10-23.md) · [Contexto](investigacion/crono-us/01-contexto-y-alcance-crono-us-2026-10-23.md) · [Procedimientos](investigacion/crono-us/02-procedimientos-y-herramientas-crono-us-2026-10-23.md). Dos métodos separados (competencia/reseñas y mercado/negocio), plantillas y gates de costo/cuentas/conservación. Búsqueda y lectura de dos fuentes metodológicas públicas comprobadas; Refero y Apify solo inventariados en catálogo, sin validar sesión o saldo. **Extracción sin habilitar**: presupuesto, muestra y conservación pendientes; etapas 3–18 sin ejecutar. Siguiente: candidatos y fuentes públicas. Contexto pendiente de revisión humana. Markdown/PDF locales con control documental separado; índice inicial conservado en historial. **Sin cambios de aplicación, SQL, datos, permisos, cuentas o despliegues; sin Actors, scraping, gasto contratado, tests de app ni verificación remota.** No declara implementadas propuestas v2 ni reabre hallazgos reparados.

## Roadmap v2 — dirección aprobada, documentación 23/10/2026

El propietario aprobó las prioridades de evolución: vistas por tarea sobre un único cronograma, «Mío / Mi equipo / Necesita a mi equipo», carga simplificada de tipos/series y final calculado claro, cues medidos y múltiples funciones sin roles exclusivos. Se conservaron las respuestas larga y corta en [Análisis y resumen](EVOLUCION-CRONO-ANALISIS-2026-10-23.md) y se creó [Roadmap v2](ROADMAP-V2.md) con unidades, contratos pendientes y aceptación. **Solo documentación: implementación no iniciada; sin cambios de aplicación, SQL, datos, permisos o despliegues.** Teleprompter/ajustes automáticos, setlist en vivo, capacitación y especializaciones siguen diferidos. El roadmap histórico se conserva; las notas existentes quedan vinculadas, no marcadas como implementadas.

## Invitados de una sola vez — 22/10/2026, solo local

Pedido del propietario: rama `codex/one-time-guests` (sobre `codex/free-time`), [logbook](../odd/tasks/one-time-guests.md). Un único campo «Persona o invitado» sugiere personas del directorio mientras escribís y ofrece «Agregar como invitado» (nombre y rol solo en esa actividad, sin persona, confirmación, avisos ni cobertura) y, con permiso de alta de personas (`assign`), «Crear persona» (alta rápida en el directorio). Un invitado puede «Pasar a persona». Se ve como «Invitado» en la agenda interna, la impresión y el modo en vivo; no en la agenda pública. Al duplicar, los invitados se copian solo si se copian los responsables. Commits `f1be2ad` (SQL), `0cad87c` (editor), `0a18803` (agenda y en vivo) y T4.

Verificación: unit+SQL **581/76**, lint, tipos, build y E2E base **90**. **Estado remoto reconciliado el 22/10/2026:** la migración `20261025090000_one_time_guests` figura aplicada en el Supabase compartido y existe `public.block_guests`. Desplegada a Production el 23/10/2026 con `02b6fcf` (PR #3); la UI no se comprobó visualmente en Production por estar detrás del login. E2E autenticada local 59 OK / 1 omitida, tras aplicar ambas migraciones al stack local.

## Tiempo libre entre actividades — 22/10/2026, solo local

Pedido del propietario (opción A de los wireframes): rama `codex/free-time`, [logbook](../odd/tasks/free-time.md). Bloque `kind = free` que suma su duración como cualquier actividad: botón «Tiempo libre» en el editor (fila gris punteada «LIBRE», panel con nombre opcional, duración y «Mostrar en la agenda pública como «Libre»»), agendas interna/pública e impresión en gris con «Libre», y en vivo una tarjeta gris con cuenta regresiva, «se retoma a las HH:MM» y «Empezar <siguiente>», nunca en rojo. Puntualidad no lo cuenta. Commits `88b8c71` (SQL), `1e660dc` (editor) y T3.

Verificación: unit+SQL **573/75**, lint (1 warning preexistente), tipos, build y E2E base **88**/16 no aplicables. **Estado remoto reconciliado el 22/10/2026:** la migración `20261024090000_free_time` figura aplicada en el Supabase compartido y `meeting_blocks.kind` admite `free`. Desplegada a Production el 23/10/2026 con `02b6fcf` (PR #3); la UI no se comprobó visualmente en Production por estar detrás del login. E2E autenticada local 59 OK / 1 omitida, tras aplicar ambas migraciones al stack local. `public_agenda` suma la columna `is_free`: compatible con la Production actual.

## Release a Production — 22/10/2026, unidos.digital/crono

Autorizado por el propietario («Llevá todo esto a unidos.digital/crono»). [PR #2](https://github.com/damianjure/cronounidos/pull/2) fusionado en `main` como **`243087c`**: Olas 1–3, «Tus asignaciones» propias, modo en vivo v2, Puntualidad y Next.js 16.4.2. CI de la misma fuente en verde ([39857450356](https://github.com/damianjure/cronounidos/actions/runs/39857450356)). Despliegue automático de `main` **Ready** `dpl_BfZP6uPsaKUaNkmS9BiG5pnfMZ6N`, apuntado por `unidos.digital`. Smoke sin sesión: `/crono/`, manifiesto e ingreso 200; Avisos, Disponibilidad y Reportes redirigen al ingreso (existen); calendario 401; ruta inexistente 404. Migraciones ya estaban aplicadas en la base compartida (17), sin cambios en este paso. **Rollback:** promover `dpl_CcLfapyb9bpE5e9nZYnmmGRLFH5a` (Production anterior, 19/10); el esquema es aditivo y compatible. Pruebas con sesión en celular y escritorio: a cargo del propietario.

Cargado a pedido del propietario: «ENP 2026 · Viernes 6 de noviembre» (13 actividades, 08:50–19:00) y «ENP 2026 · Sábado 7 de noviembre» (11, 09:00–19:00), **en borrador**, desde el PDF del programa. Dos huecos del programa se absorbieron en la actividad anterior (anotado en sus notas) porque el cronograma aún no admite huecos.

**Prueba `NP2026.2` — 23/10/2026:** se crearon dos copias **en borrador** de ese programa para probar invitados de una sola vez y tiempo libre: «NP2026.2 · Viernes 6 de noviembre» (14 bloques, 08:50–19:00) y «NP2026.2 · Sábado 7 de noviembre» (12 bloques, 09:00–19:00). Se cargaron respectivamente 19 y 13 invitados tomados del programa; no se crearon personas de directorio, asignaciones, confirmaciones ni avisos. Los huecos que antes se absorbían ahora son bloques públicos `Libre`: viernes 12:10–12:15 y sábado 14:50–15:00. Verificados en la base compartida: ambas siguen en borrador, con 610 y 600 minutos totales; sin publicación ni envíos.

## Modo en vivo v2 y puntualidad — 22/10/2026, Supabase compartido + Preview

Rama `codex/live-mode-v2` ([guía y permisos](MODO-EN-VIVO-V2.md), [logbook](../odd/tasks/live-mode-v2.md), wireframes aprobados en el canvas «Modo en vivo — antes y después»):

- **Ahora/Sigue:** actividad en curso en azul y la siguiente en lila, siempre con etiqueta escrita; «Prepararse» en los últimos 2 minutos; estado «pasado de tiempo» en rojo y «demorado N min» en lo que sigue; barra fija con «Finalizar y avanzar» y «⋯»; finalizadas plegadas — `2969ad0`.
- **Sigue con contenido:** hasta 3 personas por nombre (regla `read_people`), si son más un resumen por equipos; «Indicación para en vivo» (campo nuevo del editor, máx. 140, solo operación/planificación); archivos con permiso `read_content`; antes de iniciar, aviso de no disponibles/sin responder — `a7176b5`, `bf69222`.
- **Mensajes en vivo:** desde la consola a la vista escenario (uno a la vez), a todos los equipos o a uno; llegan como aviso y cartel sobre cualquier pantalla a las personas asignadas con la app abierta; solo quien opera en vivo — `6bc2059`.
- **Puntualidad:** en Reportes, por reunión cerrada, inicio y duración previstos contra reales con diferencias en minutos — `7939400`.

Verificación: unit+SQL **561/74**, integración en verde, lint (1 warning preexistente) y tipos; E2E autenticada **59**/1 omitido, base **87**/15 no aplicables, `/crono` **8/8**. Verificador independiente: 1 bloqueante (archivos visibles con solo `read_agenda`) corregido y confirmado en recheck; advertencias A1/A2 aplicadas. Docker local (Colima) subido a 8 GiB/4 CPU porque las corridas fallaban por memoria.

**Activación autorizada por el propietario:** 4 migraciones `20261023090000`…`20261023110000` aplicadas al Supabase compartido `ivmhgizuofxdvvvzdxnl` con verificación md5 del archivo y huellas de funciones (iguales a una base nueva desde los archivos); 0 mensajes y 0 avisos creados; `live_messages` con RLS; `assignment_notifications` agregada a Realtime; `anon` no ejecuta ninguna función nueva. Ramas `codex/ui-audit-second-pass` y `codex/live-mode-v2` pusheadas. Preview **Ready** `dpl_G7884SesifntZBBystjy4CDCFi5B` (target preview, ya con Next.js 16.4.2) con alias de rama `crono-unidos-git-codex-live-mode-v2-…`. Smoke remoto sin sesión: públicas 200, internas redirigen al ingreso, calendario 401. **Pruebas en celular y escritorio con sesión: a cargo del propietario.**

Convivencia con Production (misma base): la UI de Production no muestra los campos nuevos; `write_editor_revision` acepta snapshots sin `liveNote`. Production sin cambios.

**Dependencias (22/10/2026, `15f2ffc`):** Next.js 16.4.0 → **16.4.2** y `eslint-config-next` 16.4.2 por una vulnerabilidad crítica publicada ese día (ejecución remota en optimización de imágenes SVG, DoS en server actions); además React/react-dom 19.3.1 y parches de `@supabase/supabase-js`, `lucide-react`, Vitest, Playwright, PGlite y axe. `npm audit --omit=dev`: **0**. Queda `braces` solo en herramientas de lint (no llega a la app; sin corrección sin cambios mayores). Pendientes aparte: TypeScript 7, ESLint 10 y temporal-polyfill 1.0. **Production ya corre Next.js 16.4.2 desde el release `243087c` (22/10/2026).**

**CI:** `foundation` fallaba en E2E base porque la CI arma la app sin Supabase y el cartel de mensajes en vivo lanzaba un error al no tener cliente; reproducido con el mismo build y corregido en `7878a1d` (base 87/87 con build sin configuración). `authenticated-local` falló tres veces al iniciar Supabase dentro de GitHub (paso previo a los tests; la corrida de `7939400` con las mismas migraciones lo pasó).

**Repositorio:** `damianjure/cronounidos` es **público**. Revisado el diff de esta tanda: sin claves ni datos reales; las claves se leen de variables de entorno.

## Olas 2 y 3 — 22/10/2026, Supabase compartido + Preview

**Ola 2 completa** (avisos de asignación, campana y buzón, disponibilidad con motivo obligatorio, recordatorio diario y avisos a planificación) y **Ola 3 completa** (tokens y tipografía Nunito Sans autoalojada, calendario con leyenda visible, `Field`, imprimir/PDF, `.ics` con mis asignaciones, canciones con tonalidad/BPM/letra/última vez, reuniones en serie, intercambio de turnos, reportes de administración y primeros pasos). Logbooks: [Ola 2](../odd/tasks/ola-2-avisos-disponibilidad.md) · [Ola 3](../odd/tasks/ola-3.md).

Verificación local: unit+SQL **526/70**, integración **175**, lint (1 warning preexistente) y tipos; E2E base **87**/15 no aplicables, autenticada **59**/1 omitido, `/crono` **8/8**. Verificación independiente: bloqueantes B1/B2 y advertencia A4 corregidos (`73c912e`) y recheck FIXED.

**Activación autorizada (S6 de Ola 3):** las **13 migraciones** `20261022090000`…`20261022190000` aplicadas al Supabase compartido `ivmhgizuofxdvvvzdxnl` en 11 transacciones. Cada archivo se ejecutó con verificación md5 del cuerpo exacto y de la huella de cada función contra la base local probada; cualquier diferencia revertía la transacción. Avisos + línea base en una sola transacción: **0 avisos creados** al activar. Job `crono-unidos-assignment-reminders` (`0 12 * * *`) presente; RLS activo en las 5 tablas nuevas; advisors sin hallazgos nuevos de exposición (`anon` solo conserva `public_agenda`). Preview **Ready** `dpl_53BBozrxZ9Bh2n2dyACUQkZihHe7` (target preview, `gru1`) desplegada por CLI desde `5bbedb2` sin push; alias estable de rama actualizado. La protección SSO de Vercel impidió el smoke anónimo (302 a `vercel.com/sso-api`): **QA remota con sesión pendiente**.

Riesgos de convivencia con Production (misma base): la UI de Production no muestra avisos, disponibilidad ni intercambios; si alguien marca días no disponibles, Production recibe el error «Person unavailable» sin diálogo de motivo. Production sin cambios; nada pusheado (52 commits locales en `codex/ui-audit-second-pass`).

## Ola 2 · T1 avisos de asignación — 22/10/2026, solo local

Modelo acordado con el propietario (canal solo en la app, motivo obligatorio al asignar a alguien no disponible, disponibilidad cargada por la persona y sus responsables, recordatorio/aviso a planificación/cambio de horario): [logbook](../odd/tasks/ola-2-avisos-disponibilidad.md). T1 implementado: tabla `assignment_notifications` con RLS de filas propias (solo `read_at` editable), estado privado y conciliación al commit al publicar, reemplazar, cambiar horario o cancelar; feedback intacto. **Migración `20261022090000` aplicada solo al Supabase local.** Pruebas: SQL/RLS 8/8 (RED previo 8/8), unit+SQL **432/48**, E2E autenticada **51**/1 omitido, `/crono` 8/8. **T2 (22/10):** campana con contador, buzón `/avisos` y Confirmar / No puedo desde el aviso; unit+SQL **445/50**, E2E base 85, autenticada **53**/1 omitido, `/crono` 8/8. Sin activación en el Supabase compartido, que requiere autorización explícita.

## Ola 1 UX — 22/10/2026, cierre local

Cinco mejoras del plan aprobado, una por commit y con tests ([logbook](../odd/tasks/ola-1-ux.md)):

- Horas en 24 h y fechas localizadas en toda la app, incluida la agenda pública (antes «10:05 a. m.») — `96e6e67`.
- Modo vivo: vista escenario Ahora/Sigue a pantalla completa, Wake Lock mientras corre la reunión y desvíos «+3 min» — `11cc2ba`.
- Diálogo de confirmación accesible con botones de acción (publicar, aplicar tipo, cancelar reunión), foco de retorno al botón que lo abrió; las 3 guardas sincrónicas de navegación conservan el diálogo nativo — `f71aba0`.
- Editor: un único aviso de guardado «Guardando…» → resultado, errores en línea, y deshacer al mover o quitar actividades — `8bbf01c`.
- Inicio: «Tus asignaciones» con Responder; «Cerrar sesión» y correo pasan a «Tu cuenta» al final, y también a Más — `ab49ad2`.

Verificación final: **424 tests/47 suites** + lint/tipos/build; **E2E base 85** (15 no aplicables), **autenticada 51**/1 omitido, **`/crono` 8/8**, sin retries. Fallos intermedios corregidos en el código (foco del diálogo, avisos de guardado obsoletos) o en la sincronización del harness (hoja reabierta tras guardar; esperar el server action real), nunca relajando aserciones. Sin migraciones, push, Preview ni Production. Pendiente: QA física de Wake Lock y vista escenario.

## Editor mobile compacto — 21/10/2026, cierre local

Implementado el wireframe «después» del editor mobile: cabecera compacta (título, fecha·horario·duración en una línea, chip de estado de edición y estado de publicación), **actividades en la primera pantalla** (4 de 4 en el demo a 390×844, antes 0), duración editable inline en la misma fila, aviso demo y «Datos de la reunión» debajo de la lista, y barra fija Más/Guardar/Publicar sobre la navegación inferior. Desktop sin cambios. Las flechas accesibles que aparecen al enfocar ahora se superponen en la fila: antes empujaban el layout y, al perder el foco, un toque posterior caía sobre otro control. Contratos de persistencia, rollback, confirmación de publicación, handle exclusivo y teclado conservados.

Verificación: `npm run check` **415 tests/47 suites**, lint (1 warning preexistente ajeno) /tipos/build; **E2E base 78 aprobadas**, 14 no aplicables por proyecto, sin retries, incluidas 4 nuevas (`editor-mobile.spec.ts`: primera pantalla, barra fija, orden DOM, Axe claro/oscuro, desktop intacto). Primera corrida detectó la regresión de desplazamiento de las flechas en 2 casos existentes; corregida en CSS, no en los tests. Luego, con Supabase local: **autenticada 47 aprobadas /1 no aplicable** y **`/crono` 8/8**, sin retries (antes bloqueadas por la CLI de Homebrew 2.101.0 con firma inválida, reinstalada a 2.121.0). Commit local `9947d21`; sin push, Preview ni Production. Ver [MOBILE-UX](MOBILE-UX.md#6-editor-mobile-compacto--21102026).

## Alta unificada y UX — Preview verificada, 21/10/2026

**T1–T8 cerrados en esta tanda**: alta completa de personas/contactos/equipos/funciones/perfil solicitado, invitación explícita recuperable, controles de accesos, calendario/acciones/fechas y consultas por equipo sin redundancias. Complementos: Inicio operativo, canciones paginadas y borrador de feedback recuperable. [Contrato, límites y rollback](CIERRE-UX-2026-10-21.md).

Verificación final: **409 tests/47 suites + lint/tipos/build; 129 E2E aplicables** (47 autenticadas +74 base +8 prefijo), 11 combinaciones no aplicables, sin retries en la pasada final. Los dos fallos intermedios de feedback eran aserciones del texto anterior; corregidas y repetida la suite completa. Review de aplicación/SQL/harness cerrado; prueba PostgreSQL de concurrencia aprobada.

Fuente **`8b348af`**, Vercel **Ready** `dpl_5usr8Chgj8fSV2b86Z44gjADgXCA`, target **Preview**, funciones `gru1`. [Abrir Preview estable](https://crono-unidos-git-codex-ui-audi-78324b-damianjure-5692s-projects.vercel.app/inicio). Alias actualizado explícitamente. Brave autenticado verificó Inicio con próximos encuentros, ficha completa de persona, biblioteca paginada y administración; sin guardar datos ni enviar invitaciones remotas. [Captura](../qa/unified-2026-10-21/preview-persona.png).

Seis migraciones aplicadas al Supabase compartido `ivmhgizuofxdvvvzdxnl` con autorización explícita, sin semillas/roles/Vault. RLS activo y anon sin SELECT en las cuatro tablas privadas del directorio verificadas; seis RPC nuevas públicas invoker y sin EXECUTE anon. Smoke por CLI autorizado detrás de protección: manifest **200**, worker POST sin credencial de aplicación **401**. Login Production **200**, alias de aplicación anterior conservado, sin promoción ni activación de Google allí.

Pendientes externos: aceptación PWA Android/iPhone y Wi-Fi con líderes, Google Production y protección de contraseñas filtradas/configuración de plan; no se declara cerrada esa aceptación humana por pasar E2E. `.clauderules` ajeno quedó intacto/excluido. Commits del código y documentación guardados localmente; despliegue CLI, sin push nuevo a GitHub en esta tanda.

## Cierre de pendientes solicitado — 21/10/2026, en curso

Propietario solicita terminar T3–T8 y resto de pendientes implementables. Alta unificada e invitaciones recuperables en desarrollo local; contrato SQL y formularios conectándose, sin declarar entrega hasta completar regresiones. Sin cambios remotos/Production. Validación física PWA/piloto permanece humana.

## Cierre local de T1/T2 y regresión — 21/10/2026

**385 tests/41 suites + lint/tipos/build; 127 E2E aplicables** (45 auth, 74 base, 8 `/crono`), 11 no aplicables, sin retries. Caso Editor fortalecido: aprobación desde UI e ingreso/denegaciones desktop/móvil, repetido **2/2**; Axe y capturas ficticias revisadas. T2: carreras PostgreSQL local insertar→mover/mover→insertar **PASS**, además de SQL/RLS PGlite. Runner nuevo endurecido frente a overrides libpq y errores; review final sin hallazgos abiertos en esas unidades. [Detalle](FUNCIONES-EQUIPO-2026-10-21.md).

T1 Editor/contactos y T2 modelo de funciones están cerrados **localmente**, no el rediseño completo. **T3 alta unificada/transaccional, T4 invitaciones recuperables y T5–T8 de layout/calendario/fechas siguen pendientes.** No se enviaron invitaciones reales ni se migró Supabase compartido ni se hizo deploy/push. No activar allí sin revisar alcance compartido y orden de migraciones. PWA física/piloto reales siguen pendientes.

## Funciones habituales — T2 local, 21/10/2026

Modelo normalizado `team_member_roles` implementado con RLS por equipo, múltiples funciones y validación de organización/membresía/aplicabilidad. Migración `20261021165319` aplicada solo localmente. **Todavía no conectado al formulario**; no es una UI entregada. Cuatro casos SQL/RLS y review aprobados. `npm run check`: **373 tests/40 suites**, lint/tipos/build. [Contrato y límites](FUNCIONES-EQUIPO-2026-10-21.md). No se inventaron funciones desde reuniones ni se tocaron cuentas. Siguen T3 alta transaccional/unificada y T4 invitación recuperable, más layout/calendario posterior. Sin migraciones compartidas o deploy.

## Implementación aprobada — T1 local, 21/10/2026

Dirección de wireframes aprobada por el propietario. Primer contrato implementado: **Editor separado de contactos y CRUD nominal**, con compatibilidad de planificadores y responsables. Migraciones `20261021164628/30` aplicadas solo al stack local de Crono; nuevo preset y checks de servidor/UI conectados. [Contrato, rollout y rollback](EDITOR-CONTACTOS-2026-10-21.md). T1: `npm run check` **369 tests/39 suites**, lint/tipos/build; regresión Chrome **127 E2E aplicables** (45 auth +74 base +8 prefijo), 11 no aplicables, sin retries. Caso nuevo Editor fortalecido y repetido **2/2** con aprobación por UI, Axe y capturas ficticias. Revisión de código/seguridad aprobada. Sin migración compartida, push, Preview ni Production. **Alta unificada y recuperación de invitaciones todavía no implementadas.**

## Wireframes integrales antes/después — 21/10/2026

Entregada propuesta interactiva de **27 pantallas/tareas**, escritorio/móvil y estados con datos/vacío/error. «Ahora» es un esquema basado en código/evidencia, no captura exacta; «Propuesta» no implementada. Revisión integral de rutas, permisos y skills relevantes en [informe y matriz](UX-WIREFRAMES-INTEGRALES-2026-10-21.md). Prototipo: 162 combinaciones de layout +27 a 320px sin desbordamiento; detalles/retorno/perfil/instalación simulados comprobados y revisión independiente corregida. Sin modificar la app ni Supabase/Vercel. Los cuatro P1 anteriores siguen pendientes. Baseline de aplicación 364 tests/38 suites y 125 E2E previos **no repetidos en este turno**. Próximo: revisión del propietario antes de implementar. Skill webapp-testing opcional, no instalada.

## Pasada de skills y definición del alta unificada — 21/10/2026

Revisión enfocada Impeccable audit/shape, Dashboard UX/UI Reviewer, UI/UX Pro Max y contrato Supabase. Nueva corrida `npm run check` aprobada: **364 tests /38 suites, lint/tipos/build**. Preview recorrida en Brave desktop sin guardar ni invitar. Sin cambios de aplicación, migraciones o despliegues; los 125 E2E anteriores no se repitieron en esta pasada.

Propietario confirmó **Editor limitado a cronogramas/contenidos, sin cuentas/permisos/contactos**, y **varias funciones por persona en cada equipo**. El actual `plan` permite contactos: no renombrar Planificador como Editor. Alta unificada, Editor y funciones habituales **todavía no implementados**. Auditoría: cuatro P1 de flujo/contrato, cuatro P2 y un P3; ningún P0 verificado ni nueva exposición actual demostrada. [Informe](UX-SKILLS-REVIEW-2026-10-21.md), [brief propuesto](briefs/ALTA-UNIFICADA-2026-10-21.md) y `PRODUCT.md` con producto confirmado. Confirmar composición del brief y luego implementar por unidades con tests; Production intacta.

## Contactos desplegados en Preview — 20/10/2026

Autorización del propietario recibida. Fuente `0bcb024`, Vercel **Ready** `dpl_6RkSCAnEjvFijS5rDrC9nctU58gc`, [Preview estable](https://crono-unidos-git-codex-ui-audi-78324b-damianjure-5692s-projects.vercel.app/personas?view=personas). Migración `20261020195416_directory_contacts` aplicada al Supabase compartido `ivmhgizuofxdvvvzdxnl`: RLS activo, cuatro políticas, sin SELECT de anon y cero filas de contacto al verificar. No se modificaron personas ni cuentas ni se enviaron mensajes.

Brave autenticado confirmó directorio, campos Correo/Teléfono de contacto y Guardar contacto, sin alerta de carga. Evidencia `qa/contacts-2026-10-20/preview.png`. Esta comprobación remota fue de lectura/UI: no se guardaron contactos de prueba en la base compartida. Guardar/recargar/corregir/vaciar y permisos se verificaron localmente con **364 tests /38 suites y 125 E2E aplicables** (74 base +43 auth +8 prefijo), lint/tipos/build y review aprobados.

Alias Preview actualizado explícitamente; Google y APP_URL conservados en Preview, feedback email apagado. Sin push ni promoción de la aplicación a Production. Inspección actual de `unidos.digital`: Production **Ready** `dpl_CcLfapyb9bpE5e9nZYnmmGRLFH5a`, creado el 19/10; no fue desplegado en esta pasada. La base compartida sí recibió la ampliación aditiva autorizada. **Siguiente pendiente:** mejora completa de invitaciones/accesos; aceptación PWA física y piloto real continúan pendientes. Ver [contrato de contactos](CONTACTOS-DIRECTORIO.md).

## Contactos del directorio — 20/10/2026, verificación local

Política confirmada por el propietario: administración/planificación ven todos los contactos; responsables solo los de su equipo. Implementada tabla separada con RLS y correo/teléfono opcionales, formulario independiente y acción autorizada sin crear cuentas ni enviar correos. En este checkpoint inicial la migración se había aplicado solo localmente; la activación posterior está registrada arriba. `npm run check` verde: 364 pruebas/38 suites, lint/tipos/build. Revisión independiente sin hallazgos abiertos; E2E autenticado Chrome **43 aprobados /1 no aplicable**, incluidos guardar/recargar/corregir/vaciar contactos desktop/mobile y Axe. Primera corrida detectó dos fallos de los casos nuevos, corregidos y verificados en repetición completa sin retries. Regresión `/crono`: **8/8 aprobados**; suite base: **74 aprobados /10 no aplicables**. Total final: **125 E2E aplicables**, sin retries. La activación de migración/Preview se completó en el checkpoint superior. Sigue pendiente la revisión completa de invitaciones/accesos. Ver [detalle](CONTACTOS-DIRECTORIO.md).

## Navegación y Configuración — 20/10/2026, cierre local

Implementado: barra gráfica sin «Abriendo…» visible, llegada breve/reduced motion, selector Desktop/Mobile solo en Configuración/navegador desktop y preferencia local; instalación con pasos y confirmación (nativa si disponible, manual por plataforma en caso contrario). Consultas de acceso paralelas después de validar identidad, mismos guards. Dos fallos intermedios de caché al cerrar sesión detectaron lectura SW que recreaba contenedor; fix de lectura sin crear, sin relajar tests. **348 tests /36 suites + lint/tipos/build; 123 E2E aplicables (74 base +41 auth +8 prefijo), 11 no aplicables**, pasadas finales sin retries; axe/capturas y review aprobados. [Detalle, evidencia y límites](NAVIGATION-SETTINGS-2026-10-20.md). Preview **Ready** `dpl_ERXiiaqgdBCSfyGnmXPzhMPBRQAo`, fuente `46bea96`; Brave confirmó selector solo en Configuración y guía de instalación. Sin Production ni push. Latencia real aún variable (medición antes/después sin mejora uniforme); no se promete velocidad por el microbenchmark. Instalación física PWA sigue pendiente.

## Seguimiento autorizado — 20/10/2026, cierre local

Implementados y revisados los dos hallazgos exploratorios y el primer paso de Inicio según permisos. **345 tests /36 suites, lint/tipos/build** aprobados; **109 E2E aplicables** (41 autenticadas +8 prefijo +60 base), 11 combinaciones no aplicables, pasada final completa sin retries. Axe y cuatro capturas locales revisadas. Primer intento detectó reset nativo de checkbox/select y supuestos del harness, corregidos antes de reconstruir y repetir. [Alcance y evidencia](UX-FOLLOWUP-2026-10-20.md). Google: propietario guardó/habilitó el proveedor; **Enabled** verificado con el mismo cliente, secreto presente sin revelar y controles seguros conservados. Preview Google **Ready** (`dpl_cGoYT6J7w1Jf6qoMVxpm9zfDPoSC`, fuente `7d109a7`), retorno exacto/flag de rama configurados con autorización; Brave llegó a «Elige una cuenta». Ingreso humano Google/callback e Inicio autorizado verificados, sesión conservada al recargar. Pendientes cancelación/salida/reingreso, cuenta nueva sin permisos y vinculación sin duplicados; custodia Infisical no verificada. [Pasos de Google](GOOGLE-AUTH.md). Agente configuró únicamente retorno/flag/alias de Preview con autorización. Sin push/promoción de la app a Production; login Production 200 sin botón Google.

## Recorrido exploratorio — 20/10/2026, revisión local completada

Impeccable Operate/primer uso + UI/UX Pro Max + CLI existente Playwright: **99 observaciones /30 rutas o variantes**, cero violaciones axe/desbordes en ese alcance. Dos mejoras verificadas pendientes: recuperación de formularios del catálogo (P2) y Mi cuenta lleva al login con sesión vigente (P3); propuesta de primer uso separada de bugs. [Informe y evidencia](UX-EXPLORATION-2026-10-20.md). Aplicación sin cambios; pruebas y datos ficticios solo locales, fixture y servidor retirados. **Build y regresión autenticada: 35 aprobadas /1 no aplicable, sin retries.** Los hallazgos nuevos no se ocultan por tener la suite verde: todavía no eran casos exigidos por esas pruebas. Sin push/despliegue/Production.

## Reparaciones UX — 20/10/2026, cierre local

Seis hallazgos implementados y guías vigentes actualizadas. Formularios recuperables y errores accesibles; filtros no nominales en URL, búsqueda nominal solo en pestaña/cuenta/organización con limpieza al salir; foco por paso del selector; tema efectivo y hover compatible. [Cierre y evidencia](UX-HARDENING-2026-10-20.md). Sin migraciones ni cambios remotos.

Código final: **335 tests /34 suites**, lint/tipos/build y **60 E2E base** aprobados. Autenticadas: **34 directas +1 aprobada al repetir el caso aislado** (la repetición desktop/mobile aprobó 2/2), 1 no aplicable. Un POST pendiente superó la aserción de 5 s: no se cambió la prueba ni se afirma ejecución sin flaky. Prefijo **8/8** aprobado: **103 E2E aplicables verificadas**, 11 combinaciones no aplicables; cobertura configurada **98,48% líneas /94,68% ramas**. Fuente funcional local `74ae517` + `e0030d1`, auditoría histórica `64d0d02`. Commits locales de mantenimiento; **sin push ni nueva Preview ni promoción a Production**. Teléfonos físicos, aceptación visual y piloto siguen pendientes.

## Auditoría UX complementaria — 20/10/2026, solo revisión

Rauno + Web Design Guidelines completadas en el alcance documentado: **4 mejoras P2 /2 P3**, sin P0/P1 nuevos identificados en las rutas revisadas; no certificación global. **33 E2E aprobadas /1 no aplicable**. Ejecutor Impeccable reparado después de la pasada anterior; detector de fuente ahora ejecutado, dos alertas estéticas verificadas, sin overlay ni Lighthouse. [Hallazgos y estado real de cada pasada](UX-AUDIT-2026-10-20.md). No se aplicaron fixes funcionales ni se desplegó esta auditoría.

## Segunda pasada UI — cierre 20/10/2026, Preview lista

Rama `codex/ui-audit-second-pass`, alcance visual aprobado (1B/2A): acceso enfocado, controles distinguibles, navegación activa por sección, listado próximas/historial con búsqueda y paginación, agenda del día en calendario y detalle lateral desktop con navegación anidada mobile conservada. [Cambios, pruebas y límites](UI-SECOND-PASS.md).

Vista aditiva `meeting_list` (`security_invoker`, solo SELECT authenticated, sin notas/personas) probada localmente para filtrar metadatos vigentes sin filtrar borradores privados. Propietario autorizó aplicarla al Supabase compartido **después de las pruebas locales** y preparar Preview; **aplicada y verificada remotamente; Preview desplegada, sin promoción a Production**. Production app permanece sin reemplazo; `main` sigue en `3715f73`. Falta aceptación visual del propietario antes de promover.

Lint/tipos/build, 328 tests /31 suites, 54 E2E base y 29 autenticadas aprobados (11 combinaciones no aplicables). Cobertura configurada: líneas 98,47%, ramas 94,68%; runtime audit 0. Revisión visual de acceso/detalle en claro/oscuro y desktop/mobile completada. Supabase: 36 migraciones, vista invoker, anon sin SELECT, authenticated sin UPDATE, 0 tablas públicas sin RLS. Prefijo 8/8 aprobado tras sincronizar instalación inicial del SW en un test de logout. Ajuste visual del calendario revalidado. Preview Ready: [abrir revisión](https://crono-unidos-b8gss5ukd-damianjure-5692s-projects.vercel.app/ingresar), fuente `db158fe`, despliegue `dpl_DjomnBv7Q59a3mzZJVw4bGh9JXBM`. [CI 39340578203 aprobada](https://github.com/damianjure/cronounidos/actions/runs/39340578203): 328 tests, 53 E2E base directas +1 aprobada al reintento, 29 autenticadas y 8 prefijo; 11 combinaciones no aplicables. El reintento fue un timeout del helper de edición en el caso de duplicación; se conserva como limitación de estabilidad, no se afirma CI sin flaky. No se realizaron cambios de DNS, secretos o cuentas reales.

> Documento vivo de una página. Actualizarlo en cada cambio de estado. Los `SPRINT-*.md`, `EMAIL.md` y `SETUP.md` conservan el historial y la evidencia detallada.

**Checkpoint anterior (antes de esta pasada UI):** 19/10/2026 · rama `main` · **Production operativa en https://unidos.digital/crono** · aceptación física/piloto pendiente · Preview protegida en Vercel · Supabase independiente `ivmhgizuofxdvvvzdxnl` (35 migraciones; sin seed general, con dataset DEMO autorizado).

## Lanzamiento autorizado en curso — 19/10/2026

### Verificación final de main — 19/10/2026, 13:47 ART

CI **[39286828094](https://github.com/damianjure/cronounidos/actions/runs/39286828094) aprobada**, ambos jobs, fuente **48cfbbc**: lint, tipos, **324 tests /30 suites**, audit runtime 0, build y **83 E2E** (48 base +27 auth +8 prefijo `/crono`; 11 combinaciones de otro formato no aplicables). La falla temporal anterior quedó reparada y comprobada en CI, no solo localmente. Despliegue **Ready `dpl_2sg6AvMAFJJNua7yTTdvbA3zjr3s`**, SHA 48cfbbc, dominio canónico HTTPS 200. Build y audit local final también verdes.

La anotación posterior es exclusivamente documental y usa `[skip ci]` para no relanzar la misma batería por registrar su resultado; no cambia app, tests, workflow, dependencias, configuración, permisos ni datos. [Mecanismo oficial](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/skip-workflow-runs). Se conserva como evidencia de CI la fuente probada anterior, sin atribuir una corrida al commit documental.

**Aceptación no automatizable pendiente:** instalación/uso PWA física Android/iPhone y piloto con 2–3 líderes en Wi-Fi real. El propietario aceptó realizarlas y ya recibió los pasos de instalación; todavía no comunicó resultados. No se marca la entrega íntegra ni esos gates como cerrados. Google continúa pospuesto/desactivado; copia externa del respaldo y bandeja de respuestas no confirmadas, según los límites documentados.

**Checkpoint de recuperación/CI — 19/10, 13:35 ART:** restaurado el snapshot actual en PostgreSQL 17 aislado, sin red/puertos/Auth ni emails: **79 tablas /1420 filas**, **130 FK sin violaciones**; propietarios, RLS y ACL normalizadas de **79 tablas /117 funciones /110 políticas** coinciden con origen. No equivale a PITR ni restauración de servicios administrados. **Backup cifrado verificado por roundtrip, clave versionada en Infisical; planos/temporales eliminados y contenedor retirado.** Ver [recuperación y límites](RECUPERACION.md); copia externa independiente aún no comprobada. La CI de main `39283062655` terminó fallida: **321/323**; dos aserciones de publicación usaban la lista temporal con fecha fija ya vencida (18/10). Reproducido localmente 2/46; corrección solo de tests: consultar por ID al verificar publicación y agregar regresión separada pasado/futuro anclada al reloj SQL. **324/324 y cobertura verdes**, lint/tipos verdes. Revisión manual del diff; no se alteró el filtro público ni código de Production. Pendiente nueva CI.

### Production operativa — 19/10/2026, 13:20 ART (16:20 UTC)

- URL **https://unidos.digital/crono/** comprobada por HTTPS normal (sin DNS fijado ni bypass) y navegador integrado. Cloudflare activo, 5 registros DNS only preservados salvo los dos A aprobados, GoDaddy conserva registro. Certificado Vercel para apex/www; www→apex 308; raíz→`/crono/` 307. Los avisos de propagación de checkpoints anteriores ya no describen este estado.
- PR [#1](https://github.com/damianjure/cronounidos/pull/1) **fusionado**: `main` **2c3697c**; árbol idéntico al release **9cc32e3** con CI **39204011776 y 39204007435 aprobadas**, lint/tipos/build, **323 tests /30 suites**, **83 E2E Chrome** (48 base +27 auth +8 prefijo; 11 combinaciones no aplicables). Production automática de main **Ready** `dpl_jw9uJkcd1yNDU9V8tEpcJBB56iSx`, SHA verificada; corrida adicional de CI main `39283062655` todavía en cola, no se atribuye éxito a esa corrida.
- Vault ya usa **`https://unidos.digital/crono/api/internal/feedback-email`** y secreto exclusivo Production, distinto del bypass conservado. Migración 35 permite `/crono` sin abrir otros paths. Probe real pg_net→dominio canónico 503 esperado antes de activar; flag Production posteriormente habilitado y versión promovida.
- Scheduler real creó una solicitud y aviso a **05:26:00.217828 UTC**, vencimiento **05:25:38.777833**, cierre **05:15:38.777833**: diez minutos reales más resolución del cron, sin adelantar reloj. Tras reanudar y activar email en el artefacto servido, Brevo **accepted 16:08:03 UTC**, **attempts=1**; Gmail confirmó **INBOX / CATEGORY_UPDATES**, Message-ID exacto y enlace `/crono/feedback`, sin marcar leído. Segunda llamada al worker: processed/accepted/deferred/failed **0/0/0/0**, sin reenvío. El correo se entregó después de habilitar Production, **no se afirma recepción a +10 min** mientras el canal estaba apagado durante la interrupción.
- QA canónica: login real en navegador integrado, **subida privada desde UI aprobada**, sin errores de consola/CSP observados; apertura firmada y bytes idénticos, denegación sin sesión, eliminación por acción real y ausencia física. Vista **390×844**, navegación móvil, sin overflow; no es un teléfono físico. El bloqueo file URLs de Brave se resolvió usando IAB, no ampliando permisos de la extensión.
- Nuevamente retiradas las cinco cuentas QA: **0 aprobadas /0 sesiones /0 blobs**; historia ficticia aislada conservada. Registro técnico propio de correo conservado, sin personas/equipos agregados ni otras cuentas reales modificadas.
- Permanecen pendientes reales: PWA física Android/iPhone, Wi-Fi compartido y piloto con líderes; aceptación de invitación/cambio de contraseña por persona y permisos efectivos de enlaces Drive/Canva compartidos. Google sigue apagado y pendiente de completar el paso que el propietario pospuso. HIBP limitado por plan y deuda dev documentados; no se contrataron planes. Recuperación lógica aislada y sellado aprobados después (ver checkpoint superior); no es PITR ni copia externa.

**Checkpoint posterior 05:20 UTC:** corregido el allowlist del scheduler, que todavía rechazaba `/crono/api/internal/feedback-email`: migración aditiva `20261019051614` aplicada tras dry-run de un único pendiente. Ahora **35 migraciones**, 0 tablas públicas sin RLS, worker privado sin EXECUTE de anon/authenticated y search_path vacío. Regresión roja primero (3 casos), luego 15 pruebas nuevas verdes; lint/tipos/build y **323 tests/30 suites** aprobados. Revisión manual por diff exacto; no independiente. PR de release [#1](https://github.com/damianjure/cronounidos/pull/1) creado y adjunto, todavía sin fusionar. Seis pruebas remotas adicionales aprobadas: OTP recovery real/cookie `/crono` y autenticación del worker (401/401/503 con email apagado). Las cinco cuentas QA ficticias quedaron suspendidas, sesiones revocadas y JWT anterior sin permisos verificado; historial aislado conservado, 0 blobs. No se cambió ninguna cuenta real. Prueba técnica de correo en la organización real creada/cerrada con autorización del propietario mediante SQL de Management acotado + RPC authenticated (no login humano/UI): un único destinatario propio, sin equipos/personas, cierre **05:15:38.777833 UTC**, sin tocar el reloj; feedback no debe existir antes de **05:25:38.777833 UTC**. Email aún apagado y Vault aún en Preview. Brevo confirma Crono US verificado. DNS sigue propagando; GoDaddy confirma proveedor Cloudflare y bloquea edición de la zona anterior. No hay lanzamiento público confirmado.

**Checkpoint remoto 05:10 UTC:** CI **39201847455 aprobada** para `99edc18`: 308 tests, 48 E2E base +27 autenticadas +8 prefijo, 11 combinaciones no aplicables. Production corregida y promovida: **`dpl_GFAeoDn3bSaE8aTzjhVV6TxhQYeh`**, funciones `gru1`; dominios apex/www asignados y verificados por Vercel, www→apex 308. Auth Site URL y tres callbacks Production configurados, conservando Preview. **60 comprobaciones remotas** (30 autorización/publicación +20 HTTP/Auth/Storage +8 en vivo/Realtime +2 limpieza por acción real) aprobadas en organización QA ficticia aislada, sin tocar el dataset real. Login real de admin por Brave correcto. La clave secret inicialmente recuperada sin `reveal=true` fue rechazada; corregida mediante API oficial, comprobada con Auth Admin 200, custodiada en Infisical, redeploy y limpieza física del archivo QA por la app verificados. No se rotaron claves ni ampliaron permisos.

**DNS en propagación, no lanzamiento confirmado:** Cloudflare conserva 5 registros DNS only; únicamente dos A cambiados a `216.198.79.1` y `64.29.17.1`, respuestas directas donna/lee verificadas. GoDaddy confirma nameservers personalizados donna/lee. A las 05:09 UTC, registro .digital y resolver público aún responden ns29/ns30 y parking: HTTPS público final todavía no validado. Feedback Production sigue apagado; Vault aún apunta a Preview. QA ficticia debe retirarse/suspenderse antes de habilitar el envío. Google apagado. Subida por API y apertura privada reales aprobadas; subida desde Brave no completada porque la extensión no permite file URLs: no se declara esa prueba UI aprobada. Detalle en `PRODUCTION-RELEASE.md`.

El propietario autoriza completar configuración y desplegar Production en `unidos.digital/crono`, incluido DNS, sin nuevas funciones fuera del alcance. Preflight remoto: Supabase exclusivo saludable; 0 tablas públicas sin RLS; migración aditiva de canciones `20261018103000` aplicada por CLI tras dry-run que mostró únicamente ese pendiente. La Preview actual permanece operativa. MCP Cloudflare requiere reautenticación; consolas Cloudflare/GoDaddy accesibles en Brave, inventario DNS revisado. Backup lógico por pooler obtenido con PostgreSQL 17 y cifrado; roundtrip verificado, clave custodiada y comprobada por CLI en Infisical Production (la respuesta MCP transforma valores). Storage remoto: 0 objetos al respaldar. Código `aec49f0` pusheado; nueva Preview Ready `dpl_HNbmedBjjH97yUo11QB1vPGFtY3u`, CI 39200710684 en curso. Variables de Production aprovisionadas; secreto worker distinto de Preview; API Brevo trasladada a Production sin leer su valor, envío de Preview desactivado en configuración. Envío Production aún apagado. Se agrega prueba /crono a CI y redirección temporal de raíz libre al prefijo. SMTP Auth ahora usa el remitente exclusivo verificado `crono@damianjure.com`, nombre Crono US y mínimo de contraseña 10; templates conservan RedirectTo. HIBP no habilitable sin cambio de plan (API 402), sin contratación. CI 39200710684 aprobada; check local final 308 tests y 8 E2E prefijo verdes con redirección raíz. Production staged **Ready** verificada por CLI: `dpl_HFa5D2ARK5RjbYh1Zr92knVvLyxU`, fuente `99edc18`, funciones `gru1`, prefijo `/crono`; Vercel asignó el alias técnico `crono-unidos-damianjure-5692s-projects.vercel.app` pese a `--skip-domain`. No equivale al lanzamiento: sin dominio `unidos.digital`, corte DNS, QA remota final ni aceptación. CI de `99edc18` todavía en curso (`39201847455`).

## Dominio propio — preparación sin corte, 18/10/2026

Destino elegido: **`https://unidos.digital/crono`**; Cloudflare para DNS, GoDaddy conserva el registro. Zona Cloudflare creada en plan Free, estado **pending**, con los 5 registros existentes importados, TTL 3600 y **DNS only**. Respuestas directas de los nuevos nameservers verificadas; la delegación pública sigue en GoDaddy. No se cambió el destino web, correo, nameservers, asignación de Vercel ni Production. [Inventario, límites y plan seguro](DOMINIO-UNIDOS-DIGITAL.md).

Adaptación **local implementada y verificada**: prefijo opt-in al compilar, Auth/enlaces/PWA y aislamiento de cachés/cookies. Check final: lint/tipos/**307 tests / 29 suites**/build verdes; build adicional con `/crono` verde. Chrome **48 base + 27 autenticadas raíz + 8 específicas del prefijo = 83 aprobadas**; 11 combinaciones no aplicables (10 base / 1 auth). Cobertura configurada: **98,47% líneas / 94,68% ramas**; runtime audit 0. Incluye sesión/logout, cookies acotadas, GET de canciones, Storage privado, alta/publicación, público sin notas y fallback offline dentro del scope. Revisión manual, no independiente. La Preview existente conserva raíz hasta coordinar su configuración. Sin push, deploy, migración o configuración remota de esta adaptación. Pendiente QA remota/PWA física, inventario completo GoDaddy y preparar Vercel antes del cambio DNS. MCP Vercel respondió 403 en este equipo; consulta equivalente por CLI autenticada funcionó: dominio externo, aún no apunta a Vercel, sin conflictos reportados por ese endpoint. No constituye una comprobación global de propiedad/asignación.

## Cambio autorizado en curso — marca y matriz

18/10/2026: nuevo nombre visible **Crono US**. Matriz aprobada implementada sobre las RPC/permisos existentes: tabla desktop con cabecera/rol fijos, selector de reunión mobile, leyenda textual y consulta primero. App/PWA/correos futuros y estudio con la nueva marca; cache offline público v2; sin cambiar IDs ni URLs de servicios. Check final: lint/tipos/build y **284 tests/27 suites** verdes; base Chrome **48 aprobadas / 10 no aplicables**. **Autenticadas completas: 27 aprobadas / 1 no aplicable; total 75 E2E Chrome**. Matriz claro/oscuro desktop/mobile con axe sin violaciones detectadas y sin overflow. Primera ejecución auth: 26 aprobadas/1 fallida por asociación de etiqueta/selector móvil; corregida con label/id explícitos y repetida la suite completa (27 verdes). Revisión manual de código y capturas, no review independiente. [Alcance](MATRIZ-UI.md). Google Cloud renombrado a Crono US; marca OAuth guardada y cliente exclusivo «Crono US · Preview» creado. Falta guardar en Supabase (dashboard pide iniciar sesión en Brave); el propietario eligió continuar ese paso después. Google sigue apagado en la app, sin prueba real, sin activar facturación o Production. Los 280 tests/73 E2E de abajo corresponden al checkpoint anterior.

## Qué funciona (verificado en local/CI/Preview)

| Área                                                                                                                              | Estado                                                                                             |
| --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Auth email, aprobación, permisos granulares, RLS                                                                                  | ✅ Sprints 0–1                                                                                     |
| Editor: crear/duplicar/publicar, drag táctil/mouse/teclado, plantillas, contenidos, archivos privados, edición acotada por equipo | ✅ Sprint 2                                                                                        |
| Confirmaciones, reemplazos, conflictos, calendario, matriz de cobertura                                                           | ✅ Sprint 3                                                                                        |
| Modo en vivo: cronómetros con reloj de servidor, ETA, Realtime + polling, sin operaciones offline                                 | ✅ Sprint 4                                                                                        |
| Feedback +10 min in-app, panel solo admin                                                                                         | ✅ Sprint 5 (in-app)                                                                               |
| Correo de feedback (Brevo)                                                                                                        | ✅ Aceptación y recepción del aviso técnico verificadas en Gmail/Promociones; Production pendiente |

Última CI remota verde comprobada: **`c97f7cd` (run 39126610701)**, foundation y authenticated-local aprobados: lint, tipos, **251 tests / 23 suites**, build, runtime audit y **73 E2E Chrome** (46 base + 27 autenticados). Once combinaciones específicas de otro formato no aplicables (10 base / 1 auth); regresiones móviles/desktop existentes conservadas. Preview **Ready**, `dpl_38f1eNRFhk9AnzXMcs5j3pHgCyxC`, `gru1`, alias estable de rama. Smoke remoto: manifest 200, demo de consulta 200, consulta interna sin sesión 307. Capturas y QA con usuarios diferenciados de esta entrega son locales/CI; no se declara QA visual remota con sesión ni PWA física. Documentación posterior no cambia el código probado.

## Ampliación autorizada en curso — 18/10/2026

Código local: ingreso Google PKCE desactivado por defecto; biblioteca existente ampliada con Spotify/YouTube, consulta `/canciones` y enlaces en actividades; recursos con identificación Drive/Canva. No se amplían permisos ni se importan documentos. Migración `20261018103000_song_media_links.sql` aplicada **solo localmente**; aplicar a Preview antes de desplegar las nuevas consultas. [Configuración Google](GOOGLE-AUTH.md) · [Recursos y canciones](RECURSOS-Y-CANCIONES.md).

**Lint/tipos/build y 280 tests/25 suites verdes; 73 E2E Chrome (46 base + 27 autenticadas), 11 combinaciones no aplicables; runtime audit 0.** Las E2E prueban guardado/lectura de URLs ficticias y Storage privado. Reconfirmación final completa: 46 E2E base + 27 autenticadas sobre el código final, incluidos ajustes de cancelación OAuth y canva.link. El primer intento base no inició navegadores por faltar el Chromium descargado; repetido con Google Chrome instalado, 46/46 aplicables verdes. Integración SQL de canciones reejecutada tras reducir ruido de formato: 46 tests verdes. Sin push/despliegue de esta ampliación ni migración remota, credenciales nuevas o activación de Production.

Estudio visual ampliado con **13 pantallas restantes** desktop/mobile y láminas: Inicio, Confirmaciones, Matriz, Vivo, Feedback, Administración, Configuración, Acceso, Canciones, Recursos, Alta, Plantillas y Puestos. QA de 52 combinaciones de tamaño/tema sin overflow horizontal; 32 capturas nuevas. Es propuesta, no rediseño aplicado. La matriz real ya existe y no se duplica. [Lista consolidada de sprints y gates](PRODUCCION-CHECKLIST.md).

**Brave conectado y control verificado.** Google Cloud abrió con la sesión del propietario; búsqueda inicial sin proyecto y alta autorizada completada: **Crono Unidos / `crono-unidos`**, en la organización del propietario, sin activar facturación. Sin modificar Caja Chica ni otros proyectos. Autorización recibida para cliente OAuth de identidad y secreto en Supabase. Asistente preparado con nombre/contactos y audiencia externa en modo prueba; **detenido antes de aceptar la Política de Datos de Google**, pendiente revisión/aceptación por el propietario en Brave. Todavía sin cliente ni secreto. El enlace real de Drive abrió un PDF; Canva redirigió al editor de invitado: revisar permiso de edición antes de compartir. No se modificó contenido ni se guardaron esos enlaces en datos remotos o Git.

## Bootstrap de herramientas de diseño — 18/10/2026

Sección 0 del archivo adjunto ejecutada con autorización para **instalar, no integrar**: 7 skills locales fijadas por commit, guía `design-system/MASTER.md`, Serwist, Schedule-X y 12 componentes shadcn nuevos. Botón, calendario/PWA actuales y `AGENTS.md` vigente conservados. [Inventario y límites](BOOTSTRAP-DESIGN.md).

Verificación local posterior: lint/tipos/build y **256 tests / 24 suites** verdes; Chrome base **46 aprobadas / 10 combinaciones no aplicables**. Autenticadas **27 aprobadas / 1 combinación no aplicable**; total **73 E2E Chrome**. Generador: 26 tests propios aprobados. Runtime audit 0; auditoría completa mantiene 5 entradas high de una cadena preexistente de herramientas de desarrollo (braces); reparación compatible pendiente. **Bootstrap original no 100% completo:** la skill `nextjs-pwa` no pudo instalarse porque su repositorio no está accesible. Ninguna biblioteca nueva está activada en la app y no se cierran gates de Production. Cambios guardados en commits locales, sin push ni despliegue de este bootstrap.

## Guía visual y wireframes — propuesta del 18/10/2026

Creado un estudio independiente para revisar **cronograma, equipos y calendario en desktop/mobile**, con colores, Source Sans 3 propuesta, tamaños/interlineado, movimiento, claro/oscuro y flujo de usabilidad. [Guía y límites](GUIA-VISUAL.md); prototipo en `docs/design/visual-guide-v1/`. Es una propuesta, no aprobación ni UI implementada en la app.

QA en navegador integrado: 12 capturas principales (seis vistas × ambos temas), recorridos locales de consulta/detalle/equipo, búsqueda, calendario y borrador simulado; sin errores de consola observados. Comprobación de ancho/targets en 1280/375 px y 14 pares de contraste aprobados. Sintaxis y lint verdes. Sin nuevas pruebas funcionales de la app, publicación, migraciones, cambios de permisos, despliegue ni cierre de gates de Production. Pendiente revisar y aprobar la dirección antes de implementar.

## Gates antes de Production

1. **Brevo:** ~~bloqueo de IP~~ resuelto y envío aceptado en Preview (17/10). Recepción comprobada en Gmail/Promociones (Message-ID coincide con el outbox). Faltan variables de Production y confirmar bandeja/alias de respuestas (ver `EMAIL.md`).
2. ~~**CSP**~~ aplicada (17/10, `0f37490`): se recorrieron en Preview las páginas públicas e internas con sesión de admin (inicio, cronograma, editor, contenidos, catálogos, calendario, cobertura, confirmaciones, personas, administración, feedback, en vivo con Realtime). No hubo violaciones propias; la prueba `new Function` de zod se evita con `jitless`. Subida bajo CSP verificada nuevamente en Chrome local desktop/mobile; falta repetirla en Preview remota.
3. **Supabase Auth:** activar protección de contraseñas filtradas (el advisor la sigue marcando el 17/10; se activa en el panel: Auth → Password security).
4. **Scheduler:** ✅ en Preview (17/10): `pg_cron` y `pg_net` presentes, los 2 jobs activos y más de 1000 ejecuciones `succeeded` en 24 h. Repetir `scripts/check-scheduler.sql` si Production usa otro proyecto Supabase.
5. **QA remota** de Auth/RLS con cuentas de distintos roles y aceptación de invitación.
6. **PWA en dispositivos físicos** iOS/Android (instalación y gestos). El propietario tiene ambos teléfonos disponibles; falta ejecutar y registrar el recorrido.
7. **Región `gru1`:** ✅ desplegada y medida (17/10, 12 pedidos espaciados por ruta): `/` p50 250 ms (antes ~700 ms en `iad1`), `/ingresar` p50 171 ms. Falta probar el modo en vivo con muchos dispositivos reales detrás de una misma IP; las lecturas en vivo ya van directo a Supabase (ver `REVIEW-2026-10-17.md`).
8. **Reparaciones del review:** ✅ F1–F4 reparados, pusheados y desplegados/verificados en Preview; CI 39030215209 aprobada en `34aa19a`. No habilita Production mientras sigan abiertos los demás gates.
9. **Dominio** `unidos.digital/crono` (reemplaza el destino propuesto `crono.damianjure.com`): adaptación al prefijo, DNS Cloudflare pendiente de delegación, asignación/SSL en Vercel, redirects de Auth y variables de Production. Ver `DOMINIO-UNIDOS-DIGITAL.md`.

## Cambios del 17/10/2026 (CI comprobada hasta `87f67ae`)

- Test de contrato `SECURITY DEFINER` (`tests/integration/security-definer.test.ts`, ver `DATABASE.md`).
- CSP aplicada (`next.config.ts`, tras checkpoint inicial Report-Only).
- Compensación de alta/invitación: F1 reparado localmente; ante un fallo o resultado incierto se conserva Auth y se exige revisión de membresía, nunca borrado automático.
- Validación zod en acciones de administración (`tests/admin-input.test.ts`).
- Editor: F2 reparado localmente; movimientos disponibles durante el guardado, edición restante bloqueada y regresiones de persistencia/rollback en desktop/mobile.
- `scripts/check-scheduler.sql` para verificar pg_cron/pg_net y jobs.
- Limpieza local de builds `.next-*` viejos.
- Región `gru1`, lecturas en vivo directas a Supabase con polling adaptativo y `SubmitButton` contra doble envío (eslint/tsc/219 tests/build verdes; E2E verde en CI `ab65774`).

## Review y estrés del 17/10/2026

Ver `REVIEW-2026-10-17.md`. La concurrencia y los cortes pasaron sin pérdidas ni duplicados. Gates nuevos: **región de Vercel → `gru1`**, **riesgo de bloqueo del firewall de Vercel con IP compartida en modo en vivo**, **doble envío en formularios**.

## Próximos pasos sugeridos

**Mejora desktop autorizada:** implementada y verificada localmente (`b462517`, `33712d6`): alta guiada, cabecera/acciones compactas, detalle por secciones, búsqueda de bibliotecas/personas y feedback de movimiento/guardado. Lint/tipos/build y **245 tests**, Chrome **38 base + 24 autenticados** aprobados. [Entrega y límites](DESKTOP-EDITOR.md). Pusheada hasta `96c0f9d`; CI 39051769548 aprobada y Preview Ready verificada. Los cambios documentales posteriores no modifican el código probado. Rediseño móvil pospuesto por el propietario; sus regresiones existentes siguen pasando. Sin migraciones, cambios de secretos ni activación de Production.

1. Completar instalación/recorrido de la PWA en Android e iPhone. Preview ya está desplegada; la región `gru1` no requiere otro cambio de infraestructura.
2. Completar los gates abiertos (seguridad, QA remota, PWA física, alias de respuestas y Production) y operar **una reunión real** con 2–3 líderes antes de sumar funcionalidades.
3. Configurar los tipos de actividad reales desde Tipos y plantillas: ahora hay 12 tipos DEMO creados a pedido del propietario; no sustituyen la configuración real ni se ejecutó el seed general. Deuda técnica: continuar la extracción del editor (plan en `IMPLEMENTATION-NOTES.md`); picker, catálogos y aviso de cambios ya se separaron.

### Referencia UX desktop — 17/10/2026

Se revisó Tecnoiglesia One en Brave con sesión existente: pestañas, selector de bloques, formularios de predicación/canción, biblioteca, alta de rol por área, recursos/notas, datos del servicio y selector vacío de plantillas. Primer recorrido cancelado sin guardar; sin escrituras de contenido desde Codex. [Propuesta y límites](REFERENCIA-DESKTOP-TECNOIGLESIA.md): adoptar carga guiada por tipo, toolbar compacta y detalle contextual sobre el modelo actual. **Análisis, no rediseño implementado ni ampliación del PRD.** El propietario cargó tres bloques: filas con handle/icono/título/duración/notas/acciones, total 46/90 min (44 restantes). Después se observó el cambio de orden del propietario (lectura antes de bienvenida), con duraciones intactas; no se verificaron trayectoria/animación ni persistencia. Se abrió Editar Bloque de bienvenida sin cambiar campos ni guardar; Cancelar/cierre no mostró cambio verificable y puede quedar abierto para cierre manual. Scroll/arrastre nativo sigue bloqueado con `noWindowsAvailable` incluso con Brave visible; Chrome alternativo mostró pantalla vacía. Codex no reordenó ni eliminó bloques. PWA física y gates de Production permanecen pendientes.

## Segunda revisión integral — 17/10/2026

**Actualización de referencia UX:** el propietario adjuntó una grabación de 24,15 s; se observaron el bloque atenuado siguiendo el puntero, desplazamiento anticipado de filas y asentamiento al soltar. La referencia visual del drag ya está revisada sin depender del control de Brave. No verifica persistencia/red/teclado/táctil ni implica cambios de código o cierre de gates de Production; detalle en `REFERENCIA-DESKTOP-TECNOIGLESIA.md`.

[Informe y reproducciones](REVIEW-2026-10-17-CODEX.md). Pruebas existentes: 219/219, SQL/RLS 95/95 (incluidas en las 219), Chrome base 30/30 y autenticado 18/18. Sondas CSP + subida local 2/2; cola del editor falla 2/2 y compensación administrativa falla 1/1 al exigir el comportamiento seguro/documentado. **No está todo aprobado por el solo hecho de que CI esté verde.** Remoto: 33 migraciones, RLS en todas las tablas públicas, dos jobs activos y una fila de correo accepted; la recepción se comprobó después por Gmail (ver actualización). En ese checkpoint del review no se cambiaron funciones ni servicios.

### Reparaciones verificadas en local — 17/10/2026

F1 conserva Auth y exige reconciliación ante errores de membresía (14 pruebas de orquestación). F2 permite encolar movimientos: 6 E2E nuevas comprueban orden final, versión, recarga y rollback del primer/segundo guardado. F3/F4 usan directorios propios y aserciones de estrés; 6 regresiones verifican protección de rutas y fallos con exit code no cero. Estrés SQL: 200 usuarios / 121 solicitudes y 1000 usuarios / 761 solicitudes, sin duplicados y con aserciones completas, ambos exit 0. **No son 1000 navegadores ni una prueba del Wi-Fi real.** Sin cambios remotos ni activación de Production.

### Avance de Preview y correo — 17/10/2026

Cuatro commits hasta `34aa19a` pusheados a `codex/sprint-2-editor`. Preview **Ready**, `dpl_23o524cSA1jstjv56QxpkvpPYbK7`, funciones `gru1`; CI **39030215209 aprobada**. Smoke: manifest 200, cronograma sin sesión 307 a ingreso, worker sin secreto 401. Chrome con sesión existente muestra el nuevo aviso seguro de membresía (solo lectura; no se simuló fallo de alta remoto). Correo técnico anterior recibido en Gmail/Promociones, correlacionado por Message-ID; sin reenvío. Production no activa, rama main y sin variables; sin cambios de configuración.

## Datos ficticios autorizados — 17/10/2026

Carga terminada en Preview: **3 reuniones nuevas en borrador (12/8/4 bloques; 120/75/45 min)**, **20 personas del directorio**, **6 equipos**, **20 roles funcionales**, 12 tipos de bloque y 3 tipos de reunión. Incluye 3 tareas paralelas, 14 puestos y 51 asignaciones pendientes. No son cuentas ni roles de acceso. Las dos reuniones previas se conservaron; Auth/perfiles/membresías/grants y outbox sin cambios. Sin publicación, invitaciones, envío de correos ni activación de Production.

[Manifiesto, método y verificación](DATOS-DEMO.md). Alta de los tres borradores por UI autenticada; población ficticia administrativa mediante una transacción acotada al proyecto/organización/IDs, probada antes en PGlite. No equivale a probar altas/asignaciones mediante la UI ni permisos multirol. Chrome confirmó los tres editores, horarios, responsables y directorio. Los gates de Production no cambian.

## Alineación puntual del editor — 17/10/2026

A pedido del propietario, solo dos ajustes: controles de minutos/flechas más compactos y sin superposición, y «Opciones avanzadas» como última sección del detalle (incluido después de las paralelas). Causa reproducida: handle de mínimo 44 px dentro de una columna de 36 px invadía el horario. Columna corregida a 44 px, separación explícita, marco visual de flechas/handle de 34 px conservando área interactiva de 44 px; minutos de 60 px con unidad alineada. Sin cambios de datos, permisos ni lógica de persistencia.

Verificación local: lint/typecheck/build y 245 tests aprobados; E2E base Chrome **39 aprobadas** (9 combinaciones móviles de specs desktop no aplican; regresiones móviles existentes aprobadas). Regresión nueva reproduce el solapamiento original y verifica separación a 1100/1280/1450/1600 px, título largo, última sección y enlace «Ir a avanzado». Capturas claro/oscuro revisadas. Suite autenticada local: **24/24 aprobadas**, incluidas persistencia/rollback, Storage, permisos y vivo desktop/mobile. Preview fuente `6f2788e` **Ready**, `dpl_CpZAmyQnVJRi7SVm5fJVBpZScWBF`, `gru1`; Chrome remoto confirmó ancho de minutos 60 px, handle 44 px y Avanzado como última sección, sin guardar cambios de datos. CI remota 39064796085 en curso al registrar este checkpoint (no se declara verde). Production sin cambios.

## Personas y equipos — 18/10/2026

Mejora autorizada implementada localmente: pestañas Personas/Equipos/Invitaciones y accesos (solo admin), lista compacta con etiquetas, búsqueda sin acentos/filtros/orden, detalle de equipo con formularios existentes y resumen de datos visibles. Cuenta/estado solo consultado después del check administrativo, sin exponer correos ni identidades Auth. [Alcance y límites](DIRECTORIO-EQUIPOS.md). Sin cambios de datos remotos, permisos ni migraciones.

Checkpoint: lint/tipos/build y **247 tests / 21 suites** aprobados; E2E base **39 aprobadas / 9 combinaciones desktop no aplicables en móvil**. Suite autenticada completa **24/24**, incluidas cuentas de integrante/responsable sin panel ni etiquetas de acceso administrativas; persistencia/rollback, Storage, confirmaciones y vivo conservados. Capturas desktop/mobile y axe local aprobados. Corrección final de plurales: check completo y recheck del directorio **2/2**. Fuente `fccfe9d` pusheada, CI **39095666533 verde** y Preview **Ready** (`dpl_6QCFDQM7k2rZoMjHW3yFQBe3orEN`, `gru1`). No se crearon ni modificaron personas/equipos/cuentas remotos durante esta entrega. QA visual remota con sesión y gates de Production permanecen pendientes; Chrome no estaba conectado en esta sesión.

## Consulta interna y rediseño mobile autorizados — 18/10/2026

El propietario autorizó empezar el código después de elegir los wireframes. Acuerdo preservado en [MOBILE-UX.md](MOBILE-UX.md): consulta primero en mobile/desktop, detalle por niveles, edición explícita, handle exclusivo mobile y directorio equipos primero. **Plan documentado; implementación nueva todavía no iniciada ni verificada en este checkpoint.** Primera etapa: separar consulta interna del editor respetando revisión publicada y permisos. La evidencia previa de 247 tests/63 E2E no se atribuye a este rediseño. No se cambiaron código ejecutable, datos, secretos, servicios ni Production.

### Implementación mobile en verificación — 18/10/2026

Implementados en el checkout: consulta interna `/cronograma/[id]/ver` (publicado primero y datos filtrados por RLS), enlaces de títulos/calendario, detalles anidados con historial/foco, edición mobile separada, selector guiado compartido, acciones de bloque con confirmación, handle exclusivo visual mobile y directorio por equipos/pestañas/alta múltiple/ficha. No se usa una RPC privilegiada del editor para la consulta. Sin migraciones, cambios de servicios, secretos, datos remotos ni Production.

Checkpoint local: lint, tipos, **251 pruebas / 23 suites**, build y Chrome base **46 aprobadas**, 10 combinaciones específicas de otro formato no aplicables. Primera autenticada: 25 aprobadas / 2 fallidas / 1 no aplicable; detectó retorno de alta de persona a Equipos y una carrera del helper de alta anterior a la carga. Corregidos, segunda suite autenticada completa en curso. No se atribuye una pasada verde a esta suite hasta verificar su resultado.

### Entrega local mobile y consulta — verificada, 18/10/2026

Fuente **`dacaf34`**, consulta **`ec0ce05`**: implementados los recorridos acordados en [MOBILE-UX.md](MOBILE-UX.md). Títulos de reuniones y calendario abren consulta interna; publicado y borrador separados, Editar explícito según permisos. Detalles a casi pantalla completa con navegación por niveles/foco/historial; edición mobile separada y selector guiado; arrastre desde handle sin flechas permanentes (teclado/lector conservados). Equipos primero en mobile, pestañas Integrantes/Roles con retorno correcto tras guardar, ficha de persona y alta múltiple sin Auth/invitaciones.

**Lint + tipos + build + 251 tests/23 suites aprobados; Chrome 73 E2E (46 base + 27 autenticados) aprobadas.** Once combinaciones específicas de otro formato no aplicables (10 base / 1 auth); regresiones existentes conservadas. Cobertura de módulos críticos seleccionados 98,88% líneas / 93,96% ramas, no cobertura integral de UI; audit runtime 0. Hubo fallos intermedios y dos retornos de navegación corregidos; detalle y logs finales en MOBILE-UX. Capturas claro/oscuro, preview Mobile y axe locales revisados.

No se modificaron base remota, secretos, permisos, migraciones, infraestructura ni Production. Videos/recursos se abren por enlace seguro, **sin reproducción embebida**. Abrir edición de una actividad desde consulta selecciona el bloque; en mobile la apertura del formulario requiere la acción explícita de la actividad seleccionada. CI **39126610701 aprobada** en ambos jobs para `c97f7cd`; Preview **Ready** `dpl_38f1eNRFhk9AnzXMcs5j3pHgCyxC` (`gru1`), con smoke remoto 200/200/307 para manifest/demo/consulta sin sesión. Documentación posterior sin cambios ejecutables. PWA física, QA multirol remota y los gates de Production de arriba siguen abiertos.

## Sesión y contraseña un domingo — 27/10/2026

- **Cómo se mantiene la sesión:** `src/proxy.ts` ejecuta `auth.getUser()` en cada request y reescribe las cookies renovadas; las cookies de `@supabase/ssr` 0.12.7 duran 400 días. Abrir la PWA tras varios días renueva el JWT con el refresh token.
- **Evidencia en el Supabase compartido** (consulta de solo lectura, sin datos personales): 10 sesiones, la más vieja de 12 días; una sin refrescar hace 9 días sigue viva; los 10 refresh tokens activos tienen hasta 12 días sin uso; ninguna sesión tiene `not_after` (sin timebox). Es decir, no hay límite por inactividad ni por tiempo total en uso. No se pudo leer `jwt_expiry` remoto (solo se ve en el panel); localmente es 3600 s y no importa porque el refresh lo renueva.
- **Causa en el código:** un fallo de red hacia Auth (`AuthRetryableFetchError`, status 0) o un límite de tasa (429) no se consideraban caída, por lo que `accessContext` devolvía «anónimo»: redirección al login y `/api/offline/snapshot` respondía 401, lo que borra la copia sin conexión. Ahora `authUnavailable` (`src/lib/auth-errors.ts`) trata status 0, 429 y 5xx como indisponibilidad: 503 en el proxy (sin caché) y error en `accessContext`. El 503 del proxy alcanza a cualquier request cuando Auth no responde; es deliberado, porque sin Auth no se puede decidir el acceso y es preferible a mostrar el login.
- **Recomendación de configuración (no aplicada):** mantener sin `timebox` ni `inactivity_timeout` en Auth > Sessions. Si se activara el timeout por inactividad, que sea ≥ 30 días. No se cambió ningún ajuste remoto.
- **Límite conocido:** se pide contraseña solo si el refresh token fue revocado (cierre de sesión manual o cambio de contraseña) o la sesión se eliminó en Auth. Es el comportamiento esperado.
