# Matriz de evidencia — Crono Unidos

**Fecha:** 06/11/2026

**Propósito:** reconciliar la documentación con el código real en modo evidencia. Cada afirmación documental se contrasta contra el código, las migraciones y las pruebas que el explorador confirmó, y se marca en tres ejes: **implementación** (implementado / parcial / ausente), **verificación** (verificado / sin_verificar / bloqueado) y **entorno** (local / github / desplegado).

**Método:** modo evidencia, sin re-verificar hallazgos ya confirmados por el explorador. Las afirmaciones operativas que solo constan en registros (Supabase remoto, Vercel, smoke HTTP) se marcan como **«verificado por registro operativo, NO reproducible local»**, no como falsas. Las correcciones aplicadas son aditivas: nunca se reescribe alcance aprobado ni se borra texto histórico.

## Afirmaciones vigentes (features y pendientes de `docs/STATUS.md`)

| Afirmación documental | Evidencia en código | Pruebas y resultados | Estado real | Corrección necesaria |
| --- | --- | --- | --- | --- |
| Roles por equipo y área Programa ([STATUS.md](../STATUS.md), [DECISIONS.md](../DECISIONS.md), PR #121) | 20 migraciones `supabase/migrations/20261103090000`–`20261103092100`; predicados en `private`; menú y «Mi área» leen `area_key='program'` en vez de `special_roles(production)` | `npm run test:rls` 57 archivos / 615 pruebas; `npx vitest run` 213 archivos / 1677; RED observado por slice; diferenciales con 0 diferencias | implementado · verificado · desplegado (migraciones aplicadas a Producción por registro operativo) | ninguna |
| Paleta Everforest ([STATUS.md](../STATUS.md), PR #124) | `src/app/tokens.css` + espejo `src/lib/design-tokens.ts` | build, vitest, typecheck, lint; `tests/design-tokens.test.ts` | implementado · verificado · desplegado (falta revisión visual completa de todas las pantallas) | [IMPLEMENTATION-NOTES.md](IMPLEMENTATION-NOTES.md) congela la paleta previa `#163c53` → banner |
| Invitaciones sin fricción T1–T6 ([STATUS.md](../STATUS.md), PR #140) | migraciones `20261105030000`–`20261105070000` y `20261106031058_team_request_fk_indexes_and_policy_initplan`; RPC de bandeja y resolución; RLS de solicitudes | `NEXT_BUILD_DIR=.next-local-review npm run check` 2327/2327 (lint, tipos, formato, tests y build); pruebas focales de bandeja/solicitudes; revisión independiente de seguridad T4 aprobada | implementado · verificado · desplegado (migraciones aplicadas al remoto por registro operativo) | [invitaciones-sin-friccion.md](../../odd/tasks/invitaciones-sin-friccion.md) decía «solo PGlite, sin aplicación remota» → nota aditiva |
| Perfil, foto, contraseñas e invitaciones ([STATUS.md](../STATUS.md), PRs #113, #116–#123) | migración `20261103120000_profile_completion`; `complete_my_profile`; bucket privado `avatars`; migración `20261104100000_invitation_preapproval`; `claim_my_invitation` | 17 pruebas SQL real + unitarias de perfil/avatar/pendiente/plantilla; **sin E2E** (no hay Supabase local en sesión) | implementado · verificado (parcial) · desplegado (migraciones 03120000 y 04100000 aplicadas al remoto por registro operativo) | ninguna |
| Repertorio y pedidos, slice 7 ([STATUS.md](../STATUS.md)) | migración `20261105010000_music_library_reader.sql`; RPC de búsqueda y RLS con `private.is_music_writer` | 1549 unitarios / 196 archivos y 678 integración / 62 archivos verdes; tests RLS/RPC/UI focales | implementado · verificado · desplegado | ninguna |
| Personas / directorio, slice 8 ([STATUS.md](../STATUS.md)) | migración `20261105020000_collaborator_people_directory.sql`; directorio read-only con RLS de filtrado | 1549 unitarios / 195 archivos y 682 integración / 63 archivos verdes; RLS comprueba compañeros/responsables/admins/roles denegados/tenant | implementado · verificado · desplegado | ninguna |
| Lector offline y PWA sin conexión ([STATUS.md](../STATUS.md)) | `/offline.css` generado de `src/app/tokens.css`; worker `v7`; HTML respeta claro/oscuro/sistema | 1500 unitarios / 190 archivos y 677 integración / 62 archivos verdes; tres builds de producción; navegador integrado con fallback `/inicio`; **E2E CLI bloqueado** por `EPERM` | implementado · verificado (parcial) · desplegado (E2E mobile/desktop sin verificar) | ninguna |
| Menú de cuenta y avatar ([STATUS.md](../STATUS.md), seguimiento local 05/11) | menú con Mi espacio / Mis datos / Cerrar sesión; avatar con foto firmada o iniciales | 9 pruebas nuevas de menú/avatar con dependencias simuladas; 22 tests focales; 2232 generales | implementado · verificado · local (falta sesión real, teclado/foco y móvil) | ninguna |
| Pruebas locales de invitaciones — pendiente ([STATUS.md](../STATUS.md)) | — | `supabase status` falla (socket Docker de Colima ausente); disco host 5,2 GiB libres (98 %) | pendiente · bloqueado · local (no equivale a tests autenticados locales) | ninguna |

## Afirmaciones operativas «registradas, no reproducibles local»

Estas constan en registros operativos, no en artefactos del repositorio; se marcan como **«verificado por registro operativo, NO reproducible local»**, no como falsas.

| Afirmación documental | Evidencia en código | Pruebas y resultados | Estado real | Corrección necesaria |
| --- | --- | --- | --- | --- |
| Migraciones aplicadas al Supabase remoto `ivmhgizuofxdvvvzdxnl` (sa-east-1) | migraciones versionadas en `supabase/migrations/` | ledger remoto igualado a las versiones del repo; RLS habilitado, lectura anon denegada, sin escrituras autenticadas directas | verificado por registro operativo, NO reproducible local | ninguna |
| Deployment Vercel `Ready` + alias `unidos.digital` | — | deployment `dpl_5PAkwbWPNzhKMeARUmdVp5kkNLBC` `Ready`; check Vercel del merge #140 pasó | verificado por registro operativo, NO reproducible local | ninguna |
| Smoke HTTP 200 en `/crono/` y `/crono/ingresar` | — | sin sesión: `/crono/` y `/crono/ingresar` 200; `/crono` redirige | verificado por registro operativo, NO reproducible local (no prueba recorridos autenticados) | ninguna |
| `npm run check` 2327/2327 | — | `NEXT_BUILD_DIR=.next-local-review npm run check` pasó lint, TypeScript, formato, 2327/2327 tests y build | verificado por registro operativo, NO reproducible local | ninguna |
| Revisión de seguridad T4 «aprobada» | RPC devuelve solo etiquetas/id pendientes; política directa limita lectura a solicitante/Admin | revisión independiente de seguridad aprobada | verificado por registro operativo, NO reproducible local | ninguna |
| GitHub Actions apagado (03/11/2026) | `.github/workflows/ci.yml` | sin runners (`runner_id: 0`) desde el 02/11; decisión del propietario | verificado por registro operativo, NO reproducible local | ninguna |
| Estado Colima / disco | — | Colima detenido; disco host 98 % usado (5,2 GiB libres) | verificado por registro operativo, NO reproducible local | ninguna |
| Claims de `PRODUCCION-CHECKLIST.md` (SMTP Brevo, Infisical, GoDaddy/Cloudflare) | — | constan solo en el checklist; sin verificación reproducible desde el repo | verificado por registro operativo, NO reproducible local | ninguna |

## Discrepancias corregidas

1. **`STATUS-HISTORIAL.md`**, entrada «Auditoría UX/UI slices 0–9 (04–05/11)» afirmaba «sin push, PR, merge, despliegue», pero [STATUS.md](../STATUS.md) registra esos slices fusionados a `main` vía PR #139 el 05/11. → **Corregido:** nota posterior fechada (06/11/2026) en la entrada, sin borrar el texto original.
2. **`PRD.md`** describe el modelo de roles previo a 03/11 (planificador/responsable/integrante, §6) sin nota de reemplazo; el modelo vigente está en [DECISIONS.md](../DECISIONS.md). → **Corregido:** banner corto al inicio apuntando a [DECISIONS.md](../DECISIONS.md) y [STATUS.md](../STATUS.md); cuerpo del PRD intacto.
3. **`odd/tasks/invitaciones-sin-friccion.md`** (T6 / L14) decía «migraciones solo PGlite, sin aplicación remota»; [STATUS.md](../STATUS.md) 06/11 las registra aplicadas al Supabase de producción. → **Corregido:** nota aditiva (L15) en el log de la tarea con el estado posterior.
4. **`IMPLEMENTATION-NOTES.md`** congelado a Sprints 0/1: paleta `#163c53` y estructura de arranque desactualizadas (hoy Everforest/`tokens.css`). → **Corregido:** banner corto «histórico congelado a Sprints 0/1; ver ARCHITECTURE.md / DATABASE.md / STATUS.md».
5. **`odd/tasks/invitaciones-sin-friccion-PROMPT.md`** referencia un path obsoleto (`/Users/damian/Documents/ChatGPT/Crono Unidos`). → **Solo registrado** (artefacto histórico, no editado).

## Estructura documental

Referencia única por tema (mapa confirmado por el explorador):

- **Estado actual (source of truth):** `docs/STATUS.md` + `docs/STATUS-HISTORIAL.md` (append-only) + `odd/tasks/*.md`.
- **Alcance:** `docs/PRD.md` (histórico MVP) + `docs/DECISIONS.md` (roll-forward, con marcadores «Reemplazado el 03/11/2026»).
- **Roadmap:** `docs/ROADMAP.md` (sprints cerrados) + `docs/ROADMAP-V2.md` (futuro, nada implementado por diseño).
- **Técnico:** `docs/ARCHITECTURE.md` + `docs/DATABASE.md` (vivos) vs `docs/archivo/IMPLEMENTATION-NOTES.md` (congelado a Sprints 0/1).
- **Histórico / archivado:** `docs/archivo/PRODUCCION-CHECKLIST.md`, `docs/archivo/`, `docs/investigacion/`, `docs/wireframes/`.
