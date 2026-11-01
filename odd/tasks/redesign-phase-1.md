# Redesign phase 1 — access and roles (PR 1.4, 1.5, 1.6)

Branch `feat/redesign-phase-1` from `origin/main` (`9ff56ce`). Source: `docs/redisenio-2026-10/HANDOFF.md`, section 6 and 7. Only interface and texts: no migration, no access rule is loosened.

## Specs

- S1 — PR 1.4 (S), verbatim from the handoff: "«Vincularme» para el admin sin persona; «Pedir vínculo» para los demás." Files: `src/app/(interno)/disponibilidad/page.tsx`, `administracion/page.tsx`. Tests: "`tests/availability.test.ts` y una prueba con `rol-admin`." Today the screen says: "Tu cuenta todavía no está vinculada a una persona del directorio. Pedile a administración que la vincule para cargar tus días."
- S2 — PR 1.5 (M), verbatim: "Menú completo por rol; «En vivo» para todos mientras haya reunión en curso; «Crono» pasa a «Cronograma»." Files: `src/lib/nav.ts`, `nav-context.ts`. Tests: "`nav.test.ts` y `nav-context.test.ts` con una tabla de siete roles. Revisar los enlaces que usan las claves del menú." Menu by role: "**Integrante** (Solo ve/Colabora): Inicio, Mi área, Calendario, Mi disponibilidad, Mi feedback. **Responsable**: lo mismo más lo que ya tiene. **Producción**: suma Cronograma, Confirmaciones, Pedidos. **Admin**: suma Personas y Administración."
- S3 — PR 1.6 (S), verbatim: "Errores del vivo con tres causas: sin conexión, sin permiso, reunión de otra organización." File: `src/app/(interno)/en-vivo/[id]/actions.ts` (`readLive`). Tests: "`tests/live-actions-diagnostics.test.ts`: un caso por causa." Texts: «Sin conexión. Revisá tu internet.», «No tenés permiso para operar esta reunión.», «Esta reunión es de otra organización.»
- S4 — Rules (handoff section 3): no access rule is loosened; RLS tests stay green untouched; no migration; colors only from `tokens.css`; Conventional Commits; PR of about 400 lines at most; test first when there is a runnable test; update help/docs; update `docs/STATUS.md`; no push or merge to `main` without the owner (the owner has since authorized push, PR and merge for this redesign work; each merge is announced).

## Tasks

- T1 · S1 · PR 1.4 «Vincularme» / «Pedir vínculo» · inline; native review before merge · done, RED (9 fallos) then 23/23 · commit: `feat(availability)` below
- T2 · S2 · PR 1.5 menu by role, «Crono» → «Cronograma» · inline; matrix diff in `tests/nav.test.ts` · commit: pending
- T3 · S3 · PR 1.6 three live error causes · inline · commit: pending

## Log

- L1 — User: "Dale a arrancá." (after: "Vos acá podés hacer algo más de lo que es rediseño Hanoff." and the plan «cerrar la fase 1: 1.4, 1.5, 1.6 como tres PR chicas, con pruebas y la revisión nativa en las que toquen acceso»).
- L2 — Owner decision on «Pedir vínculo» (question: how does a non-admin ask, since /pedidos needs a meeting and there is no notice kind without a migration): «Mensaje listo por WhatsApp (recomendado)». The button opens wa.me with a prepared text (account display name and the request only; no email or ids), no fixed recipient, like the existing share button. No migration, nothing is recorded inside the app. «Vincularme» reuses `link_member_person` (admin only, enforced by the RPC and re-checked in the action). The per-account «Vincular persona» form in Administración already covers an admin linking any account, so `administracion/page.tsx` is unchanged.
