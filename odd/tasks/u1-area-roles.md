# U1 · Area roles per person and Admin «ficha»

Objective: roles per area (Responsable / Colabora / Solo ve) plus one optional special role (Producción / Consulta / Admin) per person, assigned only by Admin from an approval «ficha».
Branch: `claude/u1-area-roles-779de7` · Delivery: single PR to `main` (no merge, no remote migration) · Runners: `npm test`, `npm run test:rls` (PGlite), `npm run lint`, `npm run typecheck`, `npm run build`.

## Specs

- S1 — «Cada persona tiene, por área (Música, Sonido, Stream, Multimedia), Responsable, Colabora o Solo ve, y un rol especial opcional: Producción, Consulta o Admin.» (ROADMAP U1). Areas are `teams`; one level per person per area.
- S2 — «La ficha de Admin aprueba cuentas pendientes, las vincula con el directorio y termina en el resumen Puede ver / publicar / conducir / hasta cuándo.» (ROADMAP U1).
- S3 — A16/A25: «Admin puede hacer todo, incluido conducir el vivo y cambiar estado de áreas; no requiere rol Producción adicional.»
- S4 — «La función que una persona cumple —por ejemplo, camarógrafo o pastor— no concede permisos por sí misma.» People without account stay in the directory; area roles attach to accounts only.
- S5 — A27: «Pertenecer a un área no abre todas las reuniones.» Area membership alone grants no per-meeting content. Schema must allow per-meeting task access later (no schema change to `area_roles` needed).
- S6 — Only Admin assigns roles. «Responsable de área … no crear cuentas ni nombrar responsables» (4.1). Responsable gets no rights over `area_roles`/`special_roles` in U1 (team management is U3).
- S7 — «Se apoya en los permisos por equipo actuales. Requiere migración, pruebas RLS y no romper el acceso existente.» Existing `permission_grants`, `private.can`, and every RLS test unchanged. Migrations additive, never applied remotely.
- S8 — Role→grant mapping documented in DATABASE.md/DECISIONS.md; Producción compatible with the PDF-export mapping (`plan`).
- S9 — Screens «Admin · Personas con pendientes» and «Admin · aprobar ficha», token-based styles, Spanish UI.
- S10 — Contacts stay private: «contactos privados no se abren por ser Producción» (4.1) → Producción excludes `manage_contacts`.

## Tasks

| ID | Specs | Route | Status | Commit |
|---|---|---|---|---|
| T1 | S1, S3, S5–S8, S10 (SQL + PGlite RED→GREEN) | inline | done | d7ba601 |
| T2 | S2 (pure summary helper + validation, unit RED→GREEN) | inline | done | 5b5515c |
| T3 | S2, S9 (actions + pages) | inline | done | 5b5515c |
| T4 | S8 (docs: STATUS, DATABASE, DECISIONS) | inline | done | ee3ab72 |

Route evidence: one dependent chain (SQL → helper → UI → docs), no parallel units, no writer delegation. T1 is high risk (items 1–2: permissions/RLS): own commit; independent verification via the full RLS suite plus adversarial tests inside T1.

## Log

- L1 (28/10/2026) — Original request: build unit U1 «Áreas como rol por persona y ficha de Admin»; do not merge, deploy or apply migrations to the shared Supabase; coordinate Producción mapping with the PDF session.
- L2 — Design: new tables `area_roles(org,user,team,level)` and `special_roles(org,user,role)` written only through SECURITY DEFINER RPC `save_member_access`; derived rows in `permission_grants` tagged by new nullable column `source='area_role'` so syncing never removes manual/legacy grants. `private.can` untouched.
- L3 — Colabora and Solo ve add no grants (only the base `read_agenda`), per S5/A27 and «No hereda facultades». Responsable gets the existing `leader` preset (team scoped). Consulta adds nothing beyond `read_agenda` (programa); a later unit may add «material propio».
- L4 — T1 RED observed (13/16 failing: relation missing) → GREEN 16/16; full `test:rls` 24 files/242 tests green. T2/T3 tests (helper, action) were written together with the code, so no separate RED was observed for them. Not run: migration against real Supabase, pages in a browser.
- L5 — Native review (risk, resilience, reliability) of d7ba601..ee3ab72: approved, 2 non-blocking warnings (concurrent saves, validation redirect). Fixed in 08ceb00 (row lock `for update`, redirect to the ficha); that fix was reviewed (risk, resilience): approved, no findings. Pending outside this branch: apply the migration to Supabase (owner decision), browser check of the two screens, U3 (Responsable team management).
