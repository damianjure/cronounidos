# Plan: ordenar roles y permisos (auditoría del 10/12/2026)

**Estado al 21/12/2026:** casi cerrado. Etapas 1, 2, 3, 5, 7 y 8 cubiertas y publicadas (#363 a #366, #375, #376 y #413); abiertas la 6 (el predicador oculto se reemplaza con solo `plan`: `set_message_preacher` no cambió desde `20261118140000`), partes de la 4 (ficha `/personas/[id]`, `remove_area_member`, pantalla «Manejar integrantes») y de la 9 (falta `tests/integration/permisos-escritura-directa.test.ts`). Lo abierto está en [PENDIENTES.md](PENDIENTES.md) («Ordenar roles y permisos»).

Auditoría hecha sobre `main` `8edc536`, sin cambiar código. Este documento es el plan para retomarla en otra sesión. Cada etapa es una rama y un PR. Las etapas 1 a 4 corrigen agujeros comprobados; la 5 a 7 alinean el código con decisiones del propietario; la 8 y la 9 ordenan documentos y pruebas.

## Cómo se comprobó

Se aplicaron las 371 migraciones en PGlite (`tests/helpers/access-world.ts`) y se corrió una prueba fuera del repo con `npx vitest run --config <config con root=repo e include=archivo externo>`. Resultados observados (usuarios de `access-world`):

| Consulta | Usuario | Resultado |
|---|---|---|
| `select public.can_write_music(org)` | Integrante de Programa | `false` |
| `update public.songs set title='Hack'` | Integrante de Programa | pasa |
| `insert into public.songs` / `delete from public.songs` | Integrante de Programa | pasan |
| `delete from public.songs` | Integrante de Música | 0 filas |
| `add_team_members` en Música | Integrante de Música con «Asignar puestos» (`has_permission(assign)=true`) | `Forbidden` |
| `add_team_members` en Multimedia | Integrante de Multimedia con «Manejar integrantes» (`has_permission(assign)=false`) | pasa |
| `add_team_members` y `remove_team_member` en Música | Integrante de Programa con «Asignar puestos» | pasan |
| `insert` y `delete` directos en `public.people` | Integrante de Programa con «Asignar puestos» | pasan |
| `delete from permission_grants` de su propio `administer` | Admin | pasa; quedan 0 admins |
| `insert into public.roles` | Integrante de Música con «Editar funciones» | pasa |
| `update` / `delete` de `public.teams` (equipo base) | Responsable e Integrante de Música | `Base team is locked` |

Para la etapa 9, esas consultas pasan a ser pruebas del repo.

**Corrección del 11/12/2026.** Las dos filas de `public.people` y la de las nóminas
de Música con «Asignar puestos» describe el estado medido antes de decidir. La
decisión del propietario, ya en `main` (migraciones `20270105130000` y
`20270106150000`), deja: «Asignar puestos» de un Integrante de Programa **no**
maneja nóminas ni listas de equipo; crear, renombrar y reactivar personas siguen
con «asignar»; desactivar y borrar quedan **solo** para Administración. Editar la
nómina no cambia: la etapa 3 no toca las políticas de `public.people`.

## Reglas para todas las etapas

- Migraciones nuevas y aditivas; nunca editar una versionada.
- Cada migración pasa por el agente `rls-reviewer` antes del commit.
- RED antes del arreglo: primero la prueba que reproduce el agujero, después el cambio.
- Una sola corrida pesada por vez (`npx vitest run tests/integration` tarda varios minutos).
- Nada a producción sin OK explícito del propietario.
- Las etapas con «Decisión» esperan la respuesta del propietario antes de escribir código.

## Etapas

### 1. El último admin y los permisos derivados se protegen en la base

- **Qué:** hoy la regla «no dejar la organización sin admin» y «un permiso derivado no se revoca a mano» solo existen en `src/app/(interno)/administracion/actions.ts:85-125`. La tabla `permission_grants` tiene insert, update y delete abiertos para `authenticated` (`foundation.sql:224`).
- **Cómo:** trigger en `permission_grants` que rechace borrar o cambiar el último `administer` de la organización, y que rechace que un usuario (no la sincronización) inserte o borre filas con `source = 'area_role'`. Revisar si alcanza con revocar insert, update y delete y mover todo a funciones.
- **Pruebas:** admin borra su propio `administer` siendo el único → error; con dos admins → pasa; insertar un grant `source='area_role'` por la API → error.
- **Riesgo:** ítem 2 (seguridad).

### 2. Canciones: un solo dueño

- **Qué:** las políticas de escritura de `songs` siguen en `can(org,'plan')` (`foundation.sql:373-375`); el Integrante de Programa escribe la biblioteca y Música no puede borrar. «Eliminar» se muestra por `can_edit_meetings` (`songs-library.tsx:84-90, 572-598`) y borra directo (`contenidos/actions.ts:416-424`). BPM, Spotify y YouTube tienen dos formularios con reglas distintas (`SongMediaForm` con `canWrite`, `CatalogForm` con `canEdit`).
- **Decisión:** ¿quién crea, edita y borra canciones? Propuesta: escribe quien carga canciones (`is_library_writer`, igual que título y artista desde el 10/12) y borra solo Responsable de Música y Admin.
- **Cómo:** nuevas políticas de `songs` con el predicado decidido; una sola regla en la pantalla; un solo formulario de datos.
- **Pruebas:** la tabla de la sección «Cómo se comprobó» invertida para Programa; Música según la decisión.
- **Riesgo:** ítem 2.

### 3. «Asignar puestos» de Programa deja de ser una llave maestra

- **Qué:** las facultades del Integrante de Programa se vuelven permisos globales (`20261112130000:86-89`). Con «Asignar puestos» maneja la nómina de todos los equipos y borra personas del directorio. `facultiesFor(true)` también ofrece «Confirmar» y «Editar funciones», que se vuelven `edit_roles` global sobre `roles` y `teams`; `ROLES-V2.md` solo nombra asignar y vivo.
- **Decisión:** ¿qué puede hacer un Integrante de Programa con cada facultad fuera de Programa? Propuesta: «Asignar puestos» asigna en todas las reuniones, pero no toca nóminas ni el directorio; la nómina queda para «Manejar integrantes» o el Responsable del equipo.
- **Cómo:** `can_edit_team_list` deja de aceptar un `assign` global que venga de una facultad; las políticas de `people` piden algo más que `assign`; revisar `edit_roles` global.
- **Riesgo:** ítem 2.

### 4. La pantalla de la nómina usa la misma regla que la base

- **Qué:** `/personas` valida y muestra los botones con `has_permission('assign', team)` (`personas/actions.ts:52-64, 194, 220, 271`; `personas/[id]/actions.ts:55-63, 147, 171`; `team-permissions.ts:13`), y la base usa `can_edit_team_list`. Con «Asignar puestos» se ve el botón y la base responde `Forbidden`; con «Manejar integrantes» la base deja y no hay botón. `/mi-area/equipo` solo muestra «Sumar» y «Quitar del equipo» al Responsable (`canManageMembers`).
- **Cómo:** exponer una función `public` que responda `can_edit_team_list` para el usuario actual y usarla en las acciones y en los dos lugares de la pantalla. Antes de tocar las pantallas: `DESIGN.md › Revisión de flujo` y mostrar el wireframe (paso 4 del flujo de «Manejar integrantes»).
- **Pruebas:** las pruebas de acciones dejan de simular `has_permission` (`remove-team-member-action.test.ts:34`) y prueban los dos casos.
- **Riesgo:** ítem 3 (cambia la regla que usa la pantalla).

### 5. Aprobar como Responsable usa el modelo actual

- **Qué:** la pantalla de aprobación ofrece `leader` como «Responsable de equipo» (`approve-role-fields.tsx:26`) y el validador acepta todavía `planner` y `editor` (`auth-validation.ts:43`). `approve_member_core` aplica paquetes viejos (`20261104100000_invitation_preapproval.sql:99`). Según la auditoría, aprobar como `leader` no crea la fila de `area_roles`. Choca con «un solo modelo de acceso» (DECISIONS 03/11). **Comprobar primero** con una prueba.
- **Cómo:** aprobar como Responsable crea `area_roles` (y respeta el tope de 4); sacar `planner` y `editor` del validador y de la función.
- **Riesgo:** ítem 2.

### 6. El predicador oculto no se reemplaza a ciegas

- **Qué:** `set_message_preacher` deja reemplazar o borrar con solo `plan`; quien no ve al predicador oculto lo puede cambiar, y `hidden-preacher.test.ts:165-171` lo da por bueno. Choca con E9 (DECISIONS 11/11). Coordinar con la rama `fix/predicador-sin-multimedia` de la otra sesión.
- **Cómo:** si el predicador actual está oculto, cambiarlo exige `can_see_preacher`. Cambiar el test.
- **Riesgo:** ítem 2.

### 7. Pastor en el calendario

- **Qué:** `20270102100300_calendar_overview_pastor.sql` le muestra al Pastor todas las reuniones publicadas; FB-D-01 (05/11) decía solo las suyas. El cambio vino del arreglo B9 del 09/12, sin decisión registrada.
- **Decisión (propietario, 10/12/2026): el Pastor ve todas las reuniones publicadas.** Se conserva el código y quedó registrada en `DECISIONS.md`. Hecho.

### 8. Documentos sin contradicciones

- Marcar en `DECISIONS.md` cuál reemplaza a cuál en los cuatro choques: quién inicia el vivo (03/11 contra E15), quién invita Responsables (ROLES-V2:46 y DECISIONS:671 contra DECISIONS:662 y 1098; además `user_may_invite` y `set_team_responsible` usan reglas distintas), si el Integrante ve Personas (04/11 contra 05/11), y borradores para el Integrante (28/11 contra 04/12).
- `ROLES-V2.md`: el Pastor no lee el borrador; la sección 5 de vivo; las facultades reales de Programa; que el Integrante de Música y Multimedia escribe sin facultad.
- `src/lib/area-roles.ts:135-144`: los textos del Integrante y del Integrante de Programa dicen menos de lo que da la base.
- Sacar los «aún no está en el código» que ya existen (QR, sacar Producción) y las notas viejas (DECISIONS:412, 940, 1222).

### 9. Pruebas que fijan el modelo real

- Convertir la tabla de «Cómo se comprobó» en `tests/integration/permisos-escritura-directa.test.ts`.
- Una prueba que liste qué tablas puede escribir `authenticated` y falle si aparece una nueva sin revisar.
- Ampliar `v2-access-matrix.test.ts` con los predicados (`is_music_writer`, `can_edit_team_list`, `can_manage_faculties`, `can_see_preacher`, `editor_allowed`) y con un admin real de `special_roles`.

## Deuda que no bloquea

- `is_production`, `user_is_production` y `sync_org_derived_grants` todavía preguntan por `'production'`, un valor que el CHECK ya no admite.
- `area_switches` se sigue leyendo al calcular permisos, pero nadie lo puede cambiar.
- «Cannot remove own admin role» mira solo `special_roles` (`20261112120000:70`).
- La guarda de `role_code` no cubre borrar ni desactivar una función.
- El equipo sigue llamándose «Programa» en la base; el 25/11 (DECISIONS L1167) se acotó el cambio a «Coordinación» solo al rol. Confirmar que sigue así.

## Decisiones pendientes del propietario

1. Quién crea, edita y borra canciones (etapa 2).
2. Qué hace un Integrante de Programa con cada facultad fuera de Programa (etapa 3).
3. ~~Si el Pastor ve todas las reuniones publicadas en el calendario (etapa 7)~~ Resuelta: sí, ve todas.
4. Cuál decisión vale en cada uno de los cuatro choques (etapa 8).

## Estado al 11/12/2026 (sobre `main` `0e5ceeb`)

Comparado con lo fusionado en [#361](https://github.com/damianjure/cronounidos/pull/361) a [#366](https://github.com/damianjure/cronounidos/pull/366), [#369](https://github.com/damianjure/cronounidos/pull/369), [#370](https://github.com/damianjure/cronounidos/pull/370), [#371](https://github.com/damianjure/cronounidos/pull/371), [#375](https://github.com/damianjure/cronounidos/pull/375) y [#376](https://github.com/damianjure/cronounidos/pull/376). «Cubierta» quiere decir que existen la migración o el cambio y su prueba; no se corrieron las pruebas al escribir esta tabla.

| Etapa | Estado | PR y evidencia |
|---|---|---|
| 1. Último admin y permisos derivados | Cubierta | #363 (`6852bd9`); #376 le dio versión propia a la guarda (`20270106170000_permission_grants_guard.sql`); prueba `tests/integration/permission-grants-guard.test.ts`. |
| 2. Canciones: un solo dueño | Cubierta en la base y en la pantalla; el formulario único de datos no se verificó | #365 (`60a372a`): `20270105120000_songs_single_owner.sql`, `songs-library.tsx`, `contenidos/actions.ts` y `tests/integration/songs-write-owner.test.ts`. #374 agregó el total real de la búsqueda. |
| 3. «Asignar puestos» deja de ser llave maestra | Cubierta (publicada el 12/12/2026, #413) | #366 (`74bfcdd`): `20270105130000_assign_faculty_scope.sql` y `assign-faculty-not-master-key.test.ts`. #375: `20270106150000`, solo Administración desactiva o borra personas. La migración de #366 no menciona `edit_roles`. Parte 3b (12/12/2026): `20270121100000` a `20270121102000` limitan «Editar funciones» (funciones, equipos y posiciones) a Programa y a los equipos `program_managed`; prueba `edit-roles-faculty-scope.test.ts`. |
| 4. La pantalla de la nómina usa la regla de la base | Parcial | #370 (`9084f3a`) y `20270106120000_can_edit_team_list_rpc.sql`: `/personas` y sus acciones. Siguen con «asignar» la ficha `/personas/[id]`, `remove_area_member` de `/mi-area/equipo`, y falta la pantalla de «Manejar integrantes» para el Integrante (wireframe pendiente). |
| 5. Aprobar como Responsable | Cubierta | #364 (`a543ae2`): `20270105100000_approve_member_one_model.sql`; `src/lib/auth-validation.ts` ya no nombra `planner` ni `editor`. |
| 6. El predicador oculto no se reemplaza a ciegas | Abierta | #361 y `20270105090000_predicador_sin_multimedia.sql` retiraron a Multimedia del nombre oculto, pero `set_message_preacher` sigue pidiendo solo `plan` para cambiar la persona (`20261118130000_hidden_preacher.sql:74`) y `hidden-preacher.test.ts:174-179` lo da por bueno. |
| 7. Pastor en el calendario | Cubierta | Decidida el 10/12/2026 en `DECISIONS.md` (ver la etapa). |
| 8. Documentos sin contradicciones | Cubierta (publicada el 12/12/2026, #413) | Las cuatro respuestas del propietario del 10/12/2026 están en `DECISIONS.md › Documentos sin contradicciones`; `ROLES-V2.md` y `src/lib/area-roles.ts` corregidos. `private.user_may_invite` alineado con `20270121103000`. |
| 9. Pruebas que fijan el modelo real | Parcial | Hay pruebas por etapa (`permission-grants-guard`, `songs-write-owner`, `assign-faculty-not-master-key`, `music-rehearsal-scope`). No existen `tests/integration/permisos-escritura-directa.test.ts` ni la prueba que lista las tablas escribibles por `authenticated`, y `v2-access-matrix.test.ts` no nombra los predicados de la etapa. |

Quedan abiertas: 6 completa; 4 y 9 parciales; en 2, solo la comprobación marcada; ~~la 3 se cierra al fusionar la rama 3b~~ la 3 quedó cerrada y publicada el 12/12/2026 (#413, como dice su fila). Las decisiones del propietario 1 y 2 de «Decisiones pendientes» ya están aplicadas en `main` (#365, #366 y #375); la 4 se respondió el 10/12/2026 (etapa 8).
