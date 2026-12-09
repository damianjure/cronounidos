# Decididos tras la revisión con celular (09/12/2026)

Objective: build the five owner decisions taken after the phone review. Branch `feat/decididos-celular-09-12` (from `fix/errores-celular-09-12`). Delivery: ask-on-risk, PR together with the errors branch. Runner: `npx vitest run <file>`; full gate `npm run check` (one at a time).
Source: `docs/DECISIONS.md` (bullets of 09/12/2026), `docs/PENDIENTES.md › Revisión con celular (09/12/2026)`.

## Specs

Quoted verbatim from DECISIONS.md.

- **S1** «**Opción 8** (vivo de escenario): se **agrega la nota** de la próxima actividad en la tarjeta «Sigue», como se aprobó; hoy solo se ve en «Ver indicación del bloque».»
- **S2** «**Disponibilidad del equipo:** los días que alguien marcó «no puedo» se ven **marcados de entrada**, sin tener que consultar la fecha.»
- **S3** «**Playlist del repertorio:** la ven **todos los equipos** que reciben el repertorio compartido (Multimedia, Sonido, Música), no solo Coordinación.»
- **S4** «**«Equipo listo» con el equipo incompleto** (por ejemplo «0 de 1»): se deja marcar, pero **con una advertencia** del tipo «Te falta 1, ¿marcar igual?».»
- **S5** «**Tonos de Multimedia y Música:** se **cambian** para alejarlos del verde de estado (regla del 08/12: los equipos nunca usan rojo, amarillo ni verde). Los tonos nuevos se muestran al propietario antes de aplicarlos.»

Next tanda (not here): Compartir todo junto, «Marcar listo» secundario, «+» por canción.

## Tasks

| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 | S1 | Sonnet writer D1 (live stage «Sigue» note) | done | see L2 |
| T2 | S2 | Sonnet writer D2 (team availability) | done | see L2 |
| T3 | S3 | Sonnet writer D3 (shared repertoire playlist) | done | see L2 |
| T4 | S4 | Sonnet writer D4 (team ready warning) | done | see L2 |
| T5 | S5 | Parent: tone proposal to owner, then apply | done | see L2 |
| T6 | all | Parent: review, rls-reviewer if SQL, `npm run check`, measure, docs | done | see L2 |

## Log

- **L1** (09/12/2026) User: «Respondamos las dudas que tengas, así ya después de las 5 fallas, seguimos con esto.» … «Ok sigamos».
- **L2** (09/12/2026) Owner chose tones B (only Multimedia and Música change); applied at 188° and 353° so all pairs stay ≥25° (first try at 195°/350° failed tests/team-tones by rounding). D4 needed a second pass to wire ConfirmForm in team-ready.tsx; D2 edited src/components/team/team-availability.tsx outside its surface (minimal, accepted). rls-reviewer: both migrations OK; D5 added note-leak, other-org, rehearsal and Sonido Stream cases. `npm run check` green; medir-aire 360 px light/dark OK. Commits e7b695f, e918eae, fc5b158, 14e8965, 6976b78. Pending: phone check; migrations to real Supabase (owner OK).
