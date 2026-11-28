# Estado al pausar — 28/11/2026 (madrugada)

El propietario pidió pausar el proyecto guardando antes el estado. Esto es lo que hay que saber para retomar, sin releer la conversación.

## Dónde está el trabajo

- Repo: `/Users/damian/Documents/ChatGPT/Crono Unidos` — rama **`codex/alabanza`**, pusheada.
- PR **#265 en borrador** contra `main`: https://github.com/damianjure/cronounidos/pull/265
- Commits de esta tanda:
  - `0706d06` fix(tareas): la persona asignada cierra y reabre su propia tarea.
  - `60db226` feat(contenido): el Integrante lee el contenido de los bloques de su equipo, en consulta.
  - `744dea6` test(suite): dependencia de orden en `editor.test.ts` + bomba de tiempo de fechas en `assignment-notice-extras.test.ts`.
- `npm run verify` del commit `744dea6`: **verde** (lint, tipos, formato, tests con cobertura, build, auditoría).

## Base de datos

- **Las 21 migraciones pendientes se aplicaron a Producción** (`ivmhgizuofxdvvvzdxnl`) el 28/11 con `supabase db push --linked --yes`: exit 0, y `supabase migration list` quedó sin pendientes.
- Backup de esquema previo al push: `/tmp/crono-pre-push-schema.sql` (esquema, **no** datos).
- ⚠️ **La base quedó por delante del código desplegado.** Hasta desplegar la rama, un Admin en producción que elija el rol especial «Producción» recibe un error de constraint (la migración `20261215090000` lo retiró y `main` todavía lo ofrece en `src/lib/area-roles.ts`). **Desplegar cierra la ventana.**

## Sin commitear en el worktree (importante)

- `odd/tasks/e2e-suite-actualizada.md` (nuevo): documento de la actualización de la suite E2E.
- `src/app/(interno)/mi-area/equipo/page.tsx`: el `nav` de pestañas pasó de `aria-label="Equipo"` a `"Secciones del equipo"`. Arregla el `landmark-unique` que rompía `v2-axe` (dos `nav` con el mismo nombre).
- `tests/e2e-auth/`: 14 specs de la ola 1 + `ux-hardening` + `editor-queue` actualizados; `access-denied-roles.spec.ts` perdió el caso «Producción» (el rol ya no existe).
- `tests/integration/editor.test.ts`: **pendiente**. Dos aserciones todavía esperan la regla vieja de H47 (un integrante sin `plan`/`read_content` no lee el contenido). Hay que pasarlas a la regla nueva **manteniendo intactas las negativas de seguridad** (otro equipo → Forbidden; escribir → Forbidden; otra organización → Forbidden).

## Estado de la suite

- **Vitest**: 585 archivos / 5088 tests verdes (antes de los cambios de E2E). Quedan **2 fallos pre-existentes ajenos**: `assignment-notice-extras` («reminders use the Buenos Aires day», error `Person unavailable`) y `task-cancel-delete` (flaky). Confirmados con `git stash`.
- **E2E autenticados** (corrida completa ≈26 min; un archivo ≈1-3 min):
  - Ola 1: **13 de 14 verdes** en ambos proyectos. `v2-axe` depende del arreglo de accesibilidad ya hecho, falta correrlo.
  - Ola 2: `ux-hardening` **verde 6/6**; `editor-queue` **verde en desktop**, mobile sin verificar.
  - **Faltan**: `editor-queue` mobile, `recorrido-roles` (4 casos), `flows` (5 casos).

## Entorno local (trampas ya sufridas)

- Esta Mac no expone `/var/run/docker.sock`: usar `export DOCKER_HOST="unix://$HOME/.colima/default/docker.sock"`.
- Chrome del sistema: `PLAYWRIGHT_CHROMIUM_EXECUTABLE="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`.
- Si el build de Next falla con `WasmHash`: `rm -rf .next-auth-e2e` y reintentar.
- El disco se llenó (124 MB libres) y corrompió Colima. Se liberaron **5,9 GB** borrando solo cachés de build propias y los `.next-*` del repo; `colima restart` (no destructivo) recuperó Docker; después `npx supabase start` + `npx supabase db reset` OK.
- Delegación: `subagent_run` falla para este repo (la raíz de la sesión es `~/Dev`); la vía que funciona es `repository_root="/Users/damian/Documents/ChatGPT/Crono Unidos"` con `gentle-ai-worker`, y `subagent_continue` para retomar la misma sesión del worker.

## Próximos pasos, en orden

1. Actualizar las dos aserciones de `tests/integration/editor.test.ts` a la regla nueva de H47.
2. Cerrar la ola 2 del E2E y verificar `v2-axe` junto a un spec que cree los equipos base (`live-control` + `v2-axe` en la misma corrida).
3. Corrida E2E completa y `npm run check`.
4. Commit del work unit (migraciones, tests y docs juntos).
5. **Decisión del propietario**: deploy (Vercel) para cerrar la ventana base/código y merge del PR #265.

## Decisiones que esperan al propietario

1. Deploy y merge del PR #265 (el push/PR/merge son suyos).
2. Grupo B: ¿publicar el programa avisa a los asignados del día? ¿las notas con `@` avisan?
3. Grupo B: «Para vos» de Admin muestra tareas de otros roles; filtrar por rubro.
4. Grupo B: «Consulta» sigue apareciendo en la UI del Pastor; mostrar «Pastor».
5. Fase 7 del informe: revisar las cinco respuestas de dueño ya redactadas en `docs/pruebas/RUTA-REVISION-POR-ROLES.md`.
6. `docs/STATUS.md` sin actualizar con todo este estado.
