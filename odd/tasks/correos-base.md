# Correos: base (tanda 1 de docs/PLAN-CORREOS.md)

Objective: a second mail outbox with no meeting, priority, a daily cap and security mail that cannot be muted, so tandas 2-6 can add their kinds. Branch `docs/plan-correos` (worktree `.claude/worktrees/plan-correos`). Delivery: one PR with the plan docs, after one `npm run verify`. Test runner: vitest (`npx vitest run <file>`; integration tests use PGlite under `tests/integration/`).

## Specs

- S1. «Una segunda cola, `private.mail_outbox`, sin reunión. Misma forma de trabajo (tomar, mandar, cerrar, reintentar), con el texto armado al mandar. Agregarla al mismo trabajador `/api/internal/feedback-email`.»
- S2. «Prioridad. Primero cuenta y seguridad, después avisos y al final los masivos (resumen y días), así un lote grande no demora un aviso urgente.»
- S3. «Tope diario. Brevo gratis permite 300 correos por día, sumando los de Supabase Auth. Hoy nada los cuenta. Contar lo mandado en el día y frenar los masivos antes del tope.» Decision 5: «los masivos (resumen y días) frenan al llegar a 250, así quedan 50 para cuenta, seguridad y avisos urgentes» (supuesto a confirmar al construir).
- S4. «Seguridad no se apaga. Hoy `claim_assignment_emails` revisa el silencio para todo tipo; los de cuenta y seguridad lo saltean y no llevan «Elegir qué avisos recibir».»
- S5. «Agregar cada tipo nuevo a la lista de Mi cuenta › Notificaciones (`src/lib/mail-preferences.ts` y `set_my_mail_muted`) solo si se puede apagar.» (In tanda 1 no new kind ships; the base must make adding one a single, tested step.)
- S6. «Cada migración nueva se puede aplicar dos veces sin cambiar nada (lo exige `tests/integration/codigos-error-contrato.test.ts`).» New functions go in `reshapedLater` when needed (lesson from #559).

Assumptions (mark, do not invent more): mail kinds and their class (account/security, notice, bulk) live in one place; the cap counts mails accepted by Brevo today (America/Argentina/Buenos_Aires) across all app outboxes; Supabase Auth mail is not countable from the database and is covered by the 50 kept free.

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T1 | S1-S6 | delegated writer (Sonnet; context backstop: parent context is long) | done, pending parent review | migration `20270218122200_mail_outbox.sql`; tests `tests/integration/mail-outbox.test.ts`, `tests/mail-outbox.test.ts`; commit in `git log` |
| T2 | S1-S6 | parent: review diff, `npm run verify` once, rls-reviewer on the migration | pending | — |

## Log

- L1 (21/12/2026, owner): «arrancá la tanda 1»
- L2: Risk: item 1 (new migration and table in production schema) and item 2 (private schema, grants). Production migration needs the owner's OK; not applied by this task.
