# Plan: ordenar roles y permisos (auditoría del 10/12/2026)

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
