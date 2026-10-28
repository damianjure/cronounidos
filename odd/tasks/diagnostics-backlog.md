# Diagnostics backlog

Objective: persist client diagnostics automatically and show them to Admin as a grouped backlog, so the physical pilot fills most of its sheet without manual notes.
Branch: `feat/diagnostics-backlog` · Delivery: ask-on-risk · Runners: `npm test`, `npm run test:rls` (PGlite), `npm run lint`, `npm run typecheck`, `npm run build`.

## Specs

- S1 — User request (verbatim): «Hay chances de hacerle un log y que cada vez que falle automáticamente se cargue el error y hacer como un backlog, sería no? Hay posibilidades de hacerlo para no solo cargar la plantilla, sino también tener todos estos datos que vos tenés en la plantilla.» Approved proposal: private table + automatic events + Admin backlog page ("Sí, construilo").
- S2 — Storage: private table `private.diagnostic_events`, org-scoped, no user id, no personal data. Written only through a SECURITY DEFINER RPC that requires approved membership; meeting must belong to the same org. Not readable by API roles.
- S3 — Events stored automatically: screen errors (`client_error`), Realtime fallback/recovery, operator advance latency, screen update latency, reconnection time, resume after lock/unlock, timer drift, live action errors by kind, offline copy opened (with copy age).
- S4 — Endpoint `/api/client-event` keeps its current rules (approved session, 1 KB, key whitelist, PII-free log line) and also persists the event. Device class (android/ios/desktop/other) is derived on the server from the user agent.
- S5 — Admin page `/administracion/diagnostico`: only `administer`; errors grouped by kind with count, first/last time and devices; live metrics per meeting with n, p50, p95 and max. Period selectable (1, 7, 30 days).
- S6 — Telemetry never breaks the screen it observes and works when offline copy is open (queued, sent on next load).
- S7 — Docs: DATABASE, ARCHITECTURE, STATUS and the pilot kit say what is now automatic and what is still manual.

## Tasks

| ID | Specs | Route | Status | Commit |
|---|---|---|---|---|
| T1 | S2, S5 (SQL) | inline + verifier (PASS) | done | 7fcd28d |
| T2 | S3, S4, S6 | inline | done | 5100c3c |
| T3 | S5 (page) | inline | done | b3c77db |
| T4 | S7 | inline | done | (docs commit) |

Route evidence: one dependent chain (table → endpoint → instrumentation → page), no parallel units, so no writer delegation. T1 touches migrations and permissions (high risk items 1–2): own commit and independent verifier.

## Log

- L1 (28/10/2026) — Original request: see S1. Owner chose «Sí, construilo» over Sentry.
- L2 — Mapping done by one explorer: private tables use RLS + revoke without policies; guards via `private.can(org,'administer')` / `private.is_member(org)`; integration tests in PGlite; `apply()` in live-console already computes an RTT/2 server reference.
- L3 — T1 RED→GREEN (7 PGlite tests); full `test:rls` 23 files green; independent verifier PASS, advisories: no rate limit/retention, free-text risk in area/name/digest (fixed in T2 with identifier-only regex), FK without ON DELETE (matches other live tables).
- L4 — T2/T3 RED→GREEN for helpers, route, queue and page; action-error test written after the change. Service worker cache bumped to v5 so the new offline reader reaches installed PWAs. Checks: `npm test` 708 passed, typecheck, lint 0 errors, build OK. Not run in a real browser nor against cloud Supabase. Next: owner decides migration + deploy before the pilot.
