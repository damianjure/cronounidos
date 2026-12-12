# Falta final de la auditoría

> **Histórico: no refleja el estado actual.** Archivado el 12/12/2026; lo vigente está en `docs/STATUS.md` y `docs/PENDIENTES.md`.

Plan de lo que falta después de la entrega del 11/12/2026. Es solo un plan: nada de lo que sigue está implementado. Base: `main` en `0e5ceeb` (#378). Fuentes: el plan original de la auditoría (`odd/tasks/auditoria-siguientes-pasos.md`, P1–P15), `docs/PENDIENTES.md`, `docs/STATUS.md` y los hallazgos informativos de las revisiones de #369 y #378.

## Reglas que valen para todo el plan

- Una rama por fase, desde `origin/main`, commits chicos y convencionales, sin atribución de IA ni reescritura de historia.
- RED antes de cada arreglo; GREEN después. Si una prueba ya pasa, se cierra el ítem con esa evidencia y no se toca nada.
- Antes de publicar: `npm run verify` y `npm run verify:push` sobre el commit exacto y con el árbol limpio. Publicar con el hook del worktree: `git -c core.hooksPath="$PWD/.githooks" push …`.
- Una sola tarea pesada a la vez; esperar el aviso de salida del trabajo y leer su resultado efectivo (no confiar en un aviso del vigía ni en un `0` de `tail`).
- Fusionar con `gh pr merge --squash --match-head-commit <sha>`, solo con verificación verde y con tu OK para cada fusión no prevista.
- Cambios de permisos o RLS: verificador independiente (`gentle-ai-verify`) y revisión nativa (`gentle_review_run`).
- Producción (`ivmhgizuofxdvvvzdxnl`): nada se aplica sin tu OK explícito. El método es siempre el mismo: dry-run con `--remote`, lista exacta esperada, aplicar sin Vault, consulta de solo lectura para confirmar versión y objetos. Nunca `migration repair`, nunca editar una migración ya aplicada.

## Specs

- **S1** — «decime qué es lo que falta de lo que hicimos al primero, de la auditoría que hiciste al principio.»
- **S2** — «Armame un plan y déjalo en un comit, detallado, paso a paso, lo que hay que hacer y cómo lo harías. nombre del commit faltafinal»

## Tasks

Cada tarea dice: qué, cómo, cómo se comprueba, riesgo y quién decide.

### Fase 0 — Dejar el estado al día (sin decisiones)

F0.1, F0.2 y F0.3 van juntas en una sola rama y un solo PR: son solo Markdown y no tocan código.

- **F0.1 · Publicar el estado de producción en `docs/STATUS.md`.**
  - Qué: existe una entrada local sin commit en `.worktrees/auditoria-rls` (rama `docs/production-permissions-rollout`) sobre el lote de cuatro migraciones. Falta sumar la quinta, `20270106180000_confirmation_meetings_upcoming_first`, y el #378.
  - Ojo: la rama `docs/production-permissions-rollout` ya está fusionada en `main`. Esa entrada (+11 líneas) existe solo como cambio sin commit en `.worktrees/auditoria-rls`: hay que copiarla a la rama nueva antes de la Fase 7 o se pierde al borrar el worktree.
  - Cómo: crear la rama nueva desde `origin/main`, traer esas 11 líneas y reescribir la entrada del 11/12/2026 con las cinco versiones y sus verificaciones de solo lectura, sin adjetivos; commit `docs(status): …`; `verify` (solo Markdown: la vía rápida alcanza); PR único con F0.2 y F0.3; fusionar.
  - Se comprueba con: `git diff --check`, Prettier, y que cada afirmación tenga su job o commit.
  - Riesgo: ninguno. Decide: yo, con tu OK de fusión.
- **F0.2 · Corregir `docs/PENDIENTES.md`, que sobrestima lo cerrado.**
  - Cómo: leer cada ítem tachado de la sección «Cierre del 10/12/2026» y comparar con `git grep` y con el historial de producción; destachar lo que no esté realmente hecho; tildar lo que sí (P4–P7, #375, #378). Agregar una línea por cada ítem de este plan.
  - Se comprueba con: una tabla ítem → evidencia en el cuerpo del PR.
  - Riesgo: bajo. Decide: yo.
- **F0.3 · Limpiar `docs/DATABASE.md`.** No hay un conflicto real: son dos líneas sueltas `||||||| a57c23b` (líneas 216 y 221 en `0e5ceeb`), sin `<<<<<<<`, `=======` ni `>>>>>>>`. Borrar esas dos líneas, confirmar con `git grep -n '^[<>=|]\{7\}'` que no queda ninguna y verificar con Prettier. Riesgo: ninguno.

### Fase 1 — Probar lo hecho en producción con sesión real (ninguna escritura de datos reales)

La entrega se verificó con pruebas, consultas de solo lectura y un `200` en la página pública. Falta ver la aplicación funcionando con una cuenta real.

- **F1.1 · Consulta de solo lectura de solicitudes viejas. CERRADO el 11/12/2026.** `approve_member_core` ahora rechaza `planner` y `editor` con «Invalid role».
  - Evidencia: consulta de solo lectura en producción sobre `public.directory_access_requests`, agrupada por estado: 0 filas en cualquier estado. No hay solicitudes viejas que mapear ni rechazar.
- **F1.2 · Recorrido autenticado con tu cuenta en `/crono`.** Lo hacés vos desde el celular o yo con tu sesión abierta en el navegador del Gentle Shell, sin crear ni modificar datos:
  1. `/respuestas`: se ven las reuniones próximas primero y el contador coincide con las tarjetas.
  2. `/personas` y `/mi-area/equipo`: los botones «Agregar» y «Quitar» aparecen solo para quien puede usarlos.
  3. Canciones: «Eliminar canción» no aparece para quien no es Responsable de Música ni Administración.
  4. Administración › Solicitudes: la aprobación de miembro y de líder muestra el rol correcto.
- **F1.3 · Prueba de escritura controlada.** Aprobar un miembro y un líder, alta y baja de un integrante de equipo, intento de editar `permission_grants` por la API para ver que la guarda responde «Forbidden». Se hace primero en local (o en un preview) con datos de semilla: si algo sale mal, no queda basura ni se toca nada real. En producción solo con tu OK explícito, en una organización que no sea la real o con una persona de prueba que se borra después.
- **F1.4 · Prueba en un celular real** (los pendientes de `PENDIENTES.md` línea 18): primer puesto de un equipo, tocar un día vacío del calendario, permisos de Música y Multimedia. Se hace con vos en mano; yo preparo la lista de pasos y el formulario para anotar resultados.

### Fase 2 — Decisiones tuyas (un solo formulario, sin código hasta que respondas)

- **F2.1 · P10:** ¿el editor de reuniones y En vivo pasan a la pantalla Estándar?
- **F2.2 · P11:** ¿el calendario de escritorio usa el mismo punto neutro que el celular?
- **F2.3 · P9, lo que quedó abierto:** #375 fijó que crear, renombrar y reactivar usan «asignar» y que desactivar y borrar son solo de Administración. Falta confirmar si «Asignar puestos» de Programa maneja la nómina de todos los equipos o solo la de los suyos.
- **F2.4 · Commits con `Co-Authored-By`:** en `main` hay 15 desde el 09/12. ¿Se reescriben o se dejan? Mi recomendación es dejarlos: reescribir historia ya publicada rompe todas las ramas y los PR abiertos, y solo se gana una historia más prolija. Decide el propietario.
- Cómo: formulario `gentle_ui` con las cuatro preguntas, cada una con su opción recomendada y su costo. Se registran las respuestas en `docs/DECISIONS.md`.

### Fase 3 — Seguridad: seguimientos de la revisión de #369 (rama `fix/seguimientos-rls`)

- **F3.1 · Caso de borde de «Manejar integrantes» con `assign` derivado.**
  - Hallazgo: en `20270106130000`, la política de alta en `team_memberships` usa `can(org,'assign')`; sugerido `private.has_org_roster_rights`.
  - Cómo: RED en `tests/integration/` con un usuario que tiene `assign` derivado de un rol de área pero no «Manejar integrantes»: debe fallar el alta directa. Si ya falla bien, cerrar con la evidencia. Si pasa, migración nueva y aditiva que reemplaza la política.
  - Riesgo: alto (RLS). Verificador independiente, revisión nativa y OK tuyo antes de producción.
- **F3.2 · Caso positivo del dueño del ensayo** en `tests/integration/music-rehearsal-scope.test.ts`. Hoy solo se prueba que quien no es dueño queda afuera. Agregar que el dueño del ensayo sí puede escribir. Solo pruebas; si falla, es un defecto real y pasa a F3.1.
- **F3.3 · Ficha `/personas/[id]` y `remove_area_member`.** Siguen con la regla vieja de «asignar». Alinearlos con `can_edit_team_list`: RED con un componente por facultad («Asignar puestos» solo, «Manejar integrantes» solo), luego mostrar y permitir con la misma regla que la base.
- **F3.4 · `private.roster_person_active`** es `security definer` con `grant` a `authenticated`. Ya confirmé que la Data API alojada no expone `private` (solo `public` y `graphql_public`). Falta decidir si se revoca el `grant` directo y se llama solo desde funciones; hacerlo con RED que pruebe que una llamada directa por la API es imposible.
- **F3.5 · Etapas de `PLAN-PERMISOS.md`:** revisar cuáles de las 9 etapas se cubrieron con #361–#366 y #369 y anotarlo; las que queden son nuevas tareas.

### Fase 4 — Aplicación: pequeños ajustes

- **F4.1 · Afinar el aviso de lectura incompleta de `/respuestas`.** Hoy `src/lib/respuestas.ts` marca «No pudimos cargar todas tus asignaciones» al recibir exactamente 100 filas, aunque las omitidas sean solo pasadas. Cambiarlo a «hay 100 o más reuniones próximas» (contando `m.date >= today`). RED: ampliar `tests/respuestas-page.test.ts` con un mock que devuelva el orden real de la base (próximas primero).
- **F4.2 · P13: un solo control de paginación en Canciones. Ya resuelto en código.** «Ver las N restantes» ya no existe en `src/components/songs/songs-library.tsx`: hay un solo control «Anterior / Siguiente» con el contador «Página N · 1–10 de 120» (usa el total real de #374). Solo falta medir a 360 px, claro y oscuro (`medir-aire`); si no hay huecos fuera de regla, se cierra con esa tabla.
- **F4.3 · P14: corregir `ROLES-V2.md` §5 y la línea de vista de escenario en `docs/DECISIONS.md`.** Primero leer ambas y comprobar contra el código; si ya coinciden, cerrar el ítem con esa evidencia.
- **F4.4 · «Ver» y «Equipos» sin `?volver=`.** Hallazgos 1.1 a 1.7 de `docs/auditoria-pantallas/07-reunion.md`: pasar `?volver=` y verificar con la prueba de navegación existente.
- **F4.5 · Enlaces de «Contenido por equipo»** a 32 px de alto (regla: 44 px): subir el área táctil con CSS y medir con `scripts/auditar-diseno.mjs`.
- **F4.6 · Mensaje «Reunión pasada» en Avisos:** reuniones pasadas siguen pidiendo «Confirmar» (hallazgo medio del 09/12). Con #378 el orden ya no las prioriza; falta ocultar su botón o mostrarlas como informativas.

### Fase 5 — Diseño primero (sin código hasta que apruebes)

- **F5.1 · P12, wireframes:** pantalla de deshacer para letras, repertorio y acordes (la base está en #355) y «Manejar integrantes» en `/mi-area/equipo`. Se hacen en el canvas (`gentle_design`) con 2–3 variantes cada una y esperan tu aprobación.
- **F5.2 · P15, «Material desde el bloque del programa»:** pasar el enlace o la letra a Multimedia sin salir del programa y un botón «Pedir algo a…» desde Multimedia que abra un Pedido con la reunión y el bloque cargados. Primero diseño y recorrido, después un documento ODD propio con su tamaño; probablemente requiere migración (Pedidos son de texto, sin adjuntos).
- **F5.3 · Revisión completa de `/cronograma/[id]`:** cómo funciona hoy, bloques y subbloques, y los circulitos de la línea del cronograma que se superponen. Es un informe de hallazgos antes de tocar nada.

### Fase 6 — Dependencias y herramientas

- **F6.1 · #328 (Dependabot, 19 paquetes).**
  1. Aclarar primero el número: `PENDIENTES.md` registra «183 pasan, 2 fallan, 21 saltadas», no 21 que fallan. En un worktree desde `main`, correr los E2E autenticados y fijar la lista exacta de las que fallan y de las saltadas (con su motivo); separar las que dependen del esquema local desactualizado (se resuelve con `supabase migration up`, sin reset) de las que son de la prueba.
  2. Arreglar las que fallan, cada una con su RED, en PR propios; las saltadas solo si su motivo ya no vale.
  3. Dividir #328 en grupos: herramientas (ESLint, Prettier, Vitest, knip, tipos, `@vitest/coverage-v8`) y después Playwright y PGlite; Next, Tailwind y supabase-js al final, uno por vez.
  4. Cada grupo: `verify`, `verify:push` y los E2E; sin mezclar con otro trabajo. Al terminar se cierra #328 con un comentario que explica la división.
  - Riesgo: medio. Decide: yo propongo; vos aprobás cada fusión.
- **F6.2 · Hook del checkout raíz.** El raíz (`feat/migrar-4-pantallas`) conserva el `pre-push` viejo, sin recibos. Dejar documentado que se publica con el hook del worktree. Cambiar la rama del raíz es decisión tuya porque tiene borradores.
- **F6.3 · Vigía.** El falso aviso de Playwright sigue sin causa confirmada. Dejar el registro por PID del aviso (pid, ppid, CPU acumulada) la próxima vez que aparezca, sin cambiar umbrales.

### Fase 7 — Limpieza local (con tu OK porque borra)

- Listar worktrees y ramas con `git worktree list`, `git branch --merged origin/main` y `gh pr list --state merged`; mostrarte la lista exacta antes de borrar cualquier cosa. `git branch --merged` no detecta las ramas fusionadas con squash (por ejemplo, las `permisos-etapa*`): la fuente de verdad es `gh pr list --state merged`, cruzada por nombre de rama.
- Antes de borrar un worktree, revisar `git status` en él: no se borra ninguno con cambios sin commit (como `.worktrees/auditoria-rls`, ver F0.1).
- Candidatos conocidos: copias `crono-integracion`, `crono-main-e2e`, la rama `test/integracion-10-12`, los worktrees de ramas fusionadas y los directorios temporales `/tmp/crono-*`.
- La base local de Colima queda como está; no se resetea.
- No tocar los borradores del checkout raíz ni las ramas `docs/revision-celular` y `feat/escritorio-flujo`, que están sin revisar.

## Orden recomendado

1. F0 (estado al día, un solo PR), porque ordena todo lo demás.
2. F1.2: es lo único que aún no vimos funcionando en producción (F1.1 ya está cerrado).
3. F2: las decisiones destraban F4 y F5.
4. F3 antes que F4, en ramas separadas, de a una: un error de permisos deja hacer cosas a quien no debe; los ajustes de F4 solo molestan.
5. F5 (diseño) mientras esperás las decisiones.
6. F6 y F7 al final, porque son de mantenimiento.

## Qué no entra en este plan

- Aplicar migraciones a producción sin tu OK.
- Reescribir historia publicada.
- El límite de la aplicación de 100 reuniones queda cubierto por #378 más F4.1.

## Log

**L1** — «decime qué es lo que falta de lo que hicimos al primero, de la auditoría que hiciste al principio.» Se comparó el plan original (P1–P15, memoria 3652) con `main` en `0e5ceeb`: P1–P8 hechos; P13 parcial; P9 resuelto en parte; P10–P12, P14 sin confirmar y P15 sin diseño.

**L2** — «Armame un plan y déjalo en un comit, detallado, paso a paso, lo que hay que hacer y cómo lo harías. nombre del commit faltafinal» Plan escrito en este archivo; un único commit local, sin publicar.

**L3** — 11/12/2026, «Sí, corregilo» (tras cotejar el plan con producción y con `main` en `0e5ceeb`). Producción tiene aplicadas todas las migraciones hasta `20270106180000`, sin diferencias con local. Cambios: F1.1 cerrado (0 solicitudes en producción); F4.2 ya resuelto en código, solo falta medir; F6.1 corregido (2 fallan, 21 saltadas); F0.3 son dos líneas sueltas; F0 en un solo PR; rescate del `STATUS.md` sin commit antes de la Fase 7; ramas con squash vía `gh pr list`; F3 antes que F4; F1.3 primero en local.

**L4** — 11/12/2026, «Andar arrancando, pero con sub-sesiones con Sonet 5.5. Y cada vez que termines, hace commit. Si hay varias que podés hacer juntas sin sobrecargar la máquina, mandale.» Tres sesiones en paralelo (documentos, seguridad, ajustes), con las tareas pesadas de a una por el candado `/tmp/crono-heavy.lock`. Todo en ramas locales desde `0e5ceeb`, sin push ni PR:

| Ítem | Rama | Commits | Evidencia |
| --- | --- | --- | --- |
| F0.1–F0.3 | `docs/estado-11-12` | `44d7d56`, `9ba8481`, `0ebbf87`, `c5a2b69` | `prettier --check`, `git diff --check` |
| F3.5, F6.2 | `docs/revision-permisos-roles` | `58eef7e`, `de4080e` | idem; quedan abiertas las etapas 6 y 9 y parte de la 4 y la 8 |
| F4.3 | — | — | ya coincidía con el código; sin cambios |
| F3.2 | `test/rehearsal-owner-writes` | `40607b6` | prueba nueva verde a la primera; no hubo defecto |
| F3.1 | `fix/roster-insert-rights` | `ab809ab`, `9a120c1`, `eccda78` | RED 1/7 → GREEN; `verify` verde; `rls-reviewer` sin bloqueantes; verificador independiente PASS (46/46 enfocadas); migración `20270106190000_roster_insert_policy_roster_rights` pendiente de OK para producción |
| F3.3 | `fix/personas-roster-rule` | `7235378` | RED 4 fallas → GREEN 49/49; `verify` verde; sin migración (`remove_area_member` no usaba la regla vieja) |
| `/personas` (nuevo, mismo defecto) | `fix/personas-list-roster-rule` | `681da2a` | RED 1 falla → GREEN 32/32; `verify` verde |
| F4.1 | `fix/respuestas-upcoming-cap` | `e857e4b` | RED 1/36 → GREEN; `verify` verde |
| F4.6 | `fix/avisos-past-meeting` | `0604b32` | RED 1/35 → GREEN; `verify` verde |
| F4.4 | `fix/reunion-volver` | `ec4b688` | 1.2–1.7 ya resueltos en `main`; RED 5 → GREEN 72/72; `verify` verde |
| F4.5 | `fix/contenido-equipo-touch` | `9eb2ad0` | medido 32 → 44 px; `verify` verde |
| F4.2 | — | — | medido a 360 px, claro y oscuro: sin huecos fuera de regla; sin cambios |

**L5** — 11/12/2026, «Sí, ensayo» y «Sí, aplicá». Producción ya tenía `20270107090000_lyrics_review_changes` (PR #379, abierto), así que el dry-run se hizo en una copia temporal con ese archivo y `--include-all`: listó solo `20270106190000_roster_insert_policy_roster_rights.sql`, sin semillas ni roles. Aplicada con `supabase db push --linked --include-all --skip-vault --yes`. Solo lectura después: el historial muestra `…06180000`, `…06190000` y `…07090000`, y `insert_rows` de `team_memberships` usa `has_org_roster_rights`. Revisión nativa aprobada antes de aplicar. Hay que fusionar #379 antes de publicar migraciones desde `main`.

**L6** — 11/12/2026, «Sí, fusioná». Sesión de entrega (Sonnet, rama de worktree `claude/entrega-cd2ec3`) en marcha: fusiona de a una, primero #379 (head `d52ac38`) y después, en orden, `fix/roster-insert-rights`, `test/rehearsal-owner-writes`, `fix/personas-roster-rule`, `fix/personas-list-roster-rule`, `fix/respuestas-upcoming-cap`, `fix/avisos-past-meeting`, `fix/reunion-volver`, `fix/contenido-equipo-touch`, `docs/revision-permisos-roles` y `docs/estado-11-12` (último). Por rama: `git switch -c entrega/<x> <rama>`, rebase sobre `origin/main`, `verify` + `verify:push` con el candado `/tmp/crono-heavy.lock`, push con el hook del worktree y keepalive, PR, `gh pr merge --squash --match-head-commit`. Al cerrar: dry-run de `origin/main` contra producción debe decir «nada para aplicar». Para retomar: mirar `gh pr list --state merged` y `git log origin/main` para ver por dónde iba; seguir con la siguiente rama de la lista.

Pendientes después de la entrega: mensaje del alta unificada al fallar por permisos; reforzar las pruebas de F3.1 (observaciones R3-001 a R3-003 de la revisión nativa); F3.4; F1.2, F1.4, F2 y F5 con el propietario; F6.1; F7 (limpieza, con OK). Este archivo vive en la rama `claude/distracted-pasteur-aa1e0e` (commits `cfe0397` en adelante), no en `main`.

Abierto nuevo: el alta unificada responde «Revisá la conexión y reintentá» también cuando la base la rechaza por permisos (`src/app/(interno)/personas/create-actions.ts:108-112`). Falta: OK para la migración en producción, decisión sobre ese mensaje, y publicar y fusionar las ramas de a una.

**L7** — 11/12/2026, «No hace falta» (sobre mirar el deploy de Vercel) y «escribilo en emgram y en el commiit». Entrega terminada: #379 y las diez ramas fusionadas en `main` por squash, PR #379 a #389, último `882ddca`. Dry-run de `origin/main` contra producción: «Remote database is up to date». El deploy de Vercel de `882ddca` no se revisó, por decisión del propietario. Único PR abierto: #328 (dependencias). Pendientes: mensaje del alta unificada que dice «Revisá la conexión» cuando el rechazo es por permisos (`src/app/(interno)/personas/create-actions.ts:108-112`); reforzar las pruebas de F3.1 (R3-001 a R3-003); F3.4, F1.2, F1.4, F2 y F5 con el propietario; F6.1 (#328); F7 (limpieza, con OK).
