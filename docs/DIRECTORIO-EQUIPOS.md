# Personas y equipos — mejora autorizada, 18/10/2026

> **Lectura vigente:** este documento conserva evidencia, planes y límites de distintas fechas. Para conocer el estado actual de implementación, pruebas y publicación consultá [STATUS.md](STATUS.md); no interpretes un resultado o pendiente histórico como confirmación actual. Ver [registro de consolidación](archivo/CONSOLIDACION-DOCUMENTAL.md).


## Ampliación autorizada — 20/10/2026

Se incorporan contactos opcionales separados de Auth y del directorio general. La política vigente y activación local se detallan en [Contactos del directorio](CONTACTOS-DIRECTORIO.md). Esta ampliación sí agrega una migración/RLS propios; las restricciones históricas de la primera entrega se conservan debajo como registro.

## Alcance

A partir de la captura de referencia y aprobación del propietario: separar Personas, Equipos e Invitaciones/accesos; sumar búsqueda, filtros, etiquetas y detalle individual de equipo, conservando la identidad visual y el modelo normalizado. No se copia el tema naranja ni se crea una organización nueva.

- **Personas:** lista compacta con iniciales, activo/inactivo, etiquetas enlazadas a los equipos visibles, búsqueda por nombre sin acentos, filtros por equipo/estado y orden A–Z/Z–A. Formularios de edición/eliminación agrupados bajo Gestionar.
- **Equipos:** tarjetas con cantidad de integrantes visibles y roles; detalle con integrantes, roles, altas y operaciones existentes. Al guardar un rol o integrante se vuelve al mismo equipo. Roles generales permanecen en Equipos, no se eliminan.
- **Invitaciones y accesos:** solo administradores; explica la diferencia entre directorio y acceso, muestra solicitudes pendientes reales y enlaza al circuito administrativo existente. No inventa conteos de correos enviados ni agrega enlaces abiertos, reenvíos o nuevos mecanismos Auth.
- **Resumen:** números derivados exclusivamente de filas autorizadas por RLS, rotulados como datos visibles. «Persona activa» no significa usuario aprobado. Una pertenencia a equipo no concede permisos.

## Privacidad y seguridad

Las consultas de personas/equipos/roles/pertenencias mantienen `org_id`, cliente de sesión y RLS. Los checks de edición/asignación siguen en servidor y en las acciones existentes. No se agregan clientes privilegiados, secretos, migraciones ni cambios de grants.

Solo después de verificar `administer` global en servidor se consulta estado de membresía y `profiles(person_id,approved_at)`, para distinguir cuenta aprobada, pendiente, suspendida, sin vínculo o vínculos múltiples. El navegador recibe únicamente la etiqueta de las personas visibles: no IDs de usuario, correos, aprobaciones de perfiles ajenos ni listados Auth. Sin permiso administrativo no se consulta ni se muestra ese metadata; forzar `view=invitaciones` no habilita el panel.

Las personas sin cuenta no pueden recibir invitaciones automáticamente ni ser usuarios «activos». Roles de equipo/servicio y permisos de la aplicación permanecen separados. No se escriben datos remotos durante la revisión visual.

## Implementación y límites

- `src/app/(interno)/personas/page.tsx`: carga autorizada y formularios de servidor; nodos RSC con operaciones ya existentes.
- `src/components/directory/directory-view.tsx`: presentación/filtros locales sobre los datos autorizados, navegación por enlaces accesibles y detalle de equipo.
- `src/lib/directory-presentation.ts`: búsqueda sin acentos y etiquetas de acceso; pruebas unitarias.
- `src/app/(interno)/personas/actions.ts`: mismas mutaciones/checks; solo se conserva la vista/equipo al terminar.
- CSS acotado a `.directory`, con container queries para no desbordar en contenido estrecho o vista Mobile.

La búsqueda es por nombre, no email: no se amplía lectura de contactos para imitar la referencia. No existe un rol fijo global por persona; se muestran sus equipos, y sus funciones se asignan en las reuniones como antes. No hay fotos, presencia online ni actividad reciente inventada. No se envía ningún correo ni se vinculan cuentas automáticamente.

Validación completada: lint/tipos/build, **247 tests / 21 suites**, E2E base **39** y autenticados **24**, más recheck selectivo del directorio **2/2** tras corregir plurales. Axe y capturas locales desktop/mobile aprobados. CI remota **39095666533** verde para fuente `fccfe9d`; Preview Ready `dpl_6QCFDQM7k2rZoMjHW3yFQBe3orEN`, `gru1`. Los gates de Production y PWA física siguen pendientes.

Evidencia local: `/tmp/crono-directory-delivery-check.log`, `/tmp/crono-directory-base.log`, `/tmp/crono-directory-auth-verified.log`, `/tmp/crono-directory-final-visual.log`, `/tmp/crono-directory-final-visual-results/`; estado remoto en `/tmp/crono-directory-preview.log`. Los números anteriores no incluyen como aprobados los intentos fallidos/interrumpidos descritos abajo.

## Incidencias de la verificación

- La prueba nueva de filtros detectó nombres implícitos de `<select>` que incluían opciones al buscar por label exacto. Se fijaron nombres accesibles explícitos de Equipo/Estado/Orden; sin cambiar valores ni relajar la prueba.
- Dos recorridos existentes daban de alta equipos desde la antigua página unificada: se adaptó su navegación a Equipos → Ver equipo → Agregar integrante. Las aserciones de persistencia, privacidad y edición parcial se conservaron.
- Un intento interrumpido dejó el servidor de pruebas ocupando 3101; se identificó y detuvo únicamente ese proceso propio. El siguiente intento completo detectó un fixture de calendario de la corrida interrumpida con el mismo título. El título de confirmaciones ahora incluye el UUID de su persona de prueba, sin seleccionar arbitrariamente la primera coincidencia ni eliminar aserciones. El teardown normal sigue limitado a la organización E2E local; no hubo reset ni limpieza remota.
- Revisión manual de seguridad: la presentación cliente no importa clientes Supabase/credenciales ni hace mutaciones; las operaciones siguen en acciones de servidor con validación, `org_id`, permisos y RLS. No se declara revisión por un agente independiente.
- La conexión de Chrome usada anteriormente no está disponible en esta sesión. La evidencia visual actual es de E2E autenticado local; no se declara recorrida la Preview con una sesión remota ni cerrados los gates multirol remotos/PWA física.

## Adaptación mobile — 18/10/2026

Implementada después de la aprobación de wireframes: Equipos primero, detalle con pestañas Integrantes/Roles, alta múltiple a pantalla completa y ficha de persona antes de editar. Conserva el directorio desktop y su alta individual. Retornos de formularios explícitos (`view=personas`, `section=roles`) evitan perder la vista/pestaña al guardar. Lote único bajo RLS con 1–100 UUIDs distintos y personas activas/visibles; no hay altas Auth ni correos. Fuente `dacaf34`, lint/tipos/build/251 tests y 73 E2E Chrome locales aprobados. [Evidencia y límites](MOBILE-UX.md); QA física/remota y Production no se dan por cerrados.


CI de la adaptación: **39126610701 / `c97f7cd` success** en ambos jobs. Preview fuente `c97f7cd` Ready (`dpl_38f1eNRFhk9AnzXMcs5j3pHgCyxC`, `gru1`). Capturas y operaciones de directorio verificadas en local/CI, no mutaciones de personas o equipos remotos. Documentación posterior sin cambios de código.

## Recuperación y filtros — actualización 20/10/2026

Guardar persona/equipo/rol devuelve resultado en el formulario, sin sacar del equipo ante error. Valores y casilla Activo se conservan en errores de validación/guardado; éxito revalida y anuncia Directorio actualizado; altas exitosas quedan vacías. Permisos y RLS no cambian. Avisos antiguos de URL se retiran al iniciar un nuevo envío para no competir con feedback inline.

Estado, orden y `filterTeam` se sincronizan con URL conservando selección de equipo/persona y prefijo `/crono`. La búsqueda de nombres no se coloca en URL: se conserva solo en `sessionStorage` por organización/cuenta/vista (máximo 100), con fallback efímero si está deshabilitado. Limpiar filtros borra esa búsqueda y restablece los filtros; salir limpia solo el prefijo de Crono. No es una caché del directorio ni una URL compartible por nombre. [Pruebas y límites](archivo/UX-HARDENING-2026-10-20.md).


## Contactos activados — 20/10/2026

Ampliación aprobada y desplegada: Supabase compartido con RLS y Preview Ready de `0bcb024`. Administración/planificación editan contactos; responsables consultan solo su equipo autorizado. No se cambian los permisos del directorio de nombres ni los accesos Auth. La revisión completa de invitaciones permanece pendiente. [Evidencia y límites](CONTACTOS-DIRECTORIO.md).


## Evolución aprobada — checkpoint local 21/10/2026

Dirección de alta unificada aprobada. T1 Editor/contactos separado y T2 funciones habituales normalizadas implementados **solo localmente**; [contrato Editor](producto/EDITOR-CONTACTOS-2026-10-21.md), [funciones y pruebas](producto/FUNCIONES-EQUIPO-2026-10-21.md). Editor puede elegir responsables existentes dentro del cronograma, no administrar directorio/contactos/cuentas/permisos; los grants anteriores no se revocan al aprobar otro preset. Planificador conserva contactos vía `manage_contacts`; responsable mantiene lectura de su equipo.

Alta unificada, selector múltiple, invitación recuperable y resto de mejoras visuales aún pendientes; no hay nueva UI de funciones ni cambio de tokens. Ver `STATUS.md` para el cierre local 385 tests/41 suites y 127 E2E aplicables. Tres migraciones locales, ninguna compartida/remota; Production intacta y aceptación física PWA/piloto pendiente.

## Alta unificada — 21/10/2026, local

Agregar persona abre ficha completa con contactos privados, equipos y varias funciones habituales. El perfil de app es una solicitud separada que no concede acceso. Guardar no envía; invitación y aprobación son explícitas, recuperables y no recrean la persona. Las funciones habituales no cambian asignaciones de reuniones ni permisos. [Contrato, rollout y límites](archivo/CIERRE-UX-2026-10-21.md).
