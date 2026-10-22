# Modo en vivo v2: Ahora/Sigue, indicaciones y mensajes en vivo

Objective: implement the approved "Propuesta final" and "Mensajes en vivo" wireframes (https://claude.ai/artifact/JvzsvG45bZzVBid3ug2s7m).
Branch: `codex/live-mode-v2` (from `codex/ui-audit-second-pass`). Delivery: work-unit commits; push/PR are the owner's decision. Migrations local only until a new explicit activation. Runner: Vitest + PGlite + Playwright.

## Specs

- **S1 — Resaltado (L1):** "en el cronograma live esté resaltado en un color claro lo que está sucediendo en ese momento, el bloque y el bloque de abajo esté resaltado en un color también claro, pero no de los mismos colores, sino diferentes." Approved: Ahora light blue, Sigue light lilac (amber is reserved for coverage warnings), each with a written label, in the console, the list and the stage view.
- **S2 — Contenido de Sigue (L1):** "que el próximo bloque aparezca el título y las personas que intervienen, y si hay algún archivo y una nota que destaquen". Approved: title, start time and countdown; people; files open in a new tab; the note is a new short "Indicación para en vivo" field (max 140), not the private block notes.
- **S3 — Personas (L3, L4):** "Ok, me gusta la recomendación que me das." / "si no confirmaron hasta ese momento o están en duda, ya mucho no se puede hacer." Approved: up to 3 people with name and role; more than 3 → summary by team with counts and "Ver todos ▾". No confirmation states while running. Only before starting: "Antes de empezar: N no disponible · N sin responder · Ver", hidden once the meeting starts. Names follow the existing visibility rule (own person or `read_people`, else role only).
- **S4 — Estados (L2):** approved: "Prepararse" in the last 2 minutes of the current activity; "pasado de tiempo" state (red, "+N min") when the current activity exceeds its duration, and Sigue shows "demorado N min"; ready state shows the first activity as Sigue; last activity shows "Después: cierre de la reunión".
- **S5 — Consola (L2):** approved: "Finalizar y avanzar" fixed at the bottom with the other actions under "⋯"; finished activities collapsed in "Planificado vs. real".
- **S6 — Vista escenario (L2):** approved: Ahora and Sigue/Prepararse in large type; no notes, files or confirmation states on stage.
- **S7 — Mensajes (L5):** "me gustaría que exista la posibilidad de que yo, desde la consola, pueda enviar un mensaje que se vea en la vista de escenario ... o un mensaje a todos los que estén usuarios o a equipos particulares." Approved: targets Escenario / Todos los equipos / one team; quick messages ("Estirar 2 min", "Ir cerrando", "Cortar ya", "Subir al escenario"); free text max 80; one stage message at a time until removed or replaced; team/all recipients are the people assigned to that meeting, delivered in-app (banner over any screen + Avisos), only while the app is open (no push). Only operators (`operate_live`) can send.
- **S8 — Estadísticas de tiempos (L6):** "hacer un log o unas estadísticas de cada reunión para ver si se cumplieron los tiempos estipulados. Poner el tiempo que se calculó al principio y el tiempo real en el cual pasó la situación, el evento y ver cuánto se cumple y las diferencias en minutos. Por ahí el día de mañana ponerlo en un dashboard o en un coso de estadísticas para poder ajustar eso más adelante." Scope now: per finished meeting, each activity's planned vs actual start and duration with the difference in minutes, plus a meeting summary (how many activities on time, total deviation); administrators only. A dashboard across meetings is a later step.

## Tasks

| ID | Specs | Content | Route | Status |
|----|-------|---------|-------|--------|
| T1 | S1, S4, S5, S6 | Visual: Ahora/Sigue cards, prepararse, overtime, ready/last states, fixed bar, collapsed list, stage view | inline | done · unit RED 6 → GREEN (`liveFocus`); E2E auth 59/1 skipped |
| T2 | S2, S3 | Snapshot: people/teams, files, live indication (editor field), pre-start confirmation summary | inline | done · SQL RED (missing column) → GREEN 5/5; unit 544/71; E2E auth 59/1 skipped. Risk items 1 and 3 |
| T3 | S7 | Live messages: table + RPCs + RLS, stage banner, recipient banner and Avisos | inline | pending |
| T4 | S8 | Timing report per finished meeting (planned vs actual, minutes) in Reportes | inline | pending |

Route evidence: one owner-approved design, sequential units on the same files (`live-console.tsx`, snapshot RPC); no writer trigger.

## Log

- **L1 (22/10/2026, owner):** "Una idea para probar es que en el cronograma live esté resaltado en un color claro lo que está sucediendo en ese momento, el bloque y el bloque de abajo esté resaltado en un color también claro, pero no de los mismos colores, sino diferentes. Y que el próximo bloque aparezca el título y las personas que intervienen, y si hay algún archivo y una nota que destaquen, veamoslo y revisemoslo con wireframes, viendo lo que hay ahora y cómo quedaría lo nuevo."
- **L2:** critique accepted ("Actualizar el WinFrame con los cambios"): lilac instead of amber, short live indication, overtime and prepararse states, fixed bar, stage without notes, edge cases.
- **L3 (owner):** "Ok, me gusta la recomendación que me das." (summary + exceptions for big blocks).
- **L4 (owner):** "si no confirmaron hasta ese momento o están en duda, ya mucho no se puede hacer." → no confirmation states while running; only a pre-start warning.
- **L5 (owner):** "me gustaría que exista la posibilidad de que yo, desde la consola, pueda enviar un mensaje que se vea en la vista de escenario. Hoy por hoy, tenés ahora, prepárense. Y me gustaría que pueda mandar un mensaje a la vista de escenario o un mensaje a todos los que estén usuarios o a equipos particulares." Then "ok vamos".
- **L6 (owner):** "Otra cosa que puede quedar pendiente y para verlo después es hacer un log o unas estadísticas de cada reunión para ver si se cumplieron los tiempos estipulados. Poner el tiempo que se calculó al principio y el tiempo real en el cual pasó la situación, el evento y ver cuánto se cumple y las diferencias en minutos. Por ahí el día de mañana ponerlo en un dashboard o en un coso de estadísticas para poder ajustar eso más adelante." Owner chose to do it in this session; queued after T3. Real starts/ends already exist in `private.block_executions`.
- **L7:** T1 verified: unit 537/70, lint/types, E2E auth 59 passed/1 skipped. Fixed during T1: closed meeting highlighted as Ahora, action bar overflowing the phone width (new scrollWidth assertion), "Más acciones" moved to a ⋯ icon. Earlier E2E failures came from the local Docker VM (Colima, 3 GiB with two Supabase stacks); raised to 8 GiB/4 CPUs at the owner's request.
- **L8:** T2 verified: integration 180/17, unit 544/71, lint/types, E2E auth 59 passed/1 skipped. Migration `20261023090000_live_snapshot_details.sql` applied locally only. Risk: item 1 (new column) and item 3 (`write_editor_revision`/`editor_snapshot` contract gains `liveNote`); independent verifier planned at feature end.
