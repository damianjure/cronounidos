# Contactos del directorio — 20/10/2026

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

Migración `20261020195416_directory_contacts.sql` creada con CLI y aplicada únicamente al Supabase local. **Pendiente aprobación para la base compartida Preview/Production**, después despliegue Preview y prueba allí. No se modificaron datos remotos. No cargar datos reales en semillas.

La revisión completa de invitaciones/accesos sigue pendiente: recuperación de formularios ante errores, contraseña solo en alta directa y claridad del alcance de permisos. Los conteos existentes representan membresías pendientes, no entrega de correos.

## Verificación y revisión

- `npm run check`: lint, tipos, **364 pruebas en 38 suites** y build correctos.
- SQL real en PGlite con `auth.uid()` simulado: lectura admin/planner/responsable, equipo ajeno, pendiente, integrante, otra organización y anon; escritura denegada al responsable y cambio entre organizaciones rechazado. No simula Supabase Auth.
- Tests de acción verifican autorización, organización obtenida del servidor, errores seguros y ausencia de operaciones Auth.
- Nuevo E2E con Supabase Auth local y Chrome: guardar, recargar, validación, recuperación y vaciado, en desktop y viewport móvil; Axe sin violaciones en esas pantallas. Capturas ficticias en `qa/contacts-2026-10-20/` revisadas visualmente. No son pruebas en teléfonos físicos.
- Revisión independiente: un hallazgo de etiqueta accesible inestable corregido con `htmlFor/id` y descripciones separadas; revisión posterior sin hallazgos. Primera corrida E2E detectó dos fallos de los casos nuevos (selector ambiguo y etiqueta con ayuda); se corrigieron antes de la repetición final.

- Repetición completa autenticada: **43 aprobados /1 no aplicable**, sin retries. Regresión `/crono`: **8/8 aprobados**.
- Suite base: **74 aprobados /10 no aplicables**. Total final de las tres suites: **125 E2E aplicables**, sin retries en las corridas finales.
