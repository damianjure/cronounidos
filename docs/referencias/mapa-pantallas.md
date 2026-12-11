# Mapa de pantallas de Crono

Generado el 25/11/2026 desde `main`. Lo mecánico (ruta, líneas, enlaces, funciones de la base, tests) sale de un script y es exacto a esa fecha. «Qué hace», «Quién la ve» y «Sin permiso» los resumió un modelo (Haiku) leyendo cada pantalla: sirven para saber **dónde mirar**, no reemplazan leer el código antes de decidir.

> **Actualización del 08/12/2026 (a mano, sin regenerar el mapa):** las rutas que hoy solo redirigen dicen «Redirige a …»: `/confirmaciones`, `/cronograma/[id]/participacion`, `/cronograma/[id]/participantes` y `/cronograma/[id]/puestos` (redirecciones de `next.config.ts`; sus páginas se borraron) y `/canciones`, `/repertorio`, `/cronograma/contenidos` y `/disponibilidad/equipo` (la página redirige). `/cobertura` **no** redirige: sigue siendo una pantalla (Calendario › Cobertura). El resto del mapa es del 25/11/2026 y no refleja los cambios de pantallas posteriores.

## Resumen

| Ruta | Líneas | Qué hace | Quién la ve | Sin permiso | Llegan desde |
|---|---|---|---|---|---|
| `/` | 82 | Agenda pública de reuniones abiertas y botón para ingresar. | Anónimo (public_agenda, public_now). | No redirige; sin Supabase configurado muestra aviso. | 0 |
| `/actualizar-clave` | 15 | Formulario para definir una nueva contraseña. | Cualquier sesión, aprobada o pendiente (accessContext). | Sin sesión: /ingresar?error=enlace. | 3 |
| `/administracion` | 24 | Redirige a /personas con la vista equivalente. | Administración (requireAdminPage, administer). | Sin administer: 404. | 4 |
| `/administracion/diagnostico` | 249 | Fallas y tiempos del vivo de 1, 7 o 30 días, sin datos personales. | Administración (diagnostic_backlog exige administer). | Sin administer: 404. | 1 |
| `/administracion/historial` | 163 | Acciones registradas con filtros por tipo, equipo y fechas. | Administración todo; Responsables sus equipos (action_history, led_teams). | Sin ninguno: 404. | 2 |
| `/administracion/personas` | 21 | Redirige a /personas?view=personas. | Administración. | Sin administer: 404. | 0 |
| `/administracion/personas/[userId]` | 37 | Redirige a la ficha de la persona o a la cuenta sin persona. | Administración. | id inválido o sin administer: 404. | 0 |
| `/administracion/reportes` | 275 | Cobertura por equipo, asignaciones, rechazos y tiempos del vivo por rango de fechas. | Administración (admin_report, timing_report). | Sin administer: 404; error de RPC: aviso. | 2 |
| `/avisos` | 156 | Bandeja de las últimas 50 notificaciones, con respuestas y marcado como leídas. | Cualquier persona aprobada; filas propias por RLS. | Anónimo: /ingresar. Pendiente: /pendiente. | 4 |
| `/calendario` | 282 | Calendario mensual de reuniones, con pestaña «Cobertura» y crear según permisos. | plan o read_agenda (calendar_overview); Cobertura con can_view_coverage; crear con can_edit_meetings. | Sin permiso: aviso «Necesitás permiso de agenda o planificación», no 404. | 7 |
| `/cambiar-clave` | 9 | Redirige a /cuenta. | Sin control propio; decide /cuenta. | Siempre redirige. | 0 |
| `/canciones` | 451 | **Redirige a `/recursos?tab=canciones`** (la página solo redirige). Antes: Biblioteca de canciones: buscar, agregar y guardar letras. | Lectura con read_content; alta y letras con can_write_music. | Sin permiso: aviso «La biblioteca es para Programa, Admin y responsables de equipo», no 404. | 3 |
| `/cobertura` | 169 | Cobertura por puestos del mes: resumen, reuniones que piden atención y matriz. | Aprobados; lo restringen calendar_overview, coverage_matrix y participant_coverage. Pestaña Personas con can_edit_meetings. | Forbidden o mes inválido: 404. | 4 |
| `/cobertura/personas` | 219 | Cobertura por personas: confirmados, sin responder, no disponibles y libres; asignar puestos vacíos. | people_matrix y get_meeting_staffing; mes vacío exige can_edit_meetings. | Forbidden: 404. | 1 |
| `/completar-perfil` | 81 | Cargar nombre, teléfono, nacimiento, foto y equipos. | Cualquier sesión, incluidas pendientes y suspendidas. | Sin sesión: /ingresar. Perfil completo: /cuenta. | 4 |
| `/configuracion` | 9 | Redirige a /cuenta. | Sin control propio. | Siempre redirige. | 0 |
| `/confirmaciones` | 380 | **Redirige a `/respuestas?tab=confirmar`** (`next.config.ts`, desde el 06/12/2026; la página se retiró). Antes: Respuestas de una reunión por persona, con acciones para gestionar a otros; enlace a Puestos. | Aprobados con asignaciones de otros a cargo (get_meeting_confirmations); Puestos con can_staff_meeting. | Sin asignaciones de otros: redirige a /respuestas?tab=confirmar. Forbidden: 404. | 8 |
| `/confirmar-enlace` | 38 | Pide confirmar un enlace de un uso (alta, invitación, recuperación, email). | Anónimo. | Token inválido: /ingresar?error=enlace. | 3 |
| `/cronograma` | 353 | Lista de reuniones (próximas o historial) con filtros; crear, cancelar, tipos, plantillas y contenidos. | Cualquier aprobado ve la lista (RLS); acciones con can_edit_meetings. | Sin permiso, los controles no aparecen. | 23 |
| `/cronograma/[id]` | 26 | Editor del borrador: programa, revisión y publicación. | can_edit_meetings; publicar con publish. | Sin permiso o reunión ajena: 404. | 24 |
| `/cronograma/[id]/cierre` | 93 | Cierre: recap si terminó, resumen para quien planifica, enlaces a Resumen y Participación. | can_edit_meetings o reunión terminada. | Sin permiso: 404. | 1 |
| `/cronograma/[id]/compartir` | 46 | PDF del programa publicado para compartir. | can_share_program (editor o Responsable de algún equipo). | Sin permiso: 404; cancelada o sin publicar: aviso. | 1 |
| `/cronograma/[id]/en-vivo` | 89 | Vivo para seguir: lo que está en curso, tu turno y el programa. | Aprobado; momento «envivo» visible (publicada y no cancelada, o can_edit_meetings). | 404 si no hay momento envivo. | 2 |
| `/cronograma/[id]/equipos/[teamId]` | 279 | Notas del equipo para la reunión y responsables. | get_team_block_notes (plan y read_content del equipo); responsables con assign y read_people. | Forbidden o id inválido: 404. | 3 |
| `/cronograma/[id]/observacion` | 111 | Enviar una observación a Programa y Admin; lista de enviadas. | Enviar: aprobado (send_meeting_observation). Leer: can_read_observations (plan o administer). | Sin 404; mensaje al enviar sin acceso. | 2 |
| `/cronograma/[id]/participacion` | 142 | **Redirige a `/cronograma/[id]/cierre`** (`next.config.ts`; la página se retiró el 06/12/2026). Antes: Registrar la participación por equipo, con correcciones después del cierre. | list_participation: administer o Responsable del equipo. | Sin 404: los equipos sin permiso se omiten. | 1 |
| `/cronograma/[id]/participantes` | 296 | **Redirige a `/cronograma/[id]/personas`** (`next.config.ts`; la página se retiró el 06/12/2026). Antes: Participantes y grupos de la reunión. | list_meeting_groups exige is_production. | Forbidden: 404. | 3 |
| `/cronograma/[id]/personas` | 194 | Resumen de confirmados y lista de puestos con «Asignar» (lleva a Puestos), más accesos a Participantes y equipos. *Corregido a mano el 25/11/2026: el resumen automático decía «panel de accesos».* | can_staff_meeting o can_edit_meetings, o editor de notas de un equipo. | Ninguna puerta visible: 404. | 1 |
| `/cronograma/[id]/puestos` | 906 | **Redirige a `/cronograma/[id]/personas`** (`next.config.ts`, desde el 06/12/2026; la página se retiró). Antes: Puestos por equipo: asignar, conflictos, disponibilidad y reemplazos. | get_meeting_staffing: assign y read_people. | Forbidden: 404. | 8 |
| `/cronograma/[id]/resumen` | 189 | Resumen y líderes de participación. | Lo decide meeting_summary. | Forbidden: 404; otro error: aviso con reintento. | 3 |
| `/cronograma/[id]/ver` | 181 | Programa de consulta para imprimir y compartir, con tareas propias y notas. | Aprobado de la organización (loadAgenda); tareas con meeting_tasks_for_me. | Sin reunión o revisión: 404. | 11 |
| `/cronograma/catalogos` | 668 | Tipos, bases, series, plantillas y tipos de bloque. | can_edit_meetings. | Sin permiso: 404. | 2 |
| `/cronograma/contenidos` | 441 | **Redirige a `/recursos?tab=contenidos`** (la página solo redirige). Antes: Catálogo de contenidos con uso por reunión y predicadores. | can_edit_meetings; predicadores con preacher_controls. | Sin permiso: 404. | 5 |
| `/cronograma/nueva` | 58 | Crear una reunión con tipo, serie, plantilla y base. | can_edit_meetings. | Sin permiso: 404. | 6 |
| `/cuenta` | 310 | Datos personales, equipos, función principal, contraseña, recordatorios y dispositivo. | Cuenta aprobada, lo propio. | Anónimo: /ingresar; pendiente: /completar-perfil. | 8 |
| `/demo/cronograma` | 45 | Cronograma de demostración con datos ficticios. | Cualquier sesión, incluidas pendientes (requireDemoSession). | Anónimo: 404. | 0 |
| `/demo/editor` | 12 | Editor con datos ficticios. | Igual que las demos. | Anónimo: 404. | 1 |
| `/demo/sistema` | 82 | Componentes y tokens, leyendo tokens.css en cada carga. | Igual que las demos. | Anónimo: 404. | 0 |
| `/disponibilidad` | 38 | Redirige a /respuestas?tab=disponibilidad salvo ?persona=. | Aprobado. | Pendiente: /pendiente. | 0 |
| `/disponibilidad/equipo` | 388 | **Redirige a `/mi-area/equipo`** (la página solo redirige). Antes: Consultar fechas a un equipo y ver respuestas y días ofrecidos. | can_ask_availability (list_askable_teams). | Sin equipos: 404. | 2 |
| `/en-vivo/[id]` | 41 | Consola para operar el vivo. | get_live_snapshot: read_agenda, plan u operate_live. | Forbidden o id inválido: 404; borrador: aviso. | 6 |
| `/ensayos` | 99 | Lista de ensayos privados desde hoy; «Nuevo ensayo» para Responsables. | Aprobado; visibilidad por RLS. | Pendiente: /pendiente. | 2 |
| `/ensayos/[id]` | 314 | Ensayo con equipos invitados y programa; gestión para el dueño. | Lectura por RLS; gestión con administer o Responsable dueño. | No visible: 404; sin gestión: solo lectura. | 2 |
| `/ensayos/nuevo` | 89 | Crear un ensayo para un equipo propio. | Responsable de algún equipo. | Sin equipos: 404. | 2 |
| `/feedback` | 21 | Redirige a «Respuestas» (pestaña feedback), conservando los parámetros ok y error. | Cualquier persona aprobada (requireAccess); el control real lo hace /respuestas. | Anónimo: redirige a /ingresar. Pendiente o suspendida: redirige a /pendiente. | 3 |
| `/feedback/admin` | 153 | Lista las reuniones cerradas y las respuestas de feedback identificadas de la reunión elegida. | Permiso «administer» (has_permission); admin_meeting_feedback también exige administer. | Aprobada sin permiso: 404. meeting inválido o ajeno: 404. | 2 |
| `/ingresar` | 51 | Formulario de acceso con avisos de sesión vencida y de enlace inválido. | Anónimo (pública). | Aprobada: redirige a /inicio. Pendiente: redirige a /pendiente. | 41 |
| `/inicio` | 1282 | Panel principal con avisos, próxima reunión, tareas, ensayos, ofertas y tarjetas según rol. | Cualquier persona aprobada; tarjetas de administración con administer; áreas si isProducer. | Anónimo: /ingresar. Pendiente: /pendiente. Perfil incompleto: /completar-perfil. | 24 |
| `/mas` | 151 | Menú «Más» con enlaces según el rol, contadores, nombre y cerrar sesión. | Cualquier persona aprobada; enlaces según loadNavContext. | Anónimo: /ingresar. Pendiente: /pendiente. | 1 |
| `/material/[id]` | 253 | Material de Multimedia de una reunión: bloques, letras, notas y enlaces, con acciones según permisos. | RPC get_material: administer, producción o miembro de Multimedia. | id inválido: 404. Sin acceso: aviso «El material de Multimedia lo ven Multimedia, Programa y Admin.» (no 404). | 2 |
| `/mi-area` | 839 | Vista «Mi equipo» de una reunión: estado del área, tareas, propuestas y selector de área. | Cualquier persona aprobada; sus áreas por loadNavContext; Admin o Responsable de Programa ven todos los equipos. | Sin áreas: «Sin equipo asignado.» (no 404). | 3 |
| `/mi-area/equipo` | 454 | Gestiona un equipo: personas, invitaciones, solicitudes, facultades e historial. | list_manageable_teams (Responsable del área, o Programa sobre equipos sin Responsable). | Sin equipos gestionables o área ajena: 404. | 8 |
| `/notas` | 222 | Notas entre equipos (bandeja, enviadas, archivadas) y envío si corresponde. | Cualquier persona aprobada; lista por list_team_notes; enviar si team_note_candidates responde. | Sin permiso de envío: no aparece «+ Nota». | 4 |
| `/notas/[id]` | 115 | Una nota con sus respuestas: responder, archivar, marcar sin leer, eliminar si es propia. | open_team_note (note_can_read). | id inválido o sin permiso: 404. | 2 |
| `/pedidos` | 206 | Pedidos entre equipos (me piden, pedí yo, resueltos): responder y enviar. | Cualquier persona aprobada; lista por list_requests; enviar si pastor_recipients responde. | Sin permiso de envío: no aparece «+ Pedido». | 1 |
| `/pendiente` | 181 | Cuenta en revisión: pedir acceso, ver perfil y avisos de invitación. | Sesión pendiente o suspendida. | Anónimo: /ingresar. Aprobado: /inicio. | 7 |
| `/personas` | 665 | Directorio de personas y equipos con pestañas; gestionar integrantes y roles. | Personas y Equipos con can_view_people; Por aprobar e Invitaciones con administer. | Sin ninguna pestaña: 404. | 12 |
| `/personas/[id]` | 350 | Ficha de una persona: contacto, equipos y roles; ?cuenta=1 muestra una cuenta sin persona. | can_view_people o administer; Acceso solo administer; contacto y acciones por permisos de equipo. | Sin permiso: 404. | 3 |
| `/recuperar` | 12 | Recuperar la contraseña por correo. | Anónimo. | Con sesión: redirige. | 4 |
| `/registro` | 13 | Crear cuenta; Google si está habilitado. | Anónimo. | Con sesión: redirige. | 4 |
| `/repertorio` | 86 | **Redirige a `/recursos?tab=materiales`** (la página solo redirige). Antes: Próximas reuniones (hasta 12) con conteo de canciones y enlaces a repertorio y material. | Cualquier aprobado; filas por RLS. | Sin reuniones: vacío. | 5 |
| `/repertorio/[id]` | 617 | Repertorio de una reunión: canciones, orden, enlaces y versión compartida; vistas por equipo. | get_repertoire: administer o Música (acordes y notas solo escritores); Sonido y Multimedia sus vistas; audiencia de la reunión la versión compartida. | Sin acceso: mensaje «No tenés acceso al repertorio de esta reunión.», no 404. | 3 |
| `/respuestas` | 121 | «Avisos»: pestañas Confirmar, Disponibilidad y Feedback con contador. | Cualquier aprobado; cada pestaña por su RPC. | Sin pendientes: «Estás al día». | 9 |
| `/reuniones/[id]` | 41 | Agenda pública de una reunión publicada. | Anónimo (public_agenda). | Sin filas: 404. | 4 |
| `/salida` | 27 | Cierra la sesión y borra datos locales. | Cualquiera. | No redirige. | 3 |
| `/unirse` | 118 | Enlace de invitación a un equipo: ingresar o crear cuenta y unirse (un uso). | Anónimo ve ingreso; con sesión peek_member_link y redeem_member_link. | Token inválido: «Enlace no válido». | 2 |

## Detalle por pantalla

### `/` — Agenda

- **Archivo:** `src/app/page.tsx` (82 líneas)
- **Qué hace:** Agenda pública de reuniones abiertas y botón para ingresar.
- **Quién la ve:** Anónimo (public_agenda, public_now). · **Sin permiso:** No redirige; sin Supabase configurado muestra aviso.
- **Dudas del resumen:** Si falla la sesión se trata como visitante.
- **Llegan desde (0):** ninguna referencia en el código
- **Lleva a:** `/ingresar`
- **Funciones de la base:** `public_agenda`, `public_now`
- **Tests que la nombran (0):** —

### `/actualizar-clave` — Nueva contraseña

- **Archivo:** `src/app/actualizar-clave/page.tsx` (15 líneas)
- **Qué hace:** Formulario para definir una nueva contraseña.
- **Quién la ve:** Cualquier sesión, aprobada o pendiente (accessContext). · **Sin permiso:** Sin sesión: /ingresar?error=enlace.
- **Dudas del resumen:** Una cuenta pendiente ve el formulario; confirmar si es intencional.
- **Llegan desde (3):** `auth/actions.ts`, `components/shell.tsx`, `lib/confirm-link.ts`
- **Lleva a:** —
- **Funciones de la base:** —
- **Tests que la nombran (2):** `auth.test.ts`, `confirm-link.test.ts`

### `/administracion` — Administración

- **Archivo:** `src/app/(interno)/administracion/page.tsx` (24 líneas)
- **Qué hace:** Redirige a /personas con la vista equivalente.
- **Quién la ve:** Administración (requireAdminPage, administer). · **Sin permiso:** Sin administer: 404.
- **Llegan desde (4):** `(interno)/personas/actions.ts`, `(interno)/personas/create-actions.ts`, `(interno)/team-request-actions.ts`, `components/directory/person-create-panel.tsx`
- **Lleva a:** —
- **Funciones de la base:** `approve_member`, `link_member_person`, `set_member_status`, `approve_directory_access` · **Tablas:** `permission_grants`, `memberships`, `directory_access_requests`
- **Tests que la nombran (6):** `admin-last-admin.test.ts`, `e2e-auth/access-denied-roles.spec.ts`, `e2e-auth/editor-permissions.spec.ts`, `mas-page.test.ts`, `personas-unificada.test.ts`, `team-request-inbox.test.ts`

### `/administracion/diagnostico` — Diagnóstico

- **Archivo:** `src/app/(interno)/administracion/diagnostico/page.tsx` (249 líneas)
- **Qué hace:** Fallas y tiempos del vivo de 1, 7 o 30 días, sin datos personales.
- **Quién la ve:** Administración (diagnostic_backlog exige administer). · **Sin permiso:** Sin administer: 404.
- **Dudas del resumen:** Error de la RPC muestra aviso, no 404.
- **Llegan desde (1):** `components/admin/admin-tabs.tsx`
- **Lleva a:** —
- **Funciones de la base:** `diagnostic_backlog`
- **Tests que la nombran (1):** `admin-tabs.test.ts`

### `/administracion/historial` — Historial

- **Archivo:** `src/app/(interno)/administracion/historial/page.tsx` (163 líneas)
- **Qué hace:** Acciones registradas con filtros por tipo, equipo y fechas.
- **Quién la ve:** Administración todo; Responsables sus equipos (action_history, led_teams). · **Sin permiso:** Sin ninguno: 404.
- **Llegan desde (2):** `components/admin/admin-tabs.tsx`, `lib/nav.ts`
- **Lleva a:** `/administracion/historial`
- **Funciones de la base:** `has_permission`, `action_history`
- **Tests que la nombran (3):** `admin-tabs.test.ts`, `e2e-auth/historial.spec.ts`, `e2e-auth/recorrido-roles.spec.ts`

### `/administracion/personas` — Cuentas

- **Archivo:** `src/app/(interno)/administracion/personas/page.tsx` (21 líneas)
- **Qué hace:** Redirige a /personas?view=personas.
- **Quién la ve:** Administración. · **Sin permiso:** Sin administer: 404.
- **Llegan desde (0):** ninguna referencia en el código
- **Lleva a:** —
- **Funciones de la base:** `save_member_access_checked`, `save_member_access`, `delete_member_account`
- **Tests que la nombran (1):** `e2e-auth/v2-axe.spec.ts`

### `/administracion/personas/[userId]` — Ficha de cuenta

- **Archivo:** `src/app/(interno)/administracion/personas/[userId]/page.tsx` (37 líneas)
- **Qué hace:** Redirige a la ficha de la persona o a la cuenta sin persona.
- **Quién la ve:** Administración. · **Sin permiso:** id inválido o sin administer: 404.
- **Llegan desde (0):** ninguna referencia en el código
- **Lleva a:** —
- **Funciones de la base:** — · **Tablas:** `profiles`
- **Tests que la nombran (0):** —

### `/administracion/reportes` — Reportes

- **Archivo:** `src/app/(interno)/administracion/reportes/page.tsx` (275 líneas)
- **Qué hace:** Cobertura por equipo, asignaciones, rechazos y tiempos del vivo por rango de fechas.
- **Quién la ve:** Administración (admin_report, timing_report). · **Sin permiso:** Sin administer: 404; error de RPC: aviso.
- **Llegan desde (2):** `components/admin/admin-tabs.tsx`, `lib/nav.ts`
- **Lleva a:** —
- **Funciones de la base:** `admin_report`, `timing_report`
- **Tests que la nombran (3):** `admin-tabs.test.ts`, `e2e-auth/recorrido-roles.spec.ts`, `nav.test.ts`

### `/avisos` — Notificaciones

- **Archivo:** `src/app/(interno)/avisos/page.tsx` (156 líneas)
- **Qué hace:** Bandeja de las últimas 50 notificaciones, con respuestas y marcado como leídas.
- **Quién la ve:** Cualquier persona aprobada; filas propias por RLS. · **Sin permiso:** Anónimo: /ingresar. Pendiente: /pendiente.
- **Dudas del resumen:** Acciones no revisadas en detalle.
- **Llegan desde (4):** `mas/page.tsx`, `components/notice-bell.tsx`, `components/notice-inbox.tsx`, `lib/invitation-offers.ts`
- **Lleva a:** —
- **Funciones de la base:** `get_meeting_confirmations`, `respond_assignments`, `request_swap`, `decide_swap`, `swap_candidates` · **Tablas:** `assignment_notifications`, `swap_requests`, `assignments`
- **Tests que la nombran (7):** `e2e-auth/availability.spec.ts`, `e2e-auth/recorrido-roles.spec.ts`, `e2e-auth/swaps.spec.ts`, `mas-page.test.ts`, `notice-action.test.ts`, `responsible-proposals.test.ts`, `swap-action.test.ts`

### `/calendario` — Calendario

- **Archivo:** `src/app/(interno)/calendario/page.tsx` (282 líneas)
- **Qué hace:** Calendario mensual de reuniones, con pestaña «Cobertura» y crear según permisos.
- **Quién la ve:** plan o read_agenda (calendar_overview); Cobertura con can_view_coverage; crear con can_edit_meetings. · **Sin permiso:** Sin permiso: aviso «Necesitás permiso de agenda o planificación», no 404.
- **Llegan desde (7):** `(interno)/confirmaciones/actions.ts`, `(interno)/cronograma/[id]/participantes/actions.ts`, `(interno)/cronograma/[id]/puestos/actions.ts`, `(interno)/en-vivo/[id]/actions.ts`, `components/calendar/calendar-month.tsx`, `components/coverage-tabs.tsx`, `lib/nav.ts`
- **Lleva a:** `/calendario`, `/cronograma`, `/cronograma/`
- **Funciones de la base:** `calendar_overview`, `participant_coverage`, `can_edit_meetings`, `can_view_coverage` · **Tablas:** `meeting_list`, `meetings`, `teams`
- **Tests que la nombran (11):** `auth.test.ts`, `calendar-day-nav.test.ts`, `coverage-participants-degraded.test.ts`, `e2e-auth/calendar-ux.spec.ts`, `e2e-auth/flows.spec.ts`, `e2e-auth/recorrido-roles.spec.ts`, `e2e-auth/v2-axe.spec.ts`, `ingresar-page.test.ts`, `nav-crumbs.test.ts`, `nav.test.ts`, `session-expired.test.ts`

### `/cambiar-clave` — Contraseña

- **Archivo:** `src/app/cambiar-clave/page.tsx` (9 líneas)
- **Qué hace:** Redirige a /cuenta.
- **Quién la ve:** Sin control propio; decide /cuenta. · **Sin permiso:** Siempre redirige.
- **Llegan desde (0):** ninguna referencia en el código
- **Lleva a:** —
- **Funciones de la base:** —
- **Tests que la nombran (1):** `pendiente-suspendida.test.ts`

### `/canciones` — Biblioteca de canciones

- **Archivo:** `src/app/(interno)/canciones/page.tsx` (451 líneas)
- **Qué hace:** **Redirige a `/recursos?tab=canciones`** (la página solo redirige). Antes: Biblioteca de canciones: buscar, agregar y guardar letras.
- **Quién la ve:** Lectura con read_content; alta y letras con can_write_music. · **Sin permiso:** Sin permiso: aviso «La biblioteca es para Programa, Admin y responsables de equipo», no 404.
- **Llegan desde (3):** `(interno)/cronograma/contenidos/actions.ts`, `(interno)/cronograma/contenidos/page.tsx`, `lib/nav.ts`
- **Lleva a:** `/cronograma/contenidos`, `/canciones`
- **Funciones de la base:** `add_library_song`, `save_song_lyrics`, `has_permission`, `can_write_music`, `suggest_library_songs`, `search_song_library`, `can_edit_meetings`, `song_last_played`, `library_song_meta` · **Tablas:** `songs`
- **Tests que la nombran (5):** `catalog-action.test.ts`, `e2e-auth/flows.spec.ts`, `e2e-auth/recorrido-roles.spec.ts`, `e2e-auth/ux-followup.spec.ts`, `songs-page.test.ts`

### `/cobertura` — Cobertura

- **Archivo:** `src/app/(interno)/cobertura/page.tsx` (169 líneas)
- **Qué hace:** Cobertura por puestos del mes: resumen, reuniones que piden atención y matriz.
- **Quién la ve:** Aprobados; lo restringen calendar_overview, coverage_matrix y participant_coverage. Pestaña Personas con can_edit_meetings. · **Sin permiso:** Forbidden o mes inválido: 404.
- **Dudas del resumen:** La página no comprueba permiso propio; decide la base.
- **Llegan desde (4):** `(interno)/confirmaciones/actions.ts`, `(interno)/cronograma/[id]/puestos/actions.ts`, `components/coverage-tabs.tsx`, `lib/nav.ts`
- **Lleva a:** `/cronograma/`
- **Funciones de la base:** `calendar_overview`, `coverage_matrix`, `participant_coverage`, `can_edit_meetings`
- **Tests que la nombran (6):** `coverage-participants-degraded.test.ts`, `coverage-tabs.test.ts`, `e2e-auth/flows.spec.ts`, `e2e-auth/v2-axe.spec.ts`, `mas-page.test.ts`, `nav.test.ts`

### `/cobertura/personas` — Cobertura · Personas

- **Archivo:** `src/app/(interno)/cobertura/personas/page.tsx` (219 líneas)
- **Qué hace:** Cobertura por personas: confirmados, sin responder, no disponibles y libres; asignar puestos vacíos.
- **Quién la ve:** people_matrix y get_meeting_staffing; mes vacío exige can_edit_meetings. · **Sin permiso:** Forbidden: 404.
- **Dudas del resumen:** Con reuniones no revisa can_edit_meetings en la página.
- **Llegan desde (1):** `components/coverage-tabs.tsx`
- **Lleva a:** —
- **Funciones de la base:** `calendar_overview`, `can_edit_meetings`, `people_matrix`, `get_meeting_staffing`, `team_availability`, `available_people_for_position`
- **Tests que la nombran (2):** `coverage-tabs.test.ts`, `nav.test.ts`

### `/completar-perfil` — Completar perfil

- **Archivo:** `src/app/completar-perfil/page.tsx` (81 líneas)
- **Qué hace:** Cargar nombre, teléfono, nacimiento, foto y equipos.
- **Quién la ve:** Cualquier sesión, incluidas pendientes y suspendidas. · **Sin permiso:** Sin sesión: /ingresar. Perfil completo: /cuenta.
- **Llegan desde (4):** `(interno)/inicio/page.tsx`, `cuenta/page.tsx`, `pendiente/page.tsx`, `unirse/actions.ts`
- **Lleva a:** —
- **Funciones de la base:** `complete_my_profile`, `my_team_invitation`, `submit_my_team_requests` · **Tablas:** `profiles`
- **Tests que la nombran (4):** `inicio-degraded.test.ts`, `mas-page.test.ts`, `nav.test.ts`, `pending-page.test.ts`

### `/configuracion` — Configuración

- **Archivo:** `src/app/configuracion/page.tsx` (9 líneas)
- **Qué hace:** Redirige a /cuenta.
- **Quién la ve:** Sin control propio. · **Sin permiso:** Siempre redirige.
- **Llegan desde (0):** ninguna referencia en el código
- **Lleva a:** —
- **Funciones de la base:** —
- **Tests que la nombran (3):** `e2e/foundation.spec.ts`, `mas-page.test.ts`, `nav.test.ts`

### `/confirmaciones` — Confirmaciones

- **Archivo:** `src/app/(interno)/confirmaciones/page.tsx` (380 líneas)
- **Qué hace:** **Redirige a `/respuestas?tab=confirmar`** (`next.config.ts`, desde el 06/12/2026; la página se retiró). Antes: Respuestas de una reunión por persona, con acciones para gestionar a otros; enlace a Puestos.
- **Quién la ve:** Aprobados con asignaciones de otros a cargo (get_meeting_confirmations); Puestos con can_staff_meeting. · **Sin permiso:** Sin asignaciones de otros: redirige a /respuestas?tab=confirmar. Forbidden: 404.
- **Llegan desde (8):** `(interno)/avisos/actions.ts`, `(interno)/cronograma/[id]/personas/page.tsx`, `(interno)/cronograma/[id]/puestos/actions.ts`, `(interno)/cronograma/[id]/puestos/page.tsx`, `(interno)/en-vivo/[id]/actions.ts`, `components/live/live-console.tsx`, `components/notice-inbox.tsx`, `components/respuestas/confirm-tab.tsx`
- **Lleva a:** `/cronograma/`
- **Funciones de la base:** `respond_assignments`, `respond_live_replacement`, `set_assignment_note`, `my_live_replacement_proposals`, `confirmation_meetings`, `get_meeting_confirmations`, `can_staff_meeting` · **Tablas:** `profiles`
- **Tests que la nombran (8):** `confirmations-action.test.ts`, `e2e-auth/flows.spec.ts`, `load/conflict-ui.spec.ts`, `meeting-moments.test.ts`, `nav.test.ts`, `positions-page.test.ts`, `respuestas-page.test.ts`, `screens-5-6.test.ts`

### `/confirmar-enlace` — Confirmar enlace

- **Archivo:** `src/app/confirmar-enlace/page.tsx` (38 líneas)
- **Qué hace:** Pide confirmar un enlace de un uso (alta, invitación, recuperación, email).
- **Quién la ve:** Anónimo. · **Sin permiso:** Token inválido: /ingresar?error=enlace.
- **Llegan desde (3):** `auth/confirm/route.ts`, `components/shell.tsx`, `proxy.ts`
- **Lleva a:** —
- **Funciones de la base:** —
- **Tests que la nombran (1):** `proxy.test.ts`

### `/cronograma` — Cronograma

- **Archivo:** `src/app/(interno)/cronograma/page.tsx` (353 líneas)
- **Qué hace:** Lista de reuniones (próximas o historial) con filtros; crear, cancelar, tipos, plantillas y contenidos.
- **Quién la ve:** Cualquier aprobado ve la lista (RLS); acciones con can_edit_meetings. · **Sin permiso:** Sin permiso, los controles no aparecen.
- **Llegan desde (23):** `(interno)/calendario/page.tsx`, `(interno)/confirmaciones/actions.ts`, `(interno)/cronograma/[id]/actions.ts`, `(interno)/cronograma/[id]/equipos/[teamId]/actions.ts`, `(interno)/cronograma/[id]/equipos/[teamId]/page.tsx`, `(interno)/cronograma/[id]/observacion/actions.ts`, `(interno)/cronograma/[id]/participacion/actions.ts`, `(interno)/cronograma/[id]/participantes/actions.ts`, `(interno)/cronograma/[id]/puestos/actions.ts`, `(interno)/cronograma/[id]/resumen/page.tsx`, `(interno)/cronograma/[id]/ver/actions.ts`, `(interno)/cronograma/[id]/ver/page.tsx`, `(interno)/cronograma/catalogos/actions.ts`, `(interno)/cronograma/catalogos/page.tsx`, `(interno)/cronograma/contenidos/page.tsx`, `(interno)/disponibilidad/actions.ts`, `(interno)/en-vivo/[id]/actions.ts`, `(interno)/inicio/page.tsx`, `(interno)/personas/actions.ts`, `components/editor/cancel-meeting-form.tsx`, `components/editor/new-meeting-form.tsx`, `lib/nav.ts`, `lib/schedule-list.ts`
- **Lleva a:** `/cronograma/nueva`, `/cronograma/catalogos`, `/cronograma/contenidos`, `/cronograma/`, `/en-vivo/`
- **Funciones de la base:** `get_editor_snapshot`, `meeting_summary`, `get_meeting_review`, `submit_meeting_for_review`, `return_meeting_review`, `duplicate_editor_meeting`, `find_or_create_series`, `template_past_deadlines`, `meeting_time_overlaps`, `create_meeting_series`, `create_meeting_from_base`, `create_editor_meeting`, `copy_template_area_prep`, `cancel_editor_meeting`, `create_directory_person`, `base_answer_summary`, `can_edit_meetings`, `team_note_editor_teams` · **Tablas:** `meetings`, `meeting_blocks`, `resources`, `meeting_list`, `meeting_live_state`
- **Tests que la nombran (11):** `e2e-auth/consultation.spec.ts`, `e2e-auth/flows.spec.ts`, `e2e-auth/recorrido-roles.spec.ts`, `e2e-auth/v2-axe.spec.ts`, `inicio-groups.test.ts`, `nav-crumbs.test.ts`, `nav.test.ts`, `participant-actions.test.ts`, `schedule-list.test.ts`, `staffing-action.test.ts`, `team-block-actions.test.ts`

### `/cronograma/[id]` — Editor de reunión

- **Archivo:** `src/app/(interno)/cronograma/[id]/page.tsx` (26 líneas)
- **Qué hace:** Editor del borrador: programa, revisión y publicación.
- **Quién la ve:** can_edit_meetings; publicar con publish. · **Sin permiso:** Sin permiso o reunión ajena: 404.
- **Llegan desde (24):** `(interno)/canciones/page.tsx`, `(interno)/cobertura/page.tsx`, `(interno)/cronograma/[id]/resumen/page.tsx`, `(interno)/cronograma/[id]/ver/page.tsx`, `(interno)/cronograma/actions.ts`, `(interno)/cronograma/catalogos/actions.ts`, `(interno)/cronograma/catalogos/page.tsx`, `(interno)/cronograma/contenidos/actions.ts`, `(interno)/cronograma/contenidos/page.tsx`, `(interno)/cronograma/contenidos/upload.ts`, `(interno)/cronograma/page.tsx`, `(interno)/en-vivo/[id]/actions.ts`, `(interno)/en-vivo/[id]/page.tsx`, `(interno)/inicio/page.tsx`, `components/area/pending-reviews.tsx`, `components/calendar/calendar-month.tsx`, `components/contents/by-meeting-view.tsx`, `components/editor/meeting-editor.tsx`, `components/editor/new-meeting-form.tsx`, `components/editor/parallel-programs.tsx`, `lib/meeting-nav.ts`, `lib/nav.ts`, `lib/notifications/model.ts`, `lib/onboarding.ts`
- **Lleva a:** —
- **Funciones de la base:** `create_parallel_program`, `has_permission`, `parallel_programs`, `get_live_change_history`, `get_live_pending_changes` · **Tablas:** `person_unavailability`, `meeting_live_state`, `meetings`, `series`
- **Tests que la nombran (28):** `calendar-day-nav.test.ts`, `catalog-action.test.ts`, `e19-recorrido-fixes.test.ts`, `e2e-auth/confirm-delete.spec.ts`, `e2e-auth/editor-permissions.spec.ts`, `e2e-auth/editor-queue.spec.ts`, `e2e-auth/flows.spec.ts`, `e2e-auth/recorrido-roles.spec.ts`, `e2e-auth/shell-stability.spec.ts`, `e2e-auth/ux-followup.spec.ts`, `e2e-auth/ux-hardening.spec.ts`, `editor-detail-tabs.test.ts`, `home-actions.test.ts`, `load/conflict-ui.spec.ts`, `mas-page.test.ts`, `meeting-form-action.test.ts`, `meeting-moments.test.ts`, `my-area-review-inbox.test.ts`, `nav-crumbs.test.ts`, `nav.test.ts`, `notifications.test.ts`, `onboarding.test.ts`, `parallel-programs-ui.test.ts`, `proxy.test.ts`, `schedule-page.test.ts`, `screens-5-6.test.ts`, `session-expired.test.ts`, `states.test.ts`

### `/cronograma/[id]/cierre` — Cierre de la reunión

- **Archivo:** `src/app/(interno)/cronograma/[id]/cierre/page.tsx` (93 líneas)
- **Qué hace:** Cierre: recap si terminó, resumen para quien planifica, enlaces a Resumen y Participación.
- **Quién la ve:** can_edit_meetings o reunión terminada. · **Sin permiso:** Sin permiso: 404.
- **Dudas del resumen:** Una falla transitoria se ve como 404.
- **Llegan desde (1):** `components/meeting/meeting-nav.tsx`
- **Lleva a:** `/cronograma/`
- **Funciones de la base:** `get_live_snapshot`, `list_team_notes`
- **Tests que la nombran (1):** `meeting-moments.test.ts`

### `/cronograma/[id]/compartir` — Compartir programa

- **Archivo:** `src/app/(interno)/cronograma/[id]/compartir/page.tsx` (46 líneas)
- **Qué hace:** PDF del programa publicado para compartir.
- **Quién la ve:** can_share_program (editor o Responsable de algún equipo). · **Sin permiso:** Sin permiso: 404; cancelada o sin publicar: aviso.
- **Llegan desde (1):** `components/meeting/meeting-nav.tsx`
- **Lleva a:** `/cronograma/`
- **Funciones de la base:** —
- **Tests que la nombran (2):** `e2e-auth/hidden-preacher.spec.ts`, `meeting-moments.test.ts`

### `/cronograma/[id]/en-vivo` — Reunión en vivo

- **Archivo:** `src/app/(interno)/cronograma/[id]/en-vivo/page.tsx` (89 líneas)
- **Qué hace:** Vivo para seguir: lo que está en curso, tu turno y el programa.
- **Quién la ve:** Aprobado; momento «envivo» visible (publicada y no cancelada, o can_edit_meetings). · **Sin permiso:** 404 si no hay momento envivo.
- **Dudas del resumen:** loadMeetingNav da null ante cualquier error: falla = 404.
- **Llegan desde (2):** `components/live/live-console.tsx`, `components/meeting/meeting-nav.tsx`
- **Lleva a:** `/cronograma/`
- **Funciones de la base:** —
- **Tests que la nombran (1):** `meeting-moments.test.ts`

### `/cronograma/[id]/equipos/[teamId]` — Contenido del equipo

- **Archivo:** `src/app/(interno)/cronograma/[id]/equipos/[teamId]/page.tsx` (279 líneas)
- **Qué hace:** Notas del equipo para la reunión y responsables.
- **Quién la ve:** get_team_block_notes (plan y read_content del equipo); responsables con assign y read_people. · **Sin permiso:** Forbidden o id inválido: 404.
- **Llegan desde (3):** `(interno)/confirmaciones/actions.ts`, `(interno)/cronograma/[id]/personas/page.tsx`, `(interno)/cronograma/page.tsx`
- **Lleva a:** `/cronograma`
- **Funciones de la base:** `edit_team_block_responsible`, `get_team_block_notes`, `has_permission`, `get_team_block_responsibles` · **Tablas:** `teams`
- **Tests que la nombran (4):** `confirmations-action.test.ts`, `e2e-auth/flows.spec.ts`, `meeting-moments.test.ts`, `team-block-actions.test.ts`

### `/cronograma/[id]/observacion` — Enviar una observación

- **Archivo:** `src/app/(interno)/cronograma/[id]/observacion/page.tsx` (111 líneas)
- **Qué hace:** Enviar una observación a Programa y Admin; lista de enviadas.
- **Quién la ve:** Enviar: aprobado (send_meeting_observation). Leer: can_read_observations (plan o administer). · **Sin permiso:** Sin 404; mensaje al enviar sin acceso.
- **Dudas del resumen:** Reunión inexistente no da 404.
- **Llegan desde (2):** `(interno)/cronograma/[id]/en-vivo/page.tsx`, `lib/notifications/model.ts`
- **Lleva a:** —
- **Funciones de la base:** `send_meeting_observation`, `list_meeting_observations` · **Tablas:** `meeting_list`
- **Tests que la nombran (3):** `e20-actions.test.ts`, `meeting-moments.test.ts`, `notifications.test.ts`

### `/cronograma/[id]/participacion` — Participación

- **Archivo:** `src/app/(interno)/cronograma/[id]/participacion/page.tsx` (142 líneas)
- **Qué hace:** **Redirige a `/cronograma/[id]/cierre`** (`next.config.ts`; la página se retiró el 06/12/2026). Antes: Registrar la participación por equipo, con correcciones después del cierre.
- **Quién la ve:** list_participation: administer o Responsable del equipo. · **Sin permiso:** Sin 404: los equipos sin permiso se omiten.
- **Dudas del resumen:** Sin ningún equipo la página queda vacía.
- **Llegan desde (1):** `(interno)/cronograma/[id]/cierre/page.tsx`
- **Lleva a:** —
- **Funciones de la base:** `set_participation`, `list_participation` · **Tablas:** `teams`
- **Tests que la nombran (3):** `cierre-recap-page.test.ts`, `e20-actions.test.ts`, `meeting-moments.test.ts`

### `/cronograma/[id]/participantes` — Participantes

- **Archivo:** `src/app/(interno)/cronograma/[id]/participantes/page.tsx` (296 líneas)
- **Qué hace:** **Redirige a `/cronograma/[id]/personas`** (`next.config.ts`; la página se retiró el 06/12/2026). Antes: Participantes y grupos de la reunión.
- **Quién la ve:** list_meeting_groups exige is_production. · **Sin permiso:** Forbidden: 404.
- **Dudas del resumen:** Usa is_production (rol viejo).
- **Llegan desde (3):** `(interno)/confirmaciones/page.tsx`, `(interno)/cronograma/[id]/personas/page.tsx`, `(interno)/cronograma/[id]/puestos/page.tsx`
- **Lleva a:** `/cronograma/`
- **Funciones de la base:** `add_block_participant`, `confirm_participant`, `remove_block_participant`, `create_meeting_group`, `list_meeting_groups`, `list_meeting_participants` · **Tablas:** `meetings`, `meeting_blocks`, `people`
- **Tests que la nombran (3):** `inicio-degraded.test.ts`, `meeting-moments.test.ts`, `positions-page.test.ts`

### `/cronograma/[id]/personas` — Personas de la reunión

- **Archivo:** `src/app/(interno)/cronograma/[id]/personas/page.tsx` (194 líneas)
- **Qué hace:** Resumen de confirmados y lista de puestos con «Asignar» (lleva a Puestos), más accesos a Participantes y equipos. *Corregido a mano el 25/11/2026: el resumen automático decía «panel de accesos».*
- **Quién la ve:** can_staff_meeting o can_edit_meetings, o editor de notas de un equipo. · **Sin permiso:** Ninguna puerta visible: 404.
- **Dudas del resumen:** Falla de loadMeetingNav = 404.
- **Llegan desde (1):** `components/meeting/meeting-nav.tsx`
- **Lleva a:** `/cronograma/`, `/confirmaciones`
- **Funciones de la base:** `list_meeting_groups`, `get_meeting_staffing`
- **Tests que la nombran (0):** —

### `/cronograma/[id]/puestos` — Puestos

- **Archivo:** `src/app/(interno)/cronograma/[id]/puestos/page.tsx` (906 líneas)
- **Qué hace:** **Redirige a `/cronograma/[id]/personas`** (`next.config.ts`, desde el 06/12/2026; la página se retiró). Antes: Puestos por equipo: asignar, conflictos, disponibilidad y reemplazos.
- **Quién la ve:** get_meeting_staffing: assign y read_people. · **Sin permiso:** Forbidden: 404.
- **Llegan desde (8):** `(interno)/avisos/actions.ts`, `(interno)/confirmaciones/actions.ts`, `(interno)/confirmaciones/page.tsx`, `(interno)/cronograma/[id]/participantes/page.tsx`, `(interno)/cronograma/[id]/personas/page.tsx`, `(interno)/cronograma/[id]/resumen/page.tsx`, `(interno)/disponibilidad/equipo/page.tsx`, `components/notice-inbox.tsx`
- **Lleva a:** `/cronograma/`, `/confirmaciones`
- **Funciones de la base:** `configure_meeting_position`, `staff_meeting_position`, `set_assignment_note`, `justify_staffing_conflict`, `adjust_meeting_position`, `replace_block_person`, `set_participation_lead`, `request_live_replacement`, `propose_live_replacement`, `record_live_replacement`, `cancel_live_replacement_proposal`, `return_live_replacement`, `respond_live_replacement`, `retry_availability_link`, `get_meeting_staffing`, `get_staffing_conflicts`, `get_block_staffing`, `participation_leads`, `availability_link_status`, `team_availability` · **Tablas:** `live_replacements`, `meetings`, `meeting_revisions`, `person_unavailability`, `people`
- **Tests que la nombran (5):** `confirmations-action.test.ts`, `e2e-auth/availability.spec.ts`, `e2e-auth/flows.spec.ts`, `meeting-moments.test.ts`, `staffing-action.test.ts`

### `/cronograma/[id]/resumen` — Resumen de la reunión

- **Archivo:** `src/app/(interno)/cronograma/[id]/resumen/page.tsx` (189 líneas)
- **Qué hace:** Resumen y líderes de participación.
- **Quién la ve:** Lo decide meeting_summary. · **Sin permiso:** Forbidden: 404; otro error: aviso con reintento.
- **Llegan desde (3):** `(interno)/cronograma/[id]/cierre/page.tsx`, `(interno)/inicio/page.tsx`, `components/live/live-follow.tsx`
- **Lleva a:** `/cronograma/`, `/cronograma`, `/en-vivo/`
- **Funciones de la base:** `meeting_summary`, `participation_leads`
- **Tests que la nombran (3):** `e2e-auth/v2-axe.spec.ts`, `inicio-degraded.test.ts`, `meeting-moments.test.ts`

### `/cronograma/[id]/ver` — Vista del cronograma

- **Archivo:** `src/app/(interno)/cronograma/[id]/ver/page.tsx` (181 líneas)
- **Qué hace:** Programa de consulta para imprimir y compartir, con tareas propias y notas.
- **Quién la ve:** Aprobado de la organización (loadAgenda); tareas con meeting_tasks_for_me. · **Sin permiso:** Sin reunión o revisión: 404.
- **Dudas del resumen:** No confirmado si muestra la revisión publicada o el borrador.
- **Llegan desde (11):** `(interno)/calendario/page.tsx`, `(interno)/cronograma/[id]/compartir/page.tsx`, `(interno)/cronograma/[id]/resumen/page.tsx`, `(interno)/cronograma/page.tsx`, `(interno)/ensayos/[id]/page.tsx`, `(interno)/inicio/page.tsx`, `components/calendar/calendar-month.tsx`, `components/coverage-matrix.tsx`, `components/editor/meeting-editor.tsx`, `components/notice-inbox.tsx`, `lib/meeting-nav.ts`
- **Lleva a:** `/cronograma`, `/cronograma/`
- **Funciones de la base:** `meeting_tasks_for_me`, `list_team_notes`
- **Tests que la nombran (10):** `coverage-view.test.ts`, `e2e-auth/consultation.spec.ts`, `e2e-auth/flows.spec.ts`, `e2e-auth/hidden-preacher.spec.ts`, `e2e-auth/live-control.spec.ts`, `e2e-auth/mio-mi-equipo.spec.ts`, `e2e-auth/v2-axe.spec.ts`, `home-actions.test.ts`, `meeting-moments.test.ts`, `schedule-list.test.ts`

### `/cronograma/catalogos` — Tipos y plantillas

- **Archivo:** `src/app/(interno)/cronograma/catalogos/page.tsx` (668 líneas)
- **Qué hace:** Tipos, bases, series, plantillas y tipos de bloque.
- **Quién la ve:** can_edit_meetings. · **Sin permiso:** Sin permiso: 404.
- **Llegan desde (2):** `(interno)/cronograma/page.tsx`, `components/editor/new-meeting-form.tsx`
- **Lleva a:** `/cronograma`, `/cronograma/catalogos`
- **Funciones de la base:** `get_editor_snapshot`, `template_position_definition`, `apply_template_selected`, `save_block_template`, `delete_block_template`, `save_meeting_base`, `set_meeting_base_archived`, `rename_series`, `set_series_archived`, `series_summary` · **Tablas:** `block_types`, `meeting_templates`, `meeting_types`, `meeting_bases`, `teams`, `series`, `block_templates`, `meetings`
- **Tests que la nombran (5):** `e19-recorrido-fixes.test.ts`, `e2e-auth/confirm-delete.spec.ts`, `e2e-auth/flows.spec.ts`, `schedule-page.test.ts`, `screens-5-6.test.ts`

### `/cronograma/contenidos` — Contenidos reutilizables

- **Archivo:** `src/app/(interno)/cronograma/contenidos/page.tsx` (441 líneas)
- **Qué hace:** **Redirige a `/recursos?tab=contenidos`** (la página solo redirige). Antes: Catálogo de contenidos con uso por reunión y predicadores.
- **Quién la ve:** can_edit_meetings; predicadores con preacher_controls. · **Sin permiso:** Sin permiso: 404.
- **Llegan desde (5):** `(interno)/canciones/page.tsx`, `(interno)/cronograma/actions.ts`, `(interno)/cronograma/page.tsx`, `components/contents/by-meeting-view.tsx`, `lib/nav.ts`
- **Lleva a:** `/cronograma`, `/cronograma/contenidos`, `/canciones`, `/recursos/`
- **Funciones de la base:** `set_message_preacher`, `rename_series`, `update_unlinked_url_resource`, `find_or_create_series`, `delete_empty_series`, `delete_unlinked_url_resource`, `message_preachers`, `preacher_controls`, `series_summary`, `pending_resource_file_cleanup`, `ack_resource_file_cleanup`, `queue_unattached_resource_file`, `replace_unlinked_resource_file`, `delete_unlinked_resource_file` · **Tablas:** `messages`, `people`, `resources`
- **Tests que la nombran (5):** `e2e-auth/flows.spec.ts`, `e2e-auth/recorrido-roles.spec.ts`, `e2e-auth/ux-followup.spec.ts`, `mas-page.test.ts`, `schedule-page.test.ts`

### `/cronograma/nueva` — Nueva reunión

- **Archivo:** `src/app/(interno)/cronograma/nueva/page.tsx` (58 líneas)
- **Qué hace:** Crear una reunión con tipo, serie, plantilla y base.
- **Quién la ve:** can_edit_meetings. · **Sin permiso:** Sin permiso: 404.
- **Llegan desde (6):** `(interno)/cronograma/catalogos/actions.ts`, `(interno)/cronograma/page.tsx`, `(interno)/inicio/page.tsx`, `components/calendar/calendar-month.tsx`, `lib/nav.ts`, `lib/onboarding.ts`
- **Lleva a:** —
- **Funciones de la base:** — · **Tablas:** `meeting_templates`, `meeting_bases`
- **Tests que la nombran (10):** `calendar-day-nav.test.ts`, `catalog-action.test.ts`, `e2e-auth/editor-permissions.spec.ts`, `e2e-auth/flows.spec.ts`, `e2e-auth/shell-stability.spec.ts`, `e2e-auth/ux-hardening.spec.ts`, `home-actions.test.ts`, `nav-crumbs.test.ts`, `onboarding.test.ts`, `states.test.ts`

### `/cuenta` — Mi cuenta

- **Archivo:** `src/app/cuenta/page.tsx` (310 líneas)
- **Qué hace:** Datos personales, equipos, función principal, contraseña, recordatorios y dispositivo.
- **Quién la ve:** Cuenta aprobada, lo propio. · **Sin permiso:** Anónimo: /ingresar; pendiente: /completar-perfil.
- **Dudas del resumen:** Fuera del layout (interno).
- **Llegan desde (8):** `cambiar-clave/page.tsx`, `completar-perfil/actions.ts`, `completar-perfil/page.tsx`, `configuracion/page.tsx`, `mas/page.tsx`, `components/setup-notice.tsx`, `components/shell.tsx`, `lib/nav.ts`
- **Lleva a:** —
- **Funciones de la base:** `set_task_reminder_hour`, `set_primary_function`, `my_task_reminder_hour`, `my_team_functions` · **Tablas:** `team_memberships`, `teams`, `profiles`
- **Tests que la nombran (7):** `account-menu.test.ts`, `e2e/navigation-settings.spec.ts`, `e2e-auth/demo/mobile-consultation.spec.ts`, `e2e-auth/demo/ux-hardening.spec.ts`, `e2e-auth/recorrido-roles.spec.ts`, `mas-page.test.ts`, `nav.test.ts`

### `/demo/cronograma` — Demo del cronograma

- **Archivo:** `src/app/demo/cronograma/page.tsx` (45 líneas)
- **Qué hace:** Cronograma de demostración con datos ficticios.
- **Quién la ve:** Cualquier sesión, incluidas pendientes (requireDemoSession). · **Sin permiso:** Anónimo: 404.
- **Dudas del resumen:** Pendientes la ven.
- **Llegan desde (0):** ninguna referencia en el código
- **Lleva a:** —
- **Funciones de la base:** —
- **Tests que la nombran (3):** `e2e-auth/demo/mobile-consultation.spec.ts`, `e2e-auth/demo/print.spec.ts`, `e2e-auth/demo/ui-second-pass.spec.ts`

### `/demo/editor` — Demo del editor

- **Archivo:** `src/app/demo/editor/page.tsx` (12 líneas)
- **Qué hace:** Editor con datos ficticios.
- **Quién la ve:** Igual que las demos. · **Sin permiso:** Anónimo: 404.
- **Dudas del resumen:** No confirmado que no guarde.
- **Llegan desde (1):** `components/setup-notice.tsx`
- **Lleva a:** —
- **Funciones de la base:** —
- **Tests que la nombran (7):** `e2e-auth/demo/confirm-dialog.spec.ts`, `e2e-auth/demo/editor-desktop.spec.ts`, `e2e-auth/demo/editor-mobile.spec.ts`, `e2e-auth/demo/editor.spec.ts`, `e2e-auth/demo/mobile-consultation.spec.ts`, `e2e-auth/demo/toast-undo.spec.ts`, `e2e-auth/demo/ux-hardening.spec.ts`

### `/demo/sistema` — Sistema de diseño

- **Archivo:** `src/app/demo/sistema/page.tsx` (82 líneas)
- **Qué hace:** Componentes y tokens, leyendo tokens.css en cada carga.
- **Quién la ve:** Igual que las demos. · **Sin permiso:** Anónimo: 404.
- **Dudas del resumen:** Lee el disco en ejecución.
- **Llegan desde (0):** ninguna referencia en el código
- **Lleva a:** —
- **Funciones de la base:** —
- **Tests que la nombran (0):** —

### `/disponibilidad` — Disponibilidad

- **Archivo:** `src/app/(interno)/disponibilidad/page.tsx` (38 líneas)
- **Qué hace:** Redirige a /respuestas?tab=disponibilidad salvo ?persona=.
- **Quién la ve:** Aprobado. · **Sin permiso:** Pendiente: /pendiente.
- **Llegan desde (0):** ninguna referencia en el código
- **Lleva a:** —
- **Funciones de la base:** `add_unavailability`, `remove_unavailability`, `justify_unavailable_assignment`, `accept_my_person_suggestion`, `ensure_my_person`, `has_permission`, `link_member_person`, `respond_availability`, `request_availability`, `request_availability_for_base`, `resend_availability`, `offer_days`, `remove_offered_day` · **Tablas:** `profiles`
- **Tests que la nombran (5):** `availability-action.test.ts`, `e2e-auth/availability.spec.ts`, `e2e-auth/v2-axe.spec.ts`, `nav.test.ts`, `respuestas-redirects.test.ts`

### `/disponibilidad/equipo` — Disponibilidad del equipo

- **Archivo:** `src/app/(interno)/disponibilidad/equipo/page.tsx` (388 líneas)
- **Qué hace:** **Redirige a `/mi-area/equipo`** (la página solo redirige). Antes: Consultar fechas a un equipo y ver respuestas y días ofrecidos.
- **Quién la ve:** can_ask_availability (list_askable_teams). · **Sin permiso:** Sin equipos: 404.
- **Llegan desde (2):** `(interno)/disponibilidad/actions.ts`, `components/respuestas/availability-view.tsx`
- **Lleva a:** `/disponibilidad/equipo`, `/cronograma/`
- **Funciones de la base:** `list_askable_teams`, `team_availability`, `team_cross_assignments`, `team_askable_people`, `team_offered_days` · **Tablas:** `meeting_bases`
- **Tests que la nombran (1):** `e2e-auth/v2-axe.spec.ts`

### `/en-vivo/[id]` — En vivo

- **Archivo:** `src/app/(interno)/en-vivo/[id]/page.tsx` (41 líneas)
- **Qué hace:** Consola para operar el vivo.
- **Quién la ve:** get_live_snapshot: read_agenda, plan u operate_live. · **Sin permiso:** Forbidden o id inválido: 404; borrador: aviso.
- **Llegan desde (6):** `(interno)/cronograma/[id]/resumen/page.tsx`, `(interno)/cronograma/page.tsx`, `(interno)/inicio/page.tsx`, `components/live/live-follow.tsx`, `components/live-message-banner.tsx`, `lib/nav.ts`
- **Lleva a:** `/cronograma/`
- **Funciones de la base:** `get_live_snapshot`, `transition_live`, `send_live_message`, `clear_live_message`, `hand_over_live_control`, `accept_live_offer`, `claim_live_control`, `set_live_substitute`, `resume_live`, `close_interrupted_live`, `send_live_changes`, `apply_live_changes`, `dismiss_live_control_loss`
- **Tests que la nombran (11):** `e2e-auth/feedback.spec.ts`, `e2e-auth/flows.spec.ts`, `e2e-auth/live-control.spec.ts`, `e2e-auth/live-stage.spec.ts`, `home-admin-page.test.ts`, `latency/live-latency.spec.ts`, `live-offline-notice.test.ts`, `load/conflict-ui.spec.ts`, `meeting-moments.test.ts`, `nav.test.ts`, `schedule-page.test.ts`

### `/ensayos` — Ensayos

- **Archivo:** `src/app/(interno)/ensayos/page.tsx` (99 líneas)
- **Qué hace:** Lista de ensayos privados desde hoy; «Nuevo ensayo» para Responsables.
- **Quién la ve:** Aprobado; visibilidad por RLS. · **Sin permiso:** Pendiente: /pendiente.
- **Llegan desde (2):** `(interno)/ensayos/[id]/page.tsx`, `(interno)/ensayos/nuevo/page.tsx`
- **Lleva a:** `/ensayos/nuevo`, `/ensayos/`
- **Funciones de la base:** `create_team_rehearsal`, `invite_team_to_rehearsal`, `cancel_rehearsal_invitation`, `withdraw_rehearsal_team`, `respond_rehearsal_invitation`, `get_rehearsal_snapshot` · **Tablas:** `meetings`, `area_roles`, `teams`
- **Tests que la nombran (1):** `e2e-auth/v2-axe.spec.ts`

### `/ensayos/[id]` — Ensayo

- **Archivo:** `src/app/(interno)/ensayos/[id]/page.tsx` (314 líneas)
- **Qué hace:** Ensayo con equipos invitados y programa; gestión para el dueño.
- **Quién la ve:** Lectura por RLS; gestión con administer o Responsable dueño. · **Sin permiso:** No visible: 404; sin gestión: solo lectura.
- **Llegan desde (2):** `(interno)/ensayos/actions.ts`, `(interno)/ensayos/page.tsx`
- **Lleva a:** `/ensayos`, `/cronograma/`
- **Funciones de la base:** `get_rehearsal_snapshot`, `rehearsal_invitations_for` · **Tablas:** `meetings`, `teams`
- **Tests que la nombran (1):** `e2e-auth/v2-axe.spec.ts`

### `/ensayos/nuevo` — Nuevo ensayo

- **Archivo:** `src/app/(interno)/ensayos/nuevo/page.tsx` (89 líneas)
- **Qué hace:** Crear un ensayo para un equipo propio.
- **Quién la ve:** Responsable de algún equipo. · **Sin permiso:** Sin equipos: 404.
- **Dudas del resumen:** Admin sin rol de Responsable recibe 404 aunque la RPC lo permite.
- **Llegan desde (2):** `(interno)/ensayos/actions.ts`, `(interno)/ensayos/page.tsx`
- **Lleva a:** `/ensayos`
- **Funciones de la base:** — · **Tablas:** `area_roles`
- **Tests que la nombran (1):** `e2e-auth/v2-axe.spec.ts`

### `/feedback` — Feedback

- **Archivo:** `src/app/(interno)/feedback/page.tsx` (21 líneas)
- **Qué hace:** Redirige a «Respuestas» (pestaña feedback), conservando los parámetros ok y error.
- **Quién la ve:** Cualquier persona aprobada (requireAccess); el control real lo hace /respuestas. · **Sin permiso:** Anónimo: redirige a /ingresar. Pendiente o suspendida: redirige a /pendiente.
- **Dudas del resumen:** Qué ve la persona en /respuestas no se revisó.
- **Llegan desde (3):** `(interno)/feedback/admin/page.tsx`, `(interno)/inicio/page.tsx`, `lib/notifications/model.ts`
- **Lleva a:** —
- **Funciones de la base:** `submit_meeting_feedback`
- **Tests que la nombran (4):** `e2e-auth/feedback.spec.ts`, `home-admin-page.test.ts`, `nav.test.ts`, `notifications.test.ts`

### `/feedback/admin` — Feedback del equipo

- **Archivo:** `src/app/(interno)/feedback/admin/page.tsx` (153 líneas)
- **Qué hace:** Lista las reuniones cerradas y las respuestas de feedback identificadas de la reunión elegida.
- **Quién la ve:** Permiso «administer» (has_permission); admin_meeting_feedback también exige administer. · **Sin permiso:** Aprobada sin permiso: 404. meeting inválido o ajeno: 404.
- **Llegan desde (2):** `(interno)/feedback/actions.ts`, `components/respuestas/feedback-view.tsx`
- **Lleva a:** `/feedback`, `/feedback/admin`
- **Funciones de la base:** `has_permission`, `admin_meeting_feedback` · **Tablas:** `meetings`, `people`, `profiles`
- **Tests que la nombran (1):** `e2e-auth/feedback.spec.ts`

### `/ingresar` — Ingresar

- **Archivo:** `src/app/ingresar/page.tsx` (51 líneas)
- **Qué hace:** Formulario de acceso con avisos de sesión vencida y de enlace inválido.
- **Quién la ve:** Anónimo (pública). · **Sin permiso:** Aprobada: redirige a /inicio. Pendiente: redirige a /pendiente.
- **Llegan desde (41):** `(interno)/avisos/actions.ts`, `(interno)/canciones/actions.ts`, `(interno)/confirmaciones/actions.ts`, `(interno)/cronograma/[id]/actions.ts`, `(interno)/cronograma/[id]/observacion/actions.ts`, `(interno)/cronograma/[id]/participacion/actions.ts`, `(interno)/cronograma/[id]/participantes/actions.ts`, `(interno)/cronograma/[id]/puestos/actions.ts`, `(interno)/cronograma/[id]/ver/actions.ts`, `(interno)/disponibilidad/actions.ts`, `(interno)/ensayos/actions.ts`, `(interno)/feedback/actions.ts`, `(interno)/invitation-offer-actions.ts`, `(interno)/material/[id]/actions.ts`, `(interno)/mi-area/actions.ts`, `(interno)/notas/actions.ts`, `(interno)/pedidos/actions.ts`, `(interno)/recursos/[id]/route.ts`, `(interno)/repertorio/[id]/actions.ts`, `(interno)/responsible-proposal-actions.ts`, `actualizar-clave/page.tsx`, `auth/actions.ts`, `auth/callback/route.ts`, `auth/confirm/route.ts`, `cambiar-clave/actions.ts`, `completar-perfil/actions.ts`, `completar-perfil/page.tsx`, `completar-perfil/teams-action.ts`, `confirmar-enlace/page.tsx`, `cuenta/actions.ts`, `cuenta/page.tsx`, `mas/page.tsx`, `page.tsx`, `pendiente/page.tsx`, `unirse/actions.ts`, `components/auth-form.tsx`, `components/logout-cleanup.tsx`, `components/shell.tsx`, `lib/auth.ts`, `lib/session-expired.ts`, `proxy.ts`
- **Lleva a:** `/recuperar`
- **Funciones de la base:** —
- **Tests que la nombran (38):** `access-pages.test.ts`, `app-path.test.ts`, `auth-form.test.ts`, `availability-action.test.ts`, `e2e/foundation.spec.ts`, `e2e-auth/access-denied-roles.spec.ts`, `e2e-auth/availability.spec.ts`, `e2e-auth/calendar-ux.spec.ts`, `e2e-auth/confirm-delete.spec.ts`, `e2e-auth/consultation.spec.ts`, `e2e-auth/contacts.spec.ts`, `e2e-auth/demo/ui-second-pass.spec.ts`, `e2e-auth/editor-permissions.spec.ts`, `e2e-auth/editor-queue.spec.ts`, `e2e-auth/feedback.spec.ts`, `e2e-auth/flows.spec.ts`, `e2e-auth/hidden-preacher.spec.ts`, `e2e-auth/historial.spec.ts`, `e2e-auth/home.spec.ts`, `e2e-auth/invitation-offers.spec.ts`, `e2e-auth/live-control.spec.ts`, `e2e-auth/live-stage.spec.ts`, `e2e-auth/mio-mi-equipo.spec.ts`, `e2e-auth/notices.spec.ts`, `e2e-auth/recorrido-roles.spec.ts`, `e2e-auth/shell-stability.spec.ts`, `e2e-auth/swaps.spec.ts`, `e2e-auth/unified-person.spec.ts`, `e2e-auth/ux-followup.spec.ts`, `e2e-auth/ux-hardening.spec.ts`, `e2e-auth/v2-axe.spec.ts`, `helpers/demo-login.ts`, `home-page.test.ts`, `latency/live-latency.spec.ts`, `mas-page.test.ts`, `nav-unavailable.test.ts`, `proxy.test.ts`, `session-expired.test.ts`

### `/inicio` — Inicio

- **Archivo:** `src/app/(interno)/inicio/page.tsx` (1282 líneas)
- **Qué hace:** Panel principal con avisos, próxima reunión, tareas, ensayos, ofertas y tarjetas según rol.
- **Quién la ve:** Cualquier persona aprobada; tarjetas de administración con administer; áreas si isProducer. · **Sin permiso:** Anónimo: /ingresar. Pendiente: /pendiente. Perfil incompleto: /completar-perfil.
- **Dudas del resumen:** Archivo grande leído en partes.
- **Llegan desde (24):** `(interno)/avisos/actions.ts`, `(interno)/confirmaciones/actions.ts`, `(interno)/cronograma/[id]/not-found.tsx`, `(interno)/disponibilidad/actions.ts`, `(interno)/en-vivo/[id]/not-found.tsx`, `(interno)/ensayos/actions.ts`, `(interno)/feedback/actions.ts`, `(interno)/invitation-offer-actions.ts`, `(interno)/mi-area/page.tsx`, `(interno)/responsible-proposal-actions.ts`, `auth/actions.ts`, `completar-perfil/actions.ts`, `completar-perfil/page.tsx`, `cuenta/page.tsx`, `pendiente/page.tsx`, `unirse/actions.ts`, `components/access-denied.tsx`, `components/live/live-console.tsx`, `components/shell.tsx`, `lib/auth-pages.ts`, `lib/auth-validation.ts`, `lib/confirm-link.ts`, `lib/nav.ts`, `lib/session-expired.ts`
- **Lleva a:** `/en-vivo/`, `/mi-area`, `/inicio`, `/respuestas`, `/cronograma/nueva`, `/cronograma`, `/cronograma/`
- **Funciones de la base:** `acknowledge_welcome`, `claim_my_invitation`, `ensure_my_person`, `can_edit_meetings`, `has_permission`, `my_assignment_calendar`, `my_welcome`, `list_my_availability_requests`, `onboarding_counts`, `meeting_summary`, `my_open_tasks`, `my_rehearsal_invitations`, `my_invitation_offers`, `area_overview`, `list_area_team`, `coverage_matrix`, `get_meeting_confirmations` · **Tablas:** `first_steps_dismissals`, `personal_notifications`, `meeting_list`, `profiles`, `meeting_live_state`, `team_responsible_proposals`, `teams`, `area_roles`
- **Tests que la nombran (25):** `access-pages.test.ts`, `account-avatar.test.ts`, `account-menu.test.ts`, `app-path.test.ts`, `auth-validation-env.test.ts`, `auth.test.ts`, `availability-action.test.ts`, `confirm-link.test.ts`, `confirmations-action.test.ts`, `e2e/foundation.spec.ts`, `e2e-auth/feedback.spec.ts`, `e2e-auth/invitation-offers.spec.ts`, `e2e-auth/recorrido-roles.spec.ts`, `e2e-auth/v2-axe.spec.ts`, `e2e-basepath/prefix.spec.ts`, `inicio-groups.test.ts`, `live-offline-notice.test.ts`, `nav.test.ts`, `not-found-pages.test.ts`, `offline-theme.test.ts`, `proxy.test.ts`, `pwa-shell.test.ts`, `schedule-list.test.ts`, `session-expired.test.ts`, `states.test.ts`

### `/mas` — Más

- **Archivo:** `src/app/mas/page.tsx` (151 líneas)
- **Qué hace:** Menú «Más» con enlaces según el rol, contadores, nombre y cerrar sesión.
- **Quién la ve:** Cualquier persona aprobada; enlaces según loadNavContext. · **Sin permiso:** Anónimo: /ingresar. Pendiente: /pendiente.
- **Dudas del resumen:** El menú no concede acceso; cada destino decide.
- **Llegan desde (1):** `components/shell.tsx`
- **Lleva a:** `/cuenta`, `/avisos`
- **Funciones de la base:** — · **Tablas:** `profiles`
- **Tests que la nombran (3):** `e2e-auth/home.spec.ts`, `e2e-auth/recorrido-roles.spec.ts`, `e2e-auth/ux-followup.spec.ts`

### `/material/[id]` — Material

- **Archivo:** `src/app/(interno)/material/[id]/page.tsx` (253 líneas)
- **Qué hace:** Material de Multimedia de una reunión: bloques, letras, notas y enlaces, con acciones según permisos.
- **Quién la ve:** RPC get_material: administer, producción o miembro de Multimedia. · **Sin permiso:** id inválido: 404. Sin acceso: aviso «El material de Multimedia lo ven Multimedia, Programa y Admin.» (no 404).
- **Dudas del resumen:** El código usa is_production; no claro si equivale a Programa.
- **Llegan desde (2):** `(interno)/repertorio/page.tsx`, `lib/notifications/model.ts`
- **Lleva a:** `/repertorio`
- **Funciones de la base:** `mark_material_prepared`, `add_material_note`, `mark_lyrics_reviewed`, `get_material`, `list_block_links`, `lyrics_review_status`, `material_capabilities`
- **Tests que la nombran (2):** `music-notices.test.ts`, `notifications.test.ts`

### `/mi-area` — Mi equipo

- **Archivo:** `src/app/(interno)/mi-area/page.tsx` (839 líneas)
- **Qué hace:** Vista «Mi equipo» de una reunión: estado del área, tareas, propuestas y selector de área.
- **Quién la ve:** Cualquier persona aprobada; sus áreas por loadNavContext; Admin o Responsable de Programa ven todos los equipos. · **Sin permiso:** Sin áreas: «Sin equipo asignado.» (no 404).
- **Dudas del resumen:** Leído en parte.
- **Llegan desde (3):** `(interno)/inicio/page.tsx`, `(interno)/mi-area/equipo/page.tsx`, `lib/nav.ts`
- **Lleva a:** `/mi-area/equipo`, `/mi-area`, `/inicio`
- **Funciones de la base:** `save_area_task`, `set_area_task_due`, `remove_area_task`, `restore_area_task`, `cancel_area_task`, `reactivate_area_task`, `set_area_task_done`, `set_area_state`, `save_block_indication`, `save_area_member`, `set_member_faculty`, `create_team`, `set_team_responsible`, `authorize_program_team`, `remove_area_member`, `propose_area_task`, `create_member_link`, `cancel_member_link`, `create_team_person`, `list_pending_reviews`, `list_area_prep`, `list_area_blocks`, `list_block_indications` · **Tablas:** `teams`, `meeting_list`, `team_memberships`
- **Tests que la nombran (7):** `e2e-auth/recorrido-roles.spec.ts`, `e2e-auth/v2-axe.spec.ts`, `home-admin-page.test.ts`, `inicio-degraded.test.ts`, `inicio-groups.test.ts`, `my-area-page.test.ts`, `partial-save-retry.test.ts`

### `/mi-area/equipo` — Equipo

- **Archivo:** `src/app/(interno)/mi-area/equipo/page.tsx` (454 líneas)
- **Qué hace:** Gestiona un equipo: personas, invitaciones, solicitudes, facultades e historial.
- **Quién la ve:** list_manageable_teams (Responsable del área, o Programa sobre equipos sin Responsable). · **Sin permiso:** Sin equipos gestionables o área ajena: 404.
- **Dudas del resumen:** Leído en parte.
- **Llegan desde (8):** `(interno)/cross-team-actions.ts`, `(interno)/mi-area/actions.ts`, `(interno)/mi-area/invitaciones-actions.ts`, `(interno)/mi-area/page.tsx`, `(interno)/personas/invitaciones-actions.ts`, `(interno)/team-request-actions.ts`, `lib/invitation-offers.ts`, `lib/onboarding.ts`
- **Lleva a:** `/mi-area`, `/mi-area/equipo`
- **Funciones de la base:** `list_manageable_teams`, `list_area_team`, `list_faculty_history` · **Tablas:** `team_memberships`, `directory_access_requests`, `member_invite_links`, `invitation_team_offers`, `teams`, `team_responsible_proposals`
- **Tests que la nombran (7):** `cross-team-request.test.ts`, `e2e-auth/v2-axe.spec.ts`, `onboarding.test.ts`, `program-invites.test.ts`, `responsible-proposals.test.ts`, `team-person-action.test.ts`, `team-request-inbox.test.ts`

### `/notas` — Notas · Entre equipos

- **Archivo:** `src/app/(interno)/notas/page.tsx` (222 líneas)
- **Qué hace:** Notas entre equipos (bandeja, enviadas, archivadas) y envío si corresponde.
- **Quién la ve:** Cualquier persona aprobada; lista por list_team_notes; enviar si team_note_candidates responde. · **Sin permiso:** Sin permiso de envío: no aparece «+ Nota».
- **Dudas del resumen:** list_team_notes no revisada.
- **Llegan desde (4):** `(interno)/notas/[id]/page.tsx`, `components/meeting/meeting-recap.tsx`, `lib/nav.ts`, `lib/notifications/model.ts`
- **Lleva a:** `/notas/`
- **Funciones de la base:** `create_team_note`, `reply_team_note`, `delete_team_note`, `set_team_note_state`, `list_team_notes`, `team_note_candidates` · **Tablas:** `teams`, `meetings`
- **Tests que la nombran (4):** `e2e-auth/recorrido-roles.spec.ts`, `e2e-auth/v2-axe.spec.ts`, `entre-equipos.test.ts`, `nav.test.ts`

### `/notas/[id]` — Nota entre equipos

- **Archivo:** `src/app/(interno)/notas/[id]/page.tsx` (115 líneas)
- **Qué hace:** Una nota con sus respuestas: responder, archivar, marcar sin leer, eliminar si es propia.
- **Quién la ve:** open_team_note (note_can_read). · **Sin permiso:** id inválido o sin permiso: 404.
- **Llegan desde (2):** `(interno)/notas/actions.ts`, `(interno)/notas/page.tsx`
- **Lleva a:** `/notas`
- **Funciones de la base:** `open_team_note`
- **Tests que la nombran (0):** —

### `/pedidos` — Pedidos · Entre equipos

- **Archivo:** `src/app/(interno)/pedidos/page.tsx` (206 líneas)
- **Qué hace:** Pedidos entre equipos (me piden, pedí yo, resueltos): responder y enviar.
- **Quién la ve:** Cualquier persona aprobada; lista por list_requests; enviar si pastor_recipients responde. · **Sin permiso:** Sin permiso de envío: no aparece «+ Pedido».
- **Dudas del resumen:** list_requests no revisada.
- **Llegan desde (1):** `lib/notifications/model.ts`
- **Lleva a:** `/pedidos`
- **Funciones de la base:** `create_request`, `answer_request`, `list_requests`, `pastor_recipients` · **Tablas:** `meetings`, `teams`
- **Tests que la nombran (2):** `music-notices.test.ts`, `nav.test.ts`

### `/pendiente` — Acceso pendiente

- **Archivo:** `src/app/pendiente/page.tsx` (181 líneas)
- **Qué hace:** Cuenta en revisión: pedir acceso, ver perfil y avisos de invitación.
- **Quién la ve:** Sesión pendiente o suspendida. · **Sin permiso:** Anónimo: /ingresar. Aprobado: /inicio.
- **Llegan desde (7):** `(interno)/cronograma/[id]/equipos/[teamId]/actions.ts`, `(interno)/recursos/[id]/route.ts`, `auth/actions.ts`, `completar-perfil/actions.ts`, `mas/page.tsx`, `lib/auth-pages.ts`, `lib/auth.ts`
- **Lleva a:** `/`, `/completar-perfil`
- **Funciones de la base:** `claim_my_invitation` · **Tablas:** `profiles`
- **Tests que la nombran (1):** `access-pages.test.ts`

### `/personas` — Personas y equipos

- **Archivo:** `src/app/(interno)/personas/page.tsx` (665 líneas)
- **Qué hace:** Directorio de personas y equipos con pestañas; gestionar integrantes y roles.
- **Quién la ve:** Personas y Equipos con can_view_people; Por aprobar e Invitaciones con administer. · **Sin permiso:** Sin ninguna pestaña: 404.
- **Llegan desde (12):** `(interno)/administracion/inline-actions.ts`, `(interno)/administracion/page.tsx`, `(interno)/administracion/personas/actions.ts`, `(interno)/administracion/personas/page.tsx`, `(interno)/cronograma/actions.ts`, `(interno)/personas/[id]/page.tsx`, `components/directory/directory-view.tsx`, `components/directory/person-create-panel.tsx`, `components/personas/personas-tabs.tsx`, `components/personas/por-aprobar.tsx`, `lib/nav.ts`, `lib/onboarding.ts`
- **Lleva a:** —
- **Funciones de la base:** `has_permission`, `remove_team_member`, `create_directory_person`, `set_person_team_functions`, `invite_person_access`, `directory_team_references`, `can_view_people` · **Tablas:** `people`, `team_memberships`, `person_contacts`, `directory_access_requests`, `team_member_roles`, `teams`, `roles`, `memberships`
- **Tests que la nombran (17):** `directory-action.test.ts`, `directory-empty-state.test.ts`, `e2e/foundation.spec.ts`, `e2e-auth/consultation.spec.ts`, `e2e-auth/contacts.spec.ts`, `e2e-auth/editor-permissions.spec.ts`, `e2e-auth/flows.spec.ts`, `e2e-auth/recorrido-roles.spec.ts`, `e2e-auth/unified-person.spec.ts`, `e2e-auth/ux-hardening.spec.ts`, `home-actions.test.ts`, `nav.test.ts`, `onboarding.test.ts`, `person-create-panel.test.ts`, `personas-unificada.test.ts`, `program-invites.test.ts`, `screens-5-6.test.ts`

### `/personas/[id]` — Ficha de persona

- **Archivo:** `src/app/(interno)/personas/[id]/page.tsx` (350 líneas)
- **Qué hace:** Ficha de una persona: contacto, equipos y roles; ?cuenta=1 muestra una cuenta sin persona.
- **Quién la ve:** can_view_people o administer; Acceso solo administer; contacto y acciones por permisos de equipo. · **Sin permiso:** Sin permiso: 404.
- **Llegan desde (3):** `components/directory/directory-view.tsx`, `components/directory/team-member-rows.tsx`, `lib/personas-tabs.ts`
- **Lleva a:** `/personas`
- **Funciones de la base:** `has_permission`, `can_view_people` · **Tablas:** `profiles`, `people`, `teams`, `roles`, `team_memberships`, `team_member_roles`, `person_contacts`, `memberships`
- **Tests que la nombran (1):** `personas-unificada.test.ts`

### `/recuperar` — Recuperar contraseña

- **Archivo:** `src/app/recuperar/page.tsx` (12 líneas)
- **Qué hace:** Recuperar la contraseña por correo.
- **Quién la ve:** Anónimo. · **Sin permiso:** Con sesión: redirige.
- **Llegan desde (4):** `ingresar/page.tsx`, `components/auth-form.tsx`, `components/shell.tsx`, `proxy.ts`
- **Lleva a:** —
- **Funciones de la base:** —
- **Tests que la nombran (3):** `auth-form.test.ts`, `e2e/foundation.spec.ts`, `proxy.test.ts`

### `/registro` — Crear cuenta

- **Archivo:** `src/app/registro/page.tsx` (13 líneas)
- **Qué hace:** Crear cuenta; Google si está habilitado.
- **Quién la ve:** Anónimo. · **Sin permiso:** Con sesión: redirige.
- **Llegan desde (4):** `unirse/actions.ts`, `components/auth-form.tsx`, `components/shell.tsx`, `proxy.ts`
- **Lleva a:** —
- **Funciones de la base:** —
- **Tests que la nombran (4):** `auth-form.test.ts`, `e2e/foundation.spec.ts`, `e2e-auth/ux-hardening.spec.ts`, `proxy.test.ts`

### `/repertorio` — Música por reunión

- **Archivo:** `src/app/(interno)/repertorio/page.tsx` (86 líneas)
- **Qué hace:** **Redirige a `/recursos?tab=materiales`** (la página solo redirige). Antes: Próximas reuniones (hasta 12) con conteo de canciones y enlaces a repertorio y material.
- **Quién la ve:** Cualquier aprobado; filas por RLS. · **Sin permiso:** Sin reuniones: vacío.
- **Llegan desde (5):** `(interno)/material/[id]/actions.ts`, `(interno)/material/[id]/page.tsx`, `(interno)/repertorio/[id]/actions.ts`, `(interno)/repertorio/[id]/page.tsx`, `lib/nav.ts`
- **Lleva a:** `/repertorio/`, `/material/`
- **Funciones de la base:** `repertoire_song_counts` · **Tablas:** `meetings`
- **Tests que la nombran (2):** `e2e-auth/recorrido-roles.spec.ts`, `nav.test.ts`

### `/repertorio/[id]` — Repertorio

- **Archivo:** `src/app/(interno)/repertorio/[id]/page.tsx` (617 líneas)
- **Qué hace:** Repertorio de una reunión: canciones, orden, enlaces y versión compartida; vistas por equipo.
- **Quién la ve:** get_repertoire: administer o Música (acordes y notas solo escritores); Sonido y Multimedia sus vistas; audiencia de la reunión la versión compartida. · **Sin permiso:** Sin acceso: mensaje «No tenés acceso al repertorio de esta reunión.», no 404.
- **Dudas del resumen:** Un fallo técnico muestra el mismo mensaje.
- **Llegan desde (3):** `(interno)/repertorio/page.tsx`, `components/contents/by-meeting-view.tsx`, `lib/notifications/model.ts`
- **Lleva a:** `/repertorio`
- **Funciones de la base:** `get_repertoire`, `save_repertoire`, `add_library_song`, `share_repertoire`, `remove_block_link`, `save_song_private`, `list_block_links`, `suggest_library_songs` · **Tablas:** `meetings`
- **Tests que la nombran (1):** `music-notices.test.ts`

### `/respuestas` — Avisos

- **Archivo:** `src/app/(interno)/respuestas/page.tsx` (121 líneas)
- **Qué hace:** «Avisos»: pestañas Confirmar, Disponibilidad y Feedback con contador.
- **Quién la ve:** Cualquier aprobado; cada pestaña por su RPC. · **Sin permiso:** Sin pendientes: «Estás al día».
- **Llegan desde (9):** `(interno)/confirmaciones/actions.ts`, `(interno)/confirmaciones/page.tsx`, `(interno)/disponibilidad/page.tsx`, `(interno)/feedback/page.tsx`, `(interno)/inicio/page.tsx`, `components/respuestas/confirm-tab.tsx`, `components/respuestas/respuestas-header.tsx`, `lib/nav.ts`, `lib/onboarding.ts`
- **Lleva a:** —
- **Funciones de la base:** —
- **Tests que la nombran (11):** `confirmations-action.test.ts`, `confirmations-page.test.ts`, `e2e-auth/availability.spec.ts`, `e2e-auth/recorrido-roles.spec.ts`, `home-actions.test.ts`, `inicio-degraded.test.ts`, `inicio-groups.test.ts`, `nav.test.ts`, `onboarding.test.ts`, `respuestas-page.test.ts`, `respuestas-redirects.test.ts`

### `/reuniones/[id]` — Agenda de la reunión

- **Archivo:** `src/app/reuniones/[id]/page.tsx` (41 líneas)
- **Qué hace:** Agenda pública de una reunión publicada.
- **Quién la ve:** Anónimo (public_agenda). · **Sin permiso:** Sin filas: 404.
- **Llegan desde (4):** `(interno)/cronograma/actions.ts`, `components/editor/meeting-editor.tsx`, `components/public-agenda.tsx`, `components/upcoming-meetings.tsx`
- **Lleva a:** `/`
- **Funciones de la base:** `public_agenda`, `public_now`
- **Tests que la nombran (5):** `e2e/foundation.spec.ts`, `e2e-auth/consultation.spec.ts`, `e2e-auth/live-control.spec.ts`, `home-page.test.ts`, `upcoming-meetings.test.ts`

### `/salida`

- **Archivo:** `src/app/salida/page.tsx` (27 líneas)
- **Qué hace:** Cierra la sesión y borra datos locales.
- **Quién la ve:** Cualquiera. · **Sin permiso:** No redirige.
- **Llegan desde (3):** `auth/actions.ts`, `components/shell.tsx`, `lib/pwa-shell.ts`
- **Lleva a:** —
- **Funciones de la base:** —
- **Tests que la nombran (3):** `e2e-auth/demo/ux-hardening.spec.ts`, `e2e-auth/logout-cache.spec.ts`, `pwa-shell.test.ts`

### `/unirse` — Unirme a un equipo

- **Archivo:** `src/app/unirse/page.tsx` (118 líneas)
- **Qué hace:** Enlace de invitación a un equipo: ingresar o crear cuenta y unirse (un uso).
- **Quién la ve:** Anónimo ve ingreso; con sesión peek_member_link y redeem_member_link. · **Sin permiso:** Token inválido: «Enlace no válido».
- **Dudas del resumen:** Si el canje falla el token queda en la URL.
- **Llegan desde (2):** `completar-perfil/actions.ts`, `lib/auth-pages.ts`
- **Lleva a:** `/`
- **Funciones de la base:** `redeem_member_link`, `peek_member_link`
- **Tests que la nombran (1):** `e2e-auth/v2-axe.spec.ts`
