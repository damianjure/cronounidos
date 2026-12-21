Objective: send mail 12 «Días» monthly and from a «Pedir días» button for the team Responsable (tanda 6a of `docs/PLAN-CORREOS.md`; 04 Resumen goes in 6b).
Branch: `feat/correos-tanda-6-dias` from main b1b3969. Delivery: one PR. Test runner: vitest (unit + integration on PGlite).

## Specs

- S1. Plan decision 3: «sale el 20 de cada mes y pregunta por el mes siguiente; lista las reuniones publicadas de ese mes. Supuesto a confirmar al construir: si el mes siguiente no tiene reuniones publicadas, no se manda. Además (decidido el 21/12/2026), el Responsable de equipo puede mandar el pedido a su equipo cuando quiera, con un botón en la pantalla del equipo. Supuestos a confirmar al construir: elige el mes; le llega solo a su equipo; cuenta para el tope diario y no se puede repetir el mismo mes en el mismo día.»
- S2. Owner, 21/12/2026: «todo tiene que ser a nivel positivo. No puedo días. ¿Qué días puedo? Tiene que ser. Lo que se hace en el otro caso es solo pedir. No puedo es respuesta.» and «Cuando hablas de seguir días, es que las personas pidan días para trabajar específicos.» The mail asks «¿Qué días de enero podés servir?» and its button opens «Días que puedo servir» (Mi servicio › Disponibilidad). No text asks which days the person cannot.
- S3. Owner approved (21/12/2026, «Sí, armalo así»): the «Pedir días» button lives in the team's Disponibilidad tab next to «Consultar a todo el equipo» (which stays as is); it is shown to whoever can already ask the team (Responsable, Admin, Coordinación: `can_ask_availability`), and the database enforces that same permission.
- S4. Class `bulk`: it counts for the daily cap and stops at the bulk limit; it can be muted. Dates always carry the month (DESIGN.md › Correos). New migrations are re-runnable.
- S5. Update the approved draft `docs/correos/12-Dias.html` to the positive wording so draft and mail match.

Assumptions (to confirm with the owner):

- A1. Wording: title «¿Qué días de enero podés servir?», subtitle «Marcalos antes del <last day of the current month>», list «REUNIONES DE ENERO» (published meetings of that month for the person's teams), button «Marcar mis días», note «Si ya los marcaste, no hace falta hacer nada.», footer «Llega una vez por mes, el día 20, y cuando tu Responsable lo pide.».
- A2. The monthly mail goes to active, approved people who belong to at least one team with a published meeting next month; one per person per month. The button sends to that team's active, approved members, one per person per month and team request; a second press for the same month the same day does nothing and says so.

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T1 | S1-S5 | delegated writer (Sonnet medium; owner rule) | done (pending parent review) | RED: 15 of 17 integration + 5 of 6 unit failed before the migration/render existed; GREEN after. Commit: see git log `feat(correo): ask each team which days they can serve`. |
| T2 | S1-S5 | parent: review, screen standard measured at 360 px light/dark, rls-reviewer, `npm run verify` once, PR, merge; migration with the owner's explicit OK | pending | — |

## Log

- L1 (21/12/2026, owner): «Termina todas /goal».
- L2 (21/12/2026, owner): «Sí, armalo así Cuando hablas de seguir días, es que las personas pidan días para trabajar específicos.»
- L3 (21/12/2026, owner): «Bueno, entonces, ¿cómo es lo que decís de pedir días? ¿Qué significa? Y todo tiene que ser a nivel positivo. No puedo días. ¿Qué días puedo? Tiene que ser. Lo que se hace en el otro caso es solo pedir. No puedo es respuesta.»
- L4 (21/12/2026, writer): decisions. Parallel programs: `parent_meeting_id is null` (a child is listed through its parent) and team rehearsals (`owner_team_id`) are left out. Cap: bulk class, held back by `claim_mail_emails` at 250/day, pending jobs expire after 24 h. Deadline: last day of the month before the asked month, only when still ahead (omitted for the current month). A person already asked by their Responsable for a month is not asked again by the monthly job. Error codes reuse CU005 (repeat) and CU107 (bad month), no db-errors.ts change. The action lives in `src/components/team/request-days-action.ts` so the many tests that mock `mi-area/equipo/actions` keep working.
- L5 (21/12/2026, writer, after rls-reviewer): one request per team and month (fact `team:<team>:YYYY-MM`, no day), advisory lock for concurrent presses, recipients with a `days` mail for that month in the last 7 days skipped, button range current..+5 also enforced by the database, `days_mail_people` grouped by user. Evidence: 22 integration tests + 264 tests in the 12 related files green, tsc/eslint/prettier clean.
