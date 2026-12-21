Objective: send mail 08 «Cuenta aprobada» and 14 «Google conectado» through `private.mail_outbox` (tanda 2 of `docs/PLAN-CORREOS.md`).
Branch: `feat/correos-tanda-2` from main f482fd1. Delivery: ask-on-risk, one PR. Test runner: vitest (`npx vitest run <files>`; integration tests on PGlite).

## Specs

- S1. 08 Cuenta aprobada. From the plan: «Una vez, al aprobar la cuenta»; what exists: «`profiles.approved_at`, `approve_member_core`»; what is missing: «Todo el envío; no hay aviso en la app»; can be muted: «No (cuenta)». Wording and layout follow the approved draft `docs/correos/08-Aprobada.html` (preheader «Laura aprobó tu cuenta. Tres cosas para empezar.», title «Laura aprobó tu cuenta», «Ya podés entrar», team and role line «Equipo de Sonido · integrante», the three steps under «PARA EMPEZAR», button «Entrar a Crono US», «Entrá con martin@ejemplo.org, como cuando te registraste.», footer «Te llega una sola vez, cuando aprueban tu cuenta.»).
- S2. 14 Google. From the plan: «Al conectar o desconectar Google»; what is missing: «Detectar el evento; hoy nada lo registra»; can be muted: «No (seguridad)». Wording and layout follow `docs/correos/14-Google.html` (preheader «Desde ahora podés entrar con «Continuar con Google».», label «Aviso de seguridad», title «Se conectó Google a tu cuenta de Crono US», rows «Tu cuenta», «Se sumó · Entrar con Google», «Cuándo · Hoy, 16:47», «Si fuiste vos, no hagas nada.», «¿No fuiste vos? Cambiá la contraseña ahora y avisale a un líder del equipo para que revise tu cuenta.», button «Cambiar contraseña», footer «Los avisos de seguridad llegan siempre: no se pueden apagar.»). Same template for the disconnect: «Se desconectó Google de tu cuenta».
- S3. Detection of Google: the plan left open «Si el Supabase alojado permite un disparador en `auth.identities` para detectar Google. Si no, se detecta en `src/app/auth/callback/route.ts`.» Checked on the real Supabase on 21/12/2026: role `postgres` has TRIGGER on `auth.identities` (owner `supabase_auth_admin`). Use a trigger there.
- S4. Both kinds are class `account`: never muted, no «Elegir qué avisos recibir», not listed in `src/lib/mail-preferences.ts`.
- S5. The migration can be applied twice without changing anything (`tests/integration/codigos-error-contrato.test.ts`).

Assumptions (to confirm with the owner):

- A1. 08 goes only when another person approves the account (a leader or admin acting in the app). An account approved by itself at sign-up through a pre-approved invitation gets no 08: it already received the invitation.
- A2. 14 «conectado» goes only when Google is added to an account that already existed with another way in; signing up with Google sends nothing. 14 «desconectado» goes only while the account still exists (not when the whole account is deleted).
- A3. The trigger on `auth.identities` never blocks a sign-in or a deletion: any error inside it is swallowed.
- A4. «Cuándo» is the time of the change in Buenos Aires with its date and month; today reads «Hoy, lunes 21 de diciembre, 16:47» (DESIGN.md › Correos: «Hoy» always goes with the date), another day «Lunes 21 de diciembre, 16:47».
- A5. «Cambiar contraseña» opens the app's existing password change page.

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T1 | S1-S5 | delegated writer (Sonnet medium; owner rule «Código lo hace Sonnet medio») | done | 92fc9e5 (migration and 14 integration tests; parent fixed two test bugs), 0707268 (renders, mail-html blocks, unit tests, docs); RED 11/26 before renders |
| T2 | S1-S5 | parent: review diff, rls-reviewer, `npm run verify` once, PR | done | rls-reviewer fixes 4592e6e; `npm run verify` OK on 4592e6e (7979 tests); PR #573 merged (c324c95); migration applied to the real Supabase 21/12/2026 |

## Log

- L1 (21/12/2026, owner): «arrancá la tanda 2»
- L2: Risk: item 2 (trigger on `auth.identities`, account mail) and item 1 (new migration in production). Production migration needs the owner's OK.
- L3: parent review moved «Hoy» to carry the date (DESIGN.md › Correos), which the first render left out.
- L4: rls-reviewer: no blockers. Fixed: the self-approval test now keeps a transaction-local claim until commit (it passed even with the rule broken); mail 08 named teams and roles from other organizations (profiles.org_id can be empty), now only teams of the approver's organization. Hosted TRIGGER privilege on `auth.identities` was checked before building. Accepted: `query_canceled` is not swallowed (insert with on conflict, unlikely), soft delete of users is not used.
- L5 (21/12/2026, owner): «Sí, fusioná y aplicá la migración». Done.
