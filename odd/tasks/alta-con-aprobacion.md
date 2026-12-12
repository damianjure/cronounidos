# Alta con aprobación del Responsable (alternativa A)
Objective: Coordinación pide el alta de una persona nueva para un equipo con Responsable; la persona se crea recién cuando él (o Administración) acepta.
Branch: feat/alta-con-aprobacion · Delivery: local only (no push, no PR, no production) · Runner: vitest (`tests/integration`, PGlite) · Strategy: ask-on-risk

## Specs
- S1: «Cuando Coordinación crea una persona para un equipo que ya tiene Responsable, el Responsable del equipo debe habilitarla.» (owner, L6 of f2-3-program-roster)
- S2: Design `docs/DISENO-alta-con-aprobacion.md` §3, approved «Sí, alternativa A» (12/12/2026): the request carries first name, last name and a note; NO row in `people` exists until accepted.
- S3: Table `public.team_person_requests` with RLS, no write policies; read: requester, Administración, Responsable that leads the team.
- S4: Functions `request_team_person`, `resolve_team_person_request`, `cancel_team_person_request`, `list_team_person_requests`; requester never resolves; Administración resolves any; idempotent by request id; one pending per team+normalized name; max 20 pending per requester.
- S5: States pending, accepted, rejected, expired (14 days), cancelled (withdrawn or void when the team loses its Responsable).
- S6: Notices `team_person_requested|accepted|rejected|expired|void` with the sentence written in the payload title.
- S7: UI: «Pedir alta» in the unified create, «Pedidos de alta» block in `/personas`, row in the existing request inbox.
- S8: `create_directory_person` and `can_edit_team_roster` are NOT changed.

## Tasks
- T1 (S3-S6) RED tests `tests/integration/team-person-requests.test.ts` — inline — done
- T2 (S3-S6) migrations `20270120100000_team_person_request_notice_kinds.sql`, `20270120110000_team_person_requests.sql` — inline — done
- T3 (S6) notices in `src/lib/notifications/model.ts` — inline — done
- T4 (S7) UI — inline — done
- T5 `npm run verify`, `rls-reviewer`, independent verifier (high risk: RLS) — `rls-reviewer` done; independent verifier pending

## Log
- L1 (12/12/2026) «Empezá la implementación de A» (after «Sí, alternativa A»).
- L2 Expiry is lazy (inside list/resolve) plus an optional pg_cron job when the extension exists, like the feedback scheduler (`20261016192417`): PGlite has no pg_cron.
- L3 (12/12/2026) Migrations renamed to `20270120100000`/`110000` (production already has `20270112100000`); review fixes in `20270120120000`.
- L4 (12/12/2026) Multi-team create: a team with a Responsable is requested alone (confirmed by the owner, L5). RED observed for the UI tests (6) and the review fixes (2), then GREEN.
- L5 (12/12/2026) Owner answers: a team with a Responsable is requested alone («Pedir Sonido solo»); the reason field appears only after «Rechazar» («Motivo al rechazar»); expiry stays at «14 días».
