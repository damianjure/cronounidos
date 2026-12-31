# Handoff: asignar por rol (opciones A y B)

**Estado al 21/12/2026: cerrado, no retomar.** #543 se fusionó (`1af7989`); T2 a T6 entraron por #548 (`1d2f3e5`, `3ec11bd`, `efdadeb`) y el cierre por #549. Las migraciones `20270218120700`, `…0800` y `…0900` están en `main` y aplicadas al Supabase real (19/12/2026, ver `STATUS.md`). Lo que sigue abierto vive en [PENDIENTES.md](../PENDIENTES.md), sección «Asignar por rol: lo que quedó afuera». Lo de abajo es el registro de cómo se trabajó, con su estado de entonces.

Actualizado el 19/12/2026. ~~Rama `feat/asignar-por-rol`, creada desde `claude/publicar-responsables-guardado-28cb2d` (`bd9a54d`, PR #543 sin fusionar). Nada está publicado: sin push, sin PR.~~ (Ya publicado: ver el estado de arriba.)

## Retomar

~~Los tres pasos de abajo ya no hacen falta: no hay nada que retomar de este traspaso.~~

1. Leer `odd/tasks/asignar-por-rol.md` hasta `## Log`: specs S1–S7, tareas T1–T6 y el log con las palabras del propietario.
2. `git log --oneline -6`. Esperado: `739abc9` (T1), `103c6ad`, y los commits de documentación de los bocetos.
3. Análisis, bocetos y evidencia: `docs/wireframes/asignar-simple/` (`README.md`, `index.html`).

## Decidido por el propietario
- Se construye la A y las dos partes de la B (S1–S6).
- Coordinación pide puestos del catálogo que creó el equipo; el Responsable del equipo elige quién.
- Admin conserva asignar como excepción.
- Coordinación conserva reemplazos en vivo, lista de recuperación y deshacer la carga automática.
- Un equipo «tiene responsable» solo si esa persona tiene cuenta aprobada. Con un invitado o una persona sin cuenta, Coordinación sigue asignando y avisándole.
- El Responsable ve su equipo en el borrador. Ya lo hace en `/cronograma/<id>/personas`; faltan la entrada y el día.

## Hecho
- **T1 (S3):** commit `739abc9`.
  - Migración `20270218120700_asignar_solo_responsable_en_equipos_con_responsable.sql`.
  - Tests `tests/integration/assign-by-role.test.ts` (14) y `tests/staffing-can-assign.test.ts`.
  - Pantalla: `positions-team.tsx`, `positions-missing.tsx`, `model.ts` (`canAssign` opcional).
  - `rls-reviewer` sin bloqueantes. Lint, tipos y los tests tocados pasan.
  - Falta una corrida completa de `npm run test:rls` sobre el estado final: la última completa dio 2 fallas, ya corregidas y vueltas a correr por archivo.

## Falta

~~T2 a T6 y la corrida completa~~ Hecho: T2 a T6 están en #548. Lo que queda está en PENDIENTES.md.

- **T2:** hoja «Pedir a {equipo}» (S1). Crea el puesto vacante con `configure_meeting_position`. Coordinación tiene `plan`, pero la función pide además `edit_roles` sobre el equipo, y para equipos ajenos hay que ver cómo se resuelve sin darle permisos nuevos. Avisa al Responsable. Si el puesto no existe, la hoja dice «¿Falta uno? Pedíselo a {responsable}.».
- **T3:** «Falta {rol}» en Inicio del Responsable, con «Elegir quién». Debe llevarlo a `/personas` del borrador y pasar el día de la reunión a la hoja (`loadStaffingOnlyNav`, `src/lib/meeting-nav.ts:160`, hoy no lo trae).
- **T4:** «Lidera hoy» deducido (S6).
- **T5:** la ficha de una actividad de equipo muestra los puestos y «Conduce» (S5). Los responsables con rol ya cargados se muestran como «De antes», solo lectura (supuesto sin confirmar).
- **T6:** recorrido por rol a 360 px (rprog, rmus, admin, y los que correspondan), `node scripts/medir-aire.mjs`, `DESIGN.md`, `docs/PENDIENTES.md`, `docs/STATUS.md`.
- Antes de publicar: una corrida completa de `npm run verify` por `vigia-run.py`, y elegir cómo encadenar los PR (la obra pasa de 400 líneas).

## Cuidado
- Archivos que también tocó publicar-guardar (ya incluidos en esta rama): `sortable-block.tsx` (botón `.block-people-pick`, prop `onPickPeople`), `meeting-editor.tsx` (`saveControl`, `pickPeople`), `presentation.ts`, `DESIGN.md`, `PENDIENTES.md`.
- La carpeta `.impeccable/` está sin commitear; no es del trabajo.
- Reglas del proyecto: textos de la app en castellano rioplatense, cortos (DESIGN.md «Cómo compactar»); commits en castellano, sin atribución de IA; pasos pesados por `~/.claude/skills/vigia-tareas-largas/vigia-run.py`; si el hook `fail-stop.py` frena por dos fallas seguidas, avisar al propietario.
- Base local de prueba: Supabase en `127.0.0.1:54321`; cuentas en `~/.cache/cronounidos/pasada-android-creds.json` (no imprimir contraseñas). Servidor de prueba en el puerto 3200, cortado solo por su PID.
