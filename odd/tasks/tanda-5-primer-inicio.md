# Tanda 5: primer inicio y plantillas
Branch claude/elastic-dubinsky-6195e5 · one PR, no merge · runner: vitest (`npx vitest run <file>`), `npm run verify:push && npm run build` once at the end.

## Specs
Approved mockup and texts (verbatim source): docs/wireframes/tanda-5-primer-inicio/{README.md,index.html}.
- S1 Cronograma with no meeting ever: «Todavía no hay reuniones» · «Armá la primera.» · primary «Crear reunión»; header «Crear» not repeated.
- S2 Templates from Ajustes: «Usar el ejemplo «Culto dominical»», «+ Plantilla en blanco», form «Nueva plantilla».
- S3 Roles in bulk, suggestions pre-ticked, «Guardar {n} roles».
- S4 People in bulk, review before saving, «No se envía ninguna invitación.»
- S5 Inicio card «Tu primera reunión» until a meeting is published; «Terminar después».
- S6 No database migration.
- S7 Docs: DESIGN.md (empty Cronograma rule), STATUS, PENDIENTES with the 9 non-blocking tanda 4 review observations (R2-001..R2-004 in new-meeting-form.tsx, migration 20270125100000, cronograma/nueva/page.tsx and the mockup README; R3-001..R3-004 in cronograma/actions.ts and new-meeting-form.tsx; R4-001 in the migration).

## Tasks
- [x] T1 S1 inline
- [x] T2 S2 inline
- [x] T3 S3 inline
- [x] T4 S4 inline
- [x] T5 S5 inline
- [x] T6 S6-S7 inline

## Log
L1 (13/12/2026): «Sí, construí».
Evidence (13/12/2026): vitest for the new modules (RED then GREEN for template-from-form); temporary role walkthrough at 360 px against local Supabase passed (Admin light/dark, Coordinación, Responsable de equipo, Integrante, consulta), with roles, people, template and «Terminar después» written through RLS; spec not committed.
