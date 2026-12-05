# Role-test faults: Mi área, Nueva reunión, Ajustes, Equipo

Branch `feat/jerarquia-piloto` · delivery: ask-on-risk, local work-unit commits, no push · tests: `npx vitest run`, `npm run test:e2e:auth:local`.

## Specs

- S1. «No, un equipo no puede marcar lista si no tiene todo terminado.» Assumption: "todo" means every **necesaria** task; optional ones do not block, as the screen already says («queda como Opcional y no frena el estado Lista»).
- S2. «probá lo que falta en mi área. Si hay algún borrador que hay que habilitar, decime.» Untested in `docs/auditoria-pantallas/13-mi-area.md`: bandeja de borradores por aprobar, Colaborador de Programa, reunión pasada, error al guardar la fecha límite, recordatorios, escritorio y celular real.
- S3. «las fallas medias y menores en nueva reunión […] hacelas.» Faults 4-7 of `09-nueva-reunion.md`.
- S4. Same, `10-ajustes-reuniones.md`: faults 3-8.
- S5. Same, `11-equipo.md`: faults 3-10.

Out of scope until asked: the «Textos (propuesta)» and «Pantalla» sections of those reports, push, PR, migrations on the real Supabase.

## Tasks

- [x] T0 · close Mi área fixes and rehearsal gates · inline · 11de072, e279bd8, 33ed426 · vitest 5557 passed, E2E 177 passed · review approved (review-b5ce484675d06f3a)
- [x] T1 · S1 · inline · 5e1f256 · RED then GREEN, integration 1990 passed, rls-reviewer: no security findings; its release/copy gap fixed
- [x] T2 · S2 · inline · tested locally, data restored (checksum equal); report in 13-mi-area.md, 1 medium + 3 minor new faults, real phone untested
- [x] T3 · S3 · inline · RED then GREEN (137 related tests), checked on screen as Admin and Responsable
- [x] T4 · S4 · inline · 95c5939 · RED then GREEN, full suite 5575 passed before the two new tests, checked on screen as Admin
- [x] T5 · S5 · inline · 1ded347 · RED then GREEN, full suite 5589 passed, checked on screen as Admin, Coordinación and Responsable

## Log

- L1 (05/12/2026): «Bueno, cuando termine eso, probá lo que falta en mi área. Si hay algún borrador que hay que habilitar, decime. Y las decisiones mías, las fallas medias y menores en nueva reunión, ajustes y equipo, hacelas. Y marcar lista con tareas sin hacer. Explícame qué es lo que necesitas ahí. No, un equipo no puede marcar lista si no tiene todo terminado.»
- 05/12/2026: review of 669ff2c..33ed426 approved. One advisory (R3-001, `canCancel` vs `proposable`): both use `private.can_manage_faculties`, so no change; deploy order (migration before page) is already recorded.
- 05/12/2026: delivery strategy (chain) will be asked when something is going to be published; nothing is pushed now.
- 05/12/2026: final checks on c9a27b2: vitest 5589 passed / 13 skipped, build ok, E2E 177 passed / 21 skipped, tsc and prettier clean, lint 0 errors / 33 warnings. Review assessment since 33ed426: medium, `under_budget`, no review due. Real phone not tested; nothing pushed.
