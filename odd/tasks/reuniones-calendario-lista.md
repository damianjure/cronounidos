# Reuniones: Calendario y Lista en una sola entrada

Branch `codex/reuniones-calendario-lista` · base `8edc536` (`origin/main`) · separate from PR #367.
Visual spec: `design/reuniones-antes-despues/01-reuniones-antes-despues.html` (root checkout; approved 10/12/2026). Tokens: `src/app/tokens.css` only.

## Specs

- **S1** — Approved decision (`docs/DECISIONS.md`, «Reuniones: Calendario, Lista y accesos de cobertura — 10/12/2026»): «Una sola entrada «Reuniones» con la elección «Calendario / Lista» visible arriba.»
- **S2** — «En el mes, un punto neutro indica que hay reuniones y el azul marca el día elegido; los estados se leen en texto.»
- **S3** — «La lista distingue el estado del programa de la cobertura del equipo. El programa se edita al abrir la reunión.»
- **S4** — «Debajo del selector, «Cobertura del mes» ofrece «Puestos» y «Personas» a un toque, mostrando solo los accesos que corresponden al rol. Cada acceso conserva el mes y abre la matriz existente. No cambia ningún permiso.»
- **S6** — L2: bottom bar label «Reus». Integrante without Programa: «Darle también la Lista».
- **S5** — Canvas note: «Puestos y Personas conservan el mes y solo aparecen cuando el rol tiene permiso.»

## Tasks

- **T1** — S1, S6: navigation shows one «Reuniones» entry (routes `/cronograma` and `/calendario` unchanged; the calendar becomes a view of it). Inline. Risk: item 3 (shared navigation). Commit: 701ac0d
- **T2** — S1: «Calendario / Lista» switch at the top of both views, replacing «Ver como lista» and the «Calendario» button. Inline. Commit: 3e62eb0
- **T3** — S2: neutral dot for days with meetings, blue only for the chosen day; state in text. Inline. Commit: 2c164e6
- **T4** — S3: list rows read «Programa: …» and «Equipo: …». Inline. Commit: 64f9290
- **T5** — S4–S5: «Cobertura del mes» under the switch with Puestos and Personas by role, keeping the month. Inline. Commit: 1258597

## Log

**L1 — 10/12/2026** — «bueno, así el número 2 y el 3». Point 3 of the previous plan: implement the approved Calendario / Lista design. The user earlier asked to work inline because subagents have no credits.

**L2 — 10/12/2026** — Owner answers. Bottom bar label: «Reus» (replaces «Crono» from the 25/11 decision). Integrante without Programa: «Darle también la Lista» — the member also gets the List view; check what `/cronograma` already lets a member read before exposing it, and verify with RLS if any read widens.

**L3 — 10/12/2026** — T1–T5 committed (`701ac0d`, `3e62eb0`, `2c164e6`, `64f9290`, `1258597`), each with RED observed and the full suite green. Authenticated E2E first run 24/26: Puestos (`/cobertura`) still titled «Calendario». Puestos, Personas and the no-permission calendar now read «Reuniones», pinned by a test; `971fad2`. `flows.spec.ts` 20/20 after the fix. One review slice: 411 authored lines in 6 commits. Independent verifier and native review unavailable (no subagent credits; reviewer quota exhausted). `npm run verify` with build running.

**L4 — 11/12/2026** — Revisión independiente del PR #368 (commit `df52249`, cero pruebas ejecutadas entonces): el enlace de Personas se ofrecía con `can_edit_meetings` aunque el destino exige `assign` + `read_people`; el selector desaparecía en la rama Forbidden; el mes se perdía al pasar a Lista; la leyenda de escritorio no describía lo que se ve. Corregido en `ead10b0` con RED observado en cada regla y verificación independiente de permisos (46/46 offline, luego 52/52 con filtros y leyenda): para un mes con reuniones usa `can_staff_meeting` y `people_matrix` de la primera reunión del mes, y en mes vacío conserva la condición del destino; no consulta la matriz si el staffing se deniega o falla; el mes sobrevive a vista, filtro, paginación y accesos de cobertura. Corte de revisión: 751 líneas en 8 commits desde `origin/main`, supera las 400; falta decidir la forma de entrega al publicar.
