# codigos-error-estables

Objetivo: que la app decida por `error.code` y no por el texto de los errores de la base. Rama del PR B: `fix/codigos-error-migracion-unica`, apilada sobre `fix/codigos-error-person-unavailable` (PR #499). Delivery: `stacked-to-main`. Runner: `vitest` (`npm test`, `npm run test:rls`), `npm run test:e2e:auth:local -- <specs>`, `npm run verify:push`. Traspaso de origen: `docs/handoff-codigos-error.md` (rama `docs/handoff-codigos-error`).

## Specs

- **S1.** «Hacé el PR B (una sola migración generada para todos los códigos restantes + tests de contrato) y después el PR C (cliente).»
- **S2.** «Probá todo contra el Supabase local real (no solo PGlite). NO apliques nada al Supabase de producción (Crono Unidos, `ivmhgizuofxdvvvzdxnl`) sin mi OK explícito.»
- **S3.** «No toques archivos compartidos (`globals.css`, `PENDIENTES.md`, `DESIGN.md`, `nav.ts`): anotá en el PR qué habría que agregar. Tareas pesadas de a una.»
- **S4.** Códigos: «Sin permiso (`Forbidden`, `Forbidden contacts/access/private data`, `Not allowed`) → `42501`». El resto, SQLSTATE `CU` + 3 dígitos (0xx transversales, 1xx disponibilidad y dotación, 2xx en vivo, 3xx editor y revisión, 4xx música, 5xx personas y equipos). La tabla es `DB_ERRORS`.
- **S5.** «La base **conserva el texto** y agrega `using errcode`. El cliente acepta código **o** texto viejo hasta que la migración esté aplicada en todos los entornos.»
- **S6.** Todo `exception when raise_exception` que dependa de un error recodificado pasa a `when sqlstate` en la misma migración. «Los `P0900` (`auto-assign conflict`) no se tocan.»
- **S7.** `Participant/Material/Repertoire version conflict` y `Lyrics/Repertoire/Chords changed since` (hoy 40001) pasan a códigos `CU` distintos.
- **S8.** Migración con `npm run migracion:nueva -- nombre`; generador `scripts/generar-migracion-codigos.mjs` idempotente. Ninguna migración versionada se edita.
- **S9.** Pruebas: contrato sobre el esquema final, comportamiento real por RPC, lista cerrada de handlers, negativos que muestran la falla, tabla antes/después desde `pg_proc`, y por PostgREST `code`, `message`, `hint` y estado HTTP.
- **S10.** La migración no cambia el comportamiento del cliente actual (supuesto propio: se verifica revisando cada comparación por `code` de `src/`).
- **S11.** Commits sin atribución de IA (AGENTS.md, regla 7). Verificar con `npm run verify:push`; no mergear; abrir PR y avisar.

## Tasks

- [x] **B1** · S4, S7, S10 · inline · inventario: mensajes que lee el cliente, funciones que los lanzan, handlers, comparaciones por `code`. Commit `2b8b88f`.
- [x] **B2** · S6, S9 · inline · tests de contrato en rojo. Commit `2b8b88f`.
- [x] **B3** · S4–S8 · inline · `DB_ERRORS` completo, generador y migración única. Commit `2b8b88f`.
- [x] **B4** · S2, S9 · inline · Supabase local real: RPC por PostgREST, antes/después, E2E por rol. Commit `2b8b88f`.
- [ ] **B5** · S2, S3, S11 · revisor `rls-reviewer` · revisión, `verify:push`, PR.
- [ ] **C1** · S1, S5 · PR C (cliente): `isDbError` en los sitios que leen texto.

## Log

- **L1** (16/12/2026). Pedido del propietario: «Sí, arrancá», en respuesta a «¿Sigo con el PR B del handoff?».
- 16/12: PR #499 abierto, `MERGEABLE`, 1 commit adelante y 0 atrás de `origin/main`. Supabase local detenido (Docker 29.5.2 activo).
- 16/12 B1: 316 textos en la base; el cliente lee 124 (más «Base team is locked», que queda por texto). Efecto de `42501`: `create_directory_person` rechazado entra en la rama de permiso de `personas/create-actions.ts`.
- 16/12 B2 (rojo): sin la migración, 6 de 16 tests fallan. Con la migración sin los parches de captura, fallan 3 (lista de capturas, `save_usual_meeting`, `repertoire_song_counts`). Con el registro viejo, falla el de textos.
- 16/12 B3: suite completa 28 fallas en 6 archivos que fijaban `P0001` o el vocabulario; corregidos y en verde. `team-formations` aplica su migración al final, así que repite la de códigos.
- 16/12 B4 (Supabase local nuevo): antes 7 `raise` con `40001` y 1046 sin código; después 446 con `42501`, 269 `CU` (114 códigos), 351 sin código (textos que la app no lee). `Material version conflict`: 500/`40001` → 400/`CU402`. `Forbidden`: 400/`P0001` → 403/`42501`. Segunda aplicación: mismas definiciones. E2E: 32 pasan, 2 omitidas.
- 16/12 revisión `rls-reviewer`: sin hallazgos críticos, altos ni medios. Bajo: `tests/real-local/support.mjs` no aceptaba `CU…` (corregido; ese arnés no se corrió). Si producción difiriera del repo, un texto no reconocido quedaría sin código: comprobarlo con una consulta después del apply.
