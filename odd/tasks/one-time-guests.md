# Invitados de una sola vez

Objective: add a one-time guest (speaker, preacher) as an activity's responsible without a directory person, or create a directory person on the spot, from one responsible field with live suggestions.
Branch: `codex/one-time-guests` (from `codex/free-time` `c6ee145`, both touch the editor). Delivery: work-unit commits; push, shared Supabase and Production need a new explicit go-ahead. Runner: Vitest + PGlite + Playwright.

## Specs

- **S1 — Invitado (L1, L3):** "cargar oradores, predicadores o conferencistas como responsables de una actividad sin que sean usuarios ni personas permanentes del directorio." Approved option A: name and role on the activity only; no person, no assignment, no confirmation, no notices, not counted in coverage.
- **S2 — Invitado o persona (L2, L3):** "Que me dé la opción de crear invitado o crear persona. Por si esa persona en dos meses vuelve o se agrega ese día y quiere seguir trabajando." «Crear persona» is a quick add (first and last name, optional team) through the existing `create_directory_person`, shown only to who can already create people (`assign`); it becomes a normal responsible.
- **S3 — Campo único con sugerencias (L4, L5):** "¿la aplicación, a medida que voy escribiendo un nombre, me va ofreciendo los nombres que ya están en el directorio?" — approved: one field replaces «Buscar persona» + «Persona»; directory matches appear while typing (accent-insensitive, unavailable people marked), and at the end «+ Agregar “<nombre>” como invitado» and, with permission, «+ Crear persona “<nombre>”».
- **S4 — Dónde se ve:** internal agenda, live console («Sigue») and print show guests labelled «Invitado»; the public agenda does not show them (it shows no responsibles today).
- **S5 — Pasar a persona (L3):** a guest can be turned into a directory person without retyping («Pasar a persona»), replacing the guest with a normal responsible.

Assumption (to confirm): guest names are visible to whoever can read the activity in the internal agenda (`read_agenda`), not restricted by `read_people`, since they are public speakers and not directory data.

## Tasks

| ID | Specs | Content | Route | Status |
|----|-------|---------|-------|--------|
| T1 | S1, S4 | SQL: `block_guests` per revision, editor write/read, duplication, live snapshot, RLS | inline | done (local only) |
| T2 | S2, S3 | Editor: single responsible field with suggestions, «Agregar como invitado», «Crear persona» | inline | done |
| T3 | S4 | Internal agenda, print and live console show «Invitado» | inline | done |
| T4 | S5 | «Pasar a persona» from a guest | inline | done |

Route evidence: sequential units over the same editor and snapshot model; no writer trigger.

## Log

- **L1 (22/10/2026, owner, roadmap):** "Invitados de una sola vez: cargar oradores, predicadores o conferencistas como responsables de una actividad sin que sean usuarios ni personas permanentes del directorio."
- **L2 (owner):** "Me gustaría también, a ver si qué pensás, por ahí a último momento agregar una persona, pero resulta que esa persona va a tener otras participaciones más adelante. Que me dé la opción de crear invitado o crear persona. Por si esa persona en dos meses vuelve o se agrega ese día y quiere seguir trabajando. ¿Tiene lógica?"
- **L3 (owner):** "Si me parece bien lo que vos me acabas de proponer" — guest as name+role on the activity, «Crear persona» only with the permission to create people, «Pasar a persona», labelled «Invitado» internally and hidden publicly.
- **L4 (owner):** "¿la aplicación, a medida que voy escribiendo un nombre, me va ofreciendo los nombres que ya están en el directorio?" — today: a «Buscar persona» box filters a separate «Persona» select.
- **L5 (owner):** "ok" — replace both with one field with live suggestions.
- **L6 (22/10/2026):** T1 done. `block_guests` (name 1–120, role ≤80, ≤20 per activity, none on free time), select-only for `authenticated` under `block_can(read_agenda)`, frozen like other block parts. Editor snapshot and live snapshot carry `guests`; duplication copies them only with the responsibles (in-place rewrite like 20261016024704, after a first copy of the old definition broke the parallel-person clause — caught by `editor.test.ts`). Readers never see draft guests. RED 4/4 then GREEN; unit+SQL 577/76. Migration local only.
- **L7 (22/10/2026):** T2 done. Model: `guests` (≤20, name 1–120, role ≤80, none on free time), `splitFullName`, `matchPeople`. `ResponsiblePicker` replaces «Buscar persona» + «Persona»: accessible combobox with directory suggestions (accent-insensitive, unavailable marked), «+ Agregar “<nombre>” como invitado» (role taken from the «Rol» select) and, only with `assign`, «+ Crear persona “<nombre>”» → inline first/last name form → `quickCreatePerson` (same `create_directory_person` and validation as /personas, via `editorContext`); the new person joins the editor catalog and is selected. Guests list with «Invitado» tag and remove. Checks: unit+SQL 579/76 (RED then GREEN for model and action), base E2E 89 passed incl. new picker test with Axe. A first version imported `@/lib/auth` into the actions and broke `meeting-form-action.test.ts`; fixed by using `editorContext`.
- **L8 (22/10/2026):** T3 done. `AgendaBlock.guests` + `guestLabel`; internal agenda reads `block_guests` (row: «Invitado: …», detail: «Invitados» section), print sheet line «Invitado: …», live snapshot schema `guests` (default `[]` for older snapshots), «Sigue» lists guests marked «(invitado)» and the stage view shows «Invitado: …». Public agenda unchanged. RED 2/2 then GREEN; unit+SQL 581/76; base E2E 89; build OK. Not run: authenticated E2E (Docker down), so the PostgREST embed `block_guests(...)` in the internal agenda is unverified against a real API.
- **L9 (22/10/2026):** T4 done. `QuickPersonForm` shared by «Crear persona» and «Pasar a persona»; a guest row (only with `assign`) opens it prefilled with `splitFullName`, «Crear y reemplazar» creates the directory person, removes the guest and adds a responsible (team from the «Equipo del responsable» select, role matched by the guest role name). Checks: unit+SQL 581/76, lint, base E2E 90 passed. Pending for the owner: authenticated E2E (Docker down), shared Supabase migration `20261025090000`, Preview and Production — all need explicit go-ahead.
- **L10 (22/10/2026, owner):** "arreglalo" — guest role was limited to team roles (empty with «Sin equipo»); now a free-text «Rol de <nombre>» input per guest (max 80). E2E editor-desktop 12 passed.
