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

- [ ] T0 · close Mi área fixes and rehearsal gates (suites, review, commit) · inline
- [ ] T1 · S1 · inline
- [ ] T2 · S2 · inline
- [ ] T3 · S3 · inline
- [ ] T4 · S4 · inline
- [ ] T5 · S5 · inline

## Log

- L1 (05/12/2026): «Bueno, cuando termine eso, probá lo que falta en mi área. Si hay algún borrador que hay que habilitar, decime. Y las decisiones mías, las fallas medias y menores en nueva reunión, ajustes y equipo, hacelas. Y marcar lista con tareas sin hacer. Explícame qué es lo que necesitas ahí. No, un equipo no puede marcar lista si no tiene todo terminado.»
