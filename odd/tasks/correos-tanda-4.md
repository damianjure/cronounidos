Objective: send mail 07 «Pedido» for the requests that already exist in the app (tanda 4 of `docs/PLAN-CORREOS.md`), without the date swap.
Branch: `feat/correos-tanda-4` from main f1f133b. Delivery: one PR. Test runner: vitest (integration tests on PGlite).

## Specs

- S1. Owner decision (21/12/2026): «Mantené lo del 13/12, sin botón de pedir». No date swap («El 3 por el 10») and no new screen to ask for a change; mail 07 goes out only for requests that already exist in the app.
- S2. The draft `docs/correos/07-Pedido.html` says the same template serves: «Te proponen de responsable» (Aceptar / No por ahora), «Te ofrecen una tarea» (La tomo / No puedo), «Cuenta nueva por revisar» (Revisar, solo líderes), «Letras para revisar» (Revisar). Layout: title naming who asks, the quoted note when there is one, what the request is with its date (dates with month), the buttons, a line saying who sees the answer, and the footer «Te llega porque Ana te eligió …» plus «Elegir qué avisos recibir».
- S3. Each mail is queued from the same in-app notice that already exists for that request, once per request and person. Class `notice` (can be muted from Mi cuenta › Notificaciones). Buttons link to where the app answers that request today; if the app answers in Bandeja, the button opens Bandeja.
- S4. Every new migration can be applied twice without changing anything; anything that reads meetings org-wide is classified in `tests/integration/parallel-listing-inventory.test.ts`.

Assumptions (to confirm with the owner):

- A1. «Cuenta nueva por revisar» goes only to whoever can approve accounts (Admin), never to everyone.
- A2. If the request is answered, cancelled or expired before the mail goes out, the mail is not sent.

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T1 | S1-S4 | delegated writer (Sonnet medium; owner rule) | done (commit pending review by T2) | RED: `tests/integration/mail-requests.test.ts` 15 of 19 failed before the migration, `tests/mail-kinds.test.ts` 8 failed before the render; GREEN: both pass. One kind `request` (type responsible/task/account/lyrics) from notices `responsible_proposed`, `task_responsible_offer`, `account_review_requested`, `lyrics_review_pending`; A1 via `private.user_is_admin`; A2 via `private.request_mail_open` checked in `claim_mail_emails` (`no_longer_valid`). Migration `20270218122600_mail_requests.sql`. Correction batch after rls-reviewer: `request_mail_open` returns false on any error; lyrics fact is `lyrics:<meeting id>` (one mail per person per meeting, ever); send-time check of approved membership (and Multimedia role or post for lyrics); task payload carries no proposer name (Mi área shows only who was offered); 9 new tests in `mail-requests.test.ts` (28 pass) |
| T2 | S1-S4 | parent: review, rls-reviewer, `npm run verify` once, PR, merge; migration with the owner's explicit OK | pending | — |

## Log

- L1 (21/12/2026, owner): «Termina todas /goal».
- L2 (21/12/2026, owner): «Mantené lo del 13/12, sin botón de pedir».
