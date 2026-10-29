# Step 6 · Program and live (U5, U6, U13, U11, U12, U14)

Objective: participants/groups, predefined blocks with sequential parts, people matrix, live views by area, public «Ahora», onboarding.
Branch: `claude/step6-program-live-7ade43` (stacked on `claude/u1-area-roles-779de7`, PR #21) · Delivery: stacked PR, no merge, no remote migration · Runners: `npm test`, `npm run test:rls` (PGlite), `npm run lint`, `npm run typecheck`, `npm run build`.

## Specs

- S1 (U5) — «Participante: persona más función en un bloque. Cuenta en la cobertura. Con cuenta confirma él o Producción; sin cuenta, Producción, con registro de quién confirmó.»
- S2 (U5) — «Grupo (coro, quinteto): lo crea Producción una vez, con referente opcional. Ocupa un puesto y confirma el referente o Producción, con nota opcional.» A group counts as one position however many people it has.
- S3 (U5) — Current one-time guests («invitados») are not this model and keep working untouched.
- S4 (U6) — «Bautismo y Santa Cena (públicos); Presentación de bebés, Oración por matrimonios, Ofrenda y Especial musical (internos). Sin duración fija.»
- S5 (U6/A03) — Blocks are simple by default; «Dividir en partes» adds ordered parts with person, duration, note and per-area indication. «Bautismo trae Presentación de bautizados y Bautismo. Santa Cena es simple.» Parts are sequential, never the parallel sub-activities.
- S6 (U6) — «En el vivo, "Siguiente parte" avanza dentro del bloque»; the last part moves to the next block. Versioned commands, request-id retry protection and the single controller are kept.
- S7 (U13/A30/A08) — Matrix «Personas» next to «Puestos»: Confirmó, Asignado sin responder, No disponible, Libre, No asignado. Tapping an EMPTY position lists available people, excluding No disponible. Cross-assignment detection with reason stays. Producción and Admin see it. Calendar: Producción/Admin all meetings with coverage, others only theirs.
- S8 (U11/A25/A52/A33/A65) — Live by area: Producción desktop columns / mobile collapsible sections; Sonido, Stream, Multimedia and collaborators on mobile with «Ahora» on top and «Sigue» big with its note visible; pastor stage mode on their phone. «El control se cede solo a personas con rol Producción o Admin.» The published/calendar view never becomes a live console.
- S9 (U12) — Public «Ahora» shows only the current public block; during an internal block it keeps the last public one. No names, songs, internal blocks or notes for anon.
- S10 (U14) — Pending account sees only the public agenda; first entry shows a summary of how the person was set up (areas) and their next assignment.
- Out of scope (pending decisions): «+3 min» (A29) and the bottom sheet for published blocks.

## Assumptions (marked, to confirm)

- Participants are anchored by (meeting, block `client_key`) and managed by their own RPCs, not through editor revisions: confirmations must survive a re-save of the draft, like assignments do. Orphans (block removed) are ignored.
- Coverage: each participant or group is one synthetic required row «Participantes · función», priority `required`, status = its confirmation.
- «Producción-assigned» in A25 = account with special role Producción or Admin (U1 `special_roles` / `administer`).

## Tasks

| ID | Specs | Route | Status | Commit |
|---|---|---|---|---|
| T1 | S4–S6 SQL: parts, live `next_part`, snapshot (HIGH RISK: live concurrency) | inline | done | 2be01b8 |
| T2 | S5–S6 TS: parts model, sequencing, predefined catalog, editor | inline | done | 81c9e6a, 86b8e9e |
| T3 | S1–S3 SQL: participants, groups, confirm RPCs, coverage rows | inline | done | 31205dd |
| T4 | S1–S3, S7 TS: coverage with participants, people-matrix model | inline | done | 1d00b1f, 4c42280 |
| T5 | S8 SQL: control handover rule (HIGH RISK) | inline | done | 96c2c55 |
| T6 | S9 SQL: public_now (HIGH RISK: anonymous surface) | inline | done | 317be2e |
| T7 | S8–S10 UI + S10 summary | inline | done | 79b2d39, c5c7ed3, 2099c89 |
| T8 | docs | inline | done | 093fd0d |

| T9 | Follow-ups: SQLSTATE coverage, access links, live participants (HIGH RISK: live snapshot), stage part indicator, admin report | inline | done | see branch `claude/step6-pendientes-b` |

Route evidence: sequential dependent chain on shared live functions; no parallel writer reason.

## Log

- L1 (28/10/2026) — Original request: build step 6 (U5, U6, U13, U11, U12, U14) on top of U1; no merge, deploy or remote migration; do not implement «+3 min» nor the published-block bottom sheet.
- L2 — RED observed first for parts (8/8), participants (5/6), people matrix (6/6), handover (4/4), public_now (5/5) and welcome (4/4); then GREEN. UI pieces (live console, editor parts, participants page, Personas matrix, welcome card) were written with their pure models unit-tested; no browser or E2E run.
- L3 — Final local checks: `npm run lint` 0 errors (6 older warnings), `npm run typecheck`, `npm test` 110 files / 801 tests, `npm run test:rls` 30 files / 276 tests, `npm run build` ok. Native review (RDD) not run. Pending: owner confirmation of the three assumptions in STATUS, browser/E2E pass, applying the migrations (owner decision).
- L4 (28/10/2026) — Follow-ups requested by the parent session (owner confirmed the three assumptions). Added migrations `20261029090600_live_participants` and `20261029090700_admin_report_participants` (not applied); `meeting_list` has no position counts so it is unchanged. RED observed first for the page warning, links, live participants, part indicator and report row.
