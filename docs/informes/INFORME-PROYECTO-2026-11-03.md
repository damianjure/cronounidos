# Informe del proyecto — Crono US · 03/11/2026

Fotografía del proyecto contrastada con el código de `main` (`f51c430`, PR #109, 02/11/2026 22:47 -03). Es un registro fechado: no se reescribe (convención de [docs/README.md](../README.md)). El estado vivo sigue en [STATUS.md](../STATUS.md); este informe lo contrasta con el código y ordena qué leer.

**Cómo leer las etiquetas de evidencia**

| Etiqueta | Significa |
| --- | --- |
| **[hoy]** | Lo ejecuté o lo conté el 03/11 con el comando indicado (§11). |
| **[código]** | Lo leí en el repositorio, sin ejecutarlo. |
| **[docs]** | Lo afirma un documento del proyecto; no lo comprobé. Se cita la fuente. |
| **[sin verificar]** | Sospecha con indicios; falta confirmarlo fuera del repo. |

El informe se escribió sin consultar Supabase ni Vercel. En una segunda pasada (03/11) hice **una única consulta de solo lectura** al ledger de migraciones del proyecto Crono para cerrar H4; todo lo demás que dice cómo está Production viene de [docs].

**Segunda pasada, 03/11:** en el mismo PR se atendieron H2, H3 y H4 (columna «Estado») y se dejó el repositorio coherente con que el propietario apagó GitHub Actions (H1). Las cifras de calidad siguen siendo las de `f51c430`.

**Tercera pasada, 03/11:** con la autorización del propietario se aplicaron en el mismo PR los grupos A y B de la limpieza (H5, H9, H12 y H15, columna «Estado»); motivo y cómo recuperar lo retirado: [DECISIONS](../DECISIONS.md#limpieza-del-árbol--03112026). Las tablas y cifras de este informe describen `f51c430`, antes de la limpieza.

## 1. Resumen

- **Qué es:** PWA en español (Next.js + Supabase) para crear, asignar, confirmar, publicar y operar en vivo las reuniones de Unidos para Servir, con feedback posterior privado. En Production desde el 22/10/2026 [docs: PRD.md].
- **El código está sano [hoy]:** lint, typecheck, 1484 tests y build pasan; cobertura 90,2 % de líneas sobre la lógica (umbral 80 %); 0 vulnerabilidades en dependencias de producción; 0 `any`, 0 `@ts-ignore`, 0 `TODO` en `src/`.
- **La seguridad está en la base [código]:** las 78 tablas tienen RLS; solo 2 funciones `SECURITY DEFINER` son ejecutables sin sesión y un test lo exige.
- **El problema es documental, no de código:** `STATUS.md` y otros documentos presentan como pendiente trabajo que ya está en `main`; hay 79 archivos `.md` en la raíz de `docs/` (36 son registros fechados) y 12 fuera del índice (§9–§10).
- **Sin comprobar:** PWA en dispositivo físico, vista escenario en proyector, E2E de Playwright (GitHub Actions está apagado, H1) y el estado real de Supabase/Vercel (§8).

| Área | Estado | Por qué |
| --- | --- | --- |
| Calidad del código | Bien | Verificaciones de §7 en verde; archivos muy grandes y una regla duplicada (§9, H5 y H11). |
| Seguridad de datos | Bien, con abiertos | RLS completa y contrato `SECURITY DEFINER` testeado; abiertos de §8 sin verificar. |
| Producto | En validación | Funcionalmente completo según PRD; falta aceptación física y piloto. |
| Operación y release | Atención | GitHub Actions apagado desde el 03/11 (H1); `main` sin protección de rama [docs]; respaldo fuera de la Mac pendiente [docs]. |
| Documentación | Atención | Estado desactualizado y duplicado; índice incompleto (§9, §10). |

## 2. Producto

Ciclo: **crear → editar → asignar → confirmar → publicar → operar en vivo → feedback** [docs: PRD.md §1].

- **Personas y permisos [código: `src/lib/area-roles.ts`]:** por área, Responsable e Integrante (valores `responsible`, `collaborator`, `viewer`; los dos últimos se muestran como «Integrante»); a nivel global, Producción, Consulta y Admin; fuera de la organización, invitado público.
- **Fuera de alcance sin aprobación nueva** [docs: AGENTS.md, PRD.md §14]: WhatsApp, ProPresenter y apps nativas.
- **Google:** quedó autorizado el 18/10/2026 [docs: DECISIONS.md] y está implementado pero apagado (`GOOGLE_AUTH_ENABLED=false` en `.env.example`, `src/lib/google-auth.ts`); activarlo requiere el cliente OAuth del propietario.

## 3. Arquitectura real

| Capa | Tecnología (versiones fijadas en `package.json`) | Dónde |
| --- | --- | --- |
| Interfaz y rutas | Next.js 16.4.3 (App Router, build con webpack), React 19.3.1, TypeScript 6.0.3 `strict` | `src/app`, `src/components` |
| Estilos | Tailwind 4.3.3; colores solo en tokens (lo exige `tests/design-tokens.test.ts`) | `src/app/tokens.css`, `src/app/globals.css` |
| Interacción | dnd-kit (core 6.3.1, sortable 10.0.0), Radix, sonner y react-day-picker; calendario propio. Schedule-X, `date-fns`, `temporal-polyfill` y `vaul` estaban instalados sin uso y se retiraron el 03/11 (H15) | `src/components/ui`, `src/components/editor`, `src/components/calendar/calendar-month.tsx` |
| Datos y auth | Supabase: Postgres, Auth, RLS, Realtime, Storage (`supabase-js` 2.118.0, `ssr` 0.12.7) | `supabase/migrations`, `src/lib/supabase/` |
| Lógica sensible | Funciones SQL (RPC) `SECURITY DEFINER`; reglas puras en TypeScript | `supabase/migrations`, `src/lib/staffing/coverage.ts`, `src/lib/editor/model.ts` |
| Sesión | Refresca la sesión, `Cache-Control: no-store`, revoca la cookie de copia offline si cambia el usuario, 503 si Auth no responde | `src/proxy.ts` |
| Segundo plano | 3 trabajos `pg_cron` (despacho de feedback, correo de feedback, recordatorios diarios); correo por Brevo, opt-in | migraciones, `src/app/api/internal/feedback-email/route.ts` |
| Tiempo real | Publicación `supabase_realtime` con 2 tablas: `meeting_live_state`, `assignment_notifications` | migraciones |
| PWA | `manifest.ts` (standalone, ícono maskable), `public/sw.js` (cachea solo 4 archivos del shell), copia offline de solo lectura | `src/app/manifest.ts`, `public/`, `src/lib/offline/` |
| Hosting | Vercel, región `gru1`; prefijo opcional `/crono` (`NEXT_PUBLIC_BASE_PATH`) | `vercel.json`, `src/lib/app-path.ts` |
| Pruebas | Vitest 5.0.5 con PGlite (aplica las migraciones reales en memoria), Playwright 1.64.1 + axe | `tests/` |

## 4. Mapa del código [hoy]

| Carpeta | Contenido |
| --- | --- |
| `src/app` | 46 páginas y 7 route handlers; 33 páginas en el grupo `(interno)` (uso diario con sesión); 24 archivos con server actions. Handlers: `api/calendario/mis-asignaciones`, `api/client-event`, `api/internal/feedback-email`, `api/offline/snapshot`, `auth/callback`, `auth/confirm`, `(interno)/recursos/[id]`. |
| `src/components` | 90 archivos (32 sueltos en la raíz); por carpeta: `ui/` (18), `editor/` (16), `directory/` (9), `live/` (5), `agenda/` (4), el resto de 1 o 2. |
| `src/lib` | 80 archivos. Núcleo: `nav.ts` (menú por rol), `area-roles.ts`, `reports.ts`, `last-admin.ts`, `access-request.ts`; subcarpetas por dominio (`editor/` con `plannedTimes`, `staffing/` con la cobertura, `live/`, `music/`, `offline/`…). `domain.ts` no lo importa nadie (H5). |
| `supabase/` | 108 migraciones (`20261014033407` → `20261102232629`), `seed.sql` ficticio, 3 plantillas de correo, `config.toml`. |
| `tests/` | 193 archivos Vitest (42 de integración contra PGlite) y 34 specs Playwright (12 sin sesión, 19 autenticados, 1 de subruta, 1 de latencia, 1 de carga). |
| `scripts/` | Arranque del E2E autenticado local, pruebas de carga y estrés, verificaciones de concurrencia. |
| `docs/` | 79 `.md` en la raíz (1,3 MB), 113 imágenes/PDF y carpetas de diseño, QA e investigación. |

Tamaño total: 260 archivos TypeScript/TSX en `src/` (30 208 líneas) más 4290 líneas de CSS global.

## 5. Datos y seguridad

| Control | Evidencia |
| --- | --- |
| RLS en todas las tablas | 78 tablas creadas (59 en `public`, 19 en `private`), ninguna eliminada; las 78 tienen `enable row level security` en alguna migración [código]. 154 sentencias `create policy` (incluye recreaciones). |
| Superficie anónima mínima | Solo `public_agenda(uuid)` y `public_now(uuid)` reciben `grant execute … to anon` en las migraciones [código]. |
| Contrato `SECURITY DEFINER` | `tests/integration/security-definer.test.ts` falla si una función expuesta no fija `search_path` vacío, si `anon` puede ejecutar algo fuera de esas dos, o si `authenticated` puede ejecutar una sin guarda explícita [código]. |
| Clave privilegiada solo en servidor | `SUPABASE_SECRET_KEY` se lee únicamente en `src/lib/supabase/admin.ts`, que importa `server-only`; lo usan 4 módulos de servidor [código]. |
| Nada secreto en el cliente | Solo hay 3 variables `NEXT_PUBLIC_*`: URL, clave publicable y prefijo de ruta [código]. |
| Cabeceras | CSP en `next.config.ts` sin `unsafe-eval` en producción; `unsafe-inline` documentado en [DECISIONS.md](../DECISIONS.md) [código]. |
| Caché de PWA sin datos de usuario | El service worker no cachea API, documentos autenticados ni respuestas RSC; al cerrar sesión borra sus cachés y la base IndexedDB `crono-offline` [código: `public/sw.js`]. |
| Datos de ejemplo | `supabase/seed.sql` y los datos demo son ficticios [código]. |
| Dependencias | `npm audit --omit=dev`: 0 vulnerabilidades [hoy]. |

## 6. Reglas de negocio → código → prueba

| Regla (PRD) | Implementación | Prueba |
| --- | --- | --- |
| Cobertura = requeridos confirmados / requeridos; rojo < 60 %, amarillo 60–89 %, verde ≥ 90 % solo sin críticos pendientes; sin posiciones, gris | `matrixSummary()` y `coverageProgress()` en `src/lib/staffing/coverage.ts` (leído: coinciden con el PRD); conteos en SQL (`20261016145232_sprint3_calendar_projection.sql`). Reportes repite 60/90 % sin la regla de críticos (documentado en STATUS 5.5b) | `tests/staffing.test.ts`, `tests/coverage-participants.test.ts`, `tests/positions-page.test.ts` |
| Horas del cronograma se recalculan desde el inicio y las duraciones | `plannedTimes()` en `src/lib/editor/model.ts`, usada por `meeting-editor.tsx` | `tests/editor.test.ts`, `tests/e2e/editor*.spec.ts` |
| Al duplicar, las confirmaciones vuelven a pendiente | Inserta asignaciones con `status='pending'` y `responded_at=null` en `20261014042412_meeting_editor.sql` | `tests/integration/editor.test.ts` (líneas 128 y 265) |
| Feedback a los 10 min del cierre efectivo, idempotente | SQL en `20261016192255_sprint5_feedback_requests.sql` (`closed_at + interval '10 minutes'`), función `private.dispatch_due_feedback()` y trabajo `pg_cron` por minuto | `tests/integration/live.test.ts` (cierre hace 10 min 1 s, despacho ejecutado dos veces) |
| Invitado solo ve actividad, horario y duración | `public_agenda`, `public_now` | `tests/integration/public-now.test.ts`, `rls.test.ts` |
| No quitar al último admin | `src/lib/last-admin.ts` (guardia de aplicación) | `tests/admin-last-admin.test.ts` |

Límite documentado: la guardia del último admin no es atómica; cerrarlo exige un trigger (migración sin autorizar) [docs: STATUS.md, entrada 3.4].

## 7. Calidad y verificación

Resultados del 03/11/2026 sobre `f51c430`, en Node 22.23.4 / npm 10.9.9 tras `npm ci --ignore-scripts`. El CI usa Node 24 [código: `.github/workflows/ci.yml`].

| Verificación | Comando | Resultado [hoy] |
| --- | --- | --- |
| Lint | `npm run lint` | Sin errores ni advertencias (36 s) |
| Tipos | `npm run typecheck` | Sin errores (26 s) |
| Tests | `npx vitest run` | **1484 pasan** en 193 archivos (135 s); incluye las migraciones reales sobre PGlite |
| Cobertura | `npm run test:coverage` | Líneas 90,15 %, sentencias 89,43 %, ramas 84,22 %, funciones 86,39 %; pasa los umbrales (80/80/80/75) |
| Build | `npm run build` con Supabase vacío, como el CI | Compila sin errores ni advertencias |
| Dependencias | `npm audit --omit=dev` | 0 vulnerabilidades |
| E2E Playwright | `npm run test:e2e`, `test:e2e:auth:local` | **No ejecutados.** Necesitan Chromium y, los autenticados, Supabase local con Docker. Los definía el CI, que hoy está apagado (H1) |

La cobertura mide solo `src/lib`, `src/app/api` y `src/app/auth/actions.ts` [código: `vitest.config.ts`]; los componentes y las páginas dependen de tests de página y de los E2E.

**Prácticas ya establecidas [código]:** versiones exactas fijadas y `package-lock.json`; TypeScript `strict`; hook `pre-push` (lint + tipos + tests) que se activa con `npm ci` vía `prepare`; CI definido en dos trabajos (`foundation` y `authenticated-local`; hoy apagado, H1); plantilla de PR con lista de verificación; `CODEOWNERS` sobre migraciones, CI, auth y service worker; Dependabot semanal agrupado; `SECURITY.md`; tests que protegen reglas transversales (tokens de diseño, CSS válido, contrato `SECURITY DEFINER`).

## 8. Estado de entrega

| Dónde | Qué | Fuente |
| --- | --- | --- |
| Production | Release del 29/10/2026 23:30: 23 migraciones aplicadas (ledger 106), Vercel `54784bb`, smoke anónimo correcto; **smoke autenticado del propietario pendiente**. Vercel despliega cada merge a `main` (`vercel.json` no lo desactiva), así que Production debería seguir a `main` | [docs: STATUS-HISTORIAL.md «Release en producción», GATES-AB-PRODUCCION-2026-10-29.md] [sin verificar hoy, salvo el ledger: consultado en solo lectura el 03/11, llega hasta `20261102232629`] |
| `main` | Rediseño por pantallas (fases 1–5, PR #53 a #66), densidad móvil A1–A3d (#96–#101), wireframes de alta fidelidad (#102), paleta «Papel y tinta», pulido posterior al despliegue, rendimiento y RLS (#105–#107). 108 migraciones | [código: `git log`, `src/app/tokens.css`] |
| Ramas | Solo `main` y la rama de esta sesión; no hay ramas de funcionalidad abiertas en el remoto | [hoy: `git branch -a`] |

**Abiertos que no se resuelven con código** [docs: REDISENO-PENDIENTES.md §3, GATES-AB-PRODUCCION-2026-10-29.md]:

- Validar en dispositivo físico: PWA instalada, vista escenario a 3 m en proyector, «Ceder a», «Cerrar reunión» y feedback posterior, y la pasada manual por rol.
- Decisiones del propietario: nombre definitivo de «Integrante»; si «Estirar 2 min» debe cambiar de verdad el tiempo (hoy solo envía texto, ver STATUS 4.4); tercera causa del PR 1.6 (exige contrato nuevo); trigger para el último admin.
- Operación: «Leaked password protection» de Supabase Auth desactivado (anotado el 29/10); copia del respaldo fuera de la Mac.

## 9. Hallazgos

Ordenados por impacto. «Estado» dice si este cambio ya lo resolvió.

| # | Prioridad | Hallazgo y evidencia | Acción sugerida | Estado |
| --- | --- | --- | --- | --- |
| H1 | Alta | **El CI de GitHub no está ejecutando nada desde el 02/11.** La última corrida verde del flujo «Verificación» es la #458 (02/11, 02:55 UTC, unos 20 min); no hubo ninguna verde después. Las 30 más recientes (#637 a #666, desde el 02/11 20:33 UTC) terminan en 3–10 s con los dos trabajos en `failure`, sin pasos ni logs, también las de `main` (#661 sobre `f51c430`, #664 sobre `89f6292`) y las de este PR (#665, #666) [hoy: API de Actions]. Un trabajo que cae en segundos sin ejecutar pasos apunta a que Actions no los está iniciando, como ya ocurrió por facturación el 29/10 [docs: GATES-AB-PRODUCCION-2026-10-29.md]; la causa no está confirmada porque no pude leer las anotaciones del check. Consecuencia: un PR en rojo hoy no dice nada sobre su código, y el «check requerido» que citan otros documentos no está protegiendo `main`. | Revisar en GitHub la facturación/límite de gasto de Actions. Mientras tanto, correr `npm run check` y los E2E en local antes de fusionar. | **Resuelto por decisión.** El propietario apagó GitHub Actions el 03/11 (lo informó él; no se pudo comprobar desde la API). Quedó en `DECISIONS.md`; `CONTRIBUTING.md` y la plantilla de PR exigen ahora la verificación local. El workflow se conserva, con una sola corrida por PR, por si se reactiva |
| H2 | Alta | **`STATUS.md` «En curso» mezcla lo fusionado con lo pendiente.** Dice que `feat/wireframes-alta` está «sin push», pero es el PR #102 ya fusionado; A1–A3d son #96–#101; «Sin PRs de fase 2 abiertos todavía» tras fusionar #66; las entradas 5.1 y 5.7 están duplicadas [código]. | Mover lo fusionado a [STATUS-HISTORIAL.md](../STATUS-HISTORIAL.md) y dejar solo lo abierto, como indica su propia sección «Reglas de mantenimiento». | **Hecho.** Lo fusionado pasó al historial sin perder detalle (se omitieron dos versiones previas de 5.1 y 5.7); `STATUS.md` queda con lo abierto y una nueva sección de decisiones |
| H3 | Alta | **`DATABASE.md` dice «no aplicadas al Supabase remoto»** en los títulos del paso 5 (línea 57) y del paso 6 (línea 163), pero esas migraciones (`20261030100000` a `20261031100600`, 23 archivos) se aplicaron el 29/10 [docs: STATUS-HISTORIAL.md]. | Corregir ambos títulos. | **Hecho,** y se corrigieron las demás marcas iguales del archivo («no aplicada», «solo local», «pendiente de aplicar»: líneas 19, 34, 73, 75, 123, 129, 165 y 180 del original) |
| H4 | Media | **Dos migraciones del 02/11 con estado contradictorio.** `STATUS.md` decía que el filtro de etiquetas (`20261102232629`) no estaba aplicado a ningún remoto, mientras los commits `88b9fc3` y `8ea87cb` igualaban los archivos «a su versión de producción». | Consultar el ledger y corregir `STATUS.md`. | **Hecho.** El ledger de producción (solo lectura, 03/11) incluye `20261102231842` y `20261102232629`: están aplicadas. Corregido en `STATUS.md` y `DATABASE.md` |
| H5 | Media | **`src/lib/domain.ts` no lo usa la app.** `coverage()`, `timeline()` y `resetConfirmations()` (52 líneas) solo se importan desde `tests/domain.test.ts` [hoy: búsqueda de importadores en todo el repo]. La regla que sí corre vive en `src/lib/staffing/coverage.ts`, en `plannedTimes()` y en SQL. El test «cobertura por puesto» pasaría aunque la regla real cambiara, y esas líneas suman al umbral de cobertura. `PRESENTACION-TECNICA-Y-PRODUCCION-2026-10-26.md` (línea 165) todavía lo cita como la implementación. | Quitar `domain.ts` y los casos de `tests/domain.test.ts` que lo usan (ese archivo también prueba `auth-validation` y `env`); la regla ya tiene su prueba en `tests/staffing.test.ts`. Es código: lo decide el propietario. | **Hecho.** Se quitó `domain.ts`; los límites exactos de color (60 % y 90 %) pasaron a `tests/staffing.test.ts` y el resto del test quedó como `tests/auth-validation-env.test.ts` |
| H6 | Media | **`ACCESS_REQUEST_ORG_SLUG` falta en `.env.example`.** Lo lee `src/lib/access-request.ts` y figura en `SETUP.md`; sin valor, la pantalla pendiente no ofrece «Solicitar acceso». | Agregar `ACCESS_REQUEST_ORG_SLUG=` al ejemplo (un guardia de agentes bloquea editar `.env*`: lo hace el propietario). | Pendiente |
| H7 | Media | **Índice incompleto:** 12 de 78 documentos no están en `docs/README.md`, entre ellos dos que `STATUS.md` cita como vigentes: `REDISENO-PENDIENTES.md` y `REVISION-TEXTOS-2026-10-30.md`. | Enlazar los vigentes; el resto es histórico. | **Hecho** para los vigentes y este informe |
| H8 | Media | **`README.md` raíz** enviaba «Qué queda pendiente ahora» a `PENDIENTES-2026-10-27.md`, que `docs/README.md` declara histórico. | Apuntar a `STATUS.md` y a §8 de este informe. | **Hecho** |
| H9 | Media | **Nombre provisorio y contenido a medias:** `ULTIMO-ULTIMO-ULTIMO.md` lista como pendientes las fases 2–5, que `STATUS.md` ya da por implementadas. | Renombrar (p. ej. `REDISENO-PENDIENTES-2026-11-01.md`), depurar lo cumplido y actualizar el enlace de `STATUS.md` línea 28. | **Hecho.** Ahora es [REDISENO-PENDIENTES.md](../archivo/REDISENO-PENDIENTES.md), con las fases 1–5 como hechas, la fase 6 y los pendientes abiertos |
| H10 | Media | **`main` sin protección de rama** [docs: README.md]; otros documentos hablan de un «check requerido» [docs: REDISENO-PENDIENTES.md]. Hoy el freno real es el hook local y `CODEOWNERS`, porque Actions está apagado (H1). | Revisar la configuración en GitHub y unificar lo que dicen los documentos. | Pendiente [sin verificar] |
| H11 | Baja | **Archivos muy grandes:** `meeting-editor.tsx` 1906 líneas, `live-console.tsx` 1093, `globals.css` 4290. Un merge ya dejó reglas CSS vacías y rompió el build sin romper tests unitarios (hoy lo cubre `tests/css-valid.test.ts`) [docs: STATUS.md]. | Extraer por partes dentro de los PR 3.x/4.x ya planeados. | Planificado en `STATUS.md` |
| H12 | Baja | **Node sin fijar:** README y CI piden Node 24, pero no hay `engines` ni `.nvmrc`. Hoy todo pasó en Node 22.23.4, lo que no cambia el requisito. | Agregar `engines` o `.nvmrc`. | **Hecho.** `.nvmrc` (24) y `engines.node >=24` |
| H13 | Baja | **Dependencias:** sin vulnerabilidades, 12 paquetes con versión nueva (casi todos parches/menores); `eslint` 9.39.5 figura como no soportado y hay mayores disponibles (ESLint 10, TypeScript 7, `temporal-polyfill` 1.x) [hoy: `npm outdated`]. | Dependabot cubre menores y parches; planificar los mayores aparte. | Sin acción inmediata |
| H14 | Baja | **Hallazgos menores de revisión:** regex de errores demasiado amplio en `src/lib/live/errors.ts`, `disponibilidad/page.tsx` ignora `directory.error`, `linkOwnPerson` reutiliza una clave de error, un helper E2E traga un timeout [docs: REDISENO-PENDIENTES.md §3]. | Abrir issues puntuales si siguen vigentes. | No verificado |
| H15 | Baja | **Material instalado o guardado sin uso aparente** [hoy: búsqueda de importadores en `src/`, `tests/`, `scripts/` y configuración]. (a) `@schedule-x/*` (×4), `temporal-polyfill` y `date-fns` no se importan en ningún lado; se instalaron a propósito el 26–27/10 con «instalar, no integrar» [docs: BOOTSTRAP-DESIGN.md] y el calendario actual es propio. (b) Cinco componentes shadcn sin importador ni referencia (`drawer`, `dialog`, `sheet`, `tabs`, `select`; unos 23 KB); `vaul` solo lo usa `drawer`. (c) `prettier` está instalado sin configuración ni script. (d) Dos ramas de Dependabot del 30/10 (`eslint` 10.13.0 y `typescript` 7.0.2) sin PR abierto. (e) Material pesado en el árbol: `docs/design` (unos 34 MB), `.impeccable` (25 MB), `docs/diagramas` (7 MB), `.agents` (6 MB) y `docs/qa` (3 MB), además de `odd/`, `qa/` y `design-system/`. | Decidir qué se quita. No se borró nada aquí: (a) y (b) son preparación deliberada y (e) es registro de diseño y herramientas. Si se quitan los componentes, quitar también `vaul`. | **Hecho en parte.** Borrados: (a), (b) con `vaul`, y de (e) `docs/design`, `.impeccable`, `.agents`, `odd/`, `qa/` y `design-system/`. `docs/diagramas` y `docs/qa` (ordenados después en `docs/producto/diagramas` y `docs/archivo/qa`) y (c) con configuración explícita de Prettier sin scripts ni reformateo (163 de 511 archivos no cumplen). (d) Las dos ramas de Dependabot las borró el propietario (el entorno de la sesión bloqueó el borrado) |

## 10. Qué leer y qué no

Hay 79 `.md` en `docs/`: 36 tienen fecha en el nombre y son registros de una pasada concreta, 43 no la tienen. Regla práctica: **para saber cómo está algo hoy, no sumar pendientes de documentos fechados** (lo dice también [docs/README.md](../README.md)).

| Necesito… | Leer |
| --- | --- |
| Estado y pendientes actuales | [STATUS.md](../STATUS.md), luego §8 de este informe |
| Alcance aprobado y por qué | [PRD.md](../PRD.md), [DECISIONS.md](../DECISIONS.md) (71 KB: buscar por encabezado) |
| Qué sigue del rediseño | [redisenio-2026-10/HANDOFF.md](../redisenio-2026-10/HANDOFF.md), [REDISENO-PENDIENTES.md](../archivo/REDISENO-PENDIENTES.md) (ver H9) |
| Arquitectura y base de datos | [ARCHITECTURE.md](../ARCHITECTURE.md), [DATABASE.md](../DATABASE.md) (ver H3), [IMPLEMENTATION-NOTES.md](../archivo/IMPLEMENTATION-NOTES.md) |
| Diseño e interfaz | [../DESIGN.md](../../DESIGN.md), `src/app/tokens.css`, [MOBILE-UX.md](../MOBILE-UX.md), [DESKTOP-EDITOR.md](../DESKTOP-EDITOR.md) |
| Textos de la interfaz | [REVISION-TEXTOS-2026-10-30.md](REVISION-TEXTOS-2026-10-30.md) (reglas de redacción y terminología) |
| Montar un entorno | [SETUP.md](../SETUP.md), [../.env.example](../../.env.example) (ver H6) |
| Publicar, volver atrás, operar | [PRODUCTION-RELEASE.md](../archivo/PRODUCTION-RELEASE.md), [RUNBOOK-VENTANA-RELEASE.md](../archivo/RUNBOOK-VENTANA-RELEASE.md), [RECUPERACION.md](../RECUPERACION.md), [PRODUCCION-CHECKLIST.md](../archivo/PRODUCCION-CHECKLIST.md) |
| Cómo contribuir | [../CONTRIBUTING.md](../../CONTRIBUTING.md), [../AGENTS.md](../../AGENTS.md), [../SECURITY.md](../../SECURITY.md) |

**No hace falta leer para trabajar hoy:** [STATUS-HISTORIAL.md](../STATUS-HISTORIAL.md) (200 KB, solo para rastrear una fecha), los sprints 0–5 y sus cierres, las revisiones `REVIEW-*`, los cierres `CIERRE-*`, las pasadas `UX-*` y [UNIFICACION-CODEX.md](../UNIFICACION-CODEX.md).

**Propuesta, no aplicada:** mover los registros fechados y los sprints a `docs/archivo/` dejaría unos 15 documentos vigentes en la raíz. No lo hice porque se cruzan muchos enlaces entre ellos y mover archivos exige corregirlos en el mismo cambio.

## 11. Repetir y mantener este informe

```sh
git rev-parse --short HEAD                  # commit evaluado
npm ci --ignore-scripts
npm run lint && npm run typecheck
npx vitest run                              # 1484 tests, ~2 min
npm run test:coverage                       # umbrales en vitest.config.ts
NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY= npm run build
npm audit --omit=dev
find src/app -name page.tsx | wc -l         # páginas
ls supabase/migrations | wc -l              # migraciones
```

- **Un informe nuevo por pasada,** con fecha en el nombre; el anterior no se edita. Lo vivo va en `STATUS.md`.
- **Cada cifra lleva su etiqueta de evidencia** (tabla del inicio). Si no se pudo comprobar, se dice.
- **No copiar contenido de otros documentos:** resumir en una línea y enlazar la fuente.
- **Al cerrar un hallazgo,** anotarlo en `STATUS.md` (regla de [AGENTS.md](../../AGENTS.md)) y dejarlo marcado en el informe siguiente.
