# Estados vacíos, de error, sin conexión y en proceso

Objective: shared empty/error/offline/pending states with exact Spanish copy, replacing ~25 ad-hoc `<p className="empty">` variants.
Branch: `feat/estados-vacios-error` (from `main`). Delivery: work-unit commits; PR 1 = shared pieces + Cronograma; PR 2 = remaining list screens. Design: canvas board `06-estados-vacios-y-errores`.

## Specs

- **S1 — Vacío la primera vez:** "Todavía no hay reuniones" · "Creá la primera y armá su programa." · action "Crear reunión". Same shape on every list screen, always with one clear action when the user can act.
- **S2 — Sin resultados:** "No encontramos reuniones" · "Probá con otro nombre o quitá los filtros." · action "Quitar filtros". Distinct from S1.
- **S3 — Error:** "No pudimos cargar las reuniones" · "Fue un problema nuestro. Probá de nuevo en unos segundos." · button "Reintentar" (pending: "Reintentando…"). A failing internal screen keeps the menu (`(interno)/error.tsx`).
- **S4 — Sin conexión:** global banner "Sin conexión. Ves la última copia guardada." (`role="status"`), hidden when online.
- **S5 — En proceso:** the button stays disabled and shows a spinner (`aria-busy`), text per action ("Guardando…", "Creando…", "Publicando…", "Enviando…"); reduced motion shows a static marker.

## Tasks

| ID | Specs | Content | Route | Status |
|----|-------|---------|-------|--------|
| T1 | S1-S3 | `EmptyState`, `ErrorState` + tests | inline | done (PR 1) |
| T2 | S3, S4, S5 | `(interno)/error.tsx`, `OfflineBanner` mounted in the internal layout, spinner CSS + tests | inline | done (PR 1) |
| T3 | S1, S2 | Migrate Cronograma empty state to `EmptyState` (PR 1) | inline | done (PR 1) |
| T4 | S1, S2 | Migrate Canciones, Pedidos, Repertorio (list and detail) and Directorio (PR 2); Confirmaciones, Avisos and Feedback already used the right shape; Calendario and Inicio keep their inline hints | inline | done (PR 2) |

## Log

- L1 (user): "Ok, implementalo como vos lo querés." after the design "Estados vacíos y errores" (canvas board 06).
