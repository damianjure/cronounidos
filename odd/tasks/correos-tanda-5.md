Objective: send mail 13 «Invitación por vencer» (tanda 5 of `docs/PLAN-CORREOS.md`).
Branch: `feat/correos-tanda-5` from main. Delivery: one PR. Test runner: vitest (integration tests on PGlite).

## Specs

- S1. From the plan: «13 Invitación por vencer | 3 días antes de que venza; otro al que invitó cuando venció | `directory_access_requests.expires_at` (30 días) | Tarea programada y una marca para mandarlo una sola vez | Quien invitó, sí; el invitado, no».
- S2. Invited person's mail follows `docs/correos/13-Vence.html`: preheader «Laura te invitó hace 27 días. Aceptala con este mismo correo.», «Tu invitación a Sonido», «Vence en 3 días», «Hasta el jueves 24 de diciembre», «Hola, Martín. Laura Méndez te invitó y todavía no entraste. Después del jueves el enlace deja de andar.», button «Aceptar invitación», «Entrá con martin@ejemplo.org : con una contraseña nueva o con «Continuar con Google».», «¿No vas a sumarte? Avisale a Laura y no te llegan más correos.», footer «Un solo recordatorio por invitación, 3 días antes de que venza.» It cannot be muted (class account).
- S3. Inviter's mail, same draft, second part: «Invitaciones de Sonido», «Venció la de Martín», «Pasaron 30 días y no entró. Podés reenviársela o sacarlo de la lista.», button «Ver invitaciones de Sonido». Can be muted (class notice).
- S4. Each mail goes out once per invitation. Every new migration can be applied twice without changing anything.

Assumptions (to confirm with the owner):

- A1. «Avisale a Laura» is plain text: the mail never shows the inviter's address.
- A3 (21/12/2026, rls-reviewer fixes): fact is `<id>:<expiry date>`, so a renewal that nears or passes its new expiry gets one new reminder and one new notice.
- A2. If the invitation is accepted, revoked or resent before the job runs, nothing goes out.

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T1 | S1-S4 | delegated writer (Sonnet medium; owner rule) | done | RED: 19 failed without the migration (`mail-invitation-expiring.test.ts`); GREEN: new, mail-kinds, notice-preferences, mail-outbox (both), codigos-error-contrato, parallel-listing-inventory, mail-reminder-and-no-answer, notifications-mail-html all pass; commit 1d184d9 + correction commit after rls-reviewer (claim tied to the mail's invitation, accepted-after-queue not sent, inviter must still manage it, 20/org/day cap, email-match guard, renewal fact); 27 tests in mail-invitation-expiring pass |
| T2 | S1-S4 | parent: review, rls-reviewer, `npm run verify` once, PR, merge; migration with the owner's explicit OK | pending | — |

## Log

- L1 (21/12/2026, owner): «Termina todas /goal».
- L2 (21/12/2026): auto mode requires the owner's explicit OK for each production migration (tanda 3 was blocked until «Sí, aplicá la migración»).
