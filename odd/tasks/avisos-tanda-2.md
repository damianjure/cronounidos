# Avisos tanda 2: review mail and three mail switches

Branch `feat/avisos-tanda-2` (from main f5b82c1). Delivery: single PR. Tests: focused, through vigia-run.py; `npm run verify` once, at the end.
Source: docs/PLAN-AVISOS.md, decisions 3 and 5 of 21/12/2026.

## Specs

- **S1 Sent to review.** «"Enviar a revisión" y "Devuelto": **también por correo**, y se pueden apagar en Mi cuenta.» Each time a draft goes from not pending to pending, every person in `private.review_recipients` gets one mail. A second «Enviar» while it is still pending queues nothing new; it corrects the title and date of a mail that has not left. It does not depend on the in-app notice, which is skipped while an earlier one is unread.
- **S2 Returned.** When a review is returned, whoever sent it gets one mail. The reason never travels by mail (rule of every mail so far: no notes or reasons); the mail says there is one and the button opens the draft, where it is read.
- **S3 One kind.** Mail kind `review`, class `notice`, `type` `pending` or `returned` in the payload, through `private.enqueue_mail`. It obeys the quiet hours and the mute list.
- **S4 Still true at send time.** `pending` is cancelled if that same submission is no longer pending, the meeting is closed, or the person is no longer in `review_recipients` or cannot read that meeting. `returned` is cancelled if that same return is no longer the current state, the meeting is closed, or the sender can no longer edit it.
- **S5 Safety.** A mail problem never blocks sending or returning. In-app notices, permissions and the two public functions do not change. No draft content in any payload: title, date and first name only.
- **S6 Three switches.** «Preferencias: **tres interruptores** ("Lo que me toca", "Pedidos y respuestas", "Resúmenes") en lugar de la lista por tipo.» Approved screen, in this order: «Correos», «Elegí qué te llega por correo. En Avisos ves todo igual.»; «Lo que me toca» / «Asignaciones, cambios y el recordatorio del día anterior.»; «Pedidos y respuestas» / «Lo que espera tu respuesta y lo que te contestan.»; «Resúmenes» / «Tu semana, los lunes.»; then «Seguridad y cuenta» and «Recordatorio de tareas» as they are. Everybody sees the same three; the group «Como Responsable de…» goes away.
- **S7 Grouping.** Lo que me toca: assigned, schedule_changed, removed, meeting_cancelled, meeting_reminder, team_published. Pedidos y respuestas: availability_asked, assignment_no_answer, days, request, feedback_requested, planner_unavailable_response, invitation_expired, review. Resúmenes: week.
- **S8 It holds for later kinds.** The database stores the switch, not the list of kinds, so a kind added later obeys a switch turned off before. Every mutable kind must name its switch (a test fails otherwise). Existing calls with single kinds keep working. Production on 21/12/2026: nobody has muted anything, so no choice needs converting.

## Tasks

- [x] T1 Review mail, S1-S5. Delegated writer.
- [x] T2 Three switches, S6-S8. After T1 (same files).
- [x] T3 Docs, access review, `npm run verify`, push, PR. Inline.

## Log

- L1 (21/12/2026) Owner: «dale, seguí con la próxima tanda de avisos».
- L2 (21/12/2026) Owner, on the proposal with its sketch, its table of kinds and what is lost: «Sí, armá los tres interruptores así».
- L3 T1: RED 29 of 37, then one failure in a test cleanup (grant restored with an update); stopped by the hook, owner: «Sí, corré las pruebas y seguí», then 37/37.
- L4 T2: RED 6, then GREEN; 692 related tests pass (the unguarded reader inventory needed one entry, with the owner's OK to continue). A form from the old screen is refused instead of turning everything off.
- L5 rls-reviewer (21/12/2026): nothing blocking. Fixed with RED then GREEN: a private rehearsal sent to review reached a publisher who cannot read it; an unsent mail kept the old date after a resend; `returned` now asks for an approved profile. Two stops by the failure hook in between, both from test setup or a test of mine; the owner said to go on each time.
- L6 Mi cuenta tried on the local app at 360 px, light and dark, with Admin, Coordinación, Responsable, Integrante and Pastor: three switches, turned off with the keyboard, kept after reload, old form refused, no overflow, no page errors. Page gaps in rule. The design audit reports one failure that was there before (20 px title of every account sheet).
- L7 Owner: «Sí, fusioná el #584 y aplicá las migraciones». Merged as 1e36cfd, app live, then both migrations applied and checked on the real Supabase.
