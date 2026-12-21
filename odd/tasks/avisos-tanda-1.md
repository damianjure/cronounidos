# Avisos tanda 1: quiet hours and team notice on publish

Branch `feat/avisos-tanda-1` (from main cdbc6f0). Delivery: single PR. Tests: `npx vitest run <file>` through vigia-run.py; full check `npm run verify` once, at the end.
Source: docs/PLAN-AVISOS.md, decisions 1 and 2 of 21/12/2026.

## Specs

- **S1 Quiet hours.** «Horas de silencio: **de 22 a 8** (Buenos Aires); lo que caiga en ese horario sale a las 8.» From 22:00 to 07:59 America/Argentina/Buenos_Aires no first attempt of a mail starts in any of the three queues (`private.assignment_email_outbox`, `private.mail_outbox`, `private.feedback_email_outbox`). Held rows stay `pending`, untouched, and are served from 08:00.
- **S2 Exempt.** «salvo cuenta y seguridad, que salen siempre»: `mail_outbox` rows of class `account` are served at any hour. Assumption: `meeting_reminder` is exempt too, because each person picks its hour (0 to 23) in Mi cuenta, and held until 8 the text «Mañana te toca» would be false.
- **S3 Retries.** A send that already began (attempts > 0) goes on during quiet hours; otherwise its 10-minute window expires and the mail is lost.
- **S4 No idle wake-ups.** `private.kick_feedback_email_worker()` does not wake the worker for rows that are only held.
- **S5 Clock.** `private.mail_quiet(p_now timestamptz)` holds the rule; `private.mail_quiet_now()` calls it with `clock_timestamp()`. Both closed to public, anon and authenticated. Existing tests must pass at any hour of the day.
- **S6 One notice per team on publish.** «Aviso al Responsable al publicar: **uno por equipo** con el resumen (quiénes quedaron y qué lugares faltan).» When a meeting is published, each Responsable (`area_roles.level='responsible'`, approved, active team) of each team with people or required places in the published plan gets one in-app notice, kind `team_published`, with title, date, time, team, who is placed and which places are open. Two teams give two notices.
- **S7 Republish.** «Qué cambió en su equipo»: a republish notifies again only if date, time, people or open places of that team changed since the last such notice. One notice, marked as an update.
- **S8 Who does not get it.** Whoever publishes (rule 6 of the plan), a team withdrawn from a rehearsal, a Responsable who cannot read that meeting, a meeting that already started, is closed or is in the past. Drafts notify nobody. Assumption: a team without Responsable notifies nobody in this batch.
- **S9 Mail copy.** The notice is also mailed: kind `team_published`, class `notice`, through `private.enqueue_mail`. It obeys S1, can be muted in Mi cuenta (group «Como Responsable»), an unsent older mail of the same person, meeting and team is replaced by the newer one, and it is cancelled at send time if the meeting is no longer published, is past, or the person is no longer Responsable of the team.
- **S10 Safety.** A failure in the notice or the mail never blocks publishing: it becomes a warning. No notes, reasons, emails or phones in any payload.
- **S11 Docs.** STATUS says the queue is on since 21/12/2026; EMAIL.md, PLAN-AVISOS.md and PENDIENTES.md follow.

## Tasks

- [x] T1 Quiet hours, S1-S5. Delegated (parallel, disjoint surfaces).
- [x] T2 Team notice and mail, S6-S10. Delegated (parallel, disjoint surfaces).
- [x] T3 Docs, shared test inventories, seam check, S11. Inline.
- [x] T4 rls-reviewer, `npm run verify`, push, PR. Inline.

## Log

- L1 (21/12/2026) Owner: «Sí, arrancá con esa tanda», answering a proposal of quiet hours 22 to 8, the notice to the Responsable and the STATUS fix. Production migration needs a separate OK.
- L2 T1 done: RED 15/15, GREEN 15/15; 245 existing mail tests pass after re-applying the quiet patch in the "applying again" test. The shared PGlite database starts with quiet hours off so suites do not depend on the clock.
- L3 T2: the integration file failed twice on test setup (wrong column, missing `version`, immutable published revision); stopped, and the owner said «Sí, corré las pruebas y seguí» (21/12/2026). Then 32/32. Added in review: the notice expires 48 h after the meeting closes, and the mail no longer counts a repeated role as a hidden place (RED seen, then GREEN).
- L4 A new mail kind changes four shared tests (kind list, `days` query without a kind filter, re-apply order, unguarded reader inventory): updated, no assertion weakened.
- L5 rls-reviewer (21/12/2026): nothing blocking. Fixed with RED then GREEN: held mail of a team that withdrew or of someone who can no longer read the meeting; a replaced mail is worded against the last mail that left; people and places are compared by a fingerprint of ids; a team left empty hears it once. Accepted: `statement_timeout` inside the deferred trigger is not caught; a mail held overnight on a day that also hits the daily cap can expire at 24 h. Deploy order: app first, then the migrations, because the old worker rejects an unknown kind.
- L6 Owner: «Sí, fusioná el #581 y aplicá las migraciones». Merged as a87304f, app live, then the three migrations applied and checked on the real Supabase.
