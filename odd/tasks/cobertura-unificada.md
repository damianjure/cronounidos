# Cobertura unificada

Objective: merge the «Puestos» and «Personas» coverage tabs into one «Cobertura» screen and move «who is free» into the meeting's Personas screen. Branch `feat/cobertura-unificada` from `main` (f6facb7). Delivery: one PR (ask-on-risk). Test runner: vitest (`npx vitest run <files>`), e2e Playwright (`tests/e2e-auth`).

## Specs

- **S1 One tab.** Reuniones › coverage has one view, «Cobertura» (`/cobertura`). `CoverageTabs` shows «Calendario · Cobertura»; the «Personas» tab is gone. Under the calendar, «Cobertura del mes» (`MonthCoverage`) offers one link, «Cobertura», only to roles that can view coverage today. The page title says «Cobertura», not «Calendario · Puestos».
- **S2 Old links.** `/cobertura/personas?month=M` redirects to `/cobertura?month=M`; with `reunion=ID` it redirects to `/cronograma/ID/personas?volver=puestos`. No 404 for old bookmarks.
- **S3 List first.** Under the month navigation, one summary line: «24 de 52 confirmados · 11 pendientes · 6 no pueden» («de tu equipo» kept for team scope; counts as today, «sin responder» becomes «pendientes» because the count includes «Aún no lo sé» and unassigned posts). Then «Para atender» shows every meeting with gaps (no «Ver las N» fold), order unchanged: critical first, then date. Each row still opens `/cronograma/ID/personas?volver=puestos`. Empty: «Todo confirmado.».
- **S4 Matrix folded.** The circle matrix goes inside a closed fold «Ver el mes en tabla». Its links to a meeting (desktop column header, mobile «Abrir reunión», «Sin puestos» row) open `/cronograma/ID/personas?volver=puestos` instead of `/ver`.
- **S5 «Quién está libre».** In `/cronograma/[id]/personas`, a closed fold «Quién está libre», only for whoever can plan (the same gate that `people_matrix` accepts: production or `plan`). It lists the people of that meeting grouped by state, as the old `/cobertura/personas` did (Libre first, then Pendiente, No puede, Confirmado, Sin asignar; empty groups left out, one line when nobody is free), name plus teams, each group with its count. No assign buttons there: assigning stays in the existing positions UI. A failed or forbidden read leaves the fold out.
- **S6 Names.** On these screens: «Pendientes» (not «sin responder» / «Sin respuesta»), «No pueden» / «No puede», «Sin asignar» (not «No asignado»). The meeting's back label «‹ Puestos» becomes «‹ Cobertura»; nav breadcrumbs say «Cobertura».
- **S7 Roles unchanged.** Admin and Programa Responsable see the org; a team Responsable sees only their team («de tu equipo»); Integrante and Pastor see no coverage entry and get notFound on `/cobertura` as today.
- **S8 Docs.** DESIGN.md «Puestos (`/cobertura`)» section rewritten as «Cobertura (`/cobertura`)»; DECISIONS entry 21/12/2026; PLAN-COBERTURA and PENDIENTES updated; STATUS «En curso».

## Tasks

| ID | Specs | Route | Status | Commit |
|---|---|---|---|---|
| T1 | S1-S7 code and tests | delegated (owner rule: code by Sonnet) | done: 21 focused files, 274 tests green | 52076da |
| T2 | S8 docs | inline | done | 52076da |
| T3 | Role check at 360 px, light and dark, `medir-aire` | inline | done for rprog, rmus, imus, pastor; Admin not run (its local password no longer works) | 75d7124 (fold fix found here) |

## Log

- L1 (21/12/2026, owner): «Sí, avanzá» to: «Una sola pestaña "Cobertura" dentro de Reuniones, en lugar de "Puestos" y "Personas". Arriba, la lista de reuniones con lo que falta, la más urgente primero. Tocás una reunión y vas a su pantalla Personas. La tabla de círculos del mes queda plegada abajo. "Quién está libre" pasa a la pantalla Personas de la reunión, plegada, solo para quien planifica. Mismos nombres en todos lados: "Sin responder", "No puede", "Sin asignar". Los enlaces viejos siguen andando.»
- L2: naming deviation: «Sin responder» was proposed, but the pending count includes «Aún no lo sé» and unassigned posts, and the meeting screen already says «Pendientes» (DESIGN.md). Using «Pendientes» keeps it true; tell the owner.
- L3: the inline assign form on `/cobertura/personas` never answered the team's request (no `roleName`/`teamName`, `src/lib/staffing-actions.ts:121`); removing the page removes the bug.
- L4 (21/12/2026): role check at 360 px. rprog: tabs «Calendario · Cobertura», line «7 de 17 confirmados · 8 pendientes · 2 no pueden», fold present; rmus: «… de tu equipo …», no fold; imus and pastor: notFound on /cobertura. Old /cobertura/personas redirects (month, reunion, bare). medir-aire: top-level gaps 16 on /cobertura, 12 heading→tabs is pre-existing. Found the fold listing empty groups with 24 px rows; fixed (Libre first, empty groups out, 8/16).
- L5 (21/12/2026, owner): «Cuando dice sin asignar aparece la lista de todos. Capaz que buscarle una vuelta.» → «Sin asignar» keeps its count and hides the names behind a closed «Ver las N personas» fold.
- L6 (21/12/2026): owner «Sí, fusioná»; merged as #567 (697e221). Verify on the final commit: 7911 passed, 13 skipped.
