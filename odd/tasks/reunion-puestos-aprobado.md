# La reunión y Puestos: construir lo aprobado
Branch `feat/jerarquia-piloto`. Runner `npx vitest run`. Commits only when the owner asks.

## Specs
Approved list: `docs/PENDIENTES.md` › «La reunión y Puestos: cambios aprobados, sin construir».
- S1 «Para atender» opens the meeting's Personas tab. More than 5: «Ver las N» (owner: «ver las 7 o ver las que sean necesarias, si hay más, y la pantalla no deja mostrarlas»).
- S2 «‹ origin» on Programa, Personas, editor and Cierre, kept across tabs; not on En vivo.
- S3 Switching tabs does not add history.
- S4 Tasks always shown in a «Tus tareas» fold.
- S5 Puestos always opens the next meeting; «✓ Completo» / «Sin puestos»; remembers the choice; name once.
- S6 «Compartir» inside «⋮» (meeting view).
- S7 No «En vivo» nor «Cierre» on a cancelled meeting.
- S8 Approved texts. S9 Screen standard spacing, pill 24, filters on one line, empty states.

## Tasks
- [x] T1 Puestos (S1, S5, S8) — inline
- [x] T2 Back chip and history (S2, S3) — inline
- [x] T3 Meeting view (S4, S6, S7, S8, S9) — inline
- [x] T4 Checks, roles, docs — inline

## Log
- L1 (04/12/2026) «Sí, poné ver las 7 o ver las que sean necesarias, si hay más, y la pantalla no deja mostrarlas.»
- (04/12/2026) Built inline. vitest 5513 passed / 13 skipped, tsc, lint, prettier, build OK; five roles walked at 360 px; contrast light/dark 0 failures. E2E pending result. Uncommitted.
- (04/12/2026) E2E: 175 passed / 21 skipped / 0 failed. Owner then asked about the long team list and the «Sin puestos» card: proposal waiting for approval.
