# Continuación de los arreglos de la auditoría UX/UI

Documento de traspaso entre agentes. Estado al 04/11/2026: slices 0–4 hechos con límites de verificación en STATUS; slice 5 en construcción; FB-C-03 resuelto: mantener 404 sin ampliar permisos. Rama local `feat/ux-audit-fixes-2` , sin push ni PR.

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
5. En vivo/puestos/participantes/equipo (C): **en construcción**; FB-C-03 resuelto por el propietario: conservar el 404 fuera del acceso de gestión de Admin/Responsable de Programa, sin ampliar permisos. Código en `5c5ed28`, `f3755c3`, `00c5401`, `6ec2f96` y unidad de motivo de equipo. Ver STATUS: 1522 unitarios, 677 integración y build verdes. Falta recorrido autenticado y reproducir FB-C-05. «En vivo» ya tiene tests para Admin/Programa en día de reunión; no ampliar a otros días por inferencia. Colima autorizado pero `colima start` bloqueado por `boot session ID: operation not permitted`: requiere arranque desde Terminal del usuario; no forzar limpieza/permisos.
6. Confirmaciones/cobertura/calendario/avisos (D): decisión abierta FB-D-01 (calendario para Solo ve/Consulta; `docs/DECISIONS.md` y los tests dicen «solo reuniones donde participa»). Colores D-05.
7. Repertorio/pedidos (E): decisiones abiertas FB-E-02/03 (Responsable de Música ve la biblioteca; «hacer pedidos» solo Pastor).
8. Personas/admin/Más (F), incl. FB-H-05 (`extraLinks` invertido).
9. Cierre: reproducir FB-H-13 (aviso «1 Issue» de dnd-kit) y FB-H-15 (`contenidos` lanza Error) en build de producción (si no se reproducen, anotar y cerrar); operar el vivo como Colabora con `operate_live`; abrir `/feedback/admin`; E2E mobile/desktop; STATUS.

No reproducidos hasta ahora (anotados en STATUS): FB-H-01, FB-H-06, C-09/FB-H-08, desborde del menú «…».

## Verificación ampliada y offline (pedido posterior del propietario)

Se priorizó comprobar y corregir el aspecto offline sin resolver por inferencia los permisos del slice 5. La pantalla ya usa tokens vigentes y tema de la app; el worker `v7` incluye `/offline.css` público. Se verificaron en navegador la caída real del servidor en `/` y `/crono`, claro/oscuro, copia autorizada ficticia, cambio de tema entre pestañas y ocultación de una copia abierta al cerrar sesión en otra. Los resultados completos y límites están en STATUS. E2E CLI bloqueado antes de ejecutar por cierre del navegador (Chrome `SIGABRT`, Chromium de Playwright `SIGTRAP`); no declararlo verde. El intento de instalar Chromium descargó el navegador, pero terminó con EPERM al retirar `ms-playwright/__dirlock`; no forzar limpieza ni modificar permisos. La cobertura adicional se canceló sin informe al no avanzar; no hay porcentaje nuevo certificado.

## Cómo verificar

- Lint: `npx eslint src tests scripts` (`npm run lint` recorre `.claude/worktrees` y da miles de falsos errores). Además `npx tsc --noEmit`, `npx prettier --check`, `npm run build`.
- Tests: unitarios `npx vitest run --exclude "tests/integration/**" --maxWorkers=3`; integración `npx vitest run tests/integration --maxWorkers=2` (con más workers PGlite agota el tiempo; si un archivo da timeout de hook, correrlo solo con `--maxWorkers=1`).
- Las migraciones se prueban con PGlite (`tests/helpers/music-fixture.ts`: `createWorld()`, `as()`, `U`, `id()`). Las funciones `SECURITY DEFINER` públicas necesitan `search_path` vacío, sin execute para `anon` y guardia (`tests/integration/security-definer.test.ts`). Las privadas se revocan a `public, anon, authenticated`. Las migraciones que parchean funciones usan `pg_get_functiondef` + `replace` y fallan si no cambia nada.
- Visual: iPhone 17e (UDID `B44937D9-F69E-4FD7-B664-8FC101520D5E`, una sola sesión a la vez) y navegador integrado. Base local descartable: contenedor `supabase_db_cronounidos-e2e-disposable` (puerto 54322); la migración nueva se aplicó ahí con `docker exec -i … psql`. Usuarios de prueba `audit-ux-*@cronounidos.invalid` (admin, produccion, responsable, colabora, solove, consulta, sinrol, pendiente). Enlaces mágicos locales: API admin de Supabase local `generate_link` (`hashed_token`) → `/auth/confirm?token_hash=…&type=email`, y confirmar con el botón «Confirmar mi correo». El servidor de desarrollo lee su `.env` desde una copia fuera de `~/Documents` (macOS bloquea la lectura desde el proceso lanzado).
- `fetch` desde la página da falsos «404» en rutas con streaming: verificar navegando y leyendo `main`.
- `.claude/` y `.worktrees/` están sin seguir en git: no agregarlos.
