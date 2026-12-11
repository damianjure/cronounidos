# Tres decisiones del 09/12/2026

Objective: build the three owner decisions of 09/12/2026 on sharing, «Marcar listo» and the per-song add button. Branch `feat/tres-decisiones-09-12` (from `feat/decididos-celular-09-12`). Runner: `npx vitest run <file>`; full gate `npm run check`.

## Specs

Quoted verbatim from docs/DECISIONS.md and DESIGN.md (09/12/2026).

- **S1** «**Compartir una reunión** (09/12/2026): todo junto en una sola pantalla «Compartir» con PDF, enlace y WhatsApp; el ⋮ de «Ver» lleva ahí. El PDF arranca en «Público».»
- **S2** «**Botón primario por fila** (09/12/2026): se admite en Avisos, Pedidos y Notas (excepción anotada en DESIGN.md); en «Mi área › Equipo», «Marcar listo» pasa a secundario.»
- **S3** «en Canciones, Recursos y Contenidos cada canción lleva un botón chico «+» (44 px, nombre accesible completo, por ejemplo «Agregar “Canción” a Ensayo de mañana»); la reunión de destino se nombra una sola vez arriba de la lista.»

## Tasks

| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 | S1 | Sonnet writer E1 (share screen) | done | 243060c |
| T2 | S2 | Sonnet writer E2 (team ready secondary) | done | 94f6e82 |
| T3 | S3 | Sonnet writer E3 (per-song «+») | done | ee1f795 |
| T4 | all | Parent: review, `npm run check`, measure, docs | done | see L2 |

## Log

- **L1** (09/12/2026) User answers: «Todo junto», «Excepción en listas», «Botón chico «+»», «Secundario en filas»; then «Respondamos las dudas que tengas, así ya después de las 5 fallas, seguimos con esto.»
- **L2** (09/12/2026) Writers hit the 5-hour API limit, were resumed; the scratchpad was cleared by a reboot, so the lock, login and capture scripts were rebuilt (login is two-step, submit with Enter). `npm run check`: one stale test (`compartir-revision-08-12` pinned the old «Equipo» default) moved to a source check; then 6011 tests, typecheck and build pass. Parent fixes after measuring at 360 px: `/compartir` joins the page standard (24→16 under the heading), the notice margin and empty live region no longer add gaps (40→16), `.song-add-target` 12→8, and the «+» became a ghost button. Pending: phone check.
