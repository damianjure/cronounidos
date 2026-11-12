# V2 — Cierre: verificación, paso a producción y detalles de diseño

Rama `chore/v2-cierre` (salida de `main`), sin push ni PR. Ruta: inline. Pruebas primero ante cada defecto; migraciones solo aditivas y revisadas por `rls-reviewer`.

## Specs

- S1 Docker y stack local de Supabase disponibles; si no, frenar y avisar.
- S2 `npm run verify -- --e2e --e2e-auth` en móvil y escritorio, claro y oscuro; E2E nuevas para las pantallas sin cobertura (Mi área, filtros, editor con autoguardado y respuesta perdida, publicación con revisión desactualizada, lector offline con cambio de cuenta, consola del vivo, invitaciones y /unirse, disponibilidad, vistas General / Mi equipo / Mi programa, Inicio, resumen de Programa, «Me encargo», ensayos, notas, predicador oculto, programas paralelos).
- S3 Concurrencia sobre Postgres real: dos que toman el control del vivo, dos «Me encargo» sobre la misma tarea, dos cuentas que canjean el mismo enlace. Gana exactamente una.
- S4 Predicador oculto con nombre testigo: ausente del PDF, del texto para compartir y de la copia offline para una cuenta sin permiso.
- S5 Accesibilidad: axe sobre pantallas nuevas, hallazgos validados a mano; colores solo en `src/app/tokens.css`.
- S6 Todo defecto: anotado aquí, arreglo con prueba, repetir la parte.
- S7 Ensayo de migración sobre base local con datos ficticios tipo producción; conteos antes y después; nadie gana permisos de más.
- S8 `docs/RUNBOOK-V2.md` (orden de migraciones, SQL de solo lectura previo, copia, aplicación, verificación, vuelta atrás, tareas manuales).
- S9 No aplicar nada a bases remotas, Vercel ni Supabase en la nube. No leer ni editar `.env`.
- S10 Diseño: chips con contador en Disponibilidad (3B) si encaja sin cambiar datos; tarjeta oscura solo si la paleta está cerrada en `DESIGN.md`; `docs/ROLES-V2.md` con diagramas según la matriz vigente.
- S11 No funciones nuevas ni nada de «Queda para después».
- S12 Actualizar `docs/STATUS.md` y `docs/DECISIONS.md`.

## Tasks

- T0 Entorno: Docker (colima) y stack local de este repo arriba (el stack «cronounidos-ux-audit» se detuvo con permiso del propietario)
- T1 (S2) verify completo — hecho (L7)
- T2 (S3) concurrencia real — hecho (3/3)
- T3 (S4) predicador oculto — hecho (D1 resuelto; ver L5)
- T4 (S5) axe — hecho (escritorio y móvil, claro y oscuro)
- T5 (S7) ensayo de migración — pendiente
- T6 (S8) runbook — hecho (docs/RUNBOOK-V2.md)
- T7 (S10) diseño — hecho salvo la tarjeta oscura (paleta no cerrada) y chips por fecha (requieren datos nuevos)
- T8 (S12) docs e informe — hecho

## Log

- L1 (2026-11-11, pedido original, resumido; el texto completo está en la sesión): cerrar la V2 de Crono Unidos en tres partes: A verificación (Docker + stack local, verify con e2e y e2e-auth, concurrencia real, predicador oculto, axe), B preparación de producción (ensayo de migraciones, `docs/RUNBOOK-V2.md`, sin tocar remotos), C detalles de diseño (chips Disponibilidad, tarjeta oscura condicionada, `docs/ROLES-V2.md`). No agregar funciones; no leer `.env`.
- L2 Entorno: Docker CLI instalado pero el motor no corría; se levantó `colima start` (4 CPU, 6 GB) y se usa `DOCKER_HOST=unix:///Users/damian/.colima/default/docker.sock` solo en esta sesión (el contexto por defecto de Docker apunta a otro socket).
- L3 Bloqueo: `supabase start` falla (`Bind for 0.0.0.0:54322 failed: port is already allocated`). Los puertos los ocupa un stack previo de otro proyecto local, `cronounidos-ux-audit` (12 contenedores, arrancaron solos con colima). `scripts/run-auth-e2e-local.mjs` y `scripts/lib/local-postgres.mjs` fijan 127.0.0.1:54321/54322, así que no sirve levantar un stack paralelo en otros puertos. Detener ese stack fue denegado por el clasificador de permisos; no se tocó. Se espera decisión del propietario. Nada de la parte A ni del ensayo de la parte B se ejecutó.
- L4 (2026-11-12) Axe: 2 defectos confirmados y corregidos con prueba: nombre accesible de las iniciales del avatar (`avatar-css-initials.test.ts`) y de la tarjeta del calendario (`calendar-label-in-name.test.ts`, 9b15d91). `v2-axe.spec.ts` pasa 2/2.
- L5 (2026-11-12) D1 (decidido por el propietario): el Pastor sin `read_content` lee los mensajes de la agenda publicada. Migración `20261119090000_pastor_lee_mensajes.sql` (c22f4f6); la revisión RLS halló una regresión (lectura por bloque de equipo) y una fuga de borrador, corregidas con prueba. Falta una segunda pasada del revisor.
- L6 (2026-11-12) Suite autenticada completa, escritorio (con la migración D1): 56 pasan, 15 fallan, 6 omitidos. Clasificación (sin tocar código):
  - Desactualizados confirmados, la cadena que buscan ya no existe en `src/`: «Guardar borrador» (`demo/editor-desktop`, `demo/toast-undo`, `flows` edición parcial), «Abrir en YouTube/Spotify ↗» (`flows` contenidos, `ux-followup`), «Perfil solicitado» (`unified-person`), «Editar definición» (`flows` tipos y plantillas), región «Tus asignaciones» que ahora es «Otras asignaciones» según el estado (`home`).
  - Probables desactualizados, sin confirmar: `availability` («Asignar» en `details/summary`), `ux-hardening` (el campo «Zona horaria» ya no es un input), `flows` en vivo («No ejecutada» aparece 2 veces), `flows` confirmaciones (región «Asignaciones de …»; el texto sí existe en `confirmaciones/page.tsx`).
  - Sin clasificar (timeout sin mensaje útil o causa no establecida): `editor-permissions`, `flows` Sprint 3, `feedback` (el enlace «Responder feedback» existe en `inicio/page.tsx:284` pero no aparece tras 30 s: puede ser regresión o el worker del scheduler local).
- L7 (2026-11-12) Defectos y resultado. D2 `confirmation_meetings` con `id` ambiguo (2f94975, migración `20261119100000`, prueba de integración). D3 `/mi-area/equipo` con `isProgramTeam` nulo para equipos sin `area_key` (8024aca, `area-team-schema-null.test.ts`). Las 15 fallas de escritorio de L6 eran specs desactualizados salvo D3 (que enmascaraba `editor-permissions`/`feedback`); se alinearon los specs. En el primer `verify` completo: avatar (actualizado) y 5 `hookTimeout` de PGlite (186 migraciones; `hookTimeout` 120 s, b27d751). `Build` falló dos veces con `TypeError ... WasmHash` por `.next` viejo; `rm -rf .next .next-auth-e2e` lo resuelve. Primera corrida móvil: 2 fallas, ambas specs desactualizados (el selector «Día seleccionado» es solo de escritorio; `/personas` abre en Personas), corregidos en df9c443.
- L8 Resultado final: `npm run verify -- --e2e --e2e-auth` (commit b27d751): Lint, Tipos, Prettier, Tests y cobertura (324 archivos, 2744 pruebas), Build, Auditoría y E2E sin sesión OK. E2E autenticados: 132 OK + 2 fallas móviles de spec; tras df9c443 la suite autenticada completa (`npm run test:e2e:auth:local`, escritorio y móvil) dio 134 OK, 20 omitidas, 0 fallas. No se repitió `verify` entero tras df9c443 (solo cambió código de pruebas E2E).
