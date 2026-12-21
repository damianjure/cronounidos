Objective: send mail 04 «Tu semana» every Monday, only to whoever has something that week (tanda 6b of `docs/PLAN-CORREOS.md`).
Branch: `feat/correos-tanda-6-resumen` from main b1b3969, in its own worktree (tanda 6a runs in parallel in `plan-correos` and also edits `src/lib/mail/kinds.ts`; the parent merges both). Delivery: one PR. Test runner: vitest (unit + integration on PGlite).

## Specs

- S1. Plan decision 4: «Resumen semanal: decidido el 21/12/2026: le llega solo a quien tiene algo esa semana (tareas propias o, si es Responsable, puestos sin cubrir o personas sin responder en su equipo). Una semana sin nada no manda correo.»
- S2. Plan table: «04 Resumen semanal | Los lunes, solo si hay algo | Datos de tareas y cobertura sueltos | Todo: tarea semanal y la consulta que junta la semana | Sí». Class `bulk` (counts for the daily cap, stops at the bulk limit); it can be muted.
- S3. Wording and layout follow `docs/correos/04-Semana.html`: preheader «Jueves y domingo. Falta quién haga Monitores el domingo.», title «Tu semana», subtitle «21 al 27 de diciembre», line «2 reuniones · 1 lugar sin cubrir», section «TE TOCA» with one row per meeting («Jue 24 dic · Nochebuena», «20:00», «Sonido · Consola», state «Confirmado» or «Confirmar»), section «EN TU EQUIPO (SOS RESPONSABLE)» with numbered items («Sin cubrir: Monitores, domingo 27 de diciembre.», «Ana y Pablo todavía no respondieron.»), buttons «Cubrir Monitores» and «Ver mi semana», footer «Resumen de los lunes. Una semana sin nada para vos no manda correo.» and «Elegir qué avisos recibir · Dejar de recibir el resumen».
- S4. Only the PUBLISHED plan; every date carries its month (DESIGN.md › Correos). New migrations are re-runnable.

Assumptions (to confirm with the owner):

- A1. «Tu semana» is Monday to Sunday in Buenos Aires; it goes out Monday at 9:00 (12:00 UTC).
- A2. «Te toca» lists the person's own pending or confirmed places; «Tareas propias» are their open area tasks due that week, shown as a third block «TUS TAREAS» only when there are any.
- A3. «En tu equipo» is only for Responsables of that team: places without anybody and people still pending, of that week's published meetings. Names: first names, up to 3, then «y N más».
- A4. «Dejar de recibir el resumen» mutes this kind (same switch as Mi cuenta).
- A5. One organization per user: `profiles.user_id` is the key, so the job reads each person's single profile and org (no multi-org case). Documented assumption, no code.

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T1 | S1-S4 | delegated writer (Sonnet medium; owner rule), isolated worktree | done | RED: 13 unit failures before code; GREEN: 10 files, 207 tests (incl. mail-week 15/15), tsc, eslint, prettier clean; commit in `git log` (message «feat(correo): send the Monday summary…») |
| T2 | S1-S4 | parent: merge with 6a, review, rls-reviewer, `npm run verify` once, PR, merge; migration with the owner's explicit OK | pending | — |

## Log

- L1 (21/12/2026, owner): «Termina todas /goal».
- L2 (21/12/2026, owner): «dale, seguí con la 6b».
- L3 (21/12/2026, writer): `tests/integration/mail-week.test.ts` ran twice. Run 1: 2 failures, both test bugs (a profile update without `org_id` hit `profiles_check`; the «no puedo» test forgot that the freed Guitarra place is also unfilled). Run 2: 6 failures from one cause: the cleanup of the «names up to three» test deleted `people` that a trigger had given a `team_memberships` row, the whole `exec` rolled back and the re-pointed profiles polluted later tests. Fix applied (delete the `team_memberships` rows first), not yet re-run: the fail-stop hook blocked a third run and waits for the owner.
- L4 (21/12/2026, writer): re-run after the cleanup fix: mail-week 15/15. Full list: 10 files, 207 tests passed; `tsc` found one type error in the text builder (`r.state` on a union), fixed with an `in` check; then tsc, eslint and prettier clean.
- L5 (21/12/2026, writer): correction batch after the rls-reviewer. Changes: unsure counts as pending (Te toca with «Confirmar», among who has not answered; the place is not «sin cubrir», as in the app where vacant means nobody or «no puedo»); withdrawn-team rehearsal filtered inside the job; real totals sent apart; Bandeja link works for a child (`confirmation_meetings` has no parent filter); tasks only of published meetings; 8 new integration tests and 1 unit test. Evidence: mail-week 24 tests and mail-kinds green (121 with the unit file).
