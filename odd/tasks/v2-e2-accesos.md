# V2 · Etapa 2 — Accesos

Objetivo: modelo de accesos de V2 en la base y en Administración/Personas. Rama `feat/v2-e2-accesos` (salida de `chore/docs-v2`). Entrega: sin push ni PR (lo decide el propietario). Corredor de pruebas: `vitest` (integración sobre PGlite con todas las migraciones, `npm run test:rls`).

## Specs

- S1 Pastor combinable: acceso propio por cuenta (`pastor_access`), compatible con Administración y con niveles de equipo; `private.is_pastor` lo lee. «Consulta» deja de ser rol especial excluyente.
- S2 Retiro de «Observa»: las filas `viewer` de `area_roles` pasan a `collaborator`; el valor desaparece de las validaciones (`area_roles_level_check`, `save_member_access_core`, `valid_area_levels`, `create_directory_person`, `save_area_member`) y de `src/lib/area-roles.ts`.
- S3 Sonido Stream: sexta clave de equipo base (`sound_stream`), con la misma protección (`ensure_base_teams`, `guard_base_team`, check de `area_key`) y nómina propia.
- S4 Facultades individuales «puede asignar», «puede confirmar a otros», «puede editar funciones» (más control del vivo en Programa), por persona y por equipo, apagadas por defecto. Las gestiona el Responsable del equipo o Administración.
- S5 Los interruptores por equipo (`area_switches`) se retiran SIN conversión automática.
- S6 Gestión de equipos por Programa: el Responsable de Programa crea equipos y nombra Responsables; gestiona las facultades de los equipos sin Responsable que creó Programa o que autorice Administración (no cualquier equipo sin Responsable).
- S7 Lectura del borrador para Responsables de equipo, sin editar ni publicar.
- S8 Pantallas: lo mínimo en Administración y Personas, con componentes existentes.
- S9 Cada permiso existente que se toca sigue igual (matriz de la sección 3 del plan, casos negativos entre equipos y organizaciones, accesos combinados, revocación con pantalla abierta). Nadie gana facultades de más al migrar.

## Tasks

- T1 (S9) pruebas de la matriz actual en verde — hecho, commit d4b7f20
- T2 (S3) Sonido Stream — hecho, commit fd3b74c (migración 20261111100000)
- T3 (S2) retiro de «Observa» + migración de datos — hecho (migración 20261111110000), commit 87a9832
- T4 (S1) Pastor combinable — hecho (migración 20261111120000)
- T5 (S4, S5) facultades individuales y retiro de interruptores — hecho (migración 20261111130000)
- T6 (S6) gestión de equipos por Programa — hecho (migración 20261111140000)
- T7 (S7) lectura del borrador para Responsables de equipo — pendiente
- T8 (S8) pantallas — pendiente
- T9 cierre: `rls-reviewer`, verificación independiente, `verify`, docs — pendiente

Ruta: todas inline (sin razón de escritor delegado). Riesgo alto (permisos y datos de cuentas).

## Log

- L1 (2026-11-11, pedido original): implementar la etapa 2 (Accesos) de V2 según `docs/V2-PLAN-ETAPA-1.md`: Pastor combinable; retiro de «Observa» (migrar `viewer` a Integrante); Sonido Stream sexta clave base; facultades individuales (asignar, confirmar a otros, editar funciones) por persona y equipo, apagadas por defecto, gestionadas por Responsable de equipo o Administración; retiro de `area_switches` sin conversión; Programa crea equipos, nombra Responsables y gestiona facultades de equipos sin Responsable creados por Programa o autorizados por Administración; lectura del borrador para Responsables de equipo; pantallas mínimas.
- L2 Mapa (definiciones efectivas, volcadas desde PGlite con todas las migraciones): `private.is_pastor` lee `special_roles.role='consulta'`; `special_roles` admite production/consulta/admin (una fila por cuenta); `save_member_access_core` borra y reescribe `area_roles` y `special_roles`; `sync_org_derived_grants` deriva grants de `area_roles`+`special_roles`+`area_switches` (`collaborator_org_grants`/`collaborator_team_grants`); `ensure_base_teams` ya tiene `stream` (Stream) → Sonido Stream es una sexta clave nueva `sound_stream`; `teams` no tiene dato de creador ni de gestión por Programa; la política de INSERT de `teams` exige `edit_roles` y ninguna pantalla crea equipos hoy; `permission_grants` solo se escribe vía funciones o por Administración.
- L3 T3: las filas `viewer` pasan a `collaborator` EXCEPTO las de Programa, que se eliminan: un Integrante de Programa deriva `plan`/`edit_schedule` (facultades de más para quien no tenía ninguna). Decisión mía, a confirmar por el propietario. Las filas `viewer` de Música/Multimedia sí pasan a Integrante, y un Integrante de Música escribe en la biblioteca (`is_music_writer` es por nivel, no por permiso): es lo que ordena el plan («migrar a Integrante»), se informa como riesgo. Pruebas obsoletas de «Solo ve» (lectura sin escritura en repertorio) se retiraron.
- L4 T4: el acceso Pastor vive en `public.pastor_access(org_id,user_id)` (no en `special_roles`), con RLS de solo lectura (propio o Administración) y escritura solo vía `save_member_access(..., p_pastor)`; `'consulta'` queda como nombre heredado (solicitudes de invitación) que activa Pastor sin crear rol especial. Las filas `consulta` existentes se copiaron y se quitaron de `special_roles`. Pastor no suma permisos (su único permiso, `read_agenda`, ya lo tiene todo miembro). La lectura del borrador por el Pastor queda para la etapa 9 (diseño conjunto con el predicador oculto), no es parte de S7.
- L5 T5: facultades en `public.member_faculties` (assign, confirm, edit_roles; operate_live solo en Programa), gestionadas con `set_member_faculty` (Responsable del equipo o Administración; el destino debe ser Integrante del equipo). Derivan `permission_grants` vía `collaborator_team_grants`/`collaborator_org_grants`. `area_switches` se retira sin conversión (se borran `set_area_switch` y `area_switch_states`; los grants derivados se recalculan); la tabla queda de solo lectura únicamente para respetar un `read_people`/`read_content` de Programa que estuviera apagado (así nadie gana). Un Integrante fuera de Programa pierde `read_people`/`read_content`, que eran interruptores y no están entre las tres facultades. Prueba de ensayo: con interruptores de V1, cada cuenta termina con un subconjunto de sus grants anteriores.
- L6 T6 (dato que faltaba, resuelto sin decisión de producto): `teams` no guardaba quién creó un equipo. Se agrega `teams.program_managed` (default false para todo lo existente: nadie gana nada): lo pone en true un trigger cuando crea el equipo un Responsable de Programa (por la función `create_team` o por inserción directa) o Administración con `authorize_program_team`; solo Administración lo cambia. Programa gestiona facultades de un equipo con `program_managed` solo mientras no tenga Responsable (`private.can_manage_faculties`), y nombra/retira Responsables con `set_team_responsible` solo en equipos `program_managed` que no son base ni Programa. Los equipos base no los gestiona Programa salvo que Administración los autorice.
