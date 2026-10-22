# Editor y contactos — contrato local

**21/10/2026 · T1 de la mejora aprobada.** Dos migraciones locales reproducibles; no aplicadas al Supabase compartido, sin deploy/push. No declara terminado el alta unificada.

## Contrato

- `manage_contacts`: lectura/escritura global de contactos. Administración lo hereda por su permiso global; el preset Planificador lo recibe explícitamente.
- Compatibilidad: los grants globales `plan` existentes reciben `manage_contacts` al migrar. Los grants de equipo NO se expanden. Un grant `plan` nuevo por sí solo ya no da contactos.
- Responsables de equipo: conservan lectura del contacto de sus integrantes mediante `read_people + assign` del equipo; no escritura.
- Editor: preset `read_agenda + plan + read_people + read_content + edit_schedule`. **No recibe `assign`, `edit_roles`, `manage_contacts`, `confirm`, `operate_live` ni `administer`.**
- Editor sí puede seleccionar personas existentes como responsables de bloques/subactividades y copiar responsables al duplicar un cronograma. Eso es edición del cronograma, **no CRUD del directorio**, gestión de cuentas o confirmaciones ajenas. La confirmación de asignaciones propias conserva su contrato anterior.
- `private.editor_allowed` acepta `edit_schedule` como alternativa al `assign` global en el contrato compuesto. Las tablas de directorio, contactos y administración mantienen sus guardas independientes.
- Aprobar agrega un preset, no revoca grants previos. Dar Editor a un Planificador existente **no lo degrada**. La reducción de privilegios sigue siendo una operación explícita sobre grants; la UI debe advertirlo.

## Migraciones y orden

1. `20261021164628_editor_permission_values`: valores enum, commit previo al uso en PostgreSQL.
2. `20261021164630_editor_contact_contract`: backfill, políticas de contactos, guard del editor y preset de aprobación.

Se aplicaron con `supabase migration up --local` únicamente al stack de Crono. La CLI instalada 2.101 termina con SIGKILL en este entorno; se utilizó el ejecutable oficial 2.121 ya disponible en caché, sin modificar la instalación global. Nada sobre Supabase de otros proyectos.

## Verificación del contrato

Cinco casos de SQL/RLS reales en PGlite: compatibilidad previa, creación/guardado de cronograma y responsables existentes, contenido editable, negativas de contactos/directorio/equipos/roles/membresías/grants/RPCs administrativos/confirmaciones ajenas, cross-org, pendiente/suspendido/anon y grants acumulados. `tests/integration/editor-permissions.test.ts`.

T1 pasó `npm run check`: **369 tests /39 suites + lint/tipos/build** antes de añadir la unidad T2. El resultado agregado posterior y E2E están en `STATUS.md`; no confundir pruebas de distintas unidades. Tests existentes de contactos usan ahora el grant explícito en fixtures creados DESPUÉS de migrar; el test de compatibilidad siembra `plan` ANTES del backfill.

Revisión independiente de permisos y revisión de código aprobadas con el contrato anterior aclarado. No se crean cuentas reales, no se envían invitaciones ni se habilita Google Production.

## Activación pendiente y rollback seguro

La siguiente versión de la app deberá comprobar `manage_contacts`, no `plan`, para editar contactos. **Aplicar ambas migraciones antes de desplegar esa app**; sin ellas falla cerrado por permiso desconocido. El Supabase compartido también sirve Production: su activación necesita alcance explícito, no está implícita en la aprobación del wireframe.

No revertir políticas de contactos a `plan` si ya hay Editors: eso ampliaría sus contactos. Ante rollback de UI, conservar tabla, enum, backfill y políticas separadas. No borrar datos ni grants legítimos ni enum automáticamente. Cualquier rollback de esquema requiere inspección de permisos efectivos y autorización nueva.

## Adaptación de la app y pruebas de navegador

Checks de contactos en servidor/directorio usan `manage_contacts`. Administración ofrece el preset Editor y los dos permisos granulares nuevos, con advertencia sobre grants acumulados. La selección del perfil sigue requiriendo aprobación administrativa; el alta del directorio todavía no crea/invita cuentas.

Regresión Chrome local: **45 E2E autenticados aprobados /1 no aplicable**, incluida la nueva pareja Editor desktop/móvil; suite base **74 aprobados /10 no aplicables** y prefijo `/crono` **8/8**. Total **127 aplicables**, sin retries. El caso Editor se fortaleció y repitió: **2/2**, ahora aprueba el preset por UI, inicia sesión como Editor, abre Nueva reunión y comprueba directorio sin alta/contactos y administración denegada; API directa también rechaza escritura nominal. Axe en las superficies del caso y sin overflow. Capturas ficticias revisadas en `qa/editor-functions-2026-10-21/`.

No son pruebas físicas de PWA ni una validación remota. La guía de instalación y OAuth no cambiaron. El formulario unificado e invitaciones recuperables siguen pendientes.
