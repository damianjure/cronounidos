# Handoff — cierre de faltafinal (12/12/2026)

Para retomar en una sesión nueva. El estado vigente está en [STATUS.md](STATUS.md) y lo que falta, en [PENDIENTES.md](PENDIENTES.md); este archivo junta lo que no cabe ahí.

## Dónde está `main`

`7b6636a` (#398). No hay PR abiertos. En esta tanda se fusionaron #390, #392–#397 (el #328 de Dependabot, dividido y cerrado), #391 (decisiones de F2), #398 (documentos) y #399 (mensaje de permisos en el alta de personas y pruebas de RLS de F3.1 y F1.3).

## Lo que depende del propietario

- **F2.3, regla de nómina de Programa.** Alcance confirmado el 12/12/2026: el Responsable de Programa maneja la nómina de la gente de Programa y de los equipos `teams.program_managed` mientras no tengan Responsable; con Responsable, pasa a él. Hoy `private.has_org_roster_rights` (`20270105130000`) le da la nómina de toda la organización, así que esta regla le **quita** poder sobre los demás equipos. La aprobación del diseño quedó para después. Diseño propuesto, solo en local y sin producción:
  1. Función nueva `private.can_edit_team_roster(p_org, p_team)`: Administración y los permisos por equipo de siempre; al Responsable de Programa solo si el equipo es de Programa, o es `program_managed` y no tiene Responsable.
  2. Reemplazar el uso por organización en `can_edit_team_list` y en la política `insert_rows` de `team_memberships`. Crear personas sin cuenta (`create_directory_person`, que usa `can(org,'assign')`) no cambia.
  3. Espejo en `src/lib/team-permissions.ts` y en los botones «Agregar» y «Quitar».
  4. Pruebas por rol en `tests/integration/` (Programa sobre equipo suyo, propio con y sin Responsable, y ajeno, que debe fallar), `rls-reviewer`, verificador independiente y revisión nativa. Riesgo alto (RLS); producción solo con OK explícito.
- **F5.1 y F5.2, wireframes** de deshacer (letras, repertorio, acordes; la base está en #355), «Manejar integrantes» en `/mi-area/equipo` y «Material desde el bloque del programa» (probablemente con migración). Se hacen primero como diseño y esperan aprobación.
- **F1.2 y F1.4:** recorrido autenticado en `/crono` y prueba en un celular real.
- **F7, grupo C:** ramas con commits sin PR fusionado, que no se pueden borrar sin saber si son trabajo único: `docs/revision-celular` (27 commits), `feat/escritorio-flujo` (9), `test/integracion-10-12` (5), `fix/permisos-etapa3b-edit-roles`, `fix/permisos-etapa4-nomina` (con 3 archivos sin commit), `docs/permisos-etapa4-flujo`, `docs/permisos-etapa8-documentos`, `entrega/contenido-equipo`, `docs/faltafinal`, `claude/distracted-pasteur-aa1e0e` (tiene `odd/tasks/faltafinal.md`) y las que tienen 1 o 2 commits locales de PR ya fusionados (`fix/contenido-equipo-touch`, `fix/permisos-etapa2-canciones`). Además el worktree `.worktrees/auditoria-rls` tiene 1 archivo sin commit (la entrada de STATUS de F0.1; confirmar que #383 ya la incluye).

## Rama sin publicar: lista de Reuniones y editor

Rama `claude/docs-informe-cronograma-294349` (worktree `.claude/worktrees/docs-estado-a1ea87`), sin push: píldora de estado junto al título, un anillo por equipo con detalle de solo lectura, aro de color por persona, tres barras como menú, aire del Estándar, «+» entre actividades de 32 px (excepción registrada en `DESIGN.md`) y Subir/Bajar dentro del detalle de la actividad. Último commit `8fb1db6` (ya trae `origin/main` hasta #398; el último de contenido es `7a75b14`). La migración `20270108100000_confirmation_photos.sql` **ya está aplicada en producción** (con OK del propietario) y su código todavía no está en `main`; hasta fusionarlo, producción tiene la columna `photo_shared` y las funciones nuevas sin la pantalla. Falta: `npm run verify` completo sobre el commit final, probar en celular real y pasar por los roles Integrante de Programa y Coordinación. Preguntas abiertas del editor: «5′» en vez de «min», bajar el hueco hora–línea de 17 a 11 px, «N paralelas ⌄» desplegable y el hueco de 8 px entre las tarjetas de abajo.

## Cosas que cuestan tiempo si no se saben

- El hook de `pre-push` exige `npm run verify:push` sobre el commit exacto y en árbol limpio; si se rebasa, el commit cambia y hay que repetirlo. Se publica con `git -c core.hooksPath="$PWD/.githooks" push …`.
- Una sola tarea pesada a la vez: el hook de `PreToolUse` rechaza cualquier comando que nombre `npm ci` o `verify:push` mientras otra tanda corra. No usar `# solape-ok` sin motivo.
- Playwright reutiliza un servidor que ya escuche en el puerto 3100; un `next dev` viejo dio 6 fallos falsos de E2E. Usar `E2E_PORT=3117`. Playwright 1.65.2 necesita `npx playwright install chromium`.
- El check de Vercel falla en los PR porque GitHub no verifica la cuenta del autor del commit (`Push gate test`); no es del código.
- En zsh, no usar `path` como nombre de variable: está atada a `PATH`.
- `private.roster_person_active` mantiene su `grant` a `authenticated` (F3.4, riesgo aceptado): la política `insert_rows` y `create_directory_person` lo necesitan.
- El registro por PID del vigía vive fuera del repo (`~/.claude/hooks/heavy-gate.py`, `~/.claude/skills/vigia-tareas-largas/watchdog.sh`, log en `~/.claude/vigia-pids.log`); falta ver un aviso real.
- El checkout raíz tiene cambios del propietario sin commit (`docs/DATABASE.md`, `docs/README.md`, `docs/architecture/`): no tocarlos.
