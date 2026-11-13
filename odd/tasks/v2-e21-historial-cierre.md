# V2 E21 · Historial, retención y cierre

Objetivo: Administración y cada Responsable consultan qué pasó y quién lo hizo (solo lectura); los avisos operativos caducan a las 48 h; plan de reversión E12–E20; validación integral. Rama `feat/v2-e21-historial-cierre` (renombrada desde `claude/feat-e21-historial-cierre-2f7f84`). Entrega: sin push/PR/merge. Pruebas: vitest + PGlite (`tests/integration`), `npm run check`, `npm run test:rls`.

## Specs

Citas del plan §12 (`docs/V2-PLAN-ETAPAS-12-21.md`) y de las decisiones del propietario del 13/11/2026 (política A «mínima»).

- **S1 Historial:** acta L2193 «historial son los registros de cambios y acciones, por ejemplo quién modificó un horario o eliminó una reunión». L2195 «Administración ve todo el historial; cada Responsable ve las acciones relacionadas con su propio equipo.»
- **S2 Retención:** acta L824 «Los avisos operativos vinculados a una reunión […] se retiran automáticamente 48 horas después de su cierre efectivo; si se cancela, 48 horas después de la cancelación. Una reunión no cancelada que no se cerró conserva sus avisos hasta su cierre». L144 «El plazo de conservación del historial queda pendiente, sin fijar ahora un borrado automático.»
- **S3 Reversión:** acta L2596 «Preservar IDs, membresías, asignaciones, historial y publicado/borrador». L2643 «Una reversión de código no siempre revierte una migración o datos escritos con el nuevo modelo: diseñar y ensayar estrategia específica por etapa antes de aplicarla.»
- **S4 Validación integral:** acta L2637 hito 10 «Comprobar cada persona y equipo, estados, migración, rollback y pruebas finales; resultados por entorno, sin afirmar producción a partir de pruebas locales.»
- **S5 (propietario) Historial y auditoría:** «indefinidos y SOLO LECTURA; ningún rol los borra por la app (P16: E21 hace solo la consulta, y una prueba debe demostrarlo).»
- **S6 (propietario) Contenido:** «sin borrado ni caducidad hasta fijar plazos (P17)».
- **S7 (propietario) Avisos:** «Solo se retiran los avisos operativos vinculados a una reunión a las 48 h del cierre efectivo o de la cancelación; una reunión sin cerrar conserva los suyos; no tocan historial, invitaciones ni contenido de notas, mensajes o feedback.»
- **S8 (propietario) auth.users:** «queda como está (correo y metadatos intactos); la foto en Storage se borra por una tarea aparte, después, sin SQL; la persona sigue vinculada a la cuenta eliminada.»
- **S9 (propietario) Visibilidad:** «El historial lo ve Administración completo y cada Responsable solo lo de su equipo.»
- **S10 (propietario) Prefijo de migraciones:** `20261129…`, pasos de 5 minutos; evitar `20261128110000`–`130000`.

## Tasks

| T | S | Ruta | Estado | Commit |
| --- | --- | --- | --- | --- |
| T1 | S1 S5 S9 | inline · rls-reviewer · verificación independiente | hecha · 7aed3df | |
| T2 | S1 S9 | inline | hecha · 0bdcc7c, fix icono | |
| T3 | S5 | inline (prueba de no-borrado, parte de T1) | hecha · 7aed3df (dentro de T1) | |
| T4 | S2 S6 S7 | inline · rls-reviewer · verificación independiente | hecha · fab5a1a | |
| T5 | S3 | inline · rls-reviewer | hecha · 92094d8, 5acd6b3 | |
| T6 | S4 | inline | parcial: check y test:rls en verde; concurrencia 7/8, E2E no corrido | |
| T7 | docs | inline | hecha | |

Riesgo alto: T1 (ítem 2), T4 (ítem 1), T5 (ítem 5). Ruta: todo inline (sin razón de escritor paralelo).

## Log

- **L1 (13/11/2026, pedido original):** «Construí E21 siguiendo `docs/V2-PLAN-ETAPAS-12-21.md` §12 […] Rama `feat/v2-e21-historial-cierre` […] un commit por tarea.» TAREAS: T1 RPC `action_history` de solo lectura que une las tablas de eventos reales; T2 pantalla `/administracion/historial` con filtros y paginado; T3 prueba de que ningún rol borra historial; T4 caducidad de avisos operativos a 48 h (decidir con el código qué tipos cuentan; `pg_cron` puede no existir: dejarlo seguro si falta); T5 plan de reversión por etapa E12–E20 en `docs/RUNBOOK-V2.md` y ensayo en `scripts/rehearsal-v2/run.sh` (la reversión de P11 es irreversible: decirlo); T6 validación integral con lo que realmente se pueda correr, claro qué NO; T7 cierre de documentos. REGLAS: sin push/PR/merge; sin base remota ni producción; sin `supabase db reset`; migraciones aditivas; datos ficticios; commits con `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

- **L2 (13/11/2026):** revisiones: T1 y T4 sin hallazgos bloqueantes (rls-reviewer y verificador independiente); se agregaron `lyrics_updated` y `review_returned` a los avisos operativos; se descartó el `revoke` sobre `assignment_events` (cambia el error de `rls.test.ts`). T5: runbook corregido (E16 «solo código», valores de enum). Validación: ver STATUS.
