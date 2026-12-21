# Avisos tanda 2: review mail and three mail switches

Branch `feat/avisos-tanda-2` (from main f5b82c1). Delivery: single PR. Tests: focused, through vigia-run.py; `npm run verify` once, at the end.
Source: docs/PLAN-AVISOS.md, decisions 3 and 5 of 21/12/2026.

## Specs

- **S1 Sent to review.** «"Enviar a revisión" y "Devuelto": **también por correo**, y se pueden apagar en Mi cuenta.» Each time a draft goes from not pending to pending, every person in `private.review_recipients` gets one mail. A second «Enviar» while it is still pending sends nothing new. It does not depend on the in-app notice, which is skipped while an earlier one is unread.
- **S2 Returned.** When a review is returned, whoever sent it gets one mail. The reason never travels by mail (rule of every mail so far: no notes or reasons); the mail says there is one and the button opens the draft, where it is read.
- **S3 One kind.** Mail kind `review`, class `notice`, `type` `pending` or `returned` in the payload, through `private.enqueue_mail`. It obeys the quiet hours and the mute list.
- **S4 Still true at send time.** `pending` is cancelled if that same submission is no longer pending, the meeting is closed, or the person is no longer in `review_recipients`. `returned` is cancelled if that same return is no longer the current state, the meeting is closed, or the sender can no longer edit it.
- **S5 Safety.** A mail problem never blocks sending or returning. In-app notices, permissions and the two public functions do not change. No draft content in any payload: title, date and first name only.
- **S6 Three switches.** «Preferencias: **tres interruptores** ("Lo que me toca", "Pedidos y respuestas", "Resúmenes") en lugar de la lista por tipo.» The grouping of the kinds and the screen wait for the owner's OK on the proposal (DESIGN.md › Revisión de flujo). Production on 21/12/2026: nobody has muted anything, so no choice needs converting.

## Tasks

- [ ] T1 Review mail, S1-S5. Delegated writer.
- [ ] T2 Three switches, S6. Blocked on the owner's OK.
- [ ] T3 Docs, access review, `npm run verify`, push, PR. Inline.

## Log

- L1 (21/12/2026) Owner: «dale, seguí con la próxima tanda de avisos».
