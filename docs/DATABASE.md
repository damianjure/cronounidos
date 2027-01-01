# Modelo relacional conceptual — Supabase

> **Corte histórico de cierre documental — 28/10/2026 (actualizaciones posteriores más abajo; para el estado actual consultar [STATUS.md](STATUS.md)):** este modelo es antecedente de la base existente, no esquema ya migrado para [Unificación Códex](UNIFICACION-CODEX.md). Tareas normalizadas por reunión/plantilla con asignados y responsable, estados/auditoría/avisos, roles por área, versiones de repertorio/material y configuración/exportación PDF requieren diseño técnico y migraciones reproducibles futuras. Mantener organización, RLS, publicado/borrador separados y acceso anónimo mínimo. No se crearon ni aplicaron migraciones ni cambios de datos en esta fase. Implementación postergada; no copiar JSON de maquetas como modelo persistente de producción.

Diseño inicial; Codex debe escribir migraciones SQL versionadas y pruebas RLS. UUID como PK, `org_id` en tablas de dominio, UTC para timestamps, zonas IANA para reuniones.

## Organización, identidad y permisos

- `organizations(id, name, slug, timezone)`
- `people(id, org_id, first_name, last_name, active)`
- `person_contacts(org_id, person_id, email nullable, phone nullable)` — PK/FK compuesta; entidad privada separada de nombres y Auth, RLS por permisos/equipo.
- `profiles(user_id, person_id nullable, display_name, approved_at nullable)`
- `memberships(id, org_id, user_id, status)`
- `teams(id, org_id, name, active)`
- `roles(id, org_id, team_id nullable, name, active)`
- `team_memberships(id, team_id, person_id)`
- `permission_grants(id, org_id, subject_user_id, team_id nullable, permission, granted_by)`
- `permission_grants.source` (nullable, `'area_role'` o null) — U1: marca las filas derivadas de un rol por área o especial. Las filas con `source` nulo son manuales o heredadas y nunca las toca la sincronización.
- `area_roles(org_id, user_id, team_id, level, granted_by, updated_at)` — U1, migración `20261028091000_area_roles` (aplicada al Supabase remoto; ledger de producción verificado en solo lectura el 03/11/2026). `level`: `responsible`, `collaborator` o `viewer`. PK `(org_id,user_id,team_id)`; FK a `memberships` y `teams`. Un área es un `team`.
- `special_roles(org_id, user_id, role, granted_by, updated_at)` — un rol especial opcional por cuenta: `production`, `consulta` o `admin`.
- Ambas tablas: RLS con lectura propia o `administer`; sin escritura directa para `anon`/`authenticated`. Se escriben solo con `save_member_access(org, user, person, special, areas jsonb)` (SECURITY DEFINER, exige `administer`, atómica: vincula persona, aprueba si estaba pendiente, reemplaza roles y resincroniza). Rechaza equipo/persona de otra organización, niveles inválidos, áreas duplicadas, cuentas suspendidas y que un Admin se quite su propio rol Admin.
- `save_member_access_guarded` (migración `20270218125900`) es `save_member_access_checked` más el rol especial que vio quien guarda: si Admin se dio o se quitó mientras tanto, rechaza con `Roles changed` en vez de pisarlo. La usan la ficha de acceso y el bloque «Equipos».
- `readmit_member_access` (migración `20270218142100`, solo Admin): devuelve el acceso a una cuenta `suspended` y guarda su equipo o rol en la misma transacción; sin un equipo activo, Admin o Pastor, la rechaza. Va aparte porque guardar cargos tiene que seguir rechazando a una cuenta suspendida: una página abierta antes de la suspensión no puede devolverle el acceso.
- **Mapeo histórico rol → `permission_action`** (anterior al slice 5 de Programa; para el modelo posterior ver las secciones de roles-programa y [DECISIONS.md](DECISIONS.md)):

| Rol                 | Grants derivados                                                                                                                       |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Admin               | `administer` (toda la organización; implica todas las acciones, incluida la conducción)                                                |
| Producción          | `plan`, `assign`, `edit_roles`, `confirm`, `read_people`, `read_content`, `operate_live` (toda la organización; sin `manage_contacts`) |
| Consulta            | ninguno más allá de `read_agenda`                                                                                                      |
| Responsable de área | `assign`, `edit_roles`, `confirm`, `read_people`, `read_content` limitados al área                                                     |
| Colabora / Solo ve  | ninguno (A27: pertenecer a un área no abre reuniones; el acceso por tarea llega en una unidad posterior)                               |

### Protección de equipos y auditoría de membresías (roles-programa, slice 1)

Migración `20261103090000_team_protection` (**aplicada a Producción**). Un **equipo base** es el que tiene `teams.area_key`. El trigger `guard_base_team` (`private.guard_base_team()`, SECURITY INVOKER) rechaza con `42501` y el mensaje `Base team is locked`:

- `DELETE` de un equipo base, para todos, Admin incluido.
- `UPDATE` de `name` o `active` de un equipo base, para todos.
- `UPDATE` de `area_key`: solo puede pasar de `null` a un valor y solo si quien lo hace es Admin (`administer`); una vez puesto es inmutable.
- `INSERT` con un `area_key` distinto del que da el nombre estándar (`private.area_key_for`) si quien inserta no es Admin. El trigger `default_area_key` sigue asignando la clave por nombre estándar, igual que antes.

Sin `auth.uid()` (migraciones, `service_role`) no se bloquea nada. Los equipos comunes no cambian: su Responsable puede renombrarlos y archivarlos, y Admin borrarlos mientras no queden permisos que los referencien. El check de `area_key` pasa a incluir `program` en el slice 4 (ver abajo).

`team_memberships` suma `added_by` (FK a `auth.users`, `on delete set null`) y `added_at`. El trigger `stamp_team_membership` fuerza `added_by := auth.uid()` en cada alta por API (ignora lo que mande el cliente) y pone `added_at := now()`; en contexto de sistema `added_by` queda como venga (null por defecto). Migración `20261103090500_team_membership_audit_lock` (**aplicada a Producción**): el trigger `keep_team_membership_audit` (BEFORE UPDATE) conserva `added_by` y `added_at` por API (ignora lo que mande el UPDATE); en contexto de sistema sí se pueden cambiar. Limitación conocida: el `on delete set null` de `added_by` también dispara este trigger, así que borrar un `auth.users` con un JWT activo (`auth.uid()` no nulo) restauraría el `added_by` viejo y el borrado fallaría por violación de FK; los usuarios deben borrarse en contexto de sistema o con `service_role`, como hoy. Las filas anteriores quedan en null. La RLS de altas no cambió: el Responsable suma gente solo a su propio equipo. Pruebas: `tests/integration/team-protection.test.ts`.

### Permiso `publish` (roles-programa, slice 2; en uso desde el slice 3)

Migración `20261103090100_publish_permission_value` (**aplicada a Producción**): `alter type public.permission_action add value if not exists 'publish'`, en su propia migración porque PostgreSQL no deja usar un valor de enum en la transacción que lo agrega. El valor estuvo **reservado y sin uso** en este slice (ahora lo usa el slice 3, ver abajo): ningún preset lo otorgaba, ninguna política ni función lo chequeaba y el formulario de permisos sueltos no lo ofrecía. `private.can(org,'publish')` ya funciona como con el resto (grant global, `administer` lo satisface, un grant con `team_id` no cuenta sin equipo). La separación entre editar y publicar llegó en el slice 3. El servidor lo acepta en `permissionActions` (`src/lib/auth-validation.ts`).

### Publicar exige `publish` (roles-programa, slice 3)

Migración `20261103090200_publish_permission_enforced` (**aplicada a Producción**). `public.publish_revision` (la única que mueve `meetings.published_revision_id`; `publish_editor_snapshot` la invoca) exige `private.can(org,'plan')` **y** `private.can(org,'publish')`; sin `publish` lanza «Publish permission required» y revierte la transacción completa. Guardar el borrador (`save_editor_snapshot`, `editor_allowed`) no cambia. Backfill: todo grant org-wide de `plan` recibe `publish` copiando `granted_by` y `source` (los grants con `team_id` no). `approve_member` suma `publish` a los presets `planner` y `editor`; `save_member_access` lo suma al paquete `production` (con `source = 'area_role'`). Admin lo satisface por `administer`. Nueva `public.can_publish_meetings(p_org)` (`security invoker`, solo `authenticated`): `plan` y `publish`; la usa el editor para mostrar «Publicar». Pruebas: `tests/integration/publish-permission.test.ts` (los grants previos se siembran antes de aplicar la migración para observar el backfill) y `permission-publish.test.ts` actualizado.

### Preparación de áreas (slice Multimedia, apilado sobre U1)

Migraciones aplicadas al Supabase remoto en el release del 29/10/2026 (ledger de producción verificado en solo lectura el 03/11/2026): `20261030100000_area_task_notice_kinds`, `20261030100100_area_preparation`, `20261030100200_block_indications`, `20261030100300_area_team_members`, `20261030100400_area_blocks`. Todas aditivas; las tablas nuevas no admiten escritura directa para `anon`/`authenticated`.

- `area_tasks(id, org_id, meeting_id, team_id, title, note, required, done, done_at, done_by, done_by_production, …)` y `area_task_assignees(task_id, person_id, is_responsible)` — tareas por reunión de un área (un área es un `team`). Asignadas = `people` (con o sin cuenta); índice único parcial: una sola responsable de cierre por tarea.
- `meeting_area_state(meeting_id, team_id, state)` — `pending` / `ready` / `not_involved`, aparte de la cobertura. Sin fila = `pending`.
- `template_area_tasks(template_id, team_id, title, note, required)` — tareas que propone una plantilla; la política exige `plan`.
- `block_indications(meeting_id, block_key, team_id nullable, body ≤140, updated_by, updated_at)` — `block_key` es `meeting_blocks.client_key`, estable entre revisiones. `team_id` nulo = indicación general. `meeting_blocks.live_note` sigue siendo el campo del editor y de la consola del vivo (no se tocó ni se borró): un trigger lo refleja como indicación general con quién lo guardó y `private.backfill_general_indications()` copió las existentes (autor desconocido).
- Funciones públicas (SECURITY DEFINER, `search_path` vacío, sin ejecución para `anon`): `save_area_task`, `delete_area_task`, `set_area_task_done`, `set_area_state`, `list_area_prep`, `area_overview`, `copy_template_area_prep`, `save_block_indication`, `list_block_indications`, `list_area_blocks`, `save_area_member`, `remove_area_member`, `list_area_team`.
- Ayudantes privados: `private.is_production`, `area_level`, `can_manage_area` (Admin o Responsable del área), `my_person_id`, `has_task_access`, `can_see_area`, `sees_any_area`, `recompute_area_state`, `open_meeting`. **Los booleanos se envuelven en `coalesce(…, false)`**: un `NULL` en un `if not …` omitiría la guarda (error real detectado por las pruebas).

| Acción | Admin | Producción | Responsable | Colabora | Solo ve |
| --- | --- | --- | --- | --- | --- |
| Ver tareas/indicaciones del área en una reunión | sí | sí | sí | solo con tarea asignada ahí (A27) | solo con tarea asignada ahí |
| Crear/editar/quitar tareas, asignar | sí | no | sí (su área) | no | no |
| Marcar una tarea lista | sí | solo «Listo · Producción» si la responsable no tiene cuenta | sí | solo si es la responsable de cierre | no |
| Cambiar el estado del área | sí | no | sí (su área) | no | no |
| Indicación de área | sí | no (ve todas) | sí (su área) | no | no |
| Indicación general | por el editor (`live_note`) | por el editor | no | no | no |
| Equipo del área (`save_area_member`) | sí | no | sí, solo Colabora/Solo ve de cuentas aprobadas | no | no |

- **Estado del área** (`private.recompute_area_state`, espejo en `src/lib/area-prep.ts`): pasa a Lista cuando todas las Necesarias están hechas (y hay al menos una); deshacer o sumar una Necesaria quita Lista; crear una tarea en un área No interviene la devuelve a Pendiente (A36). La elección manual del Responsable/Admin se respeta hasta el próximo evento de tareas.
- **Avisos:** `assignment_notice_kind` suma `task_assigned`, `task_removed`, `task_reset` (solo campana, solo a personas con cuenta). Editar una tarea hecha (texto, nota o personas) la reinicia y avisa a las asignadas que ya estaban.
- **Plantillas:** `copy_template_area_prep(meeting, template, copy_indications)` copia las tareas vacías; solo sobre una reunión recién creada (`version = 1`, sin tareas). «Empezar vacías» limpia `live_note` del borrador; «Copiarlas» además lee `definition_json.blocks[i].areaIndications` (mapa `teamId → texto`).

## Música, material y pedidos (paso 5) — migraciones `20261030110xxx`, aplicadas en el release del 29/10/2026

### Área base Programa (roles-programa, slice 4)

Tres migraciones (**aplicadas a Producción**), en este orden:

- `20261103090600_program_area_key`: el check `teams_area_key_check` admite `program` y `private.area_key_for` mapea el nombre «Programa» (sin tildes, mayúsculas ni espacios sobrantes). El trigger `default_area_key` no cambió: sigue asignando la clave por nombre estándar y deja `null` si la organización ya la tiene.
- `20261103090700_base_teams_seed`: `private.ensure_base_teams(org)` (SECURITY INVOKER, sin `EXECUTE` para `anon` ni `authenticated`: solo contexto de sistema). Para cada una de las cinco áreas: si ya hay un equipo con esa `area_key`, lo conserva; si no, le pone la clave al equipo cuyo nombre normalizado coincide (activo primero, después el de menor `id`; se respeta la ortografía original); si no hay ninguno, lo crea. Un equipo base archivado vuelve a activo (S12 lo bloquea, no corresponde que esté archivado). Nunca renombra, borra ni duplica, y los `area_roles` siguen apuntando al mismo `team_id`. Si un equipo con el nombre exacto tiene otra `area_key` puesta a mano, se omite el alta (`on conflict do nothing`) en vez de fallar. La migración la ejecuta para todas las organizaciones existentes y se puede volver a correr sin cambios.
- `20261103090800_program_responsible_predicate`: `private.is_program_responsible(org)` (para quien llama, vía `area_team` + `area_level`) y `private.user_is_program_responsible(org, user)` (cuenta aprobada con `area_roles.level='responsible'` en el equipo activo con `area_key='program'`; sin `EXECUTE` para API, como `user_is_production`). No implican Admin.

**Organizaciones nuevas.** Ningún código de la app ni migración crea organizaciones (solo `seed.sql`, scripts y SQL a mano). Por eso no se agregó un trigger sobre `organizations`: chocaría con toda fixture que inserta su propio equipo «Música» (`unique(org_id,name)`). Quien cree una organización llama `select private.ensure_base_teams('<org>')`. Si algún día hay un alta de organización en la app, tiene que llamarla.

~~`private.is_production` y `private.user_is_production` **no cambiaron**~~ (reemplazado en el slice 5, ver abajo): leían `special_roles` (Producción y Admin) y `administer`. El Responsable de Programa todavía no es «producción» para esas funciones; el slice 5 las apunta a los predicados nuevos al migrar las cuentas. Pruebas: `tests/integration/program-area-key.test.ts`, `program-area-seed.test.ts` y `program-responsible.test.ts`.

### Producción y Editor dentro de Programa (roles-programa, slice 5)

Cuatro migraciones, **aplicadas a Producción**:

- `20261103090900_legacy_access_backup`: copia única (no se pisa en una segunda corrida) de `special_roles`, `permission_grants` y `area_roles` en `private.legacy_access_backup_*` (columna `backed_up_at`; cerradas a `anon` y `authenticated`). **Revertir**: el comentario de la migración detalla los pasos (restaurar `permission_grants` de la organización desde el respaldo, borrar de `area_roles` lo que no estaba en el respaldo y devolver el nivel anterior; `special_roles` nunca se modifica).
- `20261103091000_program_derived_grants`: `private.program_package(level)` (Responsable = plan, assign, edit_roles, confirm, read_people, read_content, operate_live, publish; Colabora = plan, edit_schedule, read_people, read_content, **sin publish**), `private.sync_org_derived_grants(org, user)` (único dueño de los grants de organización con `source='area_role'`: Admin, Producción y nivel en Programa; nunca toca grants sueltos), un trigger `area_roles_sync_grants` en `area_roles` (cubre `save_member_access`, `save_area_member`, `remove_area_member`) y `save_member_access` redefinida con el mismo contrato (el bloque de grants de organización pasó a la función de sincronización).
- `20261103091100_program_access_mapping`: por organización llama `ensure_base_teams`; cada fila `special_roles(production)` pasa a `area_roles(responsible)` en Programa (la fila de `special_roles` se conserva); quien tiene exactamente el paquete Editor (plan, edit_schedule, read_people, read_content, publish; sin rol especial) pasa a Colabora y su paquete suelto se reemplaza por el derivado (pierde `publish`); luego sincroniza los grants. `private.legacy_access_unmapped(org_id, user_id, reason, permissions)` lista lo que no se tocó: `planner_package`, `loose_grants`, `editor_with_other_program_level`. Idempotente (la tabla se reconstruye en cada corrida).
- `20261103091200_production_predicates_program`: `private.is_production` y `private.user_is_production` también responden por el Responsable de Programa; `private.meeting_audience` lo suma. `hand_over_live_control`, `participants_groups`, `pastor_recipients` y el resto llaman a esas funciones sin cambios.

**Limpieza (aplicada a Producción):** `20261215090000_production_cleanup` aborta si queda alguna fila `special_roles` con `production`, restringe `special_roles.role` a `admin` y borra `private.legacy_access_backup_*` y `private.legacy_access_unmapped` (sin CASCADE). Esas tablas ya no existen en Producción, así que el procedimiento de **revertir** de `20261103090900_legacy_access_backup` dejó de estar disponible. Prueba: `tests/integration/production-cleanup.test.ts`; las suites que dependen del rol corren sobre las migraciones anteriores a la limpieza (`tests/helpers/legacy-production.ts`).

Pruebas: `tests/integration/legacy-access-migration.test.ts`, `program-derived-grants.test.ts`, `production-predicates-program.test.ts`; `live-handover.test.ts` (Responsable de Programa recibe el mando). `publish-permission.test.ts` y `editor-permissions.test.ts` fijan el estado de la migración de `publish` (ignoran las migraciones del slice 5, que redefinen `save_member_access`).

- `20261103091300_area_switches` (slice 6, S4; **aplicada a Producción**): tabla `public.area_switches(org_id, team_id, switch, enabled, updated_by, updated_at)`, PK `(org_id,team_id,switch)`, `switch` ∈ assign, confirm, read_people, read_content, edit_roles, operate_live. RLS: lectura para Admin y para quien tiene un nivel en ese equipo; sin permisos de escritura para `authenticated` (solo `set_area_switch`). `public.set_area_switch(org, team, switch, enabled)` (SECURITY DEFINER): solo Admin y el Responsable de ESE equipo (`private.can_manage_area`); `Forbidden` o `Invalid switch`; registra `updated_by` y `updated_at`. `public.area_switch_states(org, team)` devuelve los seis con el estado efectivo (con los defaults). Defaults (`private.area_switch_default`): sin fila, solo `read_people` y `read_content` del equipo con `area_key='program'` están activos; todo lo demás, incluidos `assign` y `operate_live`, apagado. Un trigger en `area_switches` resincroniza a todos los integrantes del equipo.
- Misma migración, grants del Colabora (`source='area_role'`, nunca se tocan los de `source` nulo): `private.collaborator_org_grants(org,user)` (switches activos de un equipo Programa **más** `operate_live` de cualquier equipo, a nivel organización) y `private.collaborator_team_grants(org,user)` (los otros cinco switches de equipos que no son Programa, con `team_id`). `private.program_package('collaborator')` queda en plan y edit_schedule (paquete fijo); `read_people`/`read_content` de Programa vienen ahora del interruptor, activo por defecto, así que el estado inicial no cambia. `private.sync_org_derived_grants` también borra las filas con equipo del Colabora que ya no corresponden y no toca las de un equipo donde la cuenta es Responsable. La migración resincroniza a los Colabora existentes y se puede volver a correr.
Pruebas: `tests/integration/area-switches.test.ts` (defaults, cada interruptor, aislamiento entre equipos, `operate_live` con `has_permission`, quién puede cambiar, grants sueltos intactos, idempotencia); UI en `tests/area-switches-section.test.ts`, `area-team-switches-page.test.ts` y `area-switches-action.test.ts`.
- `20261103091400_live_lead_roles` (slice 7, S8; **aplicada a Producción**): `transition_live` exige además `private.can_lead_live` (Admin o Responsable de Programa, con `operate_live`) para `start` (iniciar la reunión) y `close` (cerrar la reunión); `next`, `next_part` y `finish_block` siguen con `operate_live` (un Colabora con el interruptor activo los opera). Error propio: `Only the Responsable or Admin can start or close the meeting`. `private.user_is_live_delegate(org, user)` (aprobado, Admin o Responsable/Colabora de un equipo Programa activo, y `operate_live`/`administer` a nivel organización) reemplaza a `user_is_production` en `hand_over_live_control` y `live_control_candidates`; `take_live_control` exige `operate_live` y ser ese delegado. `get_live_snapshot` suma `canLead`. Las funciones se parchean desde su definición vigente y la migración se puede volver a correr.
- `20261103091500_person_private_data` (slice 8, S10; **aplicada a Producción**): tablas `public.person_birthdays(org_id, person_id, day, month, year nullable, updated_by, updated_at)` y `public.person_notes(org_id, person_id, note varchar(280), updated_by, updated_at)`, PK `(org_id,person_id)`, FK a `people` con `on delete cascade`; checks de rango (día 1–31 coherente con el mes, 29/02 solo en bisiesto si hay año, año 1900–2100; nota recortada y de 1 a 280). RLS activa, sin `anon`, solo `select` para `authenticated` con la política `birthday_read`/`note_read` = `private.can_read_person_private(org, persona)`: Admin, Responsable de Programa (`private.is_program_responsible`) o Responsable (`area_roles.level='responsible'`) de un equipo activo al que pertenece la persona; una persona sin equipo la ven solo Admin y Responsable de Programa. Escritura solo con `public.set_person_birthday(org, persona, día, mes, año)` y `public.set_person_note(org, persona, nota)` (envoltorios `security invoker` de `private.save_person_*`, `security definer`, `search_path=''`): misma regla que la lectura (`Forbidden`); `Invalid birthday`/`Invalid note`; todo nulo o nota en blanco borra la fila. `create_directory_person` acepta `birthday` (`{day,month,year?}`) y `note`; los guarda tras los equipos y falla con `Forbidden private data` si quien crea no vería a la persona. **`person_contacts.contact_read` pasa a la misma función**: ya no leen contactos quien solo tiene `manage_contacts` suelto ni un Colabora con los interruptores `assign` y `read_people` (ni un líder solo por permisos, sin `area_roles`); las políticas de escritura de contactos (`manage_contacts`) no cambian. Pruebas: `tests/integration/person-private-data.test.ts`, `rls.test.ts`.
Pruebas: `tests/integration/live-lead.test.ts`; `live-handover`, `live`, `block-parts`, `participants` y `public-now` arrancan el vivo con un Responsable de Programa.

Todas las tablas nuevas son deny-all para `anon` y `authenticated`: se leen y escriben solo con funciones `SECURITY DEFINER` (`search_path` fijo, sin `EXECUTE` para `anon`) que verifican quién llama.

- `teams.area_key` (`music`, `sound`, `stream`, `multimedia`, `program`, nullable, único por organización): identifica las áreas. Se completa por nombre estándar (sin tildes ni mayúsculas) y un trigger lo pone en equipos nuevos, sin repetir clave.
- `songs`: `area_tag` (`choir`, `music`, `both`), `added_by`, `lyrics`. `song_private(song_id, chords, notes)`: cifrados y notas internas, legibles solo por Música y Admin. RPC: `add_library_song` (Responsable y Colabora de Música, Admin; devuelve la existente si el título+artista normalizados ya están), `suggest_library_songs`, `save_song_private`, `library_song_meta`, `can_write_music`.
- Canción, escrituras sueltas (`20270217100000`): `update_song_tag(p_song,p_tag)` cambia la etiqueta (quien carga canciones) y `save_song_note(p_org,p_song,p_notes)` guarda la nota interna sin tocar el cifrado ni su tono (quien escribe música).
- `meeting_repertoire` (lista de reproducción), `repertoire_items` (canción, orden, bloque por `meeting_blocks.client_key`, tono) y `repertoire_shared` (copia congelada con versión). RPC: `save_repertoire` (Música; bloqueado si hay `meeting_live_state`), `share_repertoire` (solo Responsable de Música/Admin; avisa a la audiencia y detalla agregadas/quitadas/cambiadas), `get_repertoire` (según quién llama: `music` completo, `multimedia` canción y letra «en preparación», `shared` copia congelada).
- Audiencia de la reunión (`private.meeting_audience`): Admin y Producción, personas asignadas, miembros de las áreas con asignaciones o puestos y Multimedia.
- `material_state` (Nuevo/Preparado por bloque), `material_notes` (canción y letra de grupos o especiales; las carga Producción/Admin o la persona asignada al bloque). RPC: `get_material`, `mark_material_prepared`, `add_material_note`. `meeting_content_by_team(meeting)` devuelve, por equipo, `{teamId, songs, material}` (`none`/`pending`/`prepared`) para el estado de contenido de «Preparar → Personas»; a quien no puede leer contenido le devuelve una lista vacía. Un cambio de canciones, orden o letra reinicia a Nuevo y avisa a Multimedia solo si estaba Preparado.
- `block_links` (Música, Multimedia, Producción; solo `https`, sin credenciales): `add_block_link`, `list_block_links`, `remove_block_link`.
- `meeting_requests` y RPC `create_request`, `answer_request`, `list_requests`, `pastor_recipients`: envían responsables de área, Producción/Admin y el pastor (rol especial Consulta); la primera respuesta cierra el pedido. Sin chat, adjuntos ni derivación.
- `assignment_notifications.kind` suma `repertoire_shared`, `material_new`, `request_received` y `request_answered`.
- `20261030110500_music_change_resets_area`: `private.on_music_relevant_change` pone Música y Multimedia en Pendiente (`meeting_area_state`) al compartir el repertorio (A11/A36/A39).

### Historial y deshacer en Música y Multimedia

El apartado anterior conserva el contrato del release original. Para los permisos vigentes de publicación de repertorio, ver la [decisión posterior](DECISIONS.md).

El [registro de cambios](../supabase/migrations/20270104090000_music_change_log.sql) guarda metadatos del evento en `private.music_change_events` y los incorpora a `public.action_history`; no copia el contenido editado. La [migración de detalles](../supabase/migrations/20270104110000_song_details_log.sql) suma cambios de título y artista.

| Contenido | Historial privado | RPC de consulta y restauración |
| --- | --- | --- |
| Letra | `private.song_lyrics_history` | [`list_song_lyrics_history`, `undo_song_lyrics`](../supabase/migrations/20270104100000_undo_song_lyrics.sql) |
| Repertorio | `private.repertoire_history`, hasta 10 instantáneas por reunión | [`list_repertoire_history`, `undo_repertoire`](../supabase/migrations/20270104120000_undo_repertoire_chords.sql) |
| Cifrado y tono | `private.song_chords_history`, sin la nota interna | [`list_song_chords_history`, `undo_song_chords`](../supabase/migrations/20270104120000_undo_repertoire_chords.sql) |

Las RPC de restauración comprueban que la entrada siga siendo la última antes de deshacer. La interfaz para deshacer está [pendiente de wireframe y aprobación](PENDIENTES.md).

## Reuniones, plantillas y cronograma

**Auditoría H5 (aplicada el 29/10/2026):** `20261031100400_material_content_version` agrega `contentVersion` al material autorizado y exige `p_expected_content` al preparar. La huella considera canciones/letras/notas entregadas y enlaces Multimedia/Producción (no cifrados ni notas privadas musicales). Invalidation y preparación comparten lock de `material_state`; enlaces visuales agregados/quitados reinician Nuevo. La firma antigua queda privada sin ejecución API. Aplicado con el release coordinado del 29/10/2026.

**Auditoría H4 (aplicada el 29/10/2026):** `20261031100300_repertoire_version` suma `meeting_repertoire.version` (0 si todavía no hay fila), expuesta en el scope Música. `save_repertoire(meeting,items,playlist,p_expected_version)` exige la versión vista; el lock serializa y el compare-and-swap evita perder listas leídas antes de otro guardado. La implementación de tres argumentos se mueve a `private` sin grants API. Aplicado con el release del 29/10/2026.

- `meeting_types(id, org_id, name, color)`
- `series(id, org_id, title)`
- `meeting_templates(id, org_id, name, definition_version, definition_json)`
- `block_types(id, org_id, name, field_schema_json, version)`
- `meetings(id, org_id, meeting_type_id, date, timezone, start_local_time, status, published_revision_id nullable, closed_at nullable)`
- `meeting_revisions(id, meeting_id, revision, created_by, published_at nullable)`
- `meeting_blocks(id, revision_id, block_type_id, sort_order, name, duration_seconds, notes, custom_fields_json, visibility)`
- `block_subactivities(id, block_id, title, offset_seconds, duration_seconds, notes, custom_fields_json)`
- `meeting_required_positions(id, meeting_id, team_id, role_id, priority, quantity_index)` donde prioridad = critical / required / optional.
- `assignments(id, meeting_id, position_id nullable, block_id nullable, person_id, status, responded_at, replaced_by_id nullable)`
- `assignment_events(id, assignment_id, event, actor_user_id, at, details_json)`
- `assignment_conflict_exceptions(id, meeting_id, person_id, assignment_1_id, assignment_2_id, justification, approved_by)`

## Contenido

- `songs(id, org_id, title, artist, active, external_ids_json)`
- `block_songs(id, block_id, song_id, sort_order)`
- `announcements(id, org_id, title, description, active)`
- `block_announcements(id, block_id, announcement_id, sort_order)`
- `messages(id, org_id, series_id, title, preacher_person_id)`
- `resources(id, org_id, title, url nullable, storage_path nullable, resource_type)`
- `resource_links(id, resource_id, block_id nullable, announcement_id nullable)`

## Ejecución en vivo, feedback y notificaciones

- `meeting_live_state(meeting_id, active_block_id, status, started_at, closed_at, version, updated_by)`
- `block_executions(id, meeting_id, block_id, actual_started_at, actual_ended_at, status, actor_user_id)`
- `meeting_live_events(id, meeting_id, event, actor_user_id, created_at, payload_json)`
- `feedback_requests(id, meeting_id, person_id, user_id nullable, due_at, status, delivery_channel, attempts, last_attempt_at)` con unicidad por reunión/persona.
- `meeting_feedback(id, request_id, meeting_id, org_id, submitted_by, category, comment, created_at)` con unicidad por solicitud.
- `notifications(id, org_id, user_id, type, payload_json, status, created_at, read_at)`
- `outbound_messages(id, request_id, channel, provider_id, status, attempts, error_code)`

## Reglas obligatorias

- RLS granular por tabla; usuario registrado no implica miembro aprobado.
- Rechazos y reemplazos conservan historial. Confirmaciones de reunión duplicada siempre pendiente.
- Agenda pública consulta SOLO actividades, inicio calculado y duración de revisiones publicadas.
- Feedback: solo administradores SELECT de respuestas; autores INSERT de feedback propio solicitado (sin lectura de comentarios ajenos).
- No ejecutar migrations en proyectos Supabase ajenos. Seeds con datos completamente ficticios.

## Extensiones Sprint 3

- RPCs estrechas de puestos: `configure_meeting_position`, `adjust_meeting_position`, `staff_meeting_position`, `get_meeting_staffing`; sin CRUD directo de puestos para authenticated. Lock de reunión + versión esperada; reemplazo también compara ID/estado/fecha de respuesta. Eliminar solo puestos sin historial.
- `template_position_definition` exporta requisitos agrupados; `create_editor_meeting` copia `definition_json.requiredPositions` sin asignaciones. `coverage_matrix` devuelve roles/estados agregados por reunión, no identidades.
- `private.staffing_exceptions`: huella de ocupaciones/persona/tiempos, motivo, autor/fecha; RLS sin grants API. RPCs `get_staffing_conflicts` y `justify_staffing_conflict` controlan alcance.
- Auditoría H3 (aplicada el 29/10/2026): `20261031100200_participant_availability` agrega ocupaciones de participantes individuales y personas de partes al mismo cálculo de cruces. Respeta intervalos de las partes y excluye participaciones rechazadas. Guards reutilizan `assignment_unavailability_overrides`; no hay escritura API a helpers/tablas privadas. No se expande la composición desconocida de grupos. Verificación remota/piloto pendiente.
- `private.block_replacements`: propuestas de responsable anterior/sucesor, activadas al cambiar revisión publicada. RLS sin grants API; `replace_block_person` escribe borrador sin devolver contenido privado, `get_block_staffing` proyecta responsables autorizados.
- Sustituciones: FK de sucesor diferida y constraint trigger al final de transacción validan relación y ausencia de ciclos; historial anterior permanece intacto.

### Implementación física de feedback (Sprint 5, parcial)

Hardening H6 (aplicado el 29/10/2026): `20261031100500_program_feedback_capture` agrega participantes individuales vigentes y responsables de partes de la revisión congelada a `private.capture_live_plan`, y un trigger captura incorporaciones/reconfirmaciones durante el vivo. Reutiliza la identidad e idempotencia de `private.live_participants`; una baja posterior no elimina esa captura. No expande grupos ni inventa una regla de destinatarios para sus referentes. Remoto/correo sin cambios.

`private.live_participants` conserva la identidad capturada; `private.feedback_requests` conserva destinatario, vencimiento y estado; `private.meeting_feedback` guarda categoría/comentario/autor sin acceso de tabla para clientes. La política de SELECT de respuestas es exclusivamente administrativa, además del guard del RPC `admin_meeting_feedback`. `public.personal_notifications` expone únicamente avisos propios a miembros aprobados (RLS), sin texto de feedback. Los RPC personales son `my_feedback_requests` (solo estado) y `submit_meeting_feedback` (una respuesta, reintento idéntico permitido). Ningún cliente puede ejecutar `private.dispatch_due_feedback`.

### Asistencia por equipo en Cierre (plan 3.6, tramo por equipos)

`20261216100000_participation_coordinator_scope.sql` conserva el alcance previo de Administración y de cada Responsable. Agrega a `list_participation(p_meeting, p_team)` y `set_participation(p_meeting, p_team, p_person, p_state, p_note)` una vía para el Responsable de Coordinación, no para el Integrante ni para un permiso `plan` suelto. Solo aplica a reuniones publicadas o finalizadas de su iglesia que pasen `rehearsal_ok`, sin límite retroactivo; no abre borradores inéditos ni canceladas. El equipo debe estar activo, gestionado por Coordinación (`program_runs_team`) y tener puestos o bloques del programa congelado o publicado. Un cargo de Responsable habilitado bloquea, aunque la cuenta no esté vinculada a una persona; no bloquea un cargo retirado, una cuenta no habilitada o una persona vinculada archivada. El nuevo alcance usa el mismo registro por persona/equipo, validación, historial, atribución y efectos de feedback. No abre el acceso directo a tablas.

### Asistencia de participantes e invitados de un día en Cierre (plan 3.6)

`20261216110000_non_team_participation.sql` agrega `list_non_team_participation(p_meeting)` y `set_non_team_participation(p_meeting, p_kind, p_attendee, p_state, p_note)` para Administración y el Responsable de Coordinación. Comparten la guarda de reunión con el tramo de equipos: misma iglesia, `rehearsal_ok`, reunión publicada o finalizada. Si existe revisión congelada del vivo, manda esa; si no, manda la publicada. Las inscripciones se resuelven por `client_key` y los invitados por el bloque físico; no se modifica ninguno de esos orígenes ni sus confirmaciones.

`private.non_team_participation_events` tiene RLS y no admite acceso directo de clientes. El último evento de cada inscripción o invitado es la corrección vigente; los anteriores se conservan si se retira el origen, que ya no aparece en el RPC. Sin corrección, una inscripción confirmada cuenta como `worked`; los demás casos como `unconfirmed`. Solo una corrección sobre una persona identificada afecta al feedback: se reutiliza el efecto del registro de equipos, considerando las correcciones vigentes de ambos orígenes. Los grupos y los invitados no crean destinatarios.

### Diagnóstico del piloto (28/10/2026)

`private.diagnostic_events` guarda eventos de diagnóstico por organización: tipo, área, nombre/digest del error (solo identificadores, sin espacios), reunión opcional, duración en ms y clase de dispositivo (`android`/`ios`/`desktop`/`other`, derivada del user agent en el servidor). No guarda usuario, texto libre ni el user agent. RLS activo y sin grants de tabla. `record_diagnostic_event` exige membresía aprobada y que la reunión sea de la misma organización; `diagnostic_backlog(p_org, p_days)` exige `administer`, acepta 1–90 días y devuelve fallas agrupadas (veces, primera/última, dispositivos) y métricas por reunión (n, p50, p95, máximo). Sin purga automática todavía.

### Outbox de correo (Sprint 5)

`private.feedback_email_outbox` mantiene una fila por solicitud, payload mínimo congelado, estado/lease/ventana de reintentos y resultado de proveedor. `private.feedback_email_attempts` audita cada intento y ack por lease. `private.feedback_email_dispatches` conserva IDs/fechas de llamadas HTTP del scheduler, no headers ni comentarios. RLS activo y sin grants de tabla para clientes. Los RPCs `claim_feedback_emails` / `finish_feedback_email` son exclusivamente de máquina `service_role`, no de administradores con sesión de usuario. La identidad de email viene de Auth confirmado y aprobación vigente; no de metadata editable. Ver `EMAIL.md` antes de activar el canal.

### Pedir que revisen mi caso (cuenta suspendida)

`request_account_review()` la llama una persona con membresía `suspended` (no es miembro: `private.is_member` exige `approved`, por eso la guarda es `auth.uid()` más «tiene una membresía suspendida»; cualquier otra persona recibe `Forbidden`). Deja un aviso `account_review_requested` a quienes tienen `administer` sobre toda la organización y devuelve `sent`, `already` si ya pidió en el último día desde la última vez que la suspendieron o no la aprobaron, o `nobody` si no había a quién avisar (en ese caso no deja marca y la pantalla muestra error). Dos llamadas simultáneas de la misma persona se encolan con un candado, así que no avisan dos veces. No cambia la membresía: solo Admin reactiva una cuenta.

### Cuenta no aprobada

`memberships.rejected_at` (migración `cuenta_no_aprobada`) dice cuándo Admin no aprobó una cuenta que **nunca tuvo acceso**. El estado sigue siendo `suspended`: ninguna regla de acceso cambia y la cuenta no entra a nada. Una suspensión de verdad lo deja vacío.

- Lo pone solo el disparador `stamp_membership_rejected`, al pasar de `pending` a `suspended` con `profiles.approved_at` vacío; se borra al salir de `suspended`. Ningún cliente lo escribe. `memberships_rejected_only_suspended` impide que quede en otro estado.
- Las cuentas anteriores a la migración solo lo llevan si nunca fueron aprobadas y su rechazo quedó registrado en `account_status_events` (de ahí sale la fecha). Las demás siguen como suspendidas.
- El aviso `account_review_requested` lleva el nombre, `requested_by` y, si no fue aprobada, `rejected_on`; nunca el correo, que la app lee del perfil. La política restrictiva `account_review_only_admin` hace que solo lo lea quien tiene `administer`: quien deja de ser Admin deja de ver los que había recibido.
- El pedido queda abierto hasta que la cuenta sale de `suspended` o un Admin toca «Dejarla como está» (`dismiss_account_review(p_org, p_user)`, solo `administer`): ahí el aviso lleva `resolved: true` para todos los Admin y su correo pendiente no sale.

### Autor de la nota del encargado

`assignments.manager_note_by` / `manager_note_at` guardan quién escribió por última vez la nota y cuándo (`set_assignment_note` los escribe con `auth.uid()` y `now()`; vaciar el texto también deja autor y fecha de esa edición). `get_meeting_confirmations` devuelve `noteBy` (nombre resuelto por `private.note_author`, porque el cliente no lee perfiles ajenos; una cuenta eliminada figura como «Cuenta eliminada» y nunca con su nombre real) y `noteAt`. Cambiar el autor no genera fila en `assignment_events`. No cambia quién puede leer la nota.

### Hacer responsable desde la hoja del integrante

`set_team_responsible_for_person(p_team, p_person, p_enabled)` resuelve la persona a su cuenta (`profiles.person_id`, misma organización, membresía `approved` y perfil aprobado) y exige que la persona sea integrante de ESE equipo (si no, `Invalid account`, igual que sin cuenta) y delega en `set_team_responsible`: sigue siendo una propuesta que la persona acepta. Solo Administración puede (`private.can_name_team_responsible`, desde `20270218140100`). `responsible_naming_info(p_team)` le dice a la hoja si quien mira puede nombrar y qué integrantes de ESE equipo tienen cuenta activa; a quien no puede nombrar solo le responde `canName: false`. Comprueba el permiso antes de buscar la cuenta, así que quien no puede no averigua si la persona tiene una. Sin cuenta activa responde `Invalid account`. No toca ningún permiso nuevo.

`withdraw_team_responsible_proposal(p_team, p_user)` (migración `20270218130000`) es lo que usa «Retirar la propuesta»: solo cancela una propuesta pendiente y devuelve `withdrawn`, `accepted` (la persona ya es Responsable; no cambia nada) o `gone`. Misma autoridad que `set_team_responsible`, que queda para nombrar y «Quitar como Responsable».

### Reemplazo en el historial de Puestos

Cada fila de `history` de `get_meeting_staffing` suma `replacementPersonId` y `replacementName` (la persona de la asignación a la que apunta `replaced_by_id`). Audiencia igual que el resto de esa lectura: quien ya ve el puesto ve también quién lo ocupa ahora. Una lectura sin esos campos sigue siendo válida en el cliente.

## Contrato SECURITY DEFINER — 17/10/2026

`tests/integration/security-definer.test.ts` (corre con `npm test` / `npm run test:rls`) audita en PGlite, tras aplicar todas las migraciones, cada función `SECURITY DEFINER` del schema `public`:

1. `search_path` fijado vacío (`set search_path=''`).
2. Sin `EXECUTE` para `anon`, salvo la agenda pública y las lecturas mínimas que lista el test. `member_link_state` (26/12/2026) devuelve a quien ya tiene el token de un enlace una sola palabra con su estado; nunca la persona, el equipo, la organización ni el nivel.
3. Si `anon` o `authenticated` pueden ejecutarla, su cuerpo llama a un helper `private.*(...)` o a `auth.uid()`. Excepción documentada: `public_agenda` (proyección pública mínima). Las funciones solo para `service_role` (worker de correo) no requieren guarda de usuario.

4. En el schema `private`, ninguna función `SECURITY DEFINER` conserva el `EXECUTE` que Postgres concede a `PUBLIC` por defecto; los grants a `anon`/`authenticated` son explícitos. Desde `20261027090000_private_definer_revoke_public` (aplicada al Supabase compartido el 26/10/2026).

Una función nueva que no cumpla rompe la CI. Para agregar una excepción, justificarla en el test y en este archivo. El test verifica la **presencia** de una guarda, no su corrección: la lógica de cada RPC sigue cubierta por sus pruebas RLS específicas.

## Agenda pública al publicar — 31/12/2026

Migración `20270218142300_agenda_publica_al_publicar`, aditiva. Va **antes** de publicar la versión de la app: «Compartir programa» lee las columnas nuevas.

- `meeting_blocks.public_name`: cómo se lee afuera la actividad; vacío, su nombre. `meeting_revisions.public_lines`: hasta 10 renglones `{text, offsetMinutes}` (de -360 a 1440) sin actividad detrás. Viajan en el programa como `publicName` y `publicLines`, ausentes si están vacíos.
- `public_agenda`, `public_now` y `public_meeting_card` los muestran solo en la versión publicada de una reunión principal. Un renglón tiene duración 0 y orden negativo. Sin actividades visibles ni renglones, el enlace no existe.
- `apply_live_changes` deja oculta la actividad que no estaba en el programa del vivo: ahí nadie eligió mostrarla.
- `private.public_agenda_templates`: una plantilla por iglesia, sin acceso directo. La leen y la guardan `public_agenda_template(org)` y `save_public_agenda_template(org, definition)`, con `publish` o `administer`.

## Contactos — estado 20/10/2026

Migración `20261020195416_directory_contacts` aplicada con autorización al proyecto compartido. Cuatro políticas: lectura admin/plan global o responsable con assign+read_people del equipo de la persona; escritura admin/plan global. Anon sin privilegios. Email no es identificador único ni crea cuentas. No se incorpora a la publicación Realtime ni DTO público. Contrato y reconciliación del historial en [Contactos](CONTACTOS-DIRECTORIO.md).

## Evolución aprobada — checkpoint 21/10/2026 (ya en Production desde el 22/10/2026)

Dirección de alta unificada aprobada. T1 Editor/contactos separado y T2 funciones habituales normalizadas implementados (checkpoint local del 21/10, luego liberados a Production); [contrato Editor](producto/EDITOR-CONTACTOS-2026-10-21.md), [funciones y pruebas](producto/FUNCIONES-EQUIPO-2026-10-21.md). Editor puede elegir responsables existentes dentro del cronograma, no administrar directorio/contactos/cuentas/permisos; los grants anteriores no se revocan al aprobar otro preset. Planificador conserva contactos vía `manage_contacts`; responsable mantiene lectura de su equipo.

Alta unificada, selector múltiple, invitación recuperable y resto de mejoras visuales aún pendientes; no hay nueva UI de funciones ni cambio de tokens. Ver `STATUS.md` para el cierre local 385 tests/41 suites y 127 E2E aplicables. Esas tres migraciones y las posteriores ya están aplicadas al Supabase compartido y en Production (ver `STATUS.md`); la aceptación física PWA/piloto sigue pendiente.

### Paso 6 · Programa y vivo (migraciones aplicadas al Supabase remoto)

**Hardening del 29/10/2026 (auditoría H1):** `20261031100000_block_parts_rpc_only` revoca SELECT directo de `block_parts` a los roles API. RLS por bloque no filtra `note` ni las entradas de `area_notes`; estas se consultan únicamente mediante las RPC existentes de editor/vivo, con sus proyecciones por permiso/área. No cambia filas ni publicaciones. Aplicada con las demás del release del 29/10/2026; ver `STATUS-HISTORIAL.md` para pruebas y estado de entrega.

| Migración | Contenido |
|---|---|
| `20261029090000_block_parts` | `block_parts(id, org_id, block_id, client_key, sort_order, title, person_id, duration_seconds, note, area_notes)` congelada al publicar como `block_guests`; `private.part_executions`; `meeting_live_state.active_part_id`; el editor guarda y devuelve `parts` (las partes deben sumar la duración del bloque); `get_live_snapshot` con `activePartId` y `parts` (nota solo operador; indicaciones por área: todas para el operador, solo las propias áreas para el resto); `transition_live` con `next_part` |
| `20261029090100_participants_groups` | `private.is_production`; `meeting_groups`; `block_participants` (colgados de `meeting_id` + `client_key` del bloque, no de una revisión: la confirmación sobrevive a guardar el borrador); RPC `create_meeting_group`, `list_meeting_groups`, `add_block_participant`, `remove_block_participant`, `confirm_participant`, `list_meeting_participants`, `participant_coverage`. Tablas cerradas a `anon` y `authenticated` |
| `20261029090200_people_matrix_calendar` | `private.in_meeting`; `people_matrix`, `available_people_for_position`; `calendar_overview` (todas las reuniones para Producción/Admin/`plan`, solo las propias para el resto) y `coverage_matrix` (solo Producción/Admin/`plan`) reescritas en el lugar |
| `20261029090300_live_control_handover` | `live_control_events.action` suma `handover`; `private.user_is_production`; `hand_over_live_control`, `live_control_candidates` |
| `20261029090400_public_now` | `public_now(p_meeting)` ejecutable por `anon`: 4 columnas (`meeting_id`, `activity`, `sort_order`, `is_free`) |
| `20261219090000_church_address` | `organizations.address` (texto, máx. 200); `set_church_address(p_org, p_address)` solo Administración; `public_meeting_place(p_meeting)` ejecutable por `anon`: devuelve solo la dirección de la iglesia de una reunión **publicada** (nada más) |
| `20261029090500_welcome` | `profiles.welcomed_at`; `my_welcome`, `acknowledge_welcome` |
| `20261029090600_live_participants` | Aditiva: `get_live_snapshot` suma `participants` por bloque (`kind`, `name`, `role`). El nombre de una persona solo para Producción, `read_people` o la propia persona; un grupo solo por su nombre; los «No disponible» no salen |
| `20261029090700_admin_report_participants` | Aditiva: `admin_report` suma una fila «Participantes» en `teams` (participantes y grupos del período, un grupo = uno; confirmados aparte). La carga por persona sigue contando solo asignaciones |
| `20270101100000_public_meeting_header` | `public_meeting_header(p_meeting)` ejecutable por `anon`: devuelve solo el nombre de la iglesia, el título y la serie de la revisión **publicada** de una reunión publicada (nada más; problema viejo 9, 08/12/2026) |
| `20270218132300_enlace_publico_sin_lista` | **Aplicada al Supabase real el 27/12/2026.** Sin cambios de datos. `public_agenda` y `public_now` responden solo por id exacto: sin id, nada (antes, todas las publicadas). Nueva `public_meeting_card(p_meeting)`, ejecutable por `anon`: estado, iglesia, título, serie, dirección, inicio de la primera actividad pública, zona y última publicación; terminada o cancelada, solo estado, iglesia, título, inicio y zona. Nada por borradores, ensayos, programas paralelos ni reuniones con todas sus actividades internas. La visita automática pide `/ingresar`. Va antes que el código |
| `20270207100000_live_counts_and_public_scope` | **Aplicada al Supabase real el 14/12/2026.** Sin cambios de datos. `get_live_snapshot`: «Antes de empezar» cuenta con `private.confirmation_current` (el programa publicado y los puestos), igual que Personas; antes sumaba también las asignaciones del borrador. `public_meeting_header` y `public_meeting_place` dejan de responder por ensayos de equipo y programas paralelos publicados, igual que `public_agenda` y `public_now` |

- `participant_coverage` rechaza con SQLSTATE `42501` (`Forbidden`); la app distingue ese código del resto de las fallas en vez de leer el texto. `meeting_list` no cuenta puestos (solo metadatos), así que no cambia.
- Confirmar un participante: la propia persona (cuenta vinculada), el referente del grupo o Producción/Admin; `confirmed_by` (cuenta) y `confirmed_by_kind` (`self`/`referent`/`production`) quedan registrados y solo se muestra el tipo. Pasar a «pendiente» es solo de Producción.
- **Auditoría H2 (29/10/2026):** `20261031100100_participant_integrity` conserva eventos en `private.participant_events` (RLS, sin grants API). Respuestas y bajas usan `p_expected_version` obligatorio, bloquean primero la reunión y rechazan cierre/cancelación o versión vieja. La lista autorizada suma `version`, `canRemove` e historial de respuestas sin IDs de cuenta; las bajas conservan snapshot privado aun sin fila operativa. El pasado no puede reconstruirse: filas previas reciben un evento `baseline`. **Estado remoto sin verificar en esta consolidación:** la redacción anterior decía tanto «aplicada con el release» como «no se aplicó al remoto»; conservar esa discrepancia como pendiente y comprobar el ledger del entorno correcto antes de liberar o hacer rollback.
- Cambios que reescriben funciones existentes: `write_editor_revision` y `editor_snapshot` (se parchean desde su definición vigente con `pg_get_functiondef`), `get_live_snapshot`, `transition_live`, `calendar_overview`, `coverage_matrix`. Revisar el diff de esas funciones antes de aplicar.

## Solicitudes de acceso del alta (slice 9)

Migración `20261103091600_access_requests_new_model` (**aplicada a Producción**). `directory_access_requests`: `requested_role` pasa a nullable (solo filas viejas); nuevas columnas `special_role` (`admin` | `consulta`) y `area_levels jsonb` (default `[]`, validado por `private.valid_area_levels`: arreglo ≤ 50, `{team uuid, level responsible|collaborator|viewer}`, sin equipos repetidos); el check `access_request_model` impide mezclar `requested_role` con los campos nuevos. `create_directory_person` recibe `access = {email, special, levels:[{teamId, level}]}`, rechaza el formato viejo (`role`/`teamId`: «Legacy access profile no longer accepted»), un rol especial fuera de `admin`/`consulta`, niveles inválidos o repetidos y equipos que no son de la persona; requiere `administer`. `private.approve_directory_access` (Admin): filas nuevas → `save_member_access(org, user, person, special, areas)`; filas viejas: `admin`/`member`/`leader`(con equipo) se mapean a lo mismo con `save_member_access`, `editor`/`planner` lanzan «Legacy request: choose the new access» y no cambian nada; si la cuenta ya tiene `special_roles` o `area_roles` lanza «Access already defined». `approve_member` no cambia. Pruebas: `tests/integration/access-requests.test.ts`, `person-create.test.ts` actualizado.

Migración `20261103091700_task_proposals` (**aplicada a Producción**). `area_tasks` suma `status` (`active` por defecto | `proposed`) y `proposed_by`; una propuesta exige autor. Una propuesta no es una tarea real: `recompute_area_state` y `area_overview` solo cuentan `active`, `has_task_access` la ignora y `save_area_task`, `delete_area_task` y `set_area_task_done` la rechazan (`Forbidden`). `private.notify_task` no cambia: no hay ruta de propuesta que la llame. RLS de lectura: la ven el Responsable del área, Admin, Responsable de Programa y quien la propuso; quien solo tiene acceso por tarea no. Funciones públicas (SECURITY DEFINER, sin ejecución para `anon`): `propose_area_task(meeting, team, title, note, required)` (Responsable o Colabora de Programa, a un equipo activo que no sea Programa), `accept_area_task_proposal(task)` (idempotente) y `reject_area_task_proposal(task)` (borra; idempotente si ya no existe; `Not a proposal` si es una tarea real); ambas exigen `can_manage_area` (Admin o Responsable del área). `list_area_prep` devuelve `tasks` (solo reales) y `proposals` aparte. `private.can_manage_area` pasa a ser ejecutable por `authenticated` porque la política lo evalúa como el usuario (solo responde por quien llama).

### Enviar a revisión (roles-programa, slice 12, S6)

Migraciones `20261103091800_review_notice_kind` (valor `review_pending` del enum de avisos) y `20261103091900_meeting_review` (**aplicadas a Producción**; la segunda es re-ejecutable). `private.meeting_reviews(meeting_id pk, org_id, status pending|returned, revision_id, submitted_version, submitted_by, submitted_at, returned_by, returned_at, return_reason ≤500)`: una fila por reunión, RLS activada y sin ningún grant a `anon` ni `authenticated` (solo se llega por las funciones). Funciones públicas SECURITY DEFINER, sin ejecución para `anon`: `submit_meeting_for_review(meeting, expected_version)` (exige `editor_allowed`, versión vigente, reunión abierta y un borrador; idempotente: si ya está pendiente solo refresca la versión cubierta y no repite aviso), `return_meeting_review(meeting, reason)` (exige `plan` y `publish`, una revisión pendiente y un motivo de 1 a 500) y `get_meeting_review(meeting)` (solo `editor_allowed`; devuelve estado, quién y cuándo, `stale` si el borrador cambió después del envío y el motivo de la devolución; null si no hay). **`publish_revision` no se tocó**: un trigger `meetings_clear_review` borra la revisión cuando cambia `published_revision_id`.

**Versionado.** La revisión cubre el borrador completo, todo o nada: no se publican participantes ni asignaciones por separado. Esos datos ya viven fuera de las revisiones (cuelgan de la reunión, ver `block_participants` y `assignments`) y no se versionan; lo que se revisa y publica es la revisión de bloques. La reunión publicada no cambia hasta publicar.

**Aviso agrupado.** Al enviar se inserta en `assignment_notifications` (kind `review_pending`, payload solo `title` y `date`, nunca notas) un aviso por cada quien tiene `publish` (Admin por `administer`, o `plan` + `publish` de organización; cuentas aprobadas, sin quien envía), salvo que ya tenga uno sin leer de esa reunión. Reenviar mientras está pendiente no crea nada. Devolver y reenviar crea uno nuevo solo si el anterior ya se leyó. No hay email ni proveedor nuevo. Pruebas: `tests/integration/review-submission.test.ts`.

### Bandeja de revisión y aviso al devolver (roles-programa, slice 13, S6)

Migraciones `20261103092000_review_returned_notice_kind` (valor `review_returned` del enum de avisos) y `20261103092100_review_inbox_and_return_notice` (**aplicadas a Producción**; la segunda es re-ejecutable). `return_meeting_review` conserva todo lo del slice 12 y, en la misma transacción que pasa la revisión de `pending` a `returned` (bloqueo de la fila de la reunión), inserta **un** aviso `review_returned` para quien envió, con `title`, `date` y `reason` (el motivo que escribió quien publica); no lleva notas ni contenido del borrador y no se crea si esa cuenta ya no está aprobada. Devolver dos veces falla con «No pending review», así que no hay duplicados; reenviar y devolver otra vez crea un aviso nuevo con el motivo nuevo. `list_pending_reviews(p_org)` (solo `plan` + `publish`: Responsable de Programa y Admin; el resto, `Forbidden`) devuelve las revisiones `pending` de reuniones abiertas (`meetingId`, `title`, `date`, `submittedAt`, `submittedBy`, `stale`). Pruebas: `tests/integration/review-inbox.test.ts`. En la app, el modelo de avisos (`src/lib/notifications/model.ts`) ahora reconoce `review_pending` (slice 12 lo insertaba pero faltaba en el esquema y la lista de Avisos habría fallado al leerlo) y `review_returned`.

## Migraciones del 02/11/2026 (aplicadas)

Las dos figuran en el ledger de producción (consulta de solo lectura del 03/11/2026) y sus archivos se igualaron a la versión aplicada (commits `8ea87cb` y `88b9fc3`).

| Migración | Contenido |
|---|---|
| `20261102231842_rls_auth_uid_initplan` | Solo rendimiento: las políticas RLS señaladas por el asesor pasan a evaluar `(select auth.uid())`, una vez por sentencia y no por fila. Cada predicado queda igual (roles y comandos no cambian) y fija `lock_timeout = '5s'` para no encolar lecturas detrás de una transacción larga |
| `20261102232629_song_library_tag_filter` | `search_song_library` suma `p_tag` opcional (filtra por `songs.area_tag` antes de paginar); la llamada de tres argumentos sigue valiendo y el permiso es el mismo (invoker, `read_content`; con `20270218131700` pasa a definer con el mismo permiso). La pantalla Canciones tolera una base sin esta migración (ver `STATUS-HISTORIAL.md`, 5.1) |
| `20261103120000_profile_completion` | `profiles.first_name`, `last_name`, `phone`, `birth_date`, `avatar_path` (solo `<user_id>/avatar.(jpg\|png\|webp)`), `profile_completed_at` (las cuentas ya aprobadas quedan completas); `private.new_profile` toma el nombre de Google (`full_name`, `given_name`, `family_name`); `complete_my_profile(p_first, p_last, p_phone, p_birth, p_avatar_path, p_clear_avatar)` es la única vía de escritura (sin política UPDATE) y no aprueba ni da permisos; `private.avatar_readable(name)` (dueño o administrador de su organización); bucket privado `avatars` (1 MB, JPEG/PNG/WebP) con políticas `avatars_read/insert/update/delete`, creadas solo si existe `storage.objects`. **Aplicada a producción el 03/11/2026** |
| `20261104100000_invitation_preapproval` | `directory_access_requests`: estado `cancelled`, `invited_at`, `expires_at` (30 días), `approved_via` (`admin`/`invitation`), `approved_at`; `private.link_member_person_core`, `private.approve_member_core` y `private.approve_directory_request` (las reglas de aprobación, sin el chequeo de administrador, compartidas por el botón y la vía automática); `claim_my_invitation()` (correo verificado, misma cuenta, vigente, nunca administrador); `cancel_directory_invitation`, `renew_directory_invitation`. Al registrar esta fila figuraba solo local; [STATUS.md](STATUS.md) registra una comprobación posterior del 04/11 que la encontró aplicada. Estado remoto actual no revalidado. |

## Estado de aplicación

Un título que diga «no aplicada» o «solo local» describe la fecha en que se escribió. Las migraciones `20261103090000` a `20261103092100` se aplicaron a Producción con el ledger alineado a las versiones del repo. Para saber qué hay hoy en Production, comparar `ls supabase/migrations` con `supabase migration list --linked` (o el ledger del proyecto) y anotar el resultado en `STATUS.md`.


## Invitaciones sin fricción (05/11/2026, aplicadas)

Las migraciones `20261105030000`–`20261105070000` incorporan solicitudes de equipo e identidad sugerida. La selección de equipos crea solicitudes, no permisos; `resolve_team_request` comprueba Admin o Responsable del equipo y resuelve la solicitud pendiente. `list_team_join_requests` devuelve solo id y nombres de solicitudes pendientes autorizadas; la política de lectura directa de `team_join_requests` limita las filas al solicitante o Admin. `my_person_suggestion` exige correo verificado y `accept_my_person_suggestion` recalcula el vínculo sin aceptar un identificador de persona del cliente. La revisión independiente de seguridad aprobó la política acotada; ver pruebas y límites en [STATUS.md](STATUS.md). Migraciones probadas en PGlite y aplicadas al Supabase real.

## V2 etapa 3 — Invitaciones (migraciones `20261114090000` a `20261114120000`)

`private.user_may_invite(org, user, special, areas, person)` es la regla de quién invita a qué; `public.invite_person_access` crea o reutiliza la invitación (una fila por persona en `directory_access_requests`); la lectura de la tabla se amplía a lo que cada uno puede gestionar y la escritura sigue siendo de Administración (los demás usan funciones `security definer`). `claim_my_invitation` ahora deja entrar directo a Administración, vuelve a comprobar a quien invitó y suma el acceso a cuentas existentes (`private.apply_access_additive`). `public.member_invite_links` (solo hash del token, 30 días) con `create_member_link`, `peek_member_link` (exige sesión), `redeem_member_link` y `cancel_member_link`. `public.auth_user_id_by_email` solo para el rol de servicio. Pruebas: `tests/integration/v2-invitaciones.test.ts`. **Enlace para una persona** (`20270218130100`): `member_invite_links.person_id`; `person_link_targets`, `create_person_link` y `redeem_person_link`, con `private.may_link_person` (Admin, o el Responsable si la persona está solo en su equipo) al crear y al canjear. `redeem_member_link` rechaza esas filas sin gastarlas. Pruebas: `tests/integration/person-invite-link.test.ts`. `20270218130200` repite esa comprobación con la ficha ya bloqueada y devuelve `account_deleted` a una cuenta eliminada, sin escribir nada; la carrera entre dos conexiones la cubre `tests/concurrency/real-postgres.test.ts`.

Migración `20261211090000_meeting_observation_planners_send` (aplicada): redefine `public.send_meeting_observation` desde su texto vigente (con la compuerta `private.rehearsal_ok` de `20261204110000`) sin el guard «Use the editor»; Programa y Admin pueden enviar observaciones. Mismos `security definer`, `search_path` vacío y permisos. Sin lecturas nuevas. Pruebas: `tests/integration/meeting-observations.test.ts`.

Migración `20261216090000_meeting_summary_team_scope` (plan 3.5 🔒, aplicada): `public.meeting_summary` (y su lectura interna `meeting_summary_core`, sin ejecución para clientes) acepta además al **Responsable de un equipo** (`area_roles.level='responsible'`, equipo activo, `private.is_responsible_of`) que no tiene `plan` ni `administer`. Recibe solo los puestos, tareas y asuntos de «Necesitan atención» de los equipos que él responde y que tienen filas en la reunión (`private.meeting_has_team`), más `scope:'team'` y `teamIds`; la reunión debe estar publicada y pasar `private.rehearsal_ok`. No recibe `recipients`, `assignedWithoutAccount`, `onPublicAgenda` ni `closedBy`. Quien ya leía el resumen completo (`plan`/`administer`) recibe el mismo JSON de antes, sin claves nuevas. Integrante, Colabora, Pastor, anónimo y otras organizaciones: `Forbidden` (el mismo error para una reunión inexistente, ajena o sin filas del equipo). El equipo sale de la sesión, nunca del cliente (`private.summary_team_ids(reunión)`, sin ejecución para clientes). Misma declaración `security definer` con `search_path` vacío; `meeting_summary` solo para `authenticated`. Sin tablas ni datos nuevos. Pruebas: `tests/integration/meeting-summary-team.test.ts` (compara contra una base sin esta migración) y `meeting-summary.test.ts`.

Migración `20261216120000_meeting_teams` (plan 4.1 🔒, tramo de almacenamiento, aplicada): la reunión no guardaba qué equipos participan (lo más cercano eran `meeting_required_positions`, `meeting_blocks.team_id` y, solo en ensayos, `rehearsal_invitations`). Agrega, sin tocar nada existente (ni `create_editor_meeting` ni los puestos):
- `public.meeting_teams(org_id, meeting_id, team_id)`, clave primaria `(meeting_id, team_id)`, claves foráneas compuestas a `meetings(org_id, id)` (borra con la reunión) y `teams(org_id, id)`. RLS activa; `authenticated` solo tiene `select` y ninguna política ni permiso de escritura. Lectura: la fila se ve si se ve la reunión (la subconsulta pasa por la política de `public.meetings`: borradores privados, ensayos y reuniones en paralelo) más la política restrictiva `rehearsal_audience` común a las tablas con `meeting_id`. `anon` no tiene acceso.
- `public.set_meeting_teams(p_meeting uuid, p_version integer, p_teams uuid[]) returns integer` (`security definer`, `search_path` vacío, solo `authenticated`). Misma guarda que `create_editor_meeting` (`private.editor_allowed`, es decir `can_edit_meetings`) más que quien llama vea la reunión (`private.can_read_meeting`); reunión inexistente, de otra iglesia o que no se ve: el mismo `Forbidden`. Versión como `save_editor_snapshot`: debe coincidir con `meetings.version` o `Version conflict` (nula también). `Meeting closed` si está finalizada o cancelada. `Invalid team` si algún equipo es nulo, inexistente, de otra iglesia o archivado, o si la lista es nula o pasa de 200; no cambia nada. Reemplaza el conjunto completo en una sola transacción (los repetidos cuentan una vez; `{}` lo vacía). Si el conjunto cambia sube `meetings.version` en 1 (como `configure_meeting_position`); si es igual no cambia nada. Devuelve la versión vigente.
- Relleno idempotente al migrar: una fila por cada `(reunión, equipo)` que ya tiene puestos; no usa bloques ni invitaciones de ensayo ni crea filas para reuniones sin puestos. Una sola lectura de los puestos sobre una tabla nueva y vacía, sin bloqueos sobre tablas existentes.
- Límite conocido: `configure_meeting_position`/`adjust_meeting_position` y `create_editor_meeting` no mantienen `meeting_teams`; hasta que la acción de crear la llame, un equipo con puestos puede no figurar. La reunión publicada y su borrador comparten este conjunto (no se versiona por revisión).
- Reversa: `drop function public.set_meeting_teams(uuid, integer, uuid[]); drop table public.meeting_teams;` (nada más depende de ellos). Pruebas: `tests/integration/meeting-teams.test.ts`.

## Preguntar a quienes ya se eligió (migraciones `20270208100000` a `20270208100300`, aplicadas)

En orden: tipo de aviso `availability_asked` (solo el valor del enum); `private.assignment_asks` (una fila por asignación preguntada, sin acceso de cliente) con las funciones `meeting_ask_states`, `ask_meeting_people`, `list_my_asks` y `answer_my_ask` (solo `authenticated`); la lista de disponibilidad deja de incluir fechas ya asignadas; y al cancelar una reunión con programas paralelos sale un solo correo por persona.

- Pregunta el Responsable del equipo, o quien tiene `plan` en actividades y equipos sin Responsable. Bloquea la reunión: un doble toque no repite. Un aviso y un correo por persona y tanda, solo con la fecha (y lo nuevo desde la segunda).
- La respuesta vive en `assignments.status`. `answer_my_ask` solo la propia persona, sobre lo preguntado y no visible todavía en el plan publicado.
- «No puedo» avisa solo a quien preguntó mientras pueda recibirlo; si no, a los destinatarios habituales.
- Cambio de fecha, reemplazo o quitar a la persona borran la pregunta.
- Pruebas: `tests/integration/assignment-asks.test.ts`.

## Arreglos antes de los testers (migraciones `20270218130400` a `20270218130700`, 26/12/2026, aplicadas)

No cambian filas guardadas y pueden ir antes que el código.

- `20270218130400`: `public.member_link_state(token)`, estado de un enlace para quien no inició sesión.
- `20270218130500`: `private.declined_in_meeting(reunión, equipo, persona, día)`. Un «No puedo» vale hasta que la persona vuelva a decir «Puedo» para ese día: no se la confirma sola al reasignarla ni al mover la fecha (`confirm_if_available`, `reset_confirmations_on_date_change`), y se le puede volver a preguntar (`ask_states`). Vale para esa reunión, no para otra del mismo día.
- `20270218130600`: `public.unreachable_people(org)`, personas activas sin cuenta (`none`) o con la cuenta suspendida o eliminada (`blocked`). La lee quien puede editar reuniones; quien solo asigna, las de sus equipos.
- `20270218130700`: al cancelar una reunión, un solo aviso por persona. El correo sigue nombrando todos sus puestos.
- Pruebas: `anonymous-link-state`, `declined-not-autoconfirmed`, `unreachable-people` y `cancel-one-notice`, en `tests/integration/`.

## Fechas propias en «Mi servicio» (migración `20270218130900`, 26/12/2026, aplicada)

- `my_service_dates(p_org)` devuelve las asignaciones vigentes de quien llama en reuniones publicadas o terminadas que puede abrir, una fila por asignación con su respuesta. La persona sale de la sesión; una cuenta de otra iglesia o sin aprobar recibe `Forbidden`.
- Usa la regla de `notice_visible_assignments`: por puesto, o por una actividad que sigue en la versión publicada. La pantalla no podía deducirlo porque `block_assignment_links` pide permiso de asignar. No se amplió esa política: la agenda la usa para decir quién está a cargo y mostraría una lista incompleta.
- Pruebas: `tests/integration/my-service-dates.test.ts`.

## Reuniones terminadas en el calendario (migración `20270218130800`, 26/12/2026, aplicada)

- `calendar_overview` devuelve también las terminadas, con `finished`; «upcoming» no las incluye. Las condiciones de quién ve cada reunión no cambian y las canceladas siguen fuera.
- Se parchea sobre la definición vigente, porque `20270218120300` le agregó códigos de error que una copia del archivo anterior perdería.
- En lo que ya pasó, `served` trae el rol y el equipo que quien llama tenía confirmados, o nada. Usa la regla de `notice_visible_assignments` (asignación vigente y dentro del programa publicado); un integrante no puede deducirlo por RLS porque no lee `block_assignment_links`.
- Solo entran las terminadas del rango pedido, para que el historial no pese en cada visita.
- Pruebas: `tests/integration/calendar-finished-meetings.test.ts`.

## Antes de los testers, tanda 2 (migraciones `20270218131000` a `20270218131300`, 26/12/2026, aplicadas)

- `20270218131000` y `20270218131100`: aviso `review_published`. `private.clear_meeting_review` lo crea para quien mandó el borrador cuando otra persona lo publica; no sale por correo y vence como `review_returned`. Si `apply_live_changes` publica un borrador y queda otro posterior en revisión, esa revisión sigue y no hay aviso.
- `20270218131200`: `private.cancel_left_swaps()` pasa a `cancelled` los pedidos de cambio que ya no se pueden aprobar porque alguien salió del equipo. Corre al final de la transacción cuando cambia `team_memberships`, se retira un equipo de un ensayo o un puesto pasa a «No puedo», y una vez al aplicarla. **Es la única que cambia filas guardadas.**
- `20270218131300`: eliminar una canción se lleva su historial de letra, la revisión de Multimedia, la copia de letra y las voces guardadas. `repertoire_items` y `block_songs` siguen impidiendo eliminar una canción en uso, y `private.keep_shared_song` hace lo mismo con la que solo está en un setlist ya compartido (`repertoire_shared.items`, JSON sin clave), que es lo que muestra una reunión terminada.
- Pruebas: `mail-review`, `live-pending-changes`, `swap-leaves-team`, `swap-requests` y `song-delete-history`, en `tests/integration/`.

## Volver en vivo, quitar del puesto y plantillas (migraciones `20270218131400` a `20270218131600`, 26/12/2026, aplicadas)

- `20270218131400`: `transition_live` acepta `previous`, que deshace el último avance; `get_live_snapshot` suma `previousStep` (actividad o parte anterior, o nulo). Pide tener el control.
- `20270218131500`: `release_meeting_position(p_position, p_version, p_expected, p_status, p_responded_at)` deja vacío un puesto, con el mismo permiso que `staff_meeting_position`. **Una asignación quitada apunta a sí misma en `replaced_by_id`**: «vigente» sigue siendo `replaced_by_id is null`, y quien busque al reemplazo tiene que excluir la propia fila. Cancela los pedidos de cambio de esa asignación y los reemplazos en vivo de ese puesto, y borra la marca «Equipo listo». `get_meeting_staffing` suma `released` en el historial. Un «Puedo» posterior no devuelve a esa persona a ese equipo en esa reunión (`private.load_position`): la asigna alguien. Otro equipo sí puede cargarla. `action_history` la registra como quitada, no como una respuesta.
- `20270218131600`: escribir en `meeting_templates` y `template_area_tasks` pide `private.manages_general_bases` (Admin o el Coordinador); leerlas no cambia.
- Pruebas: `live-previous`, `release-position` y `template-owners`, en `tests/integration/`.

## Velocidad (migraciones `20270218131700` a `20270218132000`, aplicadas al Supabase real el 26/12/2026)

Dan las mismas respuestas con menos trabajo. No cambian tablas, políticas ni datos, y el código funciona igual con o sin ellas, así que no importa el orden respecto de la publicación.

- `20270218131700`: `private.is_member` y `private.can` pasan de `sql` a `plpgsql`, con la misma expresión, dueño y permisos. Una función `sql` con `SECURITY DEFINER` se vuelve a planificar en cada fila; una `plpgsql` guarda el plan en la conexión. `search_song_library` y `library_song_artists` pasan de invoker a **definer** y preguntan una sola vez `can_read_song_library`. **Ya no pasan por la política de `songs`: quien la restrinja tiene que restringir también `can_read_song_library`.**
- `20270218131800`: `private.validate_meeting`, `private.validate_revision` y `private.write_editor_revision` aceptan `America/Argentina/Buenos_Aires` sin leer `pg_timezone_names`, que abre todos los archivos de zonas del servidor. Cualquier otra zona, o ninguna, se busca igual que antes y da el mismo error.
- `20270218131900`: `get_program_people` pregunta los permisos una vez por versión del programa y no una vez por persona asignada. Mismos nombres para cada quien, incluido el predicador oculto.
- `20270218132000`: `private.confirmation_current` busca primero la asignación con su reunión y después pregunta los permisos. Antes el permiso estaba en la condición y se revisaba en cada reunión de la tabla. Misma respuesta para cada quien; la usan `get_meeting_confirmations`, `confirmation_meetings`, `get_live_snapshot`, `respond_assignments` y `serves_in_live`.
- **Descartado:** pasar a `plpgsql` todas las funciones de permisos. Unas lecturas mejoran hasta 2 veces, pero `get_meeting_confirmations` pasa de 7 a 33 ms.
- **Al consultar lo asignado en un período, partir de `meetings`**, no de `assignments`: desde `assignments`, la política se revisa en todas las asignaciones de la historia antes de mirar la fecha.
- Pruebas: `permisos-plan-guardado`, `zona-sin-leer-la-lista` y `program-people-and-songs`, en `tests/integration/`.

## Mantener activa la app (migración `20270218132100`, 27/12/2026; se aplica al Supabase real al fusionar)

- `private.keep_app_awake()` pide el ingreso cada cinco minutos (trabajo `crono-unidos-keep-awake` de pg_cron), para que el servidor no se duerma. No cambia datos de la app; pg_net guarda cada respuesta unas horas y la borra solo.
- La dirección sale de `crono_unidos_feedback_worker_url` (Vault), la misma del correo, y acepta las mismas formas. No manda la clave ni el bypass. Sin esa dirección, como en local, no visita nada. **Si se cambia o se borra esa dirección, también cambia o se corta esta visita.**
- Solo la corre el dueño de la base: `anon`, `authenticated` y `service_role` no pueden.
- Para apagarla: `select cron.unschedule('crono-unidos-keep-awake');`.
- Pruebas: `tests/integration/keep-app-awake.test.ts`.

## La fecha de hoy y los avisos al dejar de participar (migraciones `20270218141400` y `20270218141500`, 30/12/2026, aplicadas al Supabase real)

- **`current_date` es UTC:** en la base el día cambia a las 21 de Buenos Aires. Toda función que lo use lleva `set timezone = 'America/Argentina/Buenos_Aires'`. **`create or replace function` borra ese ajuste:** quien reemplace una de esas funciones tiene que volver a escribirlo. Lo vigila `tests/integration/dia-de-buenos-aires.test.ts`, que corre con el reloj puesto a la noche.
- `private.request_notices_on_leave()` borra los avisos de pedidos de quien ya no puede abrir la reunión privada de un equipo. La llaman disparadores diferidos en `assignments`, `block_participants`, `meeting_groups`, `team_memberships` y `profiles`. Al guardar un programa las participaciones se borran y se vuelven a escribir: solo cuenta el acceso que queda al final. Una cuenta suspendida los conserva hasta volver.
- Ninguna de las dos toca, al aplicarse, datos guardados.

## Correos con problema (migración `20270218142000`, 30/12/2026)

- `public.mail_problems(p_org)`: los correos `failed` y `review` de las tres colas, hasta 50, del más nuevo al más viejo. Mira los mismos que cuenta `public.mail_provider_status` y tiene la misma puerta: solo Admin. Devuelve tipo, estado, motivo, nombre de la persona y fecha; nunca la dirección, el título de una reunión ni el contenido.
- Solo lee. Pruebas: `tests/integration/mail-provider-block.test.ts`.

## Siete ajustes de roles (migración `20270218141700`, 30/12/2026, aplicada al Supabase real)

- `public.led_drafts(p_org)` y `public.led_draft(p_meeting)`: los borradores generales que nunca se publicaron, para un Responsable de equipo. La segunda arma el programa sin notas, campos, canciones ni recursos, y sin el nombre de un predicador oculto. La tabla `meetings` sigue sin mostrarle esas filas.
- `public.get_repertoire`: Coordinación conserva `scope = 'shared'` y suma `preparation`; Transmisión recibe `scope = 'multimedia'`. Así la versión anterior de la app sigue funcionando.
- `public.set_message_preacher` rechaza a quien no puede ver al predicador oculto que ya tiene el mensaje, y bloquea la fila mientras decide.
- No toca datos guardados. Pruebas: `tests/integration/roles-siete-puntos.test.ts`.

## Solo Admin desactiva o borra un equipo con Responsable (migración `20270218141600`, 30/12/2026, aplicada al Supabase real)

- El disparador `teams_guard_led` (`private.guard_led_team()`) rechaza con `42501` «Led team is locked» que alguien que no sea Admin desactive o borre un equipo con Responsable, con una propuesta para serlo en espera o con una invitación como Responsable sin vencer. Tampoco puede el propio Responsable.
- Sin nada de eso, todo sigue como antes. Cambiar el nombre y volver a activar no se tocan. Los equipos base siguen bloqueados para todos (`private.guard_base_team`).
- No toca datos guardados. Pruebas: `tests/integration/only-admin-names-responsables.test.ts`.

## Despertar a Supabase y limpiar el historial de tareas (migración `20270218141000`, aplicada al Supabase real el 30/12/2026)

- `private.keep_supabase_awake()` pide `/auth/v1/health` una vez por minuto (trabajo `crono-unidos-keep-supabase-awake`). Lo que se duerme es la puerta de entrada: en 24 horas de registros, comprobar la sesión tardó unos 750 ms tras dos minutos o más sin pedidos (5 casos), unos 320 con pausas de 15 a 60 s (6 casos) y 32 en uso seguido. No lee datos.
- Medida en la base real y límites: [PERFORMANCE](PERFORMANCE.md).
- **No hace nada sin dos valores en Vault (cargados el 30/12/2026):** `crono_unidos_supabase_url` (`https://<proyecto>.supabase.co`, sin barra final) y `crono_unidos_supabase_publishable_key` (la pública, `sb_publishable_…`). Rechaza cualquier otra dirección y cualquier clave que no sea la pública.
- `private.purge_cron_history()` borra cada día a las 03:45 (Buenos Aires) las ejecuciones de pg_cron de más de siete días (trabajo `crono-unidos-cron-history`). pg_cron no lo hace solo: el 30/12/2026 ocupaban 39 de los 68 MB de la base. La migración además achica la tabla una vez; lo anterior a siete días no se recupera. Una ejecución sin ninguna fecha no se borra (en la base real había cero).
- Costo en el plan gratis: los pedidos no tienen límite; unos 43.000 por mes.
- Solo las corre el dueño de la base. Para apagarlas: `select cron.unschedule('crono-unidos-keep-supabase-awake');` y `select cron.unschedule('crono-unidos-cron-history');`.
- Pruebas: `tests/integration/keep-supabase-awake.test.ts`. PGlite no trae pg_cron: los trabajos se probaron en una base descartable con pg_cron 1.6.4, sin internet.

## Lectura para una pantalla externa (migración `20270218132400`, 28/12/2026, aplicada)

La usa `GET /api/pantalla/reunion`, que consulta ProDeck. Sigue el modelo del calendario suscripto.

- `private.external_screen_keys`: una fila por iglesia con el hash de la clave; el texto de la clave no se guarda. RLS activo y sin permisos para `anon`, `authenticated` ni `service_role`.
- `regenerate_screen_key(p_org)`, `revoke_screen_key(p_org)` y `screen_key_status(p_org)`: solo Admin de esa iglesia; cualquier otra cuenta recibe `42501`.
- `external_screen(p_token)`: de solo lectura (`stable`) y ejecutable solo por `service_role`. Clave desconocida o anulada: `null`, y la ruta contesta 401 igual que sin clave.
- **Qué reunión devuelve, en orden:** la que está en vivo; la próxima de hoy que todavía no debería haber terminado; la terminada hoy; la próxima publicada. Las fechas usan la zona horaria de la iglesia. Quedan afuera las reuniones de equipo y las paralelas, y un vivo sin cerrar deja de contar a las 24 horas. «Terminada hoy» vale también para la de ayer que se cierra pasada la medianoche.
- **Estados:** `running`, `interrupted` y `finished` son los mismos de `meeting_live_state`. Una interrupción pedida y sin confirmar sigue siendo `running`. Al reanudar, `blockStartedAt` se corre para no contar la pausa. Sin empezar, `live` es `null`.
- **Bloques:** los de la revisión publicada o, en vivo, la que se está usando; sin los encabezados. Un tiempo libre se llama «Libre». `activeBlockId` es `null` si la actividad activa pasó a ser un encabezado. Las canciones salen solo de `repertoire_shared`.
- **Dos listas cerradas de campos:** la función arma campo por campo y `src/lib/external-screen/model.ts` descarta cualquier otro. Para agregar un campo hay que tocar las dos.
- El nombre de una actividad es texto libre: si alguien escribe ahí un nombre propio, sale.
- Pruebas: `tests/integration/external-screen.test.ts`, `tests/external-screen-route.test.ts` y `tests/prodeck-key-actions.test.ts`.

## Notas y mensajes que lee el Responsable (`20270218132500`, 29/12/2026)

- El Responsable de un equipo lee siempre las notas ligadas a una reunión y los mensajes en vivo dirigidos a su equipo. Los integrantes, solo con una asignación vigente.
- `team_notes.leads_read` separa lo nuevo de lo anterior: vale `false` en las notas que ya existían, que no se abren.
- `team_note_reach`: antes de enviar, dice en qué equipos no la leería nadie por estar asignado.
- Pruebas: `tests/integration/responsable-lee-notas-y-mensajes.test.ts`.

## Pedido de un puesto (`20270218132600` y `20270218132700`, 29/12/2026)

- El pedido apunta a su puesto (`meeting_requests.position_id`) y `private.request_outcome` calcula el estado cada vez: `pending`, `answered`, `covered`, `past` o `cancelled`. No hay nada que mantener sincronizado.
- Lo leen el Responsable del equipo, el reemplazo (Coordinación) y quien lo envió. Quien deja de ser destinatario pierde el aviso.
- `list_requests` agrega `outcome` y `aboutPost`. Los pedidos anteriores siguen siendo pedidos comunes.
- Pruebas: `tests/integration/pedido-de-puesto.test.ts`.

## Datos privados de la ficha (`20270218133500`, 29/12/2026)

No cambia datos guardados. Reemplaza la escritura de `20261103091500`.

- `person_private_sheet(...)`: una sola lectura de cumpleaños, nota e invitación. `null` significa «no te corresponde», así un error no se confunde con «no hay nada». Audiencia: Admin, Coordinador de reunión y Responsable de un equipo activo de la persona.
- **Nota:** `note_read` y la escritura excluyen a la persona de la que habla. Depende de que su cuenta esté vinculada a su ficha.
- **Cumpleaños:** si la cuenta tiene fecha, vale esa y la base rechaza escribir la de la ficha. El año de la cuenta sale solo para Admin y su dueño; los demás reciben `null`.
- **Invitación:** estado y fechas. No salen correo, enlace, token, rol ofrecido ni quién invitó.
- **Guardado:** las funciones `_guarded` rechazan si el valor ya no es el que se abrió. `set_person_note` y `set_person_birthday` quedan revocadas a `authenticated`.
- Pruebas: `tests/integration/ficha-datos-privados.test.ts`.

## Consultas de disponibilidad vigentes (`20270218134000` a `20270218134200`, 29/12/2026)

- `private.ask_stands` decide si una pregunta sigue en pie. Solo afecta la lectura: la fila y los «Puedo» dados quedan.
- `team_day_posts` y `team_asked_days`: quién ya tiene puesto y qué pasó con cada día. Solo para quien puede preguntarle a ese equipo; no devuelven título, actividad ni id de la reunión.
- `availability_answered`: un aviso por envío (`availability_requests.batch`), que se actualiza y se borra si quien preguntó pierde el permiso. Sin correo.
- **Aplicar las tres juntas:** `134200` corrige rendimiento y vínculos de `134100`.
- Pruebas: `availability-standing` y `availability-standing-review`, en `tests/integration/`.

## Un aviso por baja (`20270218135000` a `20270218135200`, 29/12/2026)

- `private.notify_team_left` escribe un aviso `team_left_posts` por persona, con ids y cantidad. `list_left_posts()` entrega los puestos que esa persona puede leer en ese momento.
- Modifica la definición vigente de cinco funciones y se detiene si no encuentra el texto esperado.
- **Volver atrás:** las líneas `-- reverse>` de `135100` y después la de `135200`.
- Pruebas: `tests/integration/team-left-posts.test.ts`.

## Una sola lista de canciones (`20270218135700` a `20270218135850`, 29/12/2026)

- **Lectura unida:** `private.setlist_items` suma al Setlist las canciones que estaban solo en el programa. No se copia ni se reescribe nada. La primera vez que alguien guarda, comparte o elige voces, la lista unida queda guardada y la reunión entra en `private.setlist_adopted`; desde ahí cuenta solo el Setlist. Las filas de `block_songs` no se tocan.
- **Borradores:** las canciones del programa sin publicar solo las lee quien carga. `get_worship_view` ya no las devuelve a cualquier integrante de la iglesia que tuviera el identificador.
- **Quién carga:** Música, Admin y el Coordinador mientras Música no tenga Responsable con cuenta (`private.can_load_setlist`).
- **`repertoire_items.part_client_key`** guarda en qué parte se toca. Un cliente que no la manda no la borra.
- **Grupos y especiales:** `material_notes.lyrics` puede quedar vacía. Cargan siempre el Responsable de Música, el Coordinador y Admin; también quien canta, si tiene cuenta y la reunión está publicada (`private.sings_in`).
- **`setlist_songs`** es la lectura para contar o listar usos de una canción; solo devuelve reuniones que la persona puede leer.
- **Dos personas a la vez:** guardar sobre una versión vieja se rechaza; nunca se pierde una canción en silencio.
- **Volver atrás:** encabezado de cada migración. Antes hay que completar las letras vacías.
- Pruebas: `tests/integration/`, `one-song-list`, `one-song-list-limits` y `group-songs`.

## Agregar persona con confirmación (`20270218135900`, 29/12/2026)

- `private.adds_to_team_directly` es la única regla de quién agrega sin confirmación: Admin, el Responsable en su equipo y el Coordinador en Coordinación o en un equipo sin Responsable que gestiona Coordinación.
- `ask_team_person` pide a una persona nueva o del directorio, con correo opcional. Confirma el Responsable; sin Responsable con cuenta, Admin. Si el equipo se queda sin Responsable, el pedido pasa a Admin en vez de anularse.
- La invitación sale al aceptar, a nombre de quien aceptó. Quien ya tiene cuenta recibe una oferta.
- Las invitaciones, los enlaces y los QR ya creados siguen valiendo: la regla nueva solo se aplica al crear.
- `list_addable_teams` y `team_add_people` dicen a la hoja qué puede hacer esta cuenta en cada equipo.
- `request_team_person` quedó como envoltura de `ask_team_person` y corre con los permisos de quien la llama (`20270218140000`).
- Pruebas: `tests/integration/`, `agregar-persona` y `team-person-requests`.

## Solo Admin nombra Responsables (`20270218140100`, 29/12/2026)

- `private.can_name_team_responsible` es la única regla: `administer` de la organización y un equipo que no sea Programa. La usan `set_team_responsible` y `withdraw_team_responsible_proposal`, y la pantalla para mostrar u ocultar «Nombrar Responsable».
- `respond_team_responsible` cancela la propuesta si quien la hizo ya no es Admin.
- `remove_team_member` rechaza con `CU523` sacar del equipo a un Responsable si quien lo pide no es Admin.
- `private.user_may_invite`: quien no es Admin invita solo Integrantes; el Coordinador, además, a un Pastor.
- `invite_person_access` rechaza con `CU512` volver a invitar a quien todavía no respondió la oferta de Admin para ser Responsable, si quien invita no es Admin: tomaba esa invitación y al cancelarla retiraba la oferta.
- Pruebas: `tests/integration/only-admin-names-responsables.test.ts` y `v2-invitaciones.test.ts`.

## Un pedido necesita quien lo reciba (`pedido_necesita_quien_responda`, 29/12/2026)

- `create_request` a un equipo e `invite_team_to_rehearsal` rechazan con `CU540` («Team has nobody to answer») cuando nadie podría recibirlo. No se guarda nada. El pedido necesita al menos una cuenta aprobada con acceso al equipo; la invitación, un Responsable con cuenta aprobada. Los permisos se comprueban antes.
- `private.team_accounts(org, equipo)` cuenta esas cuentas; ningún rol de la app la ejecuta. `team_reach(org)` devuelve por equipo activo solo sí o no (`has_account`, `answers_requests`, `answers_invitations`), a quien puede mandar pedidos; el resto recibe `42501`.

## Un pedido sobre la reunión privada de un equipo (`pedido_de_reunion_privada`, 29/12/2026)

- En una reunión con `owner_team_id`, `create_request` cuenta y avisa solo a las cuentas que pueden abrirla (`private.rehearsal_ok_as`, la misma regla de `list_requests` y `answer_request`). Si no queda ninguna, rechaza con `CU540` y no guarda nada; vale también para un Pastor. Quien manda no cuenta como destinatario; el equipo de una sola persona sigue como estaba. Antes lo guardaba y el aviso mostraba título, fecha y texto a quien no podía abrirlo.
- Un equipo invitado recibe pedidos recién cuando acepta, y los recibe su Responsable. Las reuniones de la iglesia no cambian.
- `request_reach(org, reuniones)` devuelve los pares de reunión privada y equipo (o Pastor) que serían rechazados por eso, sin nombres ni cantidades, a quien puede mandar pedidos y solo de reuniones que puede abrir; el resto recibe `42501`. `private.request_team_accounts(org, equipo)` es la lista de quienes reciben los pedidos de un equipo; ningún rol de la app la ejecuta.
- Quien abre una reunión privada puede deducir de `request_reach` qué equipos también la abren; el rechazo de `create_request` dice lo mismo.
- `request_reach` revisa cada cuenta en cada reunión: en local, 17 ms con un ensayo y 750 ms con 60 ensayos y 46 cuentas. Por eso «Nuevo pedido» no la espera: las marcas llegan después y, si fallan, la base rechaza igual.
- Pruebas: `tests/integration/request-private-meeting.test.ts` y `tests/team-reach-screens.test.ts`.

## Avisos de pedidos para quien perdió el acceso (`avisos_de_pedido_sin_acceso`, 29/12/2026)

- Al retirar un equipo invitado, o cuando ese equipo dice que no va en la fecha nueva, quien ya no puede abrir la reunión pierde sus avisos `request_received` de esa reunión: `private.take_team_off_rehearsal` llama a `private.prune_request_notices` por cada una de esas personas. Esa función revisa todos los avisos de pedidos de la persona, así que también borra los de otras reuniones que ya no pueda leer. Una cuenta suspendida los conserva hasta que vuelve, como en los demás casos.
- En una reunión privada, `answer_request` avisa `request_answered` solo si quien mandó el pedido todavía puede abrirla (`private.rehearsal_ok_as`). La respuesta se guarda igual. Las reuniones de la iglesia y los programas paralelos no cambian.
- La migración no borra avisos ya guardados.
- Desde `avisos_de_respuesta_sin_acceso` (30/12/2026), quien pierde el acceso pierde también los `request_answered` que ya tenía de esa reunión: `private.prune_request_notices` mira los dos tipos, en todos los casos que ya la llamaban. El pedido y su respuesta se conservan. **Esa migración borra datos una vez, al aplicarse:** los `request_answered` guardados de reuniones privadas que su dueño ya no puede abrir. No toca los `request_received` viejos, los de reuniones de la iglesia, los de programas paralelos ni los de cuentas suspendidas, que se revisan cuando vuelven. Límite: perder el acceso por un cambio de puesto, de participación o de la lista del equipo todavía no dispara la limpieza ([PENDIENTES](PENDIENTES.md)).
- Pruebas: `tests/integration/request-notices-after-withdrawal.test.ts`.

## Quién puede reemplazar, en el correo de «No puedo» (migración `20270218141900`, 30/12/2026, aplicada al Supabase real el 31/12/2026)

- `private.replacement_choices(p_assignment, p_day)`: quién está libre ese día en el equipo del puesto. Se cierra a `anon` y `authenticated`; la llama solo `private.assignment_email_message`, con la identidad de quien recibe el correo y las reglas de asignar (`private.can_assign_in_team`) y de leer respuestas (`private.can_ask_availability`).
- Pruebas: `tests/integration/replacement-choices-mail.test.ts`.

## Canciones quitadas del Setlist (migración `20270218142200`, 31/12/2026)

«Última vez» y el historial de una canción leían también las canciones viejas del programa. Con el Setlist ya compartido, esa lista vieja no se borra pero dejó de valer.

- `song_last_played` deja de contar el programa cuando `private.setlist_settled(reunión)` es verdadero; ahí solo cuenta el Setlist. Mismos permisos y misma zona horaria.
- `settled_setlists(uuid[])` (nueva) devuelve cuáles de esas reuniones ya usan solo el Setlist, y únicamente las que quien pregunta puede leer. `anon` no la puede usar.
- **Límite conocido:** si Música agrega al Setlist una canción que ya estaba en el programa y todavía no volvió a compartir, quien solo lee la biblioteca no ve ese uso en el historial hasta que se comparta.
- No cambia datos y se puede volver a correr. **Deshacer:** `song_last_played` como en `20270218135700`, con la zona horaria de `20270218141400`, y borrar `settled_setlists(uuid[])`.
