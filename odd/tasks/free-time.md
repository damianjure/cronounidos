# Tiempo libre entre actividades (opción A)

Objective: allow gaps in a schedule as a "Tiempo libre" activity kind, as in the approved wireframes (https://claude.ai/artifact/GrKqCXEYWPDg3hXkBrze5U, row A).
Branch: `codex/free-time` (from `main` `8bdc0f2`). Delivery: work-unit commits; push, PR, shared Supabase and Production need a new explicit go-ahead. Runner: Vitest + PGlite + Playwright.

## Specs

- **S1 — Modelo (L1, L2):** "por qué no dejas que haya huecos entre actividades. Eso me gustaría modificarlo o que se ponga libre o que se ponga sin actividad, pero que se pueda agregar eso." Approved option A: a block kind `free` alongside `activity`; times keep being the sum of durations, so every time calculation stays as is.
- **S2 — Editor (wireframe A · editor):** "+ Tiempo libre" next to "+ Actividad"; a free row is grey with a dashed border and "LIBRE · <name>"; its panel has an optional name, duration and "Mostrar en la agenda pública como «Libre»" (the existing public/internal visibility); no responsibles, positions, songs, notes or live indication. It moves and duplicates like any activity.
- **S3 — Agenda (wireframe A · agenda):** internal agenda, public agenda and print show it as «Libre» in grey with its time range; hidden from the public agenda when not public, without shifting the following times; no calendar (.ics) events.
- **S4 — En vivo (wireframe A · en vivo):** a running free time shows a grey "LIBRE" card with countdown and "se retoma a las HH:MM", never the red overtime state; the main button reads "Empezar <next>"; in Puntualidad it is not counted as an activity.
- **S5 — Reuniones y eventos:** no separate "event" mode: free time is available everywhere and ordinary meetings simply do not use it.

## Tasks

| ID | Specs | Content | Route | Status |
|----|-------|---------|-------|--------|
| T1 | S1, S3, S4 | SQL: `meeting_blocks.kind`, editor write/read, live snapshot, public agenda `is_free`, timing report excludes free | inline | done (local only, see L3) |
| T2 | S2 | Editor: add free time, row style and restricted panel | inline | done |
| T3 | S3, S4 | Internal/public agenda, print and live console | inline | done |

Route evidence: one approved design, sequential units sharing the editor and agenda models; no writer trigger.

## Log

- **L1 (22/10/2026, owner):** "Después revisemos el tema de por qué no dejas que haya huecos entre actividades. Eso me gustaría modificarlo o que se ponga libre o que se ponga sin actividad, pero que se pueda agregar eso. Porque a veces son reuniones y a veces son, como en este caso, programas de eventos."
- **L2 (owner):** "Implement option A (free time as a type of activity) as in the wireframes, with tests."
- **L3 (22/10/2026):** T1 resumed from an uncommitted migration left by an earlier session. Each replaced function was diffed against its latest definition: only `kind` changed. Every block insert goes through `write_editor_revision`; duplication and team-scoped edits rebuild from `editor_snapshot`, which now carries `kind` (pinned by a duplication test). `rls.test.ts` allowlist extended with `is_free` on purpose. Checks: free-time 5/5, unit+SQL 566/75, lint (1 pre-existing warning), types. Migration applied only locally; the shared Supabase needs explicit go-ahead.
- **L4 (22/10/2026):** T2 done. `kind` is optional in the client model (older drafts stay activities); the schema rejects free time with responsibles or parallels, mirroring SQL. Editor: «Tiempo libre» buttons beside «Agregar bloque» (desktop) and «Agregar actividad» (mobile); grey dashed row «LIBRE · <name>» with «Sin actividad»; panel limited to optional name (blank falls back to «Tiempo libre»), duration and «Mostrar en la agenda pública como «Libre»». RED 2/2 then GREEN; unit+SQL 568/75 (design-token check caught a 12px label, fixed to 13px); E2E editor specs 31 passed/15 n/a, including the new desktop free-time test with Axe.
- **L5 (22/10/2026):** T3 done. Agenda: `free`/`end` on `AgendaBlock`, `freeTimeLabel` («Libre» or «Libre · <name>»), grey dashed rows in internal agenda, print and public agenda; public free rows show their time range. `.ics` lists only own assignments, so free time never produces events. Live: `liveFocus` gains `free` and `resumesAt`, never reports overtime for free time; console shows a grey «LIBRE» card, «quedan … · se retoma a las HH:MM» and «Empezar <siguiente>». RED 5/5 then GREEN; unit+SQL 573/75; base E2E 88 passed/16 n/a; build OK. **Not run:** authenticated E2E (Docker/Colima not responding on this host) — the live console with free time is covered by unit tests only.
