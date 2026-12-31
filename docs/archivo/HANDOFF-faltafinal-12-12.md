# Handoff — cierre de faltafinal (12/12/2026)

**Estado al 21/12/2026: superado, no retomar.** `main` ya está muy por delante de `75f727a` (#402). El alta con aprobación para equipos con Responsable se construyó (#410, #440). Las ramas de «F7, grupo C» y de «Trabajo local sin publicar» ya no aparecen entre las ramas del repositorio (limpieza F7 del 12/12/2026; comprobado con `git branch -a`). Lo que sigue abierto (F1.2, F5.1, F5.2, F7) está en [PENDIENTES.md](../PENDIENTES.md); el estado vigente, en [STATUS.md](../STATUS.md). Las notas de «Cosas que cuestan tiempo» siguen siendo útiles como consejos de entorno.

Para retomar en una sesión nueva. El estado vigente está en [STATUS.md](../STATUS.md) y lo que falta, en [PENDIENTES.md](../PENDIENTES.md); este archivo junta lo que no cabe ahí.

## Dónde está `main`

~~`75f727a` (#402, F2.3). No hay PR abiertos.~~ (Al 12/12/2026; hoy `main` está mucho más adelante.) En esta tanda se fusionaron #390, #392–#397 (el #328 de Dependabot, dividido y cerrado), #391 (decisiones de F2), #398 (documentos), #399 (mensaje de permisos en el alta de personas y pruebas de RLS de F3.1 y F1.3), #400 (este handoff), #401 (lista de Reuniones y editor) y #402 (regla de nómina de Programa, F2.3).

## Lo que depende del propietario

- **F2.3, regla de nómina de Programa.** Construida y fusionada en `main` por el PR #402 (`75f727a`): migración `20270108110000_program_roster_scope.sql`, pruebas por rol y `verify:push` en verde. Alcance (12/12/2026): el Responsable de Programa maneja la nómina de la gente de Programa y de los equipos `program_managed` activos sin Responsable; con Responsable, pasa a él, y solo Administración puede sacar a un Responsable cedido. **La migración está aplicada en producción** desde el 12/12/2026 (con el OK explícito del propietario, versión `20270108110000`); falta probarla con una sesión real de cada rol. ~~Falta además el alta con aprobación para equipos con Responsable: diseño aprobado en la rama `docs/alta-con-aprobacion` (3 commits locales), sin construir.~~ Construida y en producción (#410, #440).
- **F5.1 y F5.2, wireframes** de deshacer (letras, repertorio, acordes; la base está en #355), «Manejar integrantes» en `/mi-area/equipo` y «Material desde el bloque del programa» (probablemente con migración). Se hacen primero como diseño y esperan aprobación.
- **F1.2 y F1.4:** recorrido autenticado en `/crono` y prueba en un celular real.
- **F7, grupo C:** ramas con commits sin PR fusionado, que no se pueden borrar sin saber si son trabajo único: `docs/revision-celular` (27 commits), `feat/escritorio-flujo` (9), `test/integracion-10-12` (5), `fix/permisos-etapa3b-edit-roles`, `fix/permisos-etapa4-nomina` (con 3 archivos sin commit), `docs/permisos-etapa4-flujo`, `docs/permisos-etapa8-documentos`, `entrega/contenido-equipo`, `docs/faltafinal`, `claude/distracted-pasteur-aa1e0e` (tiene `odd/tasks/faltafinal.md`) y las que tienen 1 o 2 commits locales de PR ya fusionados (`fix/contenido-equipo-touch`, `fix/permisos-etapa2-canciones`). Además el worktree `.worktrees/auditoria-rls` tiene 1 archivo sin commit (la entrada de STATUS de F0.1; confirmar que #383 ya la incluye).

## Trabajo local sin publicar

- **Lista de Reuniones y editor:** ya está en `main` (#401), con la migración `20270108100000_confirmation_photos.sql` aplicada en producción (con OK del propietario). La sesión del informe siguió con dos cambios sin commit (tarjeta de la lista de 408 a 304 px con 14 equipos y «+ Agregar parte» en la fila) y le falta medirlos con `medir-aire` en claro y oscuro y probar en celular real. Nota: el «+» entre actividades mide 32 px, no 44 (excepción registrada en `DESIGN.md`).
- **`fix/editor-hallazgos-3-11`** (3 commits, sin PR), **`feat/login-crono-unidos`** (3 commits, login en un solo paso) y **`claude/fix-program-roster-scope-668eeb`** (8 commits y 16 archivos sin commit, el alta con aprobación en curso): hay que decidir si se publican o se descartan.
- **`supabase/migrations/20270109090000_shared_avatars_lookup.sql`** y `scripts/sembrar-reunion-completa.sql` están sin seguimiento en el worktree `.claude/worktrees/docs-estado-a1ea87`. La migración **no está aplicada** y nada en `src/` ni `tests/` la usa; se deja sin usar hasta que una pantalla la necesite, con prueba de RLS, `rls-reviewer` y OK explícito antes de aplicarla.

## Cosas que cuestan tiempo si no se saben

- El hook de `pre-push` exige `npm run verify:push` sobre el commit exacto y en árbol limpio; si se rebasa, el commit cambia y hay que repetirlo. Se publica con `git -c core.hooksPath="$PWD/.githooks" push …`.
- Una sola tarea pesada a la vez: el hook de `PreToolUse` rechaza cualquier comando que nombre `npm ci` o `verify:push` mientras otra tanda corra. No usar `# solape-ok` sin motivo.
- Playwright reutiliza un servidor que ya escuche en el puerto 3100; un `next dev` viejo dio 6 fallos falsos de E2E. Usar `E2E_PORT=3117`. Playwright 1.65.2 necesita `npx playwright install chromium`.
- El check de Vercel falla en los PR porque GitHub no verifica la cuenta del autor del commit (`Push gate test`); no es del código.
- En zsh, no usar `path` como nombre de variable: está atada a `PATH`.
- `private.roster_person_active` mantiene su `grant` a `authenticated` (F3.4, riesgo aceptado): la política `insert_rows` y `create_directory_person` lo necesitan.
- El registro por PID del vigía vive fuera del repo (`~/.claude/hooks/heavy-gate.py`, `~/.claude/skills/vigia-tareas-largas/watchdog.sh`, log en `~/.claude/vigia-pids.log`); falta ver un aviso real.
- El checkout raíz tiene cambios del propietario sin commit (`docs/DATABASE.md`, `docs/README.md`, `docs/architecture/`): no tocarlos.
