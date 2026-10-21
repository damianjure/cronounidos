# Funciones habituales por persona y equipo

**21/10/2026 · T2 local.** Modelo y permisos implementados/probados. El selector múltiple del alta unificada todavía no está conectado. No se aplicó esta migración al Supabase compartido ni se desplegó la app.

## Datos y permisos

`team_member_roles(org_id, team_id, person_id, role_id)` permite varias funciones por membresía, sin duplicados. FK compuesta exige pertenencia real al equipo y misma organización. La función debe estar activa y pertenecer al equipo elegido, o ser global de esa organización. No son puestos/asignaciones de una reunión ni permisos de aplicación.

- Lectura: `read_people` global o del equipo. Escritura: `assign` global o del equipo. Administración conserva acceso por su grant global. Editor puede consultar nombres/funciones, no administrar vínculos.
- Anon, integrantes sin lectura y cuentas pendientes: sin acceso a filas. Sin acceso público a contactos, funciones, notas o borradores.
- Eliminar una membresía elimina sus vínculos de funciones, no la persona/cuenta. Desactivar una función conserva vínculos existentes; no se permiten vínculos nuevos a una función inactiva.
- Los triggers `BEFORE` privados validan aplicabilidad y rechazan mover una función usada a un equipo incompatible. Su lectura privilegiada impide que RLS esconda referencias durante esa validación; no conceden permisos ni modifican cuentas.
- `FOR SHARE` protege el rol frente a inserciones concurrentes y cambios de su equipo en el aislamiento **READ COMMITTED** que utiliza la API. No se declara verificación de otros aislamientos.
- Índices por persona/rol y membresía compuesta. No se infieren funciones habituales a partir del historial de reuniones; empieza sin vínculos inventados ni datos reales en seed.

## Verificación

Migración `20261021165319_team_member_functions`, creada con CLI y aplicada **solo localmente**. Cuatro casos PGlite cubren múltiples funciones, lectura por equipo, negativas de escritura, ausencia de membresía, cross-org/equipo, duplicados, inactivas, cambios del rol y cascada. Revisión SQL/RLS independiente aprobada. Suite agregada en este punto: `npm run check` **373 tests /40 suites + lint/tipos/build**.

Prueba adicional real con dos conexiones PostgreSQL local: insertar→mover y mover→insertar, bloqueando y rechazando el segundo cambio incompatible. El runner y su guard de conexión se documentan en la siguiente unidad de verificación; PGlite por sí solo no prueba esa concurrencia.

## Siguiente unidad y activación

T3 debe persistir persona/contactos/membresías/funciones en una transacción recuperable e idempotente y mostrar la selección en el formulario aprobado. T4 debe separar invitación Auth del guardado del directorio y conservar resultados parciales sin duplicar ni borrar cuentas.

No ofrecer el selector como funcional hasta conectar la UI y probar su recorrido. Activar en el Supabase compartido requiere alcance explícito, porque sirve también a Production. Revertir la UI no requiere borrar esta tabla; conservar datos/RLS y no eliminar vínculos reales sin autorización.
