# Crono Unidos V2 — plan de la etapa 1

**Fecha:** 11/11/2026. **Estado:** plan para revisión del propietario. No autoriza por sí mismo cambios de código, migraciones ni despliegues.

Este documento reemplaza, para la etapa 1, al orden de construcción de la sección 24 de [VERSION-2-ENTREGA-FINAL](archivo/VERSION-2-ENTREGA-FINAL.md). El acta sigue siendo la fuente de detalle de cada regla; acá queda solo lo vigente y lo que se construye primero. La dirección visual y los wireframes se trabajan aparte, sobre las referencias de [v2turbo](archivo/v2turbo.md).

**Cómo se armó:** lectura completa de los documentos V2 y dos lecturas del código local (`main` en `3250f49`): una de identidad, permisos e invitaciones, y otra de pantallas y funciones. No se ejecutó la aplicación ni se consultó producción para este plan. Las afirmaciones sobre V1 salen de migraciones y código; donde una función se parchea sobre su definición viva, hay que confirmar la definición efectiva antes de tocarla.

## 1. Alcance decidido por el propietario (11/11/2026)

Uso real: reunión los domingos, reunión de jóvenes los sábados y ensayos de equipo. Lo que hoy funciona mal es saber quién sirve cada fecha; lo que falló al arrancar fueron permisos e invitaciones.

### Entra en la etapa 1

1. Arreglar los defectos de V1 ya reproducidos.
2. Accesos: niveles por equipo, Pastor combinable, retiro de «Observa», equipo Sonido Stream y facultades individuales.
3. Invitaciones: por correo, con entrada directa por Google y activación por correo para usuario y contraseña; enlace para Integrantes.
4. Disponibilidad por fecha y asignación. «Turnos» significa quién sirve cada domingo.
5. Ensayos creados por el Responsable de equipo, con invitación a otros equipos.
6. Tres vistas del cronograma (General, Mi equipo, Mi programa) e Inicio según el acceso.
7. Resumen de Programa, revisión y publicación; tareas de reunión con «Me encargo».
8. Notas dirigidas entre equipos.
9. Nombre del predicador oculto.
10. Relevo del control del vivo cuando quien controla pierde conexión.
11. Programas paralelos.

### Queda para después

Eventos con varias jornadas, franjas de turnos dentro de una reunión, colaboradores por un día, cancelación con espera de 30 minutos, cancelación durante el vivo, eliminación con histórico, mensajes del Pastor, tareas independientes de reunión, delegación y propuestas ampliadas de tareas, recordatorios de letras, renumeración de series, avisos con la aplicación cerrada (Web Push), importación y exportación de ProPresenter.

Agregados el 12/11/2026 por decisión del propietario:

- **Retirar un equipo invitado con el ensayo en vivo** (etapa 5; acta L1648–1650). Los ensayos todavía no tienen vivo (P9). Retirar un equipo que ya aceptó, fuera del vivo, sí se construye (E18 T11).
- **Borrado del historial** por el propietario con doble confirmación (acta L2195; P16). E21 construyó solo la consulta (13/11/2026): el historial queda indefinido y de solo lectura, con una prueba de que ningún rol lo borra.
- **Plazos de retención** de notas, mensajes, feedback y registros (acta L1156; P17). Se construyó solo la caducidad de avisos operativos a 48 h (E21 T4, política A del 13/11/2026); no se borra contenido hasta fijar plazos.

**Ya no es diferida:** la cesión del control a un Responsable de equipo confirmado, que la etapa 10 dejaba para después, se construye en E15 T9 con aceptación de un toque de quien recibe; si no acepta, quien cedió conserva el control (P15, 12/11/2026).

No se descartan. **Criterio (P18, 12/11/2026):** ninguno entra en las etapas 12 a 21; cada uno «se decide cuando una reunión real lo necesite dos veces».

### Reglas que cambian respecto del acta

- **Cambio de horario:** una sola regla. Si cambia el día, o el horario más de una hora, se avisa y quienes habían confirmado vuelven a confirmar. Se elimina la excepción del domingo por la mañana. Decidida por el propietario el 11/11/2026.
- **Relevo del vivo:** se reemplaza la cadena automática (secundaria con aceptación, esperas y orden de designación) por la toma manual descripta en la etapa 10, confirmada por el propietario el 11/11/2026, con el ofrecimiento al suplente del punto siguiente.
- **Suplente del vivo (12/11/2026):** al perder la señal el titular, se le ofrece el control al suplente y lo acepta con un toque. Tiene una ventana exclusiva de 30 s más (60 s desde la última señal); duración confirmada por el propietario el 12/11/2026. Si no responde, cualquier persona autorizada puede tomarlo. Reemplaza el «solo destacado» de la etapa 10 (punto 6). Se construye en E15 T1.
- **Modelo de invitación (12/11/2026):** la invitación a un equipo siempre pide que la persona acepte, equipo por equipo, también para pasar de Integrante a Responsable. Dos excepciones entran directas: la invitación a Administración y la invitación a Pastor. No se conservan «Otorgar acceso por correo» ni el aumento directo de nivel para equipos (acta L667, L671); bajar de nivel o sacar de un equipo se aplica directo con aviso. Las invitaciones de equipo pendientes se convierten en ofertas a aceptar con su vigencia original. La única vía para invitar es Personas. Reemplaza la entrada directa para todo de la etapa 3. Se construye en E16 (plan de las etapas 12 a 21).
- **Agenda pública sin serie (12/11/2026):** la agenda pública no muestra nombre ni número de serie; queda como hoy y `AGENTS.md:21` no cambia. Contradice el acta (L1786, aprobado en L1833). El nombre y el número de serie se siguen mostrando juntos dentro de la reunión.

- **Nombre del equipo «Stream» (12/11/2026):** pasa a llamarse «Transmisión» solo en el nombre visible (la clave interna `stream` no cambia), para distinguirlo de «Sonido Stream». El acta (L66) lo llama «Stream».
- **Vínculo cuenta–persona (12/11/2026):** una cuenta aprobada tiene su propia persona del directorio; si ya hay una con su correo verificado no se crea otra, y el canje del enlace de Integrantes nunca crea «Nueva persona»: sin nombre pide completarlo antes. Vincular no da permisos. El detalle está en [DECISIONS.md](DECISIONS.md#vínculo-cuenta–persona--12112026-v2-e12). El acta no lo define.

## 2. Qué ya tiene V1 y qué falta

| Función de la etapa 1 | Estado en V1 | Base a reutilizar |
| --- | --- | --- |
| Niveles Responsable e Integrante por equipo | Ya existe | `area_roles`, `save_member_access` |
| Pastor combinable | Adaptar: hoy es el rol especial `consulta`, uno por cuenta y excluyente con Administración | `special_roles`, `private.is_pastor` |
| Retirar «Observa» | Adaptar: oculto en la interfaz, vigente en la base | `src/lib/area-roles.ts`, checks de `area_roles` |
| Equipo Sonido Stream | No existe: el catálogo de equipos base admite cinco claves | `ensure_base_teams`, `guard_base_team` |
| Facultades individuales por persona y equipo | Adaptar: los interruptores son por equipo entero; solo Administración puede dar un permiso suelto | `permission_grants`, `area_switches` |
| Invitación por correo con entrada directa por Google | Ya existe en la base, salvo para Administración; falta la prueba real con Google | `claim_my_invitation`, `directory_access_requests` |
| Activación por correo con usuario y contraseña | Ya existe | `/auth/confirm`, `/actualizar-clave` |
| Enlace de invitación para Integrantes | No existe | `team_join_requests` como antecedente |
| Disponibilidad por fecha y equipo | No existe: solo ausencias por rango | `person_unavailability`, `available_people_for_position` |
| Ensayos privados de equipo | No existe: toda reunión publicada sale en la agenda pública y solo crea quien tiene `plan` | `meetings`, `meeting_types` |
| Vistas General, Mi equipo y Mi programa | Adaptar: hay filtros Todo, Mío y Mi equipo | `scoped-agenda.tsx`, `agenda_relevance` |
| Inicio según el acceso | Adaptar: muestra tres reuniones y tres renglones fijos | `src/app/(interno)/inicio/page.tsx` |
| Resumen de Programa por reunión | Adaptar: `area_overview` existe solo para la próxima reunión | `area_overview` |
| Reenvío obligatorio si el borrador cambió | Adaptar: se calcula `stale`, pero no bloquea publicar | `meeting_reviews`, `publish_revision` |
| Tareas con «Me encargo» | Adaptar: hay tareas; no hay autoasignación | `area_tasks`, `area_task_assignees` |
| Notas dirigidas entre equipos | Adaptar: hay pedidos con una sola respuesta, sin menciones ni envío por Integrantes | `meeting_requests` |
| Predicador oculto | No existe; el nombre puede estar en cuatro lugares | `messages`, `block_assignment_links`, `block_participants`, `block_guests` |
| Tomar el control del vivo sin cesión | Ya existe, manual; no hay detección de desconexión | `take_live_control`, `live-console.tsx` |
| Programas paralelos | No existe: las subactividades son relativas al bloque y sin control propio | `block_subactivities`, `transition_live` |
| Autoguardado del editor | No existe: guardado manual con aviso al salir | `meeting-editor.tsx` |

Infraestructura que ya está: avisos internos con tipos, recordatorios programados con `pg_cron`, Realtime en la consola en vivo, correo solo para feedback, caché offline. No hay avisos con la aplicación cerrada.

## 3. Matriz de accesos V2 sobre los permisos de V1

Los diagramas de la sección 11 del acta describen bien cada rol y sus combinaciones, pero no los cruzan con los permisos reales. Esta tabla es ese cruce y es la base de las pruebas de la etapa 2.

| Acceso V2 | Cómo se guarda hoy | Permisos efectivos hoy | Cambio para V2 |
| --- | --- | --- | --- |
| Administración | Rol especial `admin` | `administer` global | Ninguno en permisos; puede pertenecer a equipos |
| Responsable de Programa | Nivel `responsible` en Programa | `plan`, `assign`, `edit_roles`, `confirm`, `read_people`, `read_content`, `operate_live`, `publish`, globales | Crear equipos y gestionar los equipos sin Responsable que le correspondan |
| Integrante de Programa | Nivel `collaborator` en Programa | `plan`, `edit_schedule` globales, más interruptores | «Puede asignar» y control del vivo como facultades individuales |
| Responsable de equipo | Nivel `responsible` en su equipo | `assign`, `edit_roles`, `confirm`, `read_people`, `read_content` solo en su equipo | Leer el borrador completo; crear ensayos de su equipo; gestionar facultades individuales |
| Integrante de equipo | Nivel `collaborator` | Solo lo que habiliten los interruptores del equipo | Facultades por persona en lugar de por equipo entero |
| Pastor | Rol especial `consulta` | `read_agenda` | Combinable con cualquier otro acceso; lectura del borrador y del predicador oculto |
| «Observa» | Nivel `viewer` | Ninguno | Se retira: migrar las filas existentes a Integrante |
| Público | Rol `anon` | Solo `public_agenda` y `public_now` | Sin cambios; los ensayos nunca aparecen |

Regla de combinación que se conserva: cada acceso vale en su ámbito y sumar accesos no amplía ninguno. Un permiso con equipo no cuenta cuando se consulta sin equipo.

**Desactualizaciones de los diagramas de la sección 11** frente a decisiones posteriores del mismo acta: el Responsable de Programa no gestiona cualquier equipo sin Responsable, sino los creados por Programa o los que autorice Administración; al Responsable de equipo le faltan la lectura del borrador y la creación de ensayos; al Integrante le faltan las facultades individuales; no hay diagrama del relevo del vivo. Conviene redibujarlos cuando la etapa 2 esté definida.

## 4. Etapas

Cada etapa se entrega en cambios chicos, con sus pruebas y documentación. Las migraciones son aditivas y pasan por el agente `rls-reviewer` antes de fusionar. La verificación local es `npm run verify`; no hay CI.

### Etapa 1 — Defectos de V1

**Resultado:** V1 queda confiable antes de sumar funciones. No depende de ninguna otra etapa.

| Defecto | Dónde | Arreglo previsto |
| --- | --- | --- |
| Mi área abre otra reunión si la pedida no está entre las seis primeras | `mi-area/page.tsx`, `limit(6)` | Cargar la reunión pedida por su identificador o avisar que no se puede abrir |
| Mi área muestra «no hay reuniones» si falla la lectura | `upcoming.data ?? []` sin revisar el error | Distinguir error de lista vacía y ofrecer reintento |
| Se publica una revisión desactualizada | `publish_revision` no mira `stale` | Rechazar en servidor cuando el borrador cambió después del envío |
| Publicación o guardado con respuesta perdida: la pantalla dice «borrador» y culpa a otra persona | Editor y acciones de publicar | Consultar el estado real antes de reintentar y explicar el resultado |
| La repetición semanal ignora «indicaciones vacías» y no copia las tareas de la plantilla | `create_meeting_series` | Aplicar la misma elección y la misma copia a cada fecha |
| Tras cambiar de cuenta, el lector offline queda inaccesible | `public/sw.js` borra el shell al cerrar sesión | Reconstruir el shell al iniciar sesión |
| Sin red, los botones de control del vivo siguen activos | `live-console.tsx` | Deshabilitarlos y explicar el motivo |
| Error de red en inglés (`Failed to fetch`) | Editor | Mensaje en español con acción de reintento |
| Filtro vacío con dos mensajes contradictorios | `scoped-agenda.tsx` | Un solo mensaje según el filtro |
| Nombre accesible que no coincide con el texto visible; contraste de `.pill` y `.button-primary` | Menú de cuenta, acceso, `tokens.css` | Validar a mano y corregir lo que se confirme |

**Pruebas:** un test que falle antes del arreglo por cada defecto; la prueba de publicar una revisión desactualizada va en integración.

**Riesgo:** el cambio en `publish_revision` toca una función compartida por todas las publicaciones.

### Etapa 2 — Accesos

**Resultado:** el modelo de accesos de V2 queda en la base y en las pantallas de Administración y Personas.

- **Pastor combinable:** dejar de tratarlo como rol especial excluyente. Propuesta: un acceso propio por cuenta, compatible con Administración y con niveles de equipo; `private.is_pastor` pasa a leerlo.
- **Retiro de «Observa»:** migrar las filas `viewer` a Integrante y quitar el valor de las validaciones.
- **Sonido Stream:** sexta clave de equipo base, con la misma protección que los otros cinco y nómina propia.
- **Facultades individuales:** «puede asignar», «puede confirmar a otros» y «puede editar funciones», por persona y por equipo, apagadas por defecto. Las gestiona el Responsable del equipo, o Administración. Los interruptores por equipo que existen hoy se retiran sin conversión automática: hay un solo Integrante cargado, así que sus facultades se dan a mano después del cambio.
- **Gestión de equipos por Programa:** crear equipos y nombrar Responsables; gestionar las facultades de los equipos sin Responsable según quién los creó.
- **Lectura del borrador para Responsables de equipo**, sin editar ni publicar.

**Pruebas:** la matriz de la sección 3 convertida en pruebas de integración, con casos negativos entre equipos y entre organizaciones, accesos combinados y revocación con una pantalla abierta.

**Riesgo:** alto. Cambia permisos y migra datos de cuentas existentes; una conversión amplia podría dar facultades de más. Necesita ensayo en copia local y verificación independiente.

### Etapa 3 — Invitaciones

**Resultado:** invitar es un paso y la persona entra sin trámites de más.

- **Invitación con correo:** Administración, o quien corresponda según su alcance, carga el correo y el acceso. Si la persona entra con Google con ese correo verificado, entra directo con los permisos dados. Si entra con usuario y contraseña, recibe un correo para activar la cuenta y después entra. Las dos vías ya existen en la base.
- **Administración por invitación:** hoy una invitación de Administración queda esperando aprobación manual. El propietario confirmó el 11/11/2026 que también entre directo, sabiendo que quien controle ese correo de Google queda con control total. Es el cambio más sensible de la etapa: solo Administración puede crear esa invitación y exige correo verificado.
- **Enlace para Integrantes:** enlace de un solo uso, sin correo previo, que solo puede dar nivel Integrante de un equipo. Abrirlo no lo consume; se canjea al iniciar sesión con correo verificado. Vence a los 30 días.
- **Quién invita:** Administración a cualquier acceso; Responsable de Programa a Integrantes, Responsables, Integrantes de Programa y Pastor; Responsable de equipo solo a Integrantes de su equipo. _Corregido el 10/12/2026: Programa invita Responsables solo en equipos con `teams.program_managed`; ver `DECISIONS.md › Documentos sin contradicciones — 10/12/2026`._
- **Estados visibles:** pendiente, aceptada, vencida y cancelada, sin prometer que el correo llegó.

**Pruebas:** canje con correo distinto, enlace vencido o cancelado, dos cuentas que canjean a la vez, invitación a quien ya tiene cuenta; prueba real con Google en un entorno de prueba.

**Antes de empezar:** `AGENTS.md` todavía dice «no implementar Google OAuth sin aprobación nueva». El propietario ya lo aprobó de palabra; hay que dejarlo escrito en `DECISIONS.md` y corregir `AGENTS.md`.

**Riesgo:** alto. Es la puerta de entrada a la aplicación.

### Etapa 4 — Disponibilidad por fecha y asignación

**Resultado:** el Responsable sabe quién puede cada fecha antes de armar el equipo.

- **Consulta:** el Responsable elige varias fechas (por ejemplo, los domingos del mes) y a quiénes consulta. Puede hacerlo aunque la reunión todavía no exista.
- **Respuesta:** cada persona responde por fecha y equipo: puedo, no puedo o sin responder. Un «puedo» es un compromiso.
- **Ausencias:** una ausencia propia ya cargada responde sola «no puedo» en esas fechas, para todos sus equipos. Se conserva la pantalla actual de ausencias.
- **Asignación:** al asignar, el Responsable ve primero a quienes dijeron «puedo». La convocatoria sale al publicar, no al agregar a alguien al borrador. Quien ya dijo «puedo» no tiene que confirmar otra vez.
- **Cambios:** si cambia el día, o el horario más de una hora, se avisa y se vuelve a confirmar.
- **Sin recordatorios automáticos** por falta de respuesta; el Responsable puede reenviar la consulta a mano.

**Datos:** tabla nueva de consultas y respuestas por persona, equipo y fecha. La fecha se vincula con la reunión cuando esta se crea.

**Pruebas:** respuestas parciales, ausencia que se retira, dos Responsables consultando la misma fecha, vinculación al crear la reunión, privacidad de la nota de ausencia.

**Riesgo:** medio. Datos nuevos; no cambia la fórmula de cobertura.

### Etapa 5 — Ensayos de equipo

**Resultado:** el Responsable arma el ensayo de su equipo sin depender de Programa.

- **Creación:** el Responsable de equipo crea y publica una reunión propia de su equipo, sin revisión de Programa.
- **Privacidad:** nunca aparece en la agenda pública. La ve todo el equipo dueño.
- **Invitar a otros equipos:** el Responsable invita a otro equipo; el Responsable de ese equipo acepta o rechaza. Aceptada la invitación, la ven solo las personas de ese equipo que queden asignadas.
- **Para después:** retirar un equipo invitado con el ensayo en vivo.

**Datos:** la reunión necesita un equipo dueño y una audiencia. Hoy la visibilidad es solo por organización y permiso, y toda reunión publicada sale en la agenda pública: hay que cambiar la proyección pública y la política de lectura de `meetings`.

**Pruebas:** un ensayo publicado no aparece para `anon` ni para otros equipos; el Responsable no puede crear reuniones generales; invitación aceptada, rechazada y cancelada.

**Riesgo:** alto. Toca la agenda pública y la lectura de reuniones.

### Etapa 6 — Vistas del cronograma e Inicio

**Resultado:** cada persona ve primero lo suyo.

- **General, Mi equipo y Mi programa** como tres vistas de la misma reunión, sobre los filtros que ya existen. Mi programa junta las participaciones propias, las tareas relacionadas debajo de cada actividad y el acceso a responder. Mi equipo muestra tareas y responsables del equipo.
- **Inicio según el acceso:** hasta cuatro reuniones, contando la destacada y las que estén en vivo, y hasta tres asuntos por atender con acceso al resto. Un error de lectura se muestra como error, nunca como cero.
- **Diseño:** esta etapa depende de la dirección visual y de los wireframes que se trabajan aparte.

**Pruebas:** persona con varios equipos, sin asignaciones, con asignación rechazada; filtros que no exponen contenido que la persona no podía ver; móvil y escritorio, claro y oscuro.

**Riesgo:** bajo en datos; es la etapa con más trabajo de interfaz.

### Etapa 7 — Resumen de Programa, publicación y tareas

**Resultado:** Programa entiende de un vistazo qué falta para cada reunión.

- **Resumen por reunión:** cabecera, «Necesitan atención» (hasta tres asuntos), Programa, Puestos, Tareas y Vivo. Separa «sin asignar» de «por confirmar».
- **Revisión:** el Integrante de Programa envía a revisión; si el borrador cambia después, hay que reenviar (el bloqueo en servidor ya queda hecho en la etapa 1).
- **Publicación:** ventana con pendientes conocidos y destinatarios; un aviso por persona; el resultado de publicar y el de los avisos se informan por separado.
- **Autoguardado:** guardado silencioso tras una pausa, con estado junto al título y «Guardar ahora».
- **«Me encargo»:** en una tarea general del equipo, cualquier integrante puede tomarla, dejarla y terminarla. Gana la primera persona que la toma.

**Pruebas:** dos personas editando, respuesta perdida, lectura parcial de puestos o tareas, dos personas tomando la misma tarea.

**Riesgo:** medio. El autoguardado convive con el control de versiones del editor.

### Etapa 8 — Notas dirigidas entre equipos

**Resultado:** los equipos se dejan notas sin salir de la aplicación.

- **Quién y a quién:** cualquier integrante de Música, Sonido, Sonido Stream, Multimedia y Programa envía una nota a uno o varios equipos. Puede estar vinculada a una reunión o no.
- **Nota general:** la lee todo el equipo destinatario; si está vinculada a una reunión, quienes estén confirmados. Administración puede leerla.
- **Nota con menciones:** la leen solo la autora y las personas mencionadas. Administración no la lee por su rol.
- **Respuestas:** varias, de hasta 500 caracteres, sin edición. La autora puede eliminar la nota con sus respuestas.
- **Bandeja:** leída o no leída y archivar, por persona. Los avisos no muestran el contenido.

**Datos:** tablas nuevas de notas, destinatarios y respuestas, tomando el esqueleto de `meeting_requests` (destino por equipo, lectura por función, avisos).

**Cómo quedó (E17 T9–T10, reemplaza la «simplificación» de la primera versión):** mecanismo propio, como el acta. Se registra quién pierde y quién recupera el acceso (`team_note_access_events`): al dejar de pertenecer a todos los equipos destinatarios se pierden las notas existentes y al volver no se recuperan; se reciben las nuevas. La confirmación perdida y recuperada de una reunión vinculada sigue siendo dinámica y queda registrada. El aviso desaparece al perder el acceso y vuelve una sola vez al recuperar la confirmación; cada respuesta avisa a la autora y a quienes pueden leer (Administración en notas generales), salvo a quien respondió, y desarchiva la nota. Detalle en [DECISIONS.md](DECISIONS.md), «Cuentas, equipos y notas».

**Pruebas:** persona no mencionada, Administración frente a una nota con menciones, pérdida y recuperación de la confirmación, eliminación con respuestas.

**Riesgo:** alto. Es contenido privado con audiencias que cambian.

### Etapa 9 — Predicador oculto

**Resultado:** se puede preparar el programa sin revelar quién predica.

- **Regla:** en el bloque Mensaje, Responsable de Programa o Administración pueden ocultar el nombre. Lo ven Administración, Responsable de Programa, Pastor y Responsable de Multimedia; el resto ve «Predicador». Si una persona tiene varios accesos, alcanza con que uno lo permita.
- **Salidas a cubrir:** borrador, publicado, calendario, vivo y vista escenario, búsqueda, avisos, PDF y texto para compartir, copia offline. Los avisos nunca incluyen el nombre.
- **Primer paso obligatorio:** definir un único lugar donde se guarda quién predica. Hoy puede estar en cuatro (`messages`, responsables del bloque, participantes e invitados puntuales).

**Pruebas:** un texto testigo como nombre y comprobación de que no aparece en ninguna salida para una cuenta sin permiso, incluida la respuesta del servidor y la copia offline.

**Riesgo:** alto. Una sola salida olvidada filtra el dato.

### Etapa 10 — Relevo del control del vivo

**Resultado:** si a quien controla se le corta internet o se le apaga el teléfono, otra persona sigue en segundos.

Hoy V1 ya permite que una persona autorizada tome el control sin que se lo cedan: Administración, o Responsable e Integrante de Programa con permiso de operar. Lo que falta es enterarse de que hace falta.

**Propuesta:**

1. **Señal de vida:** la consola de quien controla avisa al servidor cada pocos segundos.
2. **Aviso visible:** si pasan 30 segundos sin señal, todas las personas autorizadas con la consola abierta ven «Ana perdió la conexión hace 40 s» y el botón «Tomar el control».
3. **Toma manual:** la primera persona que lo toca queda con el control; las demás ven quién lo tomó. No hay traspaso automático ni cadena de suplentes.
4. **Regreso:** quien controlaba ve «María tiene el control». Puede volver a tomarlo si su acceso lo permite; si no, espera que se lo cedan.
5. **Nadie disponible:** la consola muestra «El vivo está sin controlador» hasta que alguien autorizado lo tome. Administración siempre puede cerrar la reunión.
6. **Suplente opcional:** antes de empezar se puede marcar a una persona como suplente. Solo cambia que su aviso aparece destacado; no recibe el control por sí sola.

Esto reemplaza las reglas del acta sobre secundaria con aceptación, ofrecimientos de dos minutos y orden de designación. La cesión del control a un Responsable de equipo confirmado queda para después.

**Pruebas:** dos personas que toman a la vez, regreso antes y después de los 30 segundos, pantalla desactualizada que intenta operar, consola sin red.

**Riesgo:** medio. Se apoya en lo que ya existe.

### Etapa 11 — Programas paralelos

**Resultado:** una reunión puede tener otro programa al mismo tiempo, por ejemplo el de los chicos, que se arma y se opera igual que el principal.

- **Creación:** «Agregar programa paralelo» desde la reunión, con nombre y hora de comienzo. Usa el mismo editor.
- **Independencia:** horarios, borrador, publicación, control en vivo, cierre y feedback propios. Un cambio de horario en uno no mueve al otro.
- **Visibilidad:** quien participa lo ve en Mi programa y Mi equipo. Quien no participa ve solo «Otra actividad en curso», sin detalles.
- **Control:** cada programa tiene su controlador, elegido por el Responsable de Programa; vale el mismo relevo de la etapa 10.
- **Diferencia con las partes:** un bloque con partes (Bautismo, Santa Cena) sigue siendo secuencial y dentro del programa principal.

**Datos:** es el cambio de modelo más grande. Hoy el estado del vivo y el control tienen una sola fila por reunión, y las subactividades son relativas a un bloque. Hace falta la entidad «programa» dentro de la reunión y pasar revisiones, vivo, control, ejecuciones y feedback a ese ámbito, migrando las reuniones existentes a un programa principal.

**Pruebas:** dos programas en vivo con controladores distintos, cierre de uno con el otro en curso, feedback por programa sin duplicar, cruce de una persona asignada en ambos.

**Riesgo:** alto. Migra datos existentes y cambia el contrato del vivo. Va al final para apoyarse en todo lo anterior.

## 5. Orden y dependencias

```text
1 Defectos V1
2 Accesos ──► 3 Invitaciones
2 ──► 4 Disponibilidad ──► 5 Ensayos
2 ──► 6 Vistas e Inicio ──► 7 Resumen, publicación y tareas
2 ──► 8 Notas        2 ──► 9 Predicador oculto
10 Relevo del vivo ──► 11 Programas paralelos (también depende de 6 y 7)
```

La dirección visual y los wireframes corren en paralelo desde ahora y tienen que estar antes de las etapas 4 a 9 y 11. Las etapas 1, 2, 3 y 10 pueden empezar sin diseño nuevo.

## 6. Decisiones del propietario — 11/11/2026

**Corregido el 12/11/2026.** Este plan decía «No quedan decisiones de producto abiertas para la etapa 1». No era así: lo contradecían el modelo de invitación y las consultas abiertas del acta (L2606). Las decisiones de esta lista valen para las etapas 1 a 11. El propietario tomó después otras decisiones (modelo de invitación, suplente del vivo, agenda pública sin serie y las respuestas P1 a P20 del 12/11/2026), que están en §1 «Reglas que cambian» y «Queda para después», en [DECISIONS.md](DECISIONS.md), en [PENDIENTES.md](PENDIENTES.md) §0 y §7 y en [V2-PLAN-ETAPAS-12-21.md](V2-PLAN-ETAPAS-12-21.md) §16. Lo que sigue abierto se lleva en PENDIENTES.

- **Relevo del vivo:** toma manual con aviso de desconexión, sin traspaso automático. Ampliado el 12/11/2026 con el ofrecimiento al suplente (§1 «Reglas que cambian»).
- **Administración por invitación:** entra directo por Google, sin segunda aprobación. Desde el 12/11/2026 también entra directa la invitación a Pastor; las de equipo piden aceptación (§1 «Reglas que cambian»).
- **Interruptores por equipo:** se retiran sin conversión; hoy hay un solo Integrante y sus facultades se dan a mano.
- **Mensajes del Pastor:** fuera de la etapa 1.
- **Ensayos:** los ve todo el equipo dueño; de los equipos invitados, solo las personas asignadas.
- **Predicador:** solo Responsable de Programa y Administración pueden ocultar el nombre.

## 7. Forma de trabajo

- **Método:** Organic Driven Development. Cada etapa abre su documento `odd/tasks/<etapa>.md` con requisitos numerados, tareas y bitácora, rama propia y commits por unidad. Push, pull request y fusión los decide el propietario.
- **Pruebas primero:** cada regla nueva arranca con una prueba que falla.
- **Seguridad:** toda migración y todo cambio de acceso a datos pasa por `rls-reviewer`. Las etapas marcadas de riesgo alto llevan además una verificación independiente.
- **Datos:** migraciones aditivas; nunca editar una ya versionada. Ensayo en el stack local antes de cualquier base compartida. Semillas con datos ficticios.
- **Verificación:** `npm run verify` por etapa; E2E en móvil y escritorio para las etapas con interfaz. Lo que no se pudo probar se anota como pendiente.
- **Documentos:** al empezar a programar se registran las decisiones en `DECISIONS.md` y el avance en `STATUS.md`. Este plan no modificó ninguno de los dos.

## 8. Anexo A — Prompt general para el agente que ejecuta el plan

Para copiar en otro agente con los mismos accesos (mismo repositorio, mismas herramientas). Sirve para cualquier etapa: se cambia solo el número.

```text
Vas a implementar una etapa de la versión 2 de Crono Unidos (Next.js App Router + TypeScript + Supabase).
Repositorio: /Users/damian/Documents/ChatGPT/Crono Unidos

ANTES DE TOCAR NADA, leé en este orden:
1. AGENTS.md y CLAUDE.md (reglas obligatorias del repo).
2. docs/V2-PLAN-ETAPA-1.md completo: es el plan vigente. Manda sobre la sección 24 de
   docs/archivo/VERSION-2-ENTREGA-FINAL.md.
3. Solo si necesitás el detalle de una regla: la sección correspondiente de
   docs/archivo/VERSION-2-ENTREGA-FINAL.md (archivo enorme; empezá por la sección 22, línea ~2088, y no lo
   leas entero). Si el acta contradice al plan, vale el plan.

ETAPA A IMPLEMENTAR: <número y nombre de la etapa de la sección 4 del plan>

ALCANCE
- Hacé solo esa etapa. No adelantes otras ni agregues funciones que el plan deja «para después».
- Las decisiones de producto ya están tomadas (sección 6 del plan). Si encontrás una que falta de
  verdad, frená y preguntale al propietario una sola cosa concreta; no la resuelvas por tu cuenta.
- Las etapas 4 a 9 y la 11 dependen de wireframes aprobados. Si no existen para tu etapa, avisá y
  no inventes pantallas.

FORMA DE TRABAJO (Organic Driven Development)
- Creá odd/tasks/<etapa>.md antes del primer cambio: cabecera, «## Specs» con requisitos S1..Sn,
  «## Tasks» con una línea por tarea y «## Log» con el pedido original.
- Trabajá en una rama nueva salida de main. Commits chicos, uno por unidad, con mensaje
  Conventional Commits. No hagas push ni abras pull request: lo decide el propietario.
- Prueba primero: por cada regla, una prueba que falle antes del cambio y pase después. Usá la
  interfaz pública (RPC, acción de servidor o pantalla), no detalles internos.
- Por cada función existente que toques, una prueba de que su comportamiento anterior sigue igual.

REGLAS DEL REPO QUE NO SE NEGOCIAN
- Migraciones aditivas en supabase/migrations/. Nunca edites una ya versionada (hay un hook que lo
  bloquea). Varias funciones SQL están parcheadas con replace() sobre su definición viva: confirmá
  la definición efectiva antes de redefinir una.
- Toda migración y todo cambio de acceso a datos pasa por el agente rls-reviewer antes de darlo
  por terminado.
- Colores solo en src/app/tokens.css.
- Datos de prueba ficticios. No toques otros proyectos de Supabase ni apliques nada a una base
  remota. No leas ni edites archivos .env.
- En el árbol hay cambios sin commit ajenos (documentos V2, design/tokens.json, design/logo/, un
  fixture SQL). No los modifiques ni los incluyas en tus commits.

VERIFICACIÓN
- npm run verify al cerrar la etapa (no hay CI). E2E en móvil y escritorio si tocaste interfaz.
- Si algo falla y ya fallaba en main, identificalo con el nombre exacto de la prueba.

AL TERMINAR, informá:
- Qué quedó hecho, con el commit de cada tarea.
- Qué pruebas corriste y su resultado exacto.
- Qué no pudiste verificar (navegador real, teléfono físico, correo, producción).
- Riesgo: «Riesgo: ninguno» o «Riesgo: <dato, seguridad, contrato, concurrencia, entrega> (motivo)».
- Actualizá docs/STATUS.md con el estado y, si tomaste una decisión de diseño, docs/DECISIONS.md.
```

## 9. Anexo B — Etapa 1 en detalle: defectos de V1

Plan de trabajo de la primera etapa, listo para entregar a un agente. Todos los defectos fueron reproducidos el 10/11/2026 en el stack local con cuentas ficticias; la evidencia está en las secciones 23.4 y 23.5 del acta.

### 9.1 Requisitos

| Id | Qué pasa hoy | Qué tiene que pasar | Dónde mirar |
| --- | --- | --- | --- |
| S1 | Mi área carga seis reuniones y, si la pedida por enlace no está entre ellas, abre la primera sin avisar | Abre la reunión pedida. Si no existe o no hay permiso, lo dice y no muestra otra | `src/app/(interno)/mi-area/page.tsx` (`.limit(6)`) |
| S2 | Si falla la lectura de reuniones, Mi área dice «No hay próximas reuniones para preparar» | Muestra un error con «Reintentar»; el mensaje de lista vacía aparece solo si la lectura funcionó | `src/app/(interno)/mi-area/page.tsx` (`upcoming.data ?? []`) |
| S3 | Un borrador que cambió después de enviarse a revisión se puede publicar igual | El servidor rechaza publicar mientras haya una revisión pendiente desactualizada; hay que reenviar. Quien publica sin revisión pendiente no se ve afectado | `supabase/migrations/20261103091900_meeting_review.sql`, `publish_revision`, `src/lib/editor/review.ts` |
| S4 | Si se pierde la respuesta al guardar o publicar, la pantalla sigue en «borrador», muestra `Failed to fetch` y al reintentar culpa a «otra persona» | Ante un error de red se consulta el estado real antes de reintentar; el mensaje va en español, dice qué pasó y no atribuye el cambio a un tercero cuando la versión guardada es la propia | `src/components/editor/meeting-editor.tsx`, acciones de guardar y publicar |
| S5 | «Repetir cada semana» ignora «Empezar vacías» y no copia las tareas de la plantilla | Cada fecha de la repetición queda igual que una creación individual con la misma elección | `src/app/(interno)/cronograma/actions.ts`, `create_meeting_series`, `copy_template_area_prep` |
| S6 | Después de cerrar sesión y entrar con otra cuenta, sin red solo aparece «Sin conexión» | El lector offline abre para la cuenta nueva y no muestra nada de la anterior | `public/sw.js`, `src/components/providers.tsx` |
| S7 | Sin red, «Tomar el control» y su confirmación siguen activos y no hacen nada | Quedan deshabilitados con una explicación visible | `src/components/live/live-console.tsx` |
| S8 | Un filtro Mío o Mi equipo sin resultados muestra su mensaje y además «Todavía no hay actividades en este cronograma» | Un solo mensaje, el del filtro | `src/components/agenda/scoped-agenda.tsx` |
| S9 | El escáner de accesibilidad marcó nombres accesibles que no contienen el texto visible y contraste bajo en `.pill` y `.button-primary` | Cada hallazgo se valida a mano; se corrige lo confirmado y se anota lo descartado con su motivo | Menú de cuenta, `/ingresar`, `/registro`, `src/app/tokens.css` |

### 9.2 Tareas

| Tarea | Requisito | Prueba que debe fallar antes | Riesgo |
| --- | --- | --- | --- |
| T1 | S1, S2 | Unitaria o de componente: enlace a una reunión fuera de las seis primeras; lectura con error | Ninguno |
| T2 | S3 | Integración: enviar a revisión, cambiar el borrador y publicar debe fallar; publicar sin revisión pendiente y publicar tras reenviar deben seguir funcionando | Alto: función compartida por todas las publicaciones. Commit propio y revisión de `rls-reviewer` |
| T3 | S4 | E2E o de componente con la respuesta abortada después de persistir, en guardar y en publicar | Medio: toca el control de versiones del editor |
| T4 | S5 | Integración: plantilla con una indicación y una tarea; crear individual y semanal con «Empezar vacías» y con copia | Medio: migración nueva sobre una función existente |
| T5 | S6 | E2E de PWA: cuenta A sincroniza y cierra sesión, cuenta B entra, sin red se abre su lector | Medio: caché del navegador |
| T6 | S7 | De componente: consola sin conexión | Ninguno |
| T7 | S8 | De componente: filtros vacíos con actividades en «Todo» | Ninguno |
| T8 | S9 | La que corresponda a cada hallazgo confirmado; `tests/design-tokens.test.ts` debe seguir pasando | Ninguno |

Orden sugerido: T1, T7, T6, T8 (chicos y sin base de datos), después T4, T3, T5 y al final T2, que es el de mayor riesgo y conviene hacerlo con el resto ya en verde.

### 9.3 Qué no entra

Autoguardado, resumen de Programa, cambios de permisos, rediseño de pantallas y cualquier función nueva de V2. Si un arreglo pide una decisión de diseño que no está acá, se frena y se pregunta.

### 9.4 Terminado significa

- Cada requisito con su prueba, que fallaba antes y pasa ahora.
- `npm run verify` en verde, o los fallos previos ajenos identificados por nombre.
- `odd/tasks/v2-e1-defectos-v1.md` al día con el commit de cada tarea.
- `docs/STATUS.md` actualizado con lo arreglado y lo que quedó sin verificar.
- Informe final con lo arreglado, lo descartado y lo no verificado.

### 9.5 Prompt para copiar

```text
Corregí los defectos de V1 de Crono Unidos (etapa 1 del plan de la versión 2).
Repositorio: /Users/damian/Documents/ChatGPT/Crono Unidos

Leé primero AGENTS.md, CLAUDE.md y docs/V2-PLAN-ETAPA-1.md. Tu trabajo es el Anexo B de ese plan
(sección 9): requisitos S1 a S9 y tareas T1 a T8, en el orden sugerido ahí. Las reglas generales de
trabajo son las del Anexo A (sección 8) del mismo archivo: seguilas tal cual.

La evidencia de cada defecto está en docs/archivo/VERSION-2-ENTREGA-FINAL.md, secciones 23.4 y 23.5
(líneas ~2362 a 2446). Ese archivo es enorme: leé solo ese tramo.

Puntos de cuidado:
- S3 cambia publish_revision, que usan todas las publicaciones y que está parcheada con replace()
  en migraciones posteriores. Confirmá la definición efectiva, escribí una migración NUEVA, probá
  que publicar sin revisión pendiente y publicar después de reenviar siguen funcionando, pasala por
  el agente rls-reviewer y dejala en un commit propio.
- S5 también necesita una migración nueva sobre create_meeting_series.
- S9: validá cada hallazgo a mano antes de cambiar nada. Los colores solo se tocan en
  src/app/tokens.css.
- No agregues funciones de V2 ni rediseñes pantallas. Si un arreglo necesita una decisión que el
  plan no trae, frená y preguntá una sola cosa concreta.

Creá odd/tasks/v2-e1-defectos-v1.md antes del primer cambio, trabajá en una rama nueva salida de
main con un commit por tarea, y no hagas push ni abras pull request.

Terminado significa lo que dice el punto 9.4 del plan. Cerrá con un informe: qué arreglaste (con su
commit), qué descartaste y por qué, qué pruebas corriste con su resultado exacto, y qué no pudiste
verificar.
```
