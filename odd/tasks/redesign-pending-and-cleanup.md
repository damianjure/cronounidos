# Redesign PR 1.3 and code-review cleanup

Branch `feat/redesign-pending-and-cleanup` from `origin/main` (`de515d3`, tree equal to `d062c8d`).
Scope: finish PR 1.3 and apply the read-only review improvements the owner approved, except prepared dependencies.

## Specs

- S1 — PR 1.3 from `docs/redisenio-2026-10/HANDOFF.md`: "Pendiente rehecha: sin campo de organización ni menú. El identificador viaja oculto desde el servidor." Texts: Título «Estamos revisando tu cuenta». Texto «Un líder tiene que aprobarla. Te avisamos por correo.» Botón «Ver agenda pública». Botón secundario «Cerrar sesión». Test: "`tests/auth.test.ts`: sigue llamando a `request_access` con el identificador correcto."
- S2 — The organization slug for access requests comes from server-only configuration (`ACCESS_REQUEST_ORG_SLUG`), never from the browser; missing or invalid configuration fails closed with a clear message and no RPC call. Local example `unidos-demo`; production needs `unidos` set by the owner before deploy.
- S3 — Server access checks and client navigation choose the same approved organization for a user with several memberships.
- S4 — A role matrix test pins the navigation each role sees (Admin, Producción, Consulta, Responsable, Colabora, Solo ve, pending, guest).
- S5 — Large client components (`meeting-editor.tsx`, `live-console.tsx`) are split incrementally behind characterization tests, without behavior changes.
- S6 — The offline snapshot loads its meetings in parallel, keeps their order, and still skips a failing meeting without dropping the rest.
- S7 — Repository cleanliness: ignored build/test artifacts are removed only after the owner confirms the exact paths; `docs/STATUS.md` is split into a short current state and a history file without losing content.
- S8 — "Las dependencias preparadas pero no usadas, dejémoslas igual".

## Tasks

- T1 · S1-S2 · Pending screen + server-configured slug · inline, independent verify (auth/config) · done, RED then 53/53; verifier passed S1-S2 statically but could not run tests in its scratch copy · commits: `d8562b5`, page-render tests in the next commit
- T2 · S3 · Shared approved-membership selection · inline · done, RED then 82/82 · commit: `90069c1`
- T3 · S4 · Navigation role matrix test · inline · done, characterization 26/26 · commit: `948cfe4`
- T4 · S6 · Parallel offline snapshot loading · inline · done, RED (parallel test) then 8/8 · commit: `b145ab8`
- T5 · S7 · Split STATUS into current state and history · inline · commit: pending
- T6 · S7 · Remove ignored artifacts after explicit path confirmation · inline · no commit (ignored files)
- T7 · S5 · Editor extraction behind characterization tests · worker · commit: pending
- T8 · S5 · Live console extraction behind characterization tests · worker · commit: pending

## Log

- L1 — User: "¿Cómo podríamos mejorar lo que vos querés? Las dependencias preparadas pero no usadas, dejémoslas igual, pero todo lo demás, decime cómo lo vas a solucionar."
- L2 — User: "Te doy todos los accesos que necesitas, pregúntanmelo y lo hacemos. Y empecemos con todo ya." Read as approval of the proposed plan, including the server-side environment variable for the slug. Access grants are not blanket consent: deletions and Vercel/production changes are asked for one by one.
- L3 — Found during T1: Next.js `.bind` arguments travel through the client and can be altered, so the slug is read inside the action from server configuration instead of being bound in the page.
- L4 — T1 independent verifier: static evidence positive for S1 and S2 (server-only module, no client-supplied slug, fail closed, S1 texts) but final verdict "unverified" because it could not run vitest/tsc in its scratch copy without dependencies. Not retried, per policy. Its two non-blocking suggestions applied: page-render test for missing/invalid configuration and `toHaveBeenCalledOnce` on the backend-error test.
