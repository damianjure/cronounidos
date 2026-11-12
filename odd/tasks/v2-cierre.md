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

- T0 Entorno: Docker (colima) arriba; stack local de este repo BLOQUEADO por puertos 54321/54322 ocupados por el stack «cronounidos-ux-audit»
- T1 (S2) verify completo — pendiente
- T2 (S3) concurrencia real — pendiente
- T3 (S4) predicador oculto — pendiente
- T4 (S5) axe — pendiente
- T5 (S7) ensayo de migración — pendiente
- T6 (S8) runbook — pendiente
- T7 (S10) diseño — pendiente
- T8 (S12) docs e informe — pendiente

## Log

- L1 (2026-11-11, pedido original, resumido; el texto completo está en la sesión): cerrar la V2 de Crono Unidos en tres partes: A verificación (Docker + stack local, verify con e2e y e2e-auth, concurrencia real, predicador oculto, axe), B preparación de producción (ensayo de migraciones, `docs/RUNBOOK-V2.md`, sin tocar remotos), C detalles de diseño (chips Disponibilidad, tarjeta oscura condicionada, `docs/ROLES-V2.md`). No agregar funciones; no leer `.env`.
- L2 Entorno: Docker CLI instalado pero el motor no corría; se levantó `colima start` (4 CPU, 6 GB) y se usa `DOCKER_HOST=unix:///Users/damian/.colima/default/docker.sock` solo en esta sesión (el contexto por defecto de Docker apunta a otro socket).
- L3 Bloqueo: `supabase start` falla (`Bind for 0.0.0.0:54322 failed: port is already allocated`). Los puertos los ocupa un stack previo de otro proyecto local, `cronounidos-ux-audit` (12 contenedores, arrancaron solos con colima). `scripts/run-auth-e2e-local.mjs` y `scripts/lib/local-postgres.mjs` fijan 127.0.0.1:54321/54322, así que no sirve levantar un stack paralelo en otros puertos. Detener ese stack fue denegado por el clasificador de permisos; no se tocó. Se espera decisión del propietario. Nada de la parte A ni del ensayo de la parte B se ejecutó.
