# Continuación de los arreglos de la auditoría UX/UI

> **Traspaso histórico:** los estados de rama, permisos y pendientes de este documento son de la auditoría de su fecha; los slices 0–9 se integraron según [STATUS.md](../STATUS.md). Para decisiones y estado vigentes consultar STATUS y DECISIONS.


Documento de continuidad. Estado al 05/11/2026: slices 0–9 construidos en la rama local `feat/ux-audit-fixes-2`, con límites explícitos en STATUS; sin push ni PR. El directorio pedido para Colabora se implementó en slice 8. A-08, FB-C-03, FB-D-01 y FB-E-02/03 quedaron resueltas por decisión del propietario.

## Fuentes (leer antes de tocar nada)

`AGENTS.md`, `docs/DECISIONS.md`, `docs/STATUS.md`, `DESIGN.md`, `src/app/tokens.css`, `output/handoff/BUILD-HANDOFF.md` (decisiones del propietario 1–8 y adenda H), informes A–F en `.claude/worktrees/audit-*/output/*` y `output/audit-final/report.md`. Cada informe trae `wireframes.html` (390 px): es la especificación visual.

## Reglas obligatorias

- Commits convencionales, **sin `Co-Authored-By` ni atribución de IA**. Slices de ~400 líneas cambiadas por área, con tests y docs; `docs/STATUS.md` se actualiza con cada cambio de estado.
- **No** push, PR ni merge a `main` sin pedido del propietario (`main` despliega en Vercel). No tocar los Supabase de caja-chica ni docu-media-us, ni GitHub Actions. Sin datos reales en semillas.
- Cambios de permisos/RLS: slice propio, migración reproducible en `supabase/migrations/` y prueba RLS.
- Colores solo desde `src/app/tokens.css`. UI en español; comentarios y commits en inglés.
- Decisión de producto sin resolver: **una sola pregunta** al propietario y esperar.
- Al cerrar cada slice: commits, resultados reales de tests y lo no verificado. Responder en español rioplatense.

## Hecho

- Slice 0: 17 commits de las ramas de auditoría B, F y E integrados.
- Slice 1 (`97cbd79`): componentes compartidos (fechas iOS, barra inferior, motivo con rango, hora 24 h, «Deshacer» 8 s, etc.).
- Slice 2 (`29aadf8`, `50180c6`): `material_capabilities`; el Responsable edita, comparte y ve cobertura de puestos de su equipo; Personas oculta para Colabora/Solo ve/Consulta; 404 único.

- Slice 3 (`be2c5f0`, `e9f07f3`): acceso y cuenta; límites en STATUS.
- Slice 4: envío/reenvío de revisión y error legible; verificación completa en STATUS.

## Continuación (en orden)

3. Acceso/cuenta (A): construido en dos unidades; `be2c5f0` protege demos y salida, más perfil/público. A-08 resuelto: exigir sesión, sin filtro nuevo de rol. `/salida` pide confirmar cuando hay sesión y solo anuncia cierre después del `signOut`. Ver STATUS para tests y límites (incluido simulador pendiente).
4. Cronograma/editor (B): FB-B-01/FB-H-07, ocultar «Enviar a revisión» sin borrador con cambios, texto «Primero editá el cronograma» y mapear `'Draft revision required'` en `readableError` (`src/lib/editor/model.ts`, `src/lib/editor/review.ts`).
5. En vivo/puestos/participantes/equipo (C): **construido y verificado con límites**; ver `docs/UX-AUDIT-SLICE-5.md`. FB-C-03 conserva 404 fuera de Admin/Responsable de Programa. Puestos compactos, ritmo/cierre legibles, C-09/FB-H-08 reproducido y corregido en `9b39e43`. En vivo disponible para Admin/Programa en reunión del día; FB-C-04/05 no reproducidos en el recorrido. 1524 unitarios, 677 integración, lint/tipos/formato/build y navegador autenticado verdes. Sin simulador ni suite E2E CLI completa. Colima autorizado e iniciado manualmente; seis contenedores de Crono restaurados a detenido, fixtures borradas y FK sin huérfanos.
6. Confirmaciones/cobertura/calendario/avisos (D): **construido con límites documentados en STATUS**. FB-D-01 resuelto: Solo ve/Consulta ven solo reuniones donde participan; sin ampliar permisos. FB-D-02 comprobado con Consulta. Falta verificar FB-D-04 con persona ficticia vinculada, avisos leídos/no leídos, símbolos de Confirmaciones en navegador y calendario de Consulta con participación; no declarar esas pruebas como aprobadas.
7. Repertorio/pedidos (E): **construido con límites**. FB-E-02/03 decididos por el propietario (05/11): Responsable y Colabora de Música leen la biblioteca; Pastor y rol Consulta pueden crear pedidos. RLS y test de migración `20261105010000_music_library_reader.sql`; interfaz existente E-01–E-11 ver informe en STATUS. Suite completa pasó. Sin recorrido autenticado de navegador en este sub-slice.
8. Personas/admin/Más (F): construido. Decisión del propietario 05/11: Colabora ve compañeros de sus equipos, Responsables de todos los equipos y Administración; solo datos de directorio. Migración RLS `20261105020000_collaborator_people_directory.sql`, con pruebas de acceso y datos privados preservados. UX F-01–F-07 preexistente en esta rama. Límites visuales/E2E en STATUS.
9. Cierre: construido con límites en STATUS. FB-H-13 no se reprodujo en el editor del build de producción a 390 px (sin «1 Issue», `nextjs-portal` ni desborde); FB-H-15 no se reprodujo en `/cronograma/contenidos` como Admin; `/feedback/admin` abrió y mostró estado vacío legítimo. El usuario Colabora con `operate_live` no se recorrió en UI: no se alteró el rol del fixture ni el vivo de otra reunión para simularlo. La suite E2E se intentó, pero Playwright quedó bloqueado antes de ejecutar por `EPERM` al borrar un directorio de `test-results`; sin E2E mobile/desktop certificado. Simulador/PWA tampoco verificados. STATUS conserva comandos y resultados.

No reproducidos hasta ahora (anotados en STATUS): FB-H-01, FB-H-06, desborde del menú «…».

La checklist consolidada de lo que resta certificar —incluidos recorridos de Colabora, simulador, PWA y E2E— está en [STATUS.md](../STATUS-HISTORIAL.md#pendientes-de-verificaci%C3%B3n-ux-sin-cambios-de-producto-autorizados). No hay un cambio de producto pendiente de decisión para estos slices.

## Verificación ampliada y offline (pedido posterior del propietario)

Se priorizó comprobar y corregir el aspecto offline sin resolver por inferencia los permisos del slice 5. La pantalla ya usa tokens vigentes y tema de la app; el worker `v7` incluye `/offline.css` público. Se verificaron en navegador la caída real del servidor en `/` y `/crono`, claro/oscuro, copia autorizada ficticia, cambio de tema entre pestañas y ocultación de una copia abierta al cerrar sesión en otra. Los resultados completos y límites están en STATUS. E2E CLI bloqueado antes de ejecutar por cierre del navegador (Chrome `SIGABRT`, Chromium de Playwright `SIGTRAP`); no declararlo verde. El intento de instalar Chromium descargó el navegador, pero terminó con EPERM al retirar `ms-playwright/__dirlock`; no forzar limpieza ni modificar permisos. La cobertura adicional se canceló sin informe al no avanzar; no hay porcentaje nuevo certificado.

## Cómo verificar

- Lint: `npx eslint src tests scripts` (`npm run lint` recorre `.claude/worktrees` y da miles de falsos errores). Además `npx tsc --noEmit`, `npx prettier --check`, `npm run build`.
- Tests: unitarios `npx vitest run --exclude "tests/integration/**" --maxWorkers=3`; integración `npx vitest run tests/integration --maxWorkers=2` (con más workers PGlite agota el tiempo; si un archivo da timeout de hook, correrlo solo con `--maxWorkers=1`).
- Las migraciones se prueban con PGlite (`tests/helpers/music-fixture.ts`: `createWorld()`, `as()`, `U`, `id()`). Las funciones `SECURITY DEFINER` públicas necesitan `search_path` vacío, sin execute para `anon` y guardia (`tests/integration/security-definer.test.ts`). Las privadas se revocan a `public, anon, authenticated`. Las migraciones que parchean funciones usan `pg_get_functiondef` + `replace` y fallan si no cambia nada.
- Visual: iPhone 17e (UDID `B44937D9-F69E-4FD7-B664-8FC101520D5E`, una sola sesión a la vez) y navegador integrado. Base local descartable: contenedor `supabase_db_cronounidos-e2e-disposable` (puerto 54322); la migración nueva se aplicó ahí con `docker exec -i … psql`. Usuarios de prueba `audit-ux-*@cronounidos.invalid` (admin, produccion, responsable, colabora, solove, consulta, sinrol, pendiente). Enlaces mágicos locales: API admin de Supabase local `generate_link` (`hashed_token`) → `/auth/confirm?token_hash=…&type=email`, y confirmar con el botón «Confirmar mi correo». El servidor de desarrollo lee su `.env` desde una copia fuera de `~/Documents` (macOS bloquea la lectura desde el proceso lanzado).
- `fetch` desde la página da falsos «404» en rutas con streaming: verificar navegando y leyendo `main`.
- `.claude/` y `.worktrees/` están sin seguir en git: no agregarlos.
