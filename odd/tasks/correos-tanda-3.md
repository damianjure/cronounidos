Objective: send mail 02 «Recordatorio» and 11 «Sin respuesta» (tanda 3 of `docs/PLAN-CORREOS.md`).
Branch: `feat/correos-tanda-3` from main dcb5aba. Delivery: one PR. Test runner: vitest (integration tests on PGlite).

## Specs

- S1. 02 Recordatorio. From the plan: «La víspera, a la hora elegida en Mi cuenta»; what exists: «Avisos `task_reminder` y la tarea programada cada 15 min; hora por persona (`profiles.task_reminder_hour`, 17 por defecto)»; what is missing: «Encolar el correo desde ese mismo aviso; juntar «Con vos» y «Te falta»»; can be muted: «Sí». Owner decision 1: «queda 17:00, como la app; el correo dice la hora que eligió cada persona.» Wording and layout follow `docs/correos/02-Recordatorio.html` (preheader «Te falta una cosa: cargar las letras de 2 canciones.», title «Mañana te toca», the date with its month, meeting and time, «Tu lugar», «Llegás», «Con vos», «TE FALTA ANTES DEL DOMINGO» with numbered items, buttons «Ver el programa» and the task's action, «¿Surgió algo y no vas a poder? Avisá acá y le llega a Laura al instante.», footer «Recordatorio del día anterior, a las 18:00.» with the person's chosen hour instead of 18:00, «Cambiar el horario del aviso · Elegir qué avisos recibir»).
- S2. 11 Sin respuesta. From the plan: «3 días después de asignar, si sigue sin contestar»; what exists: «`assignments.status`, aviso `assigned` con su fecha»; what is missing: «La tarea diaria que lo encola una sola vez por asignación»; can be muted: «Sí». Wording and layout follow `docs/correos/11-SinRespuesta.html` (preheader «Te asignaron hace 3 días en Sonido · Consola.», title «¿Podés?», date with month, «Laura espera tu respuesta desde hace 3 días», «Tu lugar», «Empieza», «Llegás», buttons «Sí, puedo» / «No puedo», «Es el único recordatorio: no te vamos a insistir de nuevo.», footer «Llega una sola vez, 3 días después de asignarte, si no respondiste.», «Elegir qué avisos recibir»).
- S3. Both can be muted from Mi cuenta › Notificaciones (`src/lib/mail-preferences.ts` and `set_my_mail_muted` / `private.mutable_mail_kinds()`), as the plan's base item 5 says.
- S4. The plan says tanda 3 «Usan la cola actual y avisos que ya existen». Use whichever queue fits without breaking the existing notices: the meeting queue (`private.assignment_email_outbox`) if it already carries what the mail needs, otherwise `private.mail_outbox` from tanda 1 (class `notice`).
- S5. Every new migration can be applied twice without changing anything (`tests/integration/codigos-error-contrato.test.ts`).

Assumptions (to confirm with the owner):

- A1. 11 is not sent for a meeting that is already past or starts within 24 hours of the moment it would go out (the 02 reminder covers the day before).
- A2. 02 lists in «Te falta» only the person's own open tasks for that meeting; if there are none, the block is left out. Counting songs without lyrics uses what the existing reminder already loads; if it would need a new query per mail, «Te falta» names the task without the count (plan «Sin confirmar»).
- A3. Dates always carry the month; «Hoy» and «Mañana» go with the date (DESIGN.md › Correos).

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T1 | S1-S5 | delegated writer (Sonnet medium; owner rule) | done (checks observed) | 7ba2e62 + correction commit (rls-reviewer: draft-block filter, statuses, eve of the meeting by job, people.active, warnings) |
| T2 | S1-S5 | parent: review, rls-reviewer, `npm run verify` once, PR, merge and migration | done | rls-reviewer fixes 99f2d34; `npm run verify` OK on df24cc9 (8020 tests); PR #575 merged (5869098); migration applied 21/12/2026 |

## Log

- L1 (21/12/2026, owner): «Termina todas /goal» (all remaining tandas of the mail plan).
- L2: Risk: item 1 (new migration in production) and item 4 (scheduled job). The owner's «Termina todas» is taken as the go-ahead to merge and apply each tanda's migration, as done for tandas 1 and 2.
- L3 (21/12/2026, owner): «Sí, aplicá la migración». Done; both cron jobs active.
