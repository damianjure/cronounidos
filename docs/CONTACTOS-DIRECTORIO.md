# Contactos del directorio — 20/10/2026

> **Lectura vigente:** este documento conserva evidencia, planes y límites de distintas fechas. Para conocer el estado actual de implementación, pruebas y publicación consultá [STATUS.md](STATUS.md); no interpretes un resultado o pendiente histórico como confirmación actual. Ver [registro de consolidación](archivo/CONSOLIDACION-DOCUMENTAL.md).


## Alcance autorizado

Correo y teléfono opcionales de una persona del directorio. Administración y planificación consultan toda la organización y editan contactos; responsables consultan solo personas pertenecientes a sus equipos autorizados. No se crean cuentas, no se vinculan por coincidencia de correo y no se envían invitaciones ni mensajes. El correo de contacto puede diferir del de inicio de sesión y no es único.

## Experiencia

1. Agregar una persona con nombre y apellido, como antes.
2. Abrir Gestionar → Editar contacto en escritorio, o el detalle de la persona → Editar contacto en móvil.
3. Cargar los campos opcionales y guardar. Un campo vacío elimina ese dato.
4. Los errores conservan lo escrito. La confirmación solo aparece tras comprobar una fila persistida.

Nombre y contacto se guardan por separado: un fallo de contacto nunca deja una creación de persona parcialmente confirmada. El formulario explica los dos pasos. Los contactos no se agregan a URLs, filtros persistentes ni caché pública.

## Seguridad

- Tabla `person_contacts` separada de `people` y `profiles`: leer nombres no implica leer contactos, ni siquiera con `select *` sobre el directorio.
- Clave foránea compuesta organización/persona. RLS y grants explícitos; `anon` sin acceso. Sin funciones privilegiadas nuevas.
- Lectura global: `administer` o `plan` global. Lectura por equipo: pertenencia de la persona al equipo y permisos `read_people` + `assign` para ese equipo. Pertenecer a un equipo como usuario no basta.
- Escritura exclusivamente `administer` o `plan` global. Acción de servidor reautoriza; toma la organización de la sesión, no del formulario. No usa service role.
- Teléfono de 7–15 dígitos; acepta `+`, espacios y puntuación habitual. No se infiere país ni se promete validación de número real/WhatsApp.
- Error de consulta: alerta explícita, sin mostrar contactos ni habilitar su edición; el resto del directorio continúa disponible.

## Activación

Migración `20261020195416_directory_contacts.sql` creada con CLI, probada localmente y posteriormente aplicada con autorización al Supabase compartido Preview/Production. No se modificaron personas ni cuentas ni se cargaron contactos remotos. No cargar datos reales en semillas.

La revisión completa de invitaciones/accesos sigue pendiente: recuperación de formularios ante errores, contraseña solo en alta directa y claridad del alcance de permisos. Los conteos existentes representan membresías pendientes, no entrega de correos.

## Verificación y revisión

- `npm run check`: lint, tipos, **364 pruebas en 38 suites** y build correctos.
- SQL real en PGlite con `auth.uid()` simulado: lectura admin/planner/responsable, equipo ajeno, pendiente, integrante, otra organización y anon; escritura denegada al responsable y cambio entre organizaciones rechazado. No simula Supabase Auth.
- Tests de acción verifican autorización, organización obtenida del servidor, errores seguros y ausencia de operaciones Auth.
- Nuevo E2E con Supabase Auth local y Chrome: guardar, recargar, validación, recuperación y vaciado, en desktop y viewport móvil; Axe sin violaciones en esas pantallas. Capturas ficticias en `qa/contacts-2026-10-20/` revisadas visualmente. No son pruebas en teléfonos físicos.
- Revisión independiente: un hallazgo de etiqueta accesible inestable corregido con `htmlFor/id` y descripciones separadas; revisión posterior sin hallazgos. Primera corrida E2E detectó dos fallos de los casos nuevos (selector ambiguo y etiqueta con ayuda); se corrigieron antes de la repetición final.

- Repetición completa autenticada: **43 aprobados /1 no aplicable**, sin retries. Regresión `/crono`: **8/8 aprobados**.
- Suite base: **74 aprobados /10 no aplicables**. Total final de las tres suites: **125 E2E aplicables**, sin retries en las corridas finales.

## Despliegue autorizado y operación

- Fuente `0bcb024`; Preview Ready `dpl_6RkSCAnEjvFijS5rDrC9nctU58gc`, URL técnica `https://crono-unidos-jfnj5js45-damianjure-5692s-projects.vercel.app`; alias estable conservado.
- Supabase `ivmhgizuofxdvvvzdxnl`, migración vigente `20261020195416_directory_contacts`. Verificado: RLS activo, cuatro políticas, anon sin SELECT y cero filas. No se tocó otro proyecto.
- CLI enlazada no produjo resultado de dry-run y se detuvo sin mutaciones. Se usó MCP `apply_migration` con el SQL exacto. Su versión automática `20261020222212` se reconcilió mediante actualización de metadata limitada a ese ID/nombre con la versión original generada por CLI `20261020195416`; se verificó una única fila e historial final. No se renombró ni reejecutó el SQL.
- Brave autenticado: campos y botón visibles, sin error de carga, sin guardar datos. Captura `qa/contacts-2026-10-20/preview.png`. No atribuir este smoke a una prueba remota de escritura ni a pruebas con todos los roles remotos.
- Sin cambios de despliegue de Production, sin push, sin modificaciones de secretos ni envío de mensajes. La tabla nueva pertenece a la base compartida; no es una base aislada de Preview.
- Rollback de aplicación: reasignar únicamente el alias Preview al despliegue previo `dpl_ERXiiaqgdBCSfyGnmXPzhMPBRQAo`. Conservar la tabla/RLS: no borrar contactos ni revertir esquema automáticamente. Cualquier eliminación requiere alcance y autorización nuevos.


## Evolución solicitada — 21/10/2026

El flujo de creación en dos pasos de esta entrega será reemplazado por un alta unificada, según solicitud posterior del propietario. Aún no está implementado: este documento mantiene la descripción de la versión desplegada. El nuevo Editor no podrá consultar/editar contactos y requiere separar el contrato actual de `plan`. [Brief y límites](briefs/ALTA-UNIFICADA-2026-10-21.md).


## Evolución aprobada — checkpoint local 21/10/2026

Dirección de alta unificada aprobada. T1 Editor/contactos separado y T2 funciones habituales normalizadas implementados **solo localmente**; [contrato Editor](producto/EDITOR-CONTACTOS-2026-10-21.md), [funciones y pruebas](producto/FUNCIONES-EQUIPO-2026-10-21.md). Editor puede elegir responsables existentes dentro del cronograma, no administrar directorio/contactos/cuentas/permisos; los grants anteriores no se revocan al aprobar otro preset. Planificador conserva contactos vía `manage_contacts`; responsable mantiene lectura de su equipo.

Alta unificada, selector múltiple, invitación recuperable y resto de mejoras visuales aún pendientes; no hay nueva UI de funciones ni cambio de tokens. Ver `STATUS.md` para el cierre local 385 tests/41 suites y 127 E2E aplicables. Tres migraciones locales, ninguna compartida/remota; Production intacta y aceptación física PWA/piloto pendiente.
