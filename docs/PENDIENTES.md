# Pendientes — Crono US

Lista única de lo que falta construir, decidir o comprobar, **ordenada por lo que hace falta para cerrar cada ítem**: primero lo que sigue, después lo que espera una decisión tuya, lo que se arregla en código (por área), lo que solo se comprueba con celular o cuenta real, y las pruebas. Lo ya hecho está en [PENDIENTES-HISTORIAL.md](PENDIENTES-HISTORIAL.md). El estado de lo construido está en [STATUS.md](STATUS.md).

**Resumen (24/12/2026):** 388 abiertos: 2 en «Ahora», 4 por decidir, 252 de código, 56 para probar en celular o cuenta real, 72 de pruebas y deuda técnica y 2 fuera de alcance por ahora (tercera etapa). El 21/12/2026 se revisaron todos contra el código; el 22/12/2026, solo lo que cambió desde entonces: se tacharon los ya hechos, se unieron los repetidos y lo terminado pasó al historial. Se reorganizó el 15/12/2026 desde una lista de 30 secciones por fecha de origen; los ítems repetidos quedaron unidos y los tachados pasaron al historial. Las 43 decisiones del propietario del 29/11/2026 están en [DECISIONS.md](DECISIONS.md).

**Cómo agregar uno:** buscá antes con `grep -n` por palabras clave (si ya está, sumá el dato al ítem existente); ponelo en el grupo que corresponda; una línea por ítem, prioridad solo si es «Alta» o «Baja» (sin prefijo = media) y el origen con fecha al final entre paréntesis. Al terminarlo, tachalo con la fecha y movelo a [PENDIENTES-HISTORIAL.md](PENDIENTES-HISTORIAL.md).

## Ahora

- [ ] Alta · Barra inferior con letra grande (alta; F8-04): zoom 200 % en celular. (Pasada F8 y F9, 19/11/2026)
  - Repetido en otra sección: Barra inferior de 5 columnas con letra grande, sin cortar «Más» (F8-04); editor a 133 % y 200 % con título completo y botones enteros (F8-03, F8-05); «AHORA» en una línea (F7-14); botones de 44 px solo donde se aprobó (F9-11). (Segunda pasada corta en el celular, 19/11/2026)
- [ ] Etapa 7 de [PLAN-UX-POR-ROL](PLAN-UX-POR-ROL.md). Es lo próximo: un Integrante, un Responsable y alguien de Coordinación, en sus celulares. Guía: [GUIA-TESTERS](GUIA-TESTERS.md). (UX por rol, 13/12/2026)

## Por decidir (tuyo)

- [ ] Baja · Setlist: mostrar el equipo del día propuesto también a los integrantes comunes de Música. Hoy no leen los puestos: requiere una migración de lectura. Decidido el 24/12/2026: esperar qué dicen los testers. (menos toques, tanda 3, 24/12/2026)
- [ ] En vivo no se puede volver a la actividad anterior: un «Finalizar y avanzar» tocado por error no se corrige. Decidir si se agrega «Volver». (prueba completa por rol, 24/12/2026)
- [ ] Un puesto asignado no se puede dejar vacío: hay que poner a otra persona o marcar «No puede». Decidir si se agrega «Quitar del puesto». (prueba completa por rol, 24/12/2026)
- [ ] Un Integrante de Coordinación puede renombrar plantillas y ve «Eliminar plantilla» en Ajustes de reuniones, pero lo decidido el 25/11/2026 dice «Solo Admin y Coordinador». Decidir cuál vale. (prueba completa por rol, 24/12/2026)

Los 45 puntos anteriores se revisaron y respondieron el 23/12/2026 ([DECISIONS](DECISIONS.md), «Decisiones pendientes», tandas 1 a 6).

## Por construir o arreglar (código)

- [ ] Bandeja › Leer mezcla lo que pide decisión con lo informativo y muestra avisos repetidos: separar y agrupar. (jueces de la copia «Simplificar por rol», 20/12/2026)
- [ ] Los pedidos se leen en primera persona («Pedí 1 puesto…») también para quien los resuelve. Pasa también en la app publicada. (jueces de la copia «Simplificar por rol», 20/12/2026)
- [ ] «Se avisará a N personas» al publicar no dice a quiénes. Desde el 21/12/2026 nombra también a los Responsables de equipo y, al terminar, dice a cuántos se avisó; falta la lista de nombres. (recorrido de la copia «Simplificar por rol», 20/12/2026)
- [ ] Al crear una reunión, «Ejemplo “Culto dominical”» lleva a crear una plantilla y desvía: ofrecer primero «Copiar una reunión», que ahorra la mayoría de los toques. (recorrido de la copia «Simplificar por rol», 20/12/2026)
- [ ] Una reunión publicada se abre en edición para quien no puede publicar y le dice «No tenés permiso para publicar»: abrirla en «Ver» con un botón «Editar» (`src/lib/meeting-nav.ts`). (recorrido de la copia «Simplificar por rol», 20/12/2026)
- [ ] Publicar un borrador que cambió después de enviarse a revisión: el motivo queda abajo de todo y «Reintentar» no sirve; avisarlo antes y ofrecer devolverlo. (recorrido de la copia «Simplificar por rol», 20/12/2026)
- [ ] Compartir el setlist no dice qué equipos ni cuántas personas reciben el aviso. (recorrido de la copia «Simplificar por rol», 20/12/2026)
- [ ] Baja · Avisos: la lectura no filtra por iglesia; quien esté en dos vería los suyos de ambas. (Revisión de permisos del lote) (recorrido de la copia «Simplificar por rol», 20/12/2026)
- [ ] «¿Qué dejás?» muestra dos renglones casi iguales («Operador FOH · Sonido» y «… · Prueba de sonido»): agregar la hora o el nombre de la actividad al puesto general. (prueba en celular de la copia «Simplificar por rol», 21/12/2026)
- [ ] Textos distintos para lo mismo: «Aún no lo sé» en Inicio y «Aún no sé» en la reunión; «+ Nota» y «+ Nuevo» en la Bandeja según el rol. (prueba en celular de la copia «Simplificar por rol», 21/12/2026)
- [ ] Inicio del Responsable pone en «Ahora» un puesto por cubrir aunque tiene tres respuestas propias pendientes; lo decidido el 25/11/2026 es lo propio primero. (prueba en celular de la copia «Simplificar por rol», 21/12/2026)
- [ ] Lector de pantalla: las pastillas de días se leen solo como el número («27»), sin mes ni día de la semana. En Mi servicio ya se leen enteras (#582, 22/12/2026); falta en `day-picker.tsx` («Consultar a todo el equipo»). (prueba en celular de la copia «Simplificar por rol», 21/12/2026)

### Prueba completa por rol (24/12/2026) (16)

Origen de todos: prueba con los datos ficticios en 360 px simulados, versión `5bd3dc0`, con Admin, Pastor, Coordinación, Responsables, Integrantes y cuentas sin acceso.

- [x] ~~Alta · «En vivo» abre la reunión equivocada cuando hay dos el mismo día: con una en curso a las 19:00, la barra abrió la de las 23:30 sin forma de cambiar. Elige la primera publicada de hoy y ordena solo por fecha, no por hora ni por la que está en curso (`src/lib/nav-context.ts`). Inicio y Reuniones muestran el mismo orden.~~ Hecho el 24/12/2026. Abre la que está en curso y, si ninguna, la más cercana por hora. Inicio, Equipo y Reuniones ordenan también por hora.
- [x] ~~Alta · «No puedo» respondido en Inicio o Bandeja sigue «sin avisar» en Disponibilidad, y un toque lo pasa a «puedo». El 23/12 se resolvió solo para «Puedo» (`src/lib/availability/told-days.ts`).~~ Hecho el 24/12/2026. Los dos se ven. Si dos equipos preguntaron por el mismo día, un «Puedo» alcanza.
- [x] ~~Alta · A quien ya no está en el equipo le siguen preguntando «¿Podés el…?»: responde, lee «Respuesta guardada» y el Responsable no lo ve. `list_my_availability_requests` no mira si sigue en el equipo; requiere una migración.~~ Hecho el 24/12/2026. La lista mira si sigue en el equipo (migración `20270218125800`); si vuelve, la pregunta vuelve.
- [x] ~~Alta · Formularios que borran lo escrito cuando un campo tiene un error: Mis datos (el segundo «Guardar» deja el nombre viejo y dice «Datos guardados»), los links de una canción y «Agregar enlace» en el material de Multimedia. Ya existe `keep-form.tsx` para conservarlo. Revisar los que usan el mismo patrón, sin repetir en pantalla: `song-details-form`, `song-bpm-form`, `cross-team-request`, `parallel-program-form`, `my-message` y `program-invitations`.~~ Hecho el 24/12/2026. Mis datos, los tres formularios de una canción, «Tu mensaje», pedir un equipo, las invitaciones y los enlaces de Material y del setlist conservan lo escrito. `parallel-program-form` ya lo hacía.
- [ ] Al aprobar una cuenta no se ve el teléfono que cargó la persona, aunque se le dijo que Admin lo ve al revisar: la ficha lee solo `person_contacts` (`personas/[id]/page.tsx`).
- [ ] «Pedir que revisen mi caso» llega a Admin solo como aviso en Bandeja › Leer, sin enlace a la persona; no está en Responder ni en Inicio.
- [ ] Un pedido de cambio de alguien que dejó el equipo sigue en la Bandeja del Responsable; «Aprobar cambio» falla siempre y solo «Rechazar» lo saca.
- [ ] En vivo, quien opera y no es Coordinación ve «Suplente del control», pero al abrirlo dice «No tenés permiso para ver esta lista.» (`live-console.tsx`).
- [ ] En vivo, la suplente ya confirmada lee «Podrás tomarlo si quedás confirmado» y nada le dice que es la suplente.
- [ ] Bandeja sin conexión: al responder salta a la página de error del navegador; Inicio sí dice «Sin conexión. Tu respuesta no se guardó». (en emulación, sin service worker: repetir en el celular)
- [ ] Editor: después de descartar el cambio de nombre de una actividad sigue el cartel «No se guardó · Poné un nombre · Reintentar».
- [ ] Quien envía un borrador a revisión no recibe aviso cuando se lo aprueban y publican; si se lo devuelven, sí.
- [ ] Asignar a alguien sin cuenta promete «se le avisa al asignar» (`positions-assign.tsx`).
- [ ] Roles de un equipo: acepta «anfitrion» existiendo «Anfitrión»; los equipos ya lo rechazan.
- [ ] Eliminar un rol en uso saca del equipo, lleva a Personas y muestra dos carteles; debería quedarse en Roles y sugerir desactivarlo.
- [ ] Borrar una canción usada: el error queda fuera de la vista. (El del enlace en Material se arregló el 24/12/2026.)
- [ ] Baja · «Nueva nota»: el texto queda debajo de todos los equipos y personas para mencionar (unos 2600 px).
- [ ] Baja · Una canción ya cargada responde «Canción agregada»; debería decir que ya estaba.
- [ ] Baja · Quien no tiene equipo lee «Estás al día» en Inicio, sin decir qué falta.
- [ ] Baja · Textos: «Mensaje agregada al final», «Sin confirmados 0 de 2 confirmados», «Asignarla igual» para un varón, «No es un borrador de Alabanza…» fuera de Alabanza y «Los campos marcados con * son obligatorios» en tarjetas sin campos. Al cancelar una reunión llegan dos avisos iguales por persona.

### Recorrido final por rol, antes de los testers (23/12/2026) (21)

Origen de todos: recorrido final por rol del 23/12/2026, revisado por dos jueces. Los seis más urgentes ya se arreglaron ese día.

- [x] ~~Alta · Aprobar una cuenta «Sin vincular» cuando la persona ya está cargada sin correo crea una segunda persona y los puestos quedan en la primera (`ensure_my_person`).~~ Hecho el 23/12/2026: la ficha pregunta «¿Ya está en el directorio?» y no deja aprobar sin responder. Compara nombre completo o correo; un nombre escrito distinto no se detecta.
- [ ] Quien entra por enlace o QR y ya estaba cargado sin correo queda con una segunda persona: `redeem_member_link` solo compara el correo y no pasa por la aprobación de Admin. (leído en el código, sin repetir en pantalla, 23/12/2026)
- [x] ~~Alta · Equipo desactivado: después de guardar, la casilla «Activo» vuelve tildada y otro «Guardar» lo reactiva (`directory-form.tsx`).~~ Hecho el 23/12/2026. «Necesaria», en las tareas de un equipo, tenía la misma causa y también se corrigió.
- [x] ~~Alta · Conflicto en el editor: dice «Recargá» y el único botón es «Reintentar», que vuelve a fallar (`src/lib/editor/model.ts`).~~ Hecho el 23/12/2026: el aviso trae «Recargar» y dice que lo cambiado ahí se pierde; «Reintentar» no aparece.
- [x] ~~Alta · Días que puedo: los días marcados se pierden sin aviso al salir sin «Avisar»; y después de «Puedo» en Inicio el calendario dice «sin avisar».~~ Hecho el 23/12/2026: pregunta «¿Salir sin avisar?» y muestra como «puedo» lo respondido en Inicio o Bandeja.
- [ ] Disponibilidad de otra persona (`/disponibilidad?persona=`): lo que respondió «Puedo» en Inicio o Bandeja sigue saliendo «sin avisar»; la base solo le dice a cada uno lo suyo y haría falta una migración. (leído en el código, 23/12/2026)
- [ ] Una canción con letra guardada y nunca usada no se puede borrar: «está en uso».
- [ ] Un Integrante de Música ve en el setlist la pantalla de armado con «Compartir setlist» como botón principal, y no tiene el enlace para escuchar.
- [ ] Setlist de Sonido y Stream: solo «Lo ves desde la carga», sin canciones ni explicación.
- [x] ~~Agregar una canción al setlist propone la actividad «Previa»; ahí no aparece en el Programa y no se puede mover.~~ Hecho el 23/12/2026: la primera vez se elige y después propone la última usada.
- [ ] Asignar: la hoja no avisa si la persona ya sirve en otro equipo en la misma reunión. (Lo de marcar a quien ya dijo «No puedo» a un puesto se hizo el 23/12/2026.)
- [ ] Baja · Quien dijo «Puedo» para el día y después «No puedo» a un puesto queda confirmado solo si lo vuelven a asignar en ese equipo: la base mira solo la respuesta del día (`confirm_if_available`). (leído en el código, arreglos antes de testers, 23/12/2026)
- [x] ~~«Hacer responsable» no dice que mandó una propuesta; el botón queda igual.~~ Hecho el 23/12/2026: avisa «Propuesta enviada» y, mientras espera, la ficha dice «Falta que la acepte» en lugar del botón.
- [x] ~~Agregar una persona por correo sale bien y muestra «Ya está en este equipo», como si fallara.~~ Hecho el 23/12/2026: quien se acaba de agregar ya no cuenta como repetido.
- [x] ~~Suspendida: «Guardar acceso» es el botón principal y siempre falla; el que sirve es «Reaprobar acceso».~~ Hecho el 23/12/2026: queda solo «Reaprobar acceso», como botón principal.
- [x] ~~Alta · Admin no tiene en pantalla cómo llegar a «Enlace o QR» de un equipo ni a los permisos de un Integrante («Asignar puestos», «Manejar integrantes»): solo escribiendo la dirección, porque `mi-area/page.tsx` muestra «El equipo» solo a su Responsable. (los permisos, 24/12/2026)~~ Hecho el 24/12/2026: Admin ve «El equipo» en cualquier equipo, sin «Formaciones», que siguen siendo del Responsable.
- [x] ~~Se puede crear el equipo «música» existiendo «Música».~~ Hecho el 24/12/2026 en la app; la base sigue frenando solo el nombre idéntico.
- [ ] Inicio del Responsable: dice «Faltan…» y «Completar puestos» con los puestos asignados sin confirmar.
- [ ] El puesto propio pendiente de un Responsable no sale en «Ahora» si no es de la reunión inmediata.
- [ ] Al cambiar la fecha, la tarjeta de la Bandeja vuelve a «Pendiente» sin decir antes y ahora; Inicio sí lo dice.
- [ ] «Cambiar respuesta» abre la Bandeja arriba, con otra reunión a la vista; la buscada queda unos 1300 px abajo.
- [ ] Los diálogos «¿Confirmás que vas?» y «¿Confirmás que no podés?» no nombran reunión, fecha ni puesto.
- [ ] «Preguntar quién puede» manda a «Responder por otras personas», que no existe si no hay asignaciones (`team-availability.tsx`).
- [ ] Un pedido recibido no dice quién lo manda.
- [ ] Agenda pública sin el título de la reunión ni la iglesia.
- [x] ~~La misma reunión dice «2 de 16 confirmaron» en la lista y «5 de 12 puestos confirmados» en Personas.~~ Hecho el 24/12/2026: la lista cuenta puestos obligatorios, igual que Personas.
- [ ] Coordinación no recibe un aviso cuando un Responsable deja un reemplazo de actividad en borrador: lo ve en Personas de la reunión.
- [ ] El mismo rol se llama «Responsable · Programa», «Coordinador de reunión» y «Coordinación» según la pantalla.
- [ ] Comprobar: quien está solo en una parte del programa no recibe aviso ni correo; a quien se vincula después de publicar no le llega «Te asignaron». (planteado por un juez, sin repetir)
- [ ] Carga de personas en escritorio dio 500 y 504 una vez con la Mac saturada: repetir.
- [ ] Baja · «Estamos revisando tu cuenta»: contenido fuera de la tarjeta a 360 px.
- [ ] Baja · Al confirmar en Inicio no hay un «Listo, confirmaste»; aparece otra tarjeta igual. Es lo decidido el 14/12/2026: ver qué dicen los testers.

### Reunión y editor (28)

- [ ] Editor en celular: sin la barra fija, «Publicar», el estado de guardado y «Reintentar» se van con el scroll. Probar un fallo de guardado estando abajo en el programa y decidir si el aviso de error queda fijo. (rediseño de cinco pantallas, 22/12/2026)
- [ ] Editor: el autoguardado deshabilita los campos mientras guarda (`meeting-editor.tsx`, `fieldset disabled={busy}`); quien retoma la escritura justo ahí pierde el foco. Sin probar en navegador. (auditoría general, 22/12/2026)
- [ ] Después de publicar se ofrece «Ver publicado» y «Compartir», no las respuestas (`published-next.tsx`): sumar «Ver quién confirmó» hacia Personas. (auditoría general, 22/12/2026)
- [ ] Asignar desde Calendario › Personas lleva a otra pantalla, sin vuelta al mes. (La reunión y Puestos, 04/12/2026)
- [ ] H1: el atrás no protege el editor con cambios sin guardar: `use-unsaved-changes` solo escucha `beforeunload`, sin `popstate` (`use-editor-backup` ya está hecho). (h:572) (Auditoría de sensación nativa, 18/11/2026; antes también en «Auditoría de sensación nativa (H1 a H6)»)
- [ ] Formularios sin aviso de cambios sin guardar: ya avisan meeting-editor, person-create-panel y, con `UnsavedFields`, change-password, team-request, song-chords, lyrics, profile, cross-team-request, `material/[id]` y `notas/[id]`; revisar cuáles faltan. (h:584) (Auditoría de sensación nativa, 18/11/2026)
- [ ] El aviso de faltantes del editor puede repetir el nombre («PRUEBA Operador y PRUEBA Operador») y no se distingue cuál es cuál; mostrar también el equipo. (prueba en producción, 12/12/2026)
- [ ] «Ajustes de reuniones (`/cronograma/catalogos`)»: los campos propios de una actividad, en el editor: revisar si un campo escrito y no agregado también se pierde (origen: arreglo del 04/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] La pregunta de cancelar una reunión no dice a cuántas personas se avisa. (repaso en celular, 14/12/2026)
- [ ] «Se va a crear» no descuenta a quien ya está en otra reunión a esa hora al copiar. (etapa 5; UX por rol, 13/12/2026)
  - Repetido en otra sección: Además: al copiar una reunión, quien ya está ocupado queda fuera de los puestos pero sigue en las partes del programa. (repaso en celular, 14/12/2026)
- [ ] Editor: fecha, hora y duración repetidas tres veces. (Pasada por el cronograma, 12/12/2026)
- [ ] Editor para quien no publica: la primera pantalla no muestra actividades («Publicar» deshabilitado sobra). (Pasada por el cronograma, 12/12/2026, 360 px)
- [ ] Los ensayos de equipo pueden quedar creados a medias. (UX por rol, 13/12/2026)
- [ ] H7–H10 (C): botón Publicar sin permiso, orden de Repertorio, pantallas largas, texto de «Completá tus datos». (Auditoría de flujos por rol, 03/12/2026)
- [ ] «Ajustes de reuniones (`/cronograma/catalogos`)»: dos habituales idénticas guardadas a la vez, o antes del arreglo, siguen siendo posibles: la regla la controla la app, no la base (origen: arreglo del 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Un mes sin reuniones no ofrece ninguna acción. (La reunión y Puestos, 04/12/2026)
- [ ] «Mis reuniones» de Admin no incluye una reunión de equipo donde su equipo es solo invitado (salvo que tenga puesto). Origen: revisión de datos de `dbf0afe`. (Cronograma y Calendario: revisión de flujo, 04/12/2026)
- [ ] 9. Paralelo, plantilla y duplicar (E4): «Duplicar reunión» ya pide fecha y hora (2d52d63, `src/components/editor/duplicate-sheet.tsx:128`); falta el aviso al crear el programa paralelo y la pregunta «¿copiar personas?». (h:367) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Partes en la hoja para imprimir o compartir: no incluidas. (Pasada por el cronograma, 12/12/2026)
- [ ] Etapa 3.1: la pestaña «Personas» del encabezado no aparece para quien solo confirma por terceros; sin verificar: `loadMeetingNav` existe (`meeting-nav.ts:39`). (h:434) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] **Respaldo local del editor, lo que sigue abierto (avisos de la revisión nativa, no bloqueantes)** — Copia local hecha; restaurar pisa ediciones (h:642). (Arreglos antes de seguir con el teléfono, 18/11/2026)
- [ ] Sin puestos requeridos, el resumen del mes puede decir a la vez «Sin puestos requeridos» y «Todo confirmado». (La reunión y Puestos, 04/12/2026)
- [ ] **Pedido** · Revisión completa de la pantalla de armado del programa (`/cronograma/[id]`): cómo funciona hoy, cómo se arman bloques y subbloques, y los circulitos con dibujo de la línea del cronograma (a veces se superponen); flujo + textos + roles, hallazgos antes de tocar. «Subir» y «Bajar» ya existen en el menú «···» de la actividad (b2234e2, 17/12/2026); queda confirmar que sean lo que se pidió el 10/12/2026. (propietario, 09/12/2026, después de la pasada)
- [ ] Programa: símbolo de atención por actividad. Para «tu actividad sin confirmar» hace falta que `get_agenda_relevance` devuelva el estado de la asignación. Para «cambió desde la última vez» hace falta una tabla de visitas, o leer los avisos `schedule_changed`. Las dos cosas necesitan migración. Origen: pedido del propietario, 07/12/2026. (Análisis después de publicar, 07/12/2026)
- [ ] Después de guardar en Personas, el gesto de volver puede mostrar primero la pantalla anterior al guardado. (La reunión y Puestos, 04/12/2026)
- [ ] La vuelta «‹ Calendario» / «‹ Inicio» se pierde al pasar a otra pestaña de la reunión. (Cronograma y Calendario: revisión de flujo, 04/12/2026)
- [ ] Baja · «Cancelar reunión» no está en los tres puntos de la reunión abierta; una reunión cerrada sigue diciendo «Publicada»; al publicar otra fecha, «Te toca» conserva la vieja hasta recargar; «Equipo › Cambiar» muestra solo 6 reuniones. (repaso en celular, 14/12/2026)
- [ ] Baja · «Preguntar»: contestar dos veces (pestaña vieja) dice «Esa fecha ya no está en tus consultas» aunque la respuesta se guardó, y «Pregunta enviada.» sale también si no quedaba nadie. (revisión de código, 14/12/2026)

### En vivo (17)

- [ ] «En vivo» abre pantallas distintas según de dónde se toque: la barra y el aviso abren la consola para todos; Inicio manda a quien no edita a la vista de seguimiento (`nav.ts`, `inicio/meeting-cards.tsx`). (auditoría general, 22/12/2026)
- [ ] Avisos de asignación: agrupar en un solo aviso por reunión que liste sus actividades (hoy llega uno por actividad, ya nombrada: decidido 19/12/2026 «aceptar así»; esto es solo una mejora futura posible). (Recorrido por equipo, hallazgo 7)
- [ ] Material de Sonido (hallazgo 4 del recorrido por equipo 19/12/2026, **sin decidir**): una nota como «Ver la lista de canales en el material» manda a un Material que Sonido y streaming no ven; falta un lugar para el material de Sonido. Informe: docs/auditoria-flujos/recorrido-equipos-19-12.md.
- [ ] Personas de una reunión (`/cronograma/<id>/personas`), fila de «Choques de horario»: la página mide 372 px a 360 px de pantalla (12 px de desborde horizontal; la lista `.member-list` y la ayuda «Cómo se detectan»). Ya pasaba antes de renombrar los textos. Comprobado el 19/12/2026 con la reunión de prueba del recorrido por equipos.
- [ ] Vivo, «Persona asignada» sin nombre en «Quiénes intervienen» (hallazgo 13): poner «Vos» en la propia fila exige que `get_live_snapshot` marque cuál es la de quien lee (migración y revisión de permisos).
- [ ] Vivo, seguimiento: entre tarjetas hay 16 px y el Estándar pide 8, y los títulos «Ahora» y «Te toca» miden 20 px/700 contra 18/800 de la regla de títulos (`scripts/auditar-diseno.mjs`); ya estaba antes de la tanda de indicaciones. (Medición 19/12/2026)

- [ ] E15 T6/T7, límites conocidos: Aplicar sube meetings.version; Jornada interrumpida sin cubrir (h:86) (primera carga 12/11/2026, §2 Defectos y pulido ya identificados)
- [ ] H9: el atrás del sistema ya cierra el selector de actividad (#300), `BlockPicker`, la consola en vivo, `live-dialog` y los diálogos de confirmación (`useBackDismiss`); falta `TeamRequestForm` (su confirmación redirige; necesita e2e). (h:580) (Auditoría de sensación nativa, 18/11/2026)
- [ ] Reemplazo en vivo: Puestos y Confirmaciones sí; sin aviso en consola ni al original (h:137). Avance 14/12/2026: la consola En vivo ya muestra el estado del reemplazo; falta el aviso a quien fue reemplazado. (primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)
- [ ] E15 T8, límites conocidos: el control se pierde a los 30 s sin señal; autoconfirmación posible (h:84) (primera carga 12/11/2026, §2 Defectos y pulido ya identificados)
- [ ] E15 T9, límites conocidos: cuenta regresiva por sondeo y correo enmascarado en consola (h:83) (primera carga 12/11/2026, §2 Defectos y pulido ya identificados)
- [ ] H3 (B): repetir el resumen de respuestas al confirmar el inicio; separar «Cerrar reunión». (Auditoría de flujos por rol, 03/12/2026)
- [ ] Entrada de historial huérfana si el vivo se desmonta con la vista escenario abierta, y `popstate` que tarda más: use-back-dismiss.ts `retire()` conserva timeout 500 ms. (h:769) (Hallazgos menores de la revisión de la ola 2, 19/11/2026)
- [ ] Al terminar el vivo, el seguimiento `/en-vivo/[id]` ya tiene el enlace «Ver cierre ›» (`src/components/live/live-follow.tsx:66`); falta en la consola en vivo; no estaba en lo aprobado. (Después de la revisión de Cierre, 07/12/2026)
- [ ] `/mi-servicio` a 360 px corta «diciembre» a mitad de palabra (B1b) y `/actualizar-clave` con objetivos táctiles de 22–24 px: hecho 09/12/2026 en `fix/errores-celular-09-12`. Falta: escala de títulos del vivo (B1). (revisión con celular 09/12/2026, [informe](https://github.com/damianjure/Crono-Docu/blob/main/informes/revision-celular-2026-12-09/INFORME.md))
- [ ] Dos canales de tiempo real para lo mismo en el modo en vivo: unificarlos; es complejidad y riesgo de que diverjan. (revisión de código, 16/12/2026)
- [ ] Telemetría del vivo: ya se envían `realtime_fallback` y `realtime_recovered` (`src/components/live/use-live-sync.ts`) y se listan en Administración › Diagnóstico; faltan los fallos de la lectura periódica y confirmar que ahí se ven datos suficientes. (revisión de código, 16/12/2026)

### Personas, equipos y permisos (34)

- [ ] «Agregar persona»: si la persona ya está cargada en otro equipo y no tiene cuenta, el aviso de repetida muestra solo a esa persona, con su equipo y «Sumar a {equipo}»; nunca la lista de otros equipos. Decidido el 24/12/2026. Requiere migración: va en una tanda aparte. (menos toques, tandas 1 y 2, 23/12/2026)
- [ ] Una cuenta aprobada sin equipo ve «Todavía no estás en ningún equipo» en Mi cuenta y no puede pedir uno (`cuenta/page.tsx`). (auditoría general, 22/12/2026)
- [ ] Auditoría de E12 (12/11/2026, subagente de solo lectura): `redeem_member_link` sin distinct (20261120090000:60-70); carrera por correo sin test. (h:45) (primera carga 12/11/2026, §1)
- [ ] El control de cruce no ve borradores ajenos si quien dispara la carga no planifica (borrar una ausencia, publicar un ensayo movido): puede cargar o confirmar a alguien ocupado en un borrador. `respond_availability` ya se comportaba así. (revisión de permisos de la tanda 2, 12/12/2026)
  - Repetido en otra sección: Además: el aviso antes de consultar no ve reuniones en borrador para quien no planifica, ni más allá de unos seis meses; las lecturas actuales no lo permiten sin ampliar permisos. (tanda 1, 14/12/2026)
- [ ] «Mi área (`/mi-area`)»: Media: el Colaborador de Programa no puede proponer tareas a otros equipos (segunda pasada de Mi área, 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Concurrencia mínima: al guardar el rol de un equipo, `special` se lee antes del guardado y `save_member_access_checked` solo compara `area_roles`; una revocación simultánea de Admin podría revertirse. Pide migración. (Ficha de persona unificada, 03/12/2026)
- [x] ~~Reunión › Personas mide unos 4000 px a 360 y repite 10 veces «Proponer reemplazo» como botón principal: boceto antes de tocarla.~~ Rehecha el 22/12/2026: 1847 px. (Revisión general, 22/12/2026)
- [ ] Baja · La prueba de recorrido de Disponibilidad (`tests/e2e-auth/availability.spec.ts:232`) busca el aviso «respondió que no puede» en Bandeja › Leer, pero mientras el puesto siga sin cubrir va en Responder: actualizar la prueba. (Reunión › Personas, 22/12/2026)
- [ ] Probar con dos o tres personas del equipo, sin explicarles nada, si entienden «1 toque: puedo · 2 toques: no puedo». Si se traban, volver a un selector. (Mi servicio, 21/12/2026)
- [ ] Baja · `offer_days` y `remove_offered_day` quedaron sin uso en la app: retirarles el permiso en una migración; ya se puede, #582 se publicó el 22/12/2026. (Mi servicio, 21/12/2026)
- [x] ~~Correr `tests/e2e-auth/availability.spec.ts` con el Supabase local.~~ Corrida el 22/12/2026: la lista única pasa; se corta más adelante, en el aviso de la Bandeja (ver arriba). (Mi servicio, 21/12/2026)
- [ ] E16 · lo que queda anotado (rama `claude/v2-e16-invitaciones-mixtas-acc5ed`): carrera aceptar/cancelar cubierta; (c) granted_by y (e) subida directa siguen (h:58) (primera carga 12/11/2026, §1 Próximo a terminar; anotado 13/11/2026)
- [ ] E17 T3: sin expiración (expires_at); unicidad de nombramiento (h:115) (primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)
- [ ] E17 T7: la marca para revisión solo es un aviso, no aparece en Cobertura (antes «Puestos», unidas en #567) (h:116) (primera carga 12/11/2026, §3)
- [ ] E17 T9–T10: notas previas, team_id por UPDATE y evento de confirmación siguen (h:118) (primera carga 12/11/2026, §3)
- [ ] Personas de la reunión: la foto de cada persona (la lectura `get_meeting_staffing` no la trae). Desde el 22/12/2026 la pantalla no muestra caras: decidir si va en la hoja de la persona (UI en el celular: lo elegido el 24/11/2026)
- [ ] Función principal: Form conectado; sin persona activa; auto-asigna borradores (h:138) (primera carga 12/11/2026, §3)
- [ ] H5 (B): acciones sin confirmación (suspender, quitar Responsable, quitar participante/enlace/tarea). (Auditoría de flujos por rol, 03/12/2026)
- [ ] «Manejar integrantes» en `/mi-area/equipo` para el Integrante (necesita wireframe). Los botones de `/personas` ya siguen la regla de la base (`can_edit_team_list`, 10/12/2026). Siguen con la regla vieja de «asignar»: la ficha `/personas/[id]` (`src/app/(interno)/personas/[id]/actions.ts`, `src/components/personas/person-teams.tsx`) y `remove_area_member` de `/mi-area/equipo`, que pide «asignar» del equipo antes de quitar la fila de la nómina. (verificación independiente del 10/12/2026) La pantalla `/mi-area/equipo` solo muestra «Sumar» y «Quitar del equipo» al Responsable (`canManageMembers`): quien tiene la facultad no tiene dónde usarla. (antes también en «Manejar integrantes del equipo», auditoría de permisos del 10/12/2026)
  - Repetido en otra sección: **F5.1** · Wireframes de «Manejar integrantes» en `/mi-area/equipo`, para aprobación (P12). La pantalla de deshacer ya está: wireframe aprobado (variante A) y fusionada en #405 el 12/12/2026. (faltafinal 11/12)
- [ ] Multimedia: el Responsable lee archivos de la biblioteca de recursos solo en bloques de su equipo (el resto da 404). (Lo del nombre del predicador quedó resuelto con `20270105090000`.) (auditoría de permisos del 10/12/2026)
- [ ] Confirmaciones: tras «No disponible», enlazar el reemplazo: no se encontró el enlace de reemplazo en la tarjeta tras «No puedo»; el «Reemplazar» de `respuestas/confirm-tab.tsx` es otro flujo; sin confirmar. (h:375) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Permisos: la nómina admite alta directa en `team_memberships` (la parte de la persona inactiva se cerró con `20270106100000`, #369; sigue abierto el caso de una cuenta sin acceso); la migración `20270103110000` no tuvo segunda revisión de RLS. La guarda de `role_code` ya cubre borrar y desactivar (`20270106110000`, #369). (Cierre del 10/12/2026)
- [ ] **Ordenar roles y permisos:** quedan de [PLAN-PERMISOS.md](PLAN-PERMISOS.md) la etapa 6 (el predicador oculto se puede reemplazar a ciegas) y partes de la 4 y la 9; las demás están publicadas y las decisiones, respondidas (estado del plan, 14/12/2026). (auditoría de roles del 10/12/2026)
- [ ] «Persona del directorio» sigue siendo un selector de 32 opciones (ahora en «Avanzado»). (Ficha de persona unificada, 03/12/2026)
- [ ] «Ficha de persona › Equipos»: un Responsable suspendido sale de la lista y conserva el rol; la pantalla solo lo avisa a Admin. (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] «Equipo (`/mi-area/equipo`)»: «Retirar la propuesta» quita el cargo sin preguntar si la persona aceptó con la pantalla ya abierta (revisión de permisos del 05/12/2026). (Prueba de funcionamiento por rol en pantallas ya reestructuradas, 04/12/2026)
- [ ] «Mi área (`/mi-area`)»: se puede asignar una tarea de ensayo a alguien que no puede abrirla; la ve en sus pendientes (revisión de permisos del 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Baja · Bajas del informe sin ítem propio: sigue un «Guardar» por bloque en Mi área (`mi-area/page.tsx:978`). El resto sin verificar. (h:455) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Baja · Notas: hecho «Sacar de archivadas» en la lista (`notas/page.tsx:165`). Sigue sin evidencia: filtrar «Mencionar a» por equipos y distinguir homónimos. (h:453) (Pendientes de la pasada en Android, 14/11/2026)
  - Repetido en otra sección: (distinguir homónimos). Ficha de persona: hecho el 03/12/2026 el bloque «Equipos» único y «Quitar del equipo». (h:454) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Baja · «Mi área (`/mi-area`)»: `my_feedback_requests` muestra el título del ensayo a quien salió del equipo y tiene un pedido propio (baja). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Baja · Retirar la redirección de `/disponibilidad/equipo`: sigue enlazado en actions.ts. Nota 29/11: sin urgencia; solo limpieza de una dirección vieja. (h:914) (Etapa 6.1 de la Crono reordenada: Formaciones y «Equipo listo», 27/11/2026)
- [ ] `list_my_open_posts` no filtra ensayos hijos y `requestedBy` es aproximado (último pedido pendiente). (Asignar por rol, T3, 19/12/2026)
- [ ] Baja · Más adelante, evaluar que el integrante vuelva a proponer quién lo cubre (`memberSwapProposals`): la función se retiró el 20/12/2026 (ddb7b61; `src/lib/member-swap-proposals.ts` ya no existe), así que habría que construirla de nuevo; sus restos están en «Pruebas y deuda técnica». (Gestión de personas, pedido del propietario, 13/12/2026)
- [x] ~~Decidir si quien asigna en un equipo ve las fechas en que su Responsable no puede y si puede cambiarle las funciones.~~ Decidido el 24/12/2026: ve las fechas; las funciones solo las cambia esa persona o Admin (migración `20270218125500`).
- [x] ~~«Guardar funciones» falla siempre para el Responsable de Programa en otro equipo y para un Integrante con «Asignar».~~ Decidido y hecho el 24/12/2026: pueden guardarlas (migración `20270218125600`). (Prueba de «Funciones de un Responsable», 24/12/2026)
- [ ] Baja · En un equipo archivado, quien asigna ve las casillas de funciones del Responsable y guardarlas falla: la lista de Responsables solo cuenta equipos activos. No mostrarlas en equipos archivados. (Revisión de «Funciones de un Responsable», 24/12/2026)
- [ ] Media · Un Responsable que baja a Integrante sigue marcado (`by_lead_role`): el nuevo Responsable no ve su teléfono ni puede cargarle ausencias, y volver a agregarlo falla por repetido (`add_team_members`). Hoy se arregla si Administración vuelve a guardar su acceso. Falta que agregarlo quite la marca y ofrecerlo en pantalla. (Revisión de permisos, 24/12/2026)
- [ ] Baja · Si un Responsable estaba suspendido o su equipo inactivo al aplicar `20270218124900`, no entra en la lista al reactivarse. Falta sincronizar al reactivar la cuenta o el equipo. (Revisión de permisos, 24/12/2026)

### Música y canciones (11)

- [ ] 12. Biblioteca de canciones (pedido del propietario): sugerencias al escribir el título hechas (`suggest_library_songs` en `songs-library.tsx`, 15/12/2026); los indicadores (BPM, letra, acordes) ya están en `src/components/songs/songs-library.tsx:419-428`; falta confirmarlos en pantalla. (h:370) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Canciones: conservar la búsqueda y la posición al volver de una ficha. (wireframes del plan externo, 13/12/2026)
- [ ] Confirmar una letra «en todas» no comprueba que la corrección sea la que se vio (igual que la confirmación por reunión). (rls-reviewer, 11/12/2026)
- [ ] Descargar todas las letras de una reunión en un solo paso (hoy es una por canción). (revisión de flujo de letras, 11/12/2026)
- [ ] Ficha de canción en 3 tramos: tramos 1 y 2 hechos, el 3 queda fuera (h:383) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Guardar una letra desde el panel de salida — actions.ts:57 (h:1010) (Pedido del propietario: «Alabanza» se arma desde Música y el programa solo la muestra, 27/11/2026)
- [ ] **Pedido** · Materiales, cambio más grande: poder agregar el enlace o la letra desde el bloque en el programa («Pasar material a Multimedia», sin salir de ahí), y desde «Material de Multimedia» un botón «Pedir algo a…» que abra un Pedido con la reunión y el bloque ya cargados. Hoy llegar al material son cuatro toques desde «Más» y Multimedia no puede enviar nada a otro equipo (los Pedidos son de texto, sin adjuntos). Los dos cambios chicos (pestaña «Material» también para Programa y Admin, y estado por reunión en la lista) ya están hechos (10/12/2026). (pregunta del propietario sobre el flujo de Materiales, 10/12/2026)
  - Repetido en otra sección: **F5.2** · «Material desde el bloque del programa» (P15): diseño primero, después documento ODD propio. (faltafinal 11/12)
- [ ] «Qué cambió» compara solo con la última corrección: si hubo dos antes de revisar, se ve la más reciente. (revisión de flujo de letras, 11/12/2026)
- [ ] Baja · Mientras la canción carga, «atrás» sale de Canciones en vez de cerrar la hoja. (prueba de fluidez, 15/12/2026)
- [ ] Baja · El cambio de etiqueta de una canción no queda en el registro de cambios. (revisión de permisos, 14/12/2026)
- [ ] Baja · Saltos de dirección al guardar — canciones/actions.ts:22-57 y upload.ts. Nota 29/11: sin urgencia; las rutas viejas ya redirigen a Recursos. (h:930) (Etapa 7.1–7.3 de la Crono reordenada: Recursos, Música y Material, 27/11/2026)

### Inicio y avisos (15)

- [ ] Bandeja › tarjeta de invitación: no muestra la hora de la reunión porque la tarjeta no recibe ese dato; sumarlo a la lectura. (rediseño de cinco pantallas, 22/12/2026)
- [ ] «Aún no lo sé» queda como pendiente en Inicio (es lo buscado, 13/12/2026); falta el contador en Entre equipos (estado de contenido por equipo y autor de la nota ya hechos, #306). (h:792) (Verificación contra el código, 20/11/2026)
- [ ] Canciones y Confirmaciones: «Sacar de archivadas» ya está en la lista de notas (carpeta Archivadas, vuelve a la misma carpeta); el historial de Puestos ahora dice por quién fue reemplazado, con enlace a la ficha (migración 20261221130000, aplicada). Falta la tarjeta «Te reemplazó X» en Respuestas para la persona reemplazada: hoy esa lectura devuelve Forbidden cuando no queda nada vigente, hay que decidir cómo cambiarlo (h:791) (Verificación contra el código, 20/11/2026)
- [ ] Revisar: Inicio de Coordinación pone la reunión de hoy antes que la propia asignación pendiente (regla del 25/11: lo mío primero). (repaso en celular, 14/12/2026)
- [ ] Inicio del Responsable no dice que un cambio espera aprobación; solo está en Avisos. (repaso en celular, 14/12/2026) _(«alguien se bajó» ya se muestra con nombre y puesto en la tarjeta del equipo, 15/12/2026; aire medido a 360 px, en regla)_
- [ ] Revisar: el Pastor a cargo de partes del programa no las ve en Inicio ni en «Mis reuniones». (repaso en celular, 14/12/2026)
- [ ] Responder desde la reunión no muestra «Respuesta guardada»: la tarjeta «Te toca» desaparece (modal del 04/12/2026). (Prueba de funcionamiento por rol en pantallas ya reestructuradas, 04/12/2026)
- [ ] Tarjeta de Respuestas: la nota del encargado no dice quién la dejó — hecho y aplicado (migración 20261221110000): la nota guarda autor y fecha («Lucas, encargado, 20 nov»; cuenta eliminada = «Cuenta eliminada»; notas viejas sin autor siguen como antes). Falta: quién respondió por un tercero (`responded_by`, decisión 5 del bloque D, aparte) y que Inicio diga Aún no lo sé (h:544) (Recorrido por rol 18/11/2026)
- [ ] Tanda 5: «Terminar después» usa la misma marca que «Ocultar» de «Primeros pasos»: a Coordinación también le oculta ese pliegue. (construcción de la tanda 5, 13/12/2026)
- [ ] Baja · «Mi área (`/mi-area`)»: menores de la segunda pasada: borrador en espera no se ve en Inicio y Admin no recibe notificación; reunión terminada «No encontramos esa reunión»; fecha límite que parece fecha de la reunión en la notificación de tarea vencida. (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Calendario: el botón «Calendario de Apple» y el bloque «Ver en el calendario del teléfono» ya existen (`calendario/page.tsx:260`, b9d1199); queda decidir si se borra la ruta `api/calendario/mis-asignaciones` (sin llamadores en `src`). (04/12/2026) (Inicio y Avisos: lo que quedó de la revisión)
- [ ] Conviene antes de los testers: Inicio durante el vivo sigue diciendo «Sin empezar» y «Completar equipos pendientes» (`src/components/inicio/meeting-cards.tsx`). (Recorrido como usuario, 20/12/2026)
- [ ] «Escribinos por WhatsApp» en el menú «Más», para que los testers avisen un problema. Construido el 24/12/2026: aparece al cargar el número en `SUPPORT_WHATSAPP` (Vercel). Falta que el propietario diga a qué número. El resto de [REPORTES-DE-LA-APP](producto/REPORTES-DE-LA-APP.md) espera a ver cuánto se usa. (decisión del propietario, 23/12/2026)
- [ ] Baja · Avisos por WhatsApp, optativos por persona: elegir el proveedor cuando se encaren; ver antes si alcanza con Brevo ([PLAN-AVISOS](PLAN-AVISOS.md)). (Plan de avisos, 21/12/2026)
- [ ] Baja · Con lo que digan los testers, ver si confunde que Inicio muestre por separado la tarjeta del equipo y la lista «Falta» a quien ve las dos. (decisión del propietario, 23/12/2026)

### Diseño, textos y pantallas (75)

- [ ] Hojas de dos niveles que siguen abiertas después de guardar (las demás que usan `useDetailStack`: ficha y alta de persona, filas del equipo, editor, agenda): revisar si la X deja de cerrar tras varios guardados, como pasaba en Setlist y «Agregar persona»; ahí se corrigió con la opción `stays`. (menos toques, tandas 1 y 2, 23/12/2026)
- [ ] Baja · Hoja de una canción del Setlist: hueco de más entre «Guardar», «Letra» y «Nota interna» (cerca de 32 px a la vista; medir). (menos toques, tanda 3, 24/12/2026)
- [ ] Mi cuenta › Correos dice «En Avisos ves todo igual» (`notice-preferences.tsx`); esa pantalla ya es la Bandeja. (auditoría general, 22/12/2026)
- [ ] `DESIGN.md` se contradice (espaciado 24/32/48 en una sección y 12/8/20 en otra; título de sección 18 y 20) y describe Avisos, Pedidos, Notas y Respuestas como pantallas: dejar un estándar corto y vigente y pasar el resto al historial. `CLAUDE.md` todavía dice «aire 16/8/32». (auditoría general, 22/12/2026)
- [ ] Regla de botones (4), lo que falta: pasar al componente `Button` los 96 botones armados con clases, y usar los tokens en vez de radios, capas y `44px` escritos a mano. El alto ya es 44 px en toda la app desde el 22/12/2026. «Cargar varias» de Personas sigue en una fila propia bajo el título. (reglas únicas de interfaz, 22/12/2026)
- [ ] Borde de tarjeta: todavía usa `--line` en unas pantallas y `--card-edge` en otras. La flecha de los pliegues ya es una sola desde el 22/12/2026. (reglas únicas de interfaz, 22/12/2026)
- [ ] Calendario, Lista y Cobertura: el cambio entre las tres se muestra de tres maneras (pestañas en Calendario, un ícono en la lista, pestañas «Calendario · Cobertura» en Cobertura). Falta decidir una sola. (pasada visual de las reglas únicas, 22/12/2026)
- [ ] Segunda fase, escritorio (decisión del propietario: primero celular): editor con las pestañas arriba del título, al revés que sus pantallas hermanas; botón de crear en la barra superior en Inicio, Reuniones y Personas y en la página en Bandeja y Recursos; lista de Reuniones con el texto pegado al borde; Iglesia con el rótulo pegado al campo; Nueva reunión con el título a la izquierda y el contenido centrado; migas y resaltado del menú distintos en las cuatro pestañas de Administración. (pasada visual de las reglas únicas, 22/12/2026)
- [ ] Reuniones › Lista a 360 px: el tercer filtro queda cortado en «Hi» por la lupa y el ícono de calendario. (segunda tanda de las reglas únicas, 22/12/2026)
- [ ] Hojas: hueco en blanco desparejo bajo el título («Este dispositivo», «Agregar persona»). (segunda tanda de las reglas únicas, 22/12/2026)
- [ ] Hoja de actividad › Personas: «Pedir puestos» mide 44 px pero se ve como texto común; no parece un enlace. (segunda tanda de las reglas únicas, 22/12/2026)
- [ ] Nueva reunión: la flecha de la fila de una reunión habitual es mucho más chica que las demás flechas de fila. (segunda tanda de las reglas únicas, 22/12/2026)
- [ ] Dos botones rellenos a la vez: «Crear reunión» junto a una invitación en Inicio, y «Aprobar cambio» en Bandeja. La regla 4 pide uno por pantalla. (segunda tanda de las reglas únicas, 22/12/2026)
- [ ] Reuniones como Integrante: la primera fila lleva flecha y las demás «···». (segunda tanda de las reglas únicas, 22/12/2026)
- [ ] El total junto al título de sección se escribe de dos maneras: «Para hacer · 4» (Inicio de Admin) y una pastilla con el número (Inicio de Integrante y Responsable). (segunda tanda de las reglas únicas, 22/12/2026)
- [ ] Equipo › Disponibilidad: sin el relleno de «Preguntar por más días» la pantalla quedó sin acción principal destacada; decidir si lleva un botón relleno. (segunda tanda de las reglas únicas, 22/12/2026)
- [ ] Administración: las cuatro pantallas quedaron sin línea de bajada sobre las pestañas (Diagnóstico ocupaba dos líneas y Reportes no tenía); revisar si alcanza con el texto que quedó debajo. (segunda tanda de las reglas únicas, 22/12/2026)
- [ ] Actualizar `scripts/auditar-diseno.mjs` y `scripts/medir-aire.mjs` con cada tanda, para que midan las reglas nuevas. (reglas únicas de interfaz, 22/12/2026)
- [ ] Baja · Bandeja › Responder pregunta «¿Podés el 3 de enero de 2027?» e Inicio «¿Podés el dom 03/01?»: usar la fecha corta en los dos (`availability-row.tsx`). (Regla de textos, 22/12/2026)
- [ ] Plan UI/UX 17/12 · Setlist: arrastrar para reordenar con el asa (hoy el orden se cambia con «Subir» y «Bajar» en la hoja de la canción; el asa de la maqueta pide dnd-kit y una acción que guarde el orden completo). (Plan UI/UX, 17/12/2026)
- [ ] Plan UI/UX 17/12 · Editor de actividad, sin decidir: «Indicación para en vivo» y su ayuda (el boceto no la mostraba; se conserva) podrían ir también «a pedido»; y el selector de tono del Setlist corta «Tono Do#m» en 96 px (en el editor se ensanchó a 128 px).
- [ ] Acento: pantallas que todavía mezclan familias (por ejemplo `/cronograma/[id]/personas`; `/confirmaciones` ya redirige a la Bandeja); volver a medir. (Correcciones de la auditoría de pantallas)
- [ ] Fase 2 · línea base del largo de cada pantalla (`archivo/auditoria-pantallas/03-largo-pantallas.md`, `scripts/medir-largo.mjs`): anotar las que pasan de 3 pantallas a 360 px y revisarlas una a una; después de corregir, volver a medir y comparar contra la línea base. Re-medido el 06/12/2026 con datos del tamaño de Pasada: no se corrigió ninguna (`personas` 14737 px, `puestos` 9473, `confirmaciones` 9075, `recursos` 5025). Plan propuesto, sin aplicar: `docs/auditoria-pantallas/16-plan-acortar-pantallas.md` (origen: `15-prueba-roles.md §4.1`); espera la aprobación del propietario, pantalla por pantalla. Personas hecha el 06/12/2026 (T4a, 3 945 px); línea de estado «Qué falta» hecha (T4b); Confirmaciones hecha (T5a, 1 970 px); sigue Recursos (Puestos y Confirmaciones ya no son pantallas propias: `/cronograma/[id]/puestos` redirige a Personas y `/confirmaciones` a la Bandeja, `next.config.ts`). Pendiente de la línea: «Recomendados» y reemplazos en la hoja. Rutas (`docs/auditoria-pantallas/17-rutas-candidatas-a-retirar.md`, 4 páginas retirables): HECHO, cerrado al 13/12/2026, las cuatro páginas ya no existen en `src/app` (`participacion` y `participantes` el 06/12/2026; [#317](https://github.com/damianjure/cronounidos/pull/317)). Pasada final de lo no probado (acortar pantallas), al cerrar T6: acciones de En vivo irreversibles, reemplazos y conflictos, 768/1280 px, modo oscuro y medición, roles consulta/colabora/solo-ve, residuos de la base local; lista completa en `odd/tasks/acortar-pantallas.md › Pendiente de probar`. (Auditoría de pantallas, 02/12/2026; L415-L417 fundidas)
- [ ] Fase 2 · medición con evidencia cruda (`archivo/auditoria-pantallas/02-medicion.md`, `auditoria-pantallas/evidencia/f2/`), en curso. (Auditoría de pantallas, 02/12/2026)
- [ ] Fase 3b · mirada a lo que el chequeo marque + muestra de las que pasen. (Auditoría de pantallas, 02/12/2026)
- [ ] Ayuda y manual de uso para personas nuevas: escribir la ayuda de la app y un manual por rol a partir de los flujos reales anotados en [Crono-Docu: https://github.com/damianjure/Crono-Docu/blob/main/informes/revision-celular-2026-12-09/FLUJOS-MANUAL.md](https://github.com/damianjure/Crono-Docu/blob/main/informes/revision-celular-2026-12-09/FLUJOS-MANUAL.md). (pedido del propietario en la revisión con celular, 09/12/2026)
- [ ] Calendario a 768/1280: leyenda de 180 caracteres a la vista y selector de día con 31 opciones (dudas del chequeo). (Cronograma y Calendario: revisión de flujo, 04/12/2026)
- [ ] Campos sin caja visible. (Correcciones de la auditoría de pantallas)
- [ ] «Equipo (`/mi-area/equipo`)»: al cancelar una invitación no se muestra confirmación: la fila cambia de estado (arreglo del 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Baja · «Equipo nuevo»: si se cierra la hoja mientras guarda y se abre enseguida para otro equipo, la respuesta tardía deja el primer equipo en la segunda hoja y sus roles pueden ir al equipo equivocado (`new-team-sheet.tsx`, `create`). (revisión del #618, 24/12/2026)
- [ ] Cierre con asistencia: los formularios por persona están todos abiertos (hasta 4 iguales en un equipo; `repetido-con-form`), «Feedback» tiene tarjeta dentro de tarjeta y dos vacíos van fuera de `EmptyState`. Origen: T7 de acortar pantallas, 06/12/2026 (`evidencia/f17/t7-pasada-final.md`). (Correcciones de la auditoría de pantallas) (antes también en «Tarjeta dentro de tarjeta», Correcciones de la auditoría de pantallas)
- [ ] Revisar los toasts (avisos que aparecen y desaparecen: «Borrador creado», «Actividad agregada…», errores): ya usan solo tokens (`src/components/ui/sonner.tsx:31-34`); falta comprobar el contraste y el color por tipo (éxito, aviso, error), en claro y oscuro. Pedido del propietario el 12/12/2026. (Lista de Reuniones, 11/12/2026)
- [ ] Construir Crono reordenada: 8 etapas, varias hechas (h:420) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] `/cronograma`: el aire alrededor de «Cómo funciona» y de «Mis reuniones / Todas», y entre esas pastillas y «Próximas», se ve demasiado grande. Medir con `scripts/medir-aire.mjs` y ajustar al Estándar. (Observaciones del propietario sobre las capturas, 03/12/2026)
- [ ] La misma cosa se llama «Cronograma», «Programa» y «Vista del cronograma»; y el equipo se nombra «Programa» y «Coordinación»: el renombre a «Coordinación» es parcial, solo cambia la etiqueta en algunos lugares (`program-invites.ts:25`) y `teams.name` sigue «Programa» en las migraciones (verificado 05/12/2026). (La reunión y Puestos, 04/12/2026; antes también en «Renombrar «Programa» a «Coordinación»», h:393, y en «Visual o de texto», 14/12/2026)
- [ ] E20-e: no se encontró el campo «actividad» en la acción ni en el componente de observación; sin verificar. (h:283) (Pendientes nuevos de E20, 13/11/2026)
- [ ] Enlaces subrayados sueltos. (Correcciones de la auditoría de pantallas)
- [ ] 7. Cronograma como tabla compacta (fecha, reunión, estado, confirmados, ⋯) con la Table de shadcn. Por qué primero: rediseño de escritorio aprobado y en pausa: se retoma por el 7 sin volver a preguntar. (Rediseño de escritorio, 07/12/2026)
- [ ] 8. Recursos: búsqueda, Filtros y Agregar en una barra; canciones en tabla. Los formularios ya se montan al abrir la ficha en la copia local (14/12/2026, ver [STATUS](STATUS.md#rendimiento-de-la-ficha-de-canciones-14122026)). Por qué primero: sigue al 7; está aprobado y medido (4.001 elementos en Recursos). (Rediseño de escritorio, 07/12/2026)
- [ ] Etapa 1: estados «No tenés acceso» / «No se pudo cargar»: «No tenés acceso» hecho en algunas (h:425) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] «Ficha de persona › Equipos»: al guardar el rol de un Responsable (con confirmación) la hoja queda abierta y el aviso queda detrás (arreglo del 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Ficha de persona › «Avanzado» (permisos finos): revisar los textos y si la sección queda muy larga. (Observaciones del propietario sobre las capturas, 03/12/2026)
- [ ] «Equipo (`/mi-area/equipo`)»: Formaciones: el «Formación guardada.» anterior sigue arriba cuando el intento siguiente se rechaza (arreglo del 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Llevar la foto con aro de color a las demás pantallas con foto y nombre: Equipos (`team-positions`), Personas (`directory-view`), Historial (`history-days`); hace falta una lectura central de fotos que respete `photo_shared`. (propietario, 11/12/2026)
- [ ] `/administracion/historial` (3082) es una lista de datos, no una explicación (`/avisos` ya redirige a la Bandeja): van con el largo de pantallas. (Textos largos, 03/12/2026)
- [ ] Manija de arrastre de 28 px de ancho (regla: 44). (Pasada por el cronograma, 12/12/2026)
- [ ] Sin migrar: `/cronograma/[id]/*` (resumen, cierre, personas; `puestos` ya redirige a Personas), `/notas/[id]`, `/material/[id]`, `/reuniones/[id]`. (Estándar de pantalla · tanda 3, 02/12/2026)
- [ ] Migrar de uno en uno, midiendo cada pantalla: `directory/person-create-panel` (equipos; todavía 2 `<select>`). `editor/new-meeting-form` ya usa `PillPicker` y `directory/add-members` ya no tiene `<select>` (verificado 05/12/2026). (Elegir personas y equipos con pills, 02/12/2026) (antes también en «Selectores largos de personas (`PillPicker`)», Correcciones de la auditoría de pantallas)
- [ ] Migrar los `<select>` de una persona: `program-invitations`, `participant-target`, `meeting/positions-team`, `positions-replacements`, `positions-leaders`, `respuestas/availability-view`, `editor/team-responsibles`, `cross-team-request`, `mi-area` (3 sitios), `personas/access-block`. (Elegir personas y equipos con pills, 02/12/2026) (`notice-inbox` ya no existe, 21/12/2026)
- [ ] `/mi-area/equipo`, «Nombrar Responsable»: explicación larga a la vista y el botón queda pegado al selector. (Observaciones del propietario sobre las capturas, 03/12/2026)
- [ ] «Nueva reunión»: el aviso «Ese día ya tiene un borrador» queda apretado al lado del botón (visto a 360 px, previo). (Textos largos, 03/12/2026)
- [ ] 10. Persona en uso (M9): «Eliminar» da un error genérico; decir dónde se usa. El mensaje mejoró («El registro está en uso o no se puede eliminar», `delete-form.tsx`) pero no dice dónde se usa (verificado 05/12/2026). (h:368) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] «Puestos»: en el celular las flechas de «Para atender» también quedan desparejas (fuera de lo aprobado para escritorio; visto el 08/12/2026). (Rediseño de escritorio, 07/12/2026)
- [ ] Una reunión con puestos solo opcionales dice «Sin puestos» y debajo los lista. (La reunión y Puestos, 04/12/2026)
- [ ] «Mi área (`/mi-area`)»: después de editar o cerrar una tarea la pantalla vuelve arriba (la 7 se corrigió solo para indicaciones). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Comparar con las pantallas de hoy lo elegido en [PLAN-UI-CELULAR](PLAN-UI-CELULAR.md) que en noviembre no se encontró en el código, y cerrar lo que ya no aplica: Avisos agrupados, Cerrar sesión, botones de Cierre, cálculo de Contenidos, «Hola» en Invitaciones, Más, Mi cuenta, No encontrado / sin acceso, Notas «De Música», Pedidos («De Multimedia», «Me piden / Pedí yo», «Ya está»), acciones de Plantillas y los recortes de las partes 1 a 4. Varias pantallas cambiaron desde entonces (la Bandeja reemplazó a Avisos y Pedidos). (UI en el celular: lo elegido el 24/11/2026) _(17 ítems unidos el 22/12/2026)_
- [ ] Aplicar la regla, una por una y con antes/después, en este orden (`/mi-area/equipo` hecho el 03/12; medido como Admin, pliegues cerrados, datos de prueba, frases de más de 60 caracteres): `/mi-area/equipo` (6 frases, 827 caracteres) · `/cronograma/catalogos` (416) · `/respuestas` (376) · `/repertorio/[id]` (325) · `/cronograma/[id]/observacion` (204) y `/participacion` (191) · `/administracion/reportes` (207) · `/disponibilidad` de una persona (177). (Textos largos, 03/12/2026)
- [ ] En cada una de esas pantallas, hacer primero la `DESIGN.md › Revisión de flujo` (aprobada el 03/12). Origen: pedido del propietario. (Textos largos, 03/12/2026)
- [ ] 11. Avisos breves (toasts) en toda la aplicación (pedido del propietario): que cada acción con efecto — cobertura incompleta (h:369) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Lo que ocupa todo el ancho y se achica al apretar (botones a lo ancho, filas de «Más», pliegues) puede perder toques en el borde, como le pasó a la canción. (falla de la flecha, 15/12/2026)
- [ ] Móvil y editor: 2 `window.confirm` (`person-create-panel.tsx:69`, `meeting-editor.tsx:274`; verificado 15/12/2026; el `viewportFit` está en H3). (h:793) (Verificación contra el código, 20/11/2026)
- [ ] Baja · **Bajas** de todos los bloques: listadas por bloque en el informe. (revisión con celular 09/12/2026, [informe](https://github.com/damianjure/Crono-Docu/blob/main/informes/revision-celular-2026-12-09/INFORME.md))
- [ ] Baja · El chequeo automático solo reconoce «volver» con «←»; el decidido es «‹». (Correcciones de la auditoría de pantallas)
- [ ] Baja · Revisar en `/cronograma` los puntos de estado que quedan sueltos bajo las caras. (Correcciones de la auditoría de pantallas)
- [ ] Baja · «Sin asignar» y «Vacante» juntos en un puesto; «Volver al calendario» en el ensayo sin acceso; pestañas al borde en Cobertura y Personas. (revisión independiente, 14/12/2026)
- [ ] Baja · 9. Inicio en dos columnas: Ahora y Para vos a la izquierda, Después a la derecha. Por qué primero: último punto aprobado del rediseño de escritorio. Nota 15/12/2026: es V06, que el propietario dejó para después (14/12/2026). (Rediseño de escritorio, 07/12/2026)
- [ ] Baja · Historial y diagnóstico: «p95» y «ms» siguen en `administracion/diagnostico/page.tsx`; «Instalar app» ya depende de `beforeinstallprompt` (verificado 05/12/2026). (h:451) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Baja · `:hover` sin guarda `@media (hover: hover)`: hay guardas hover; las líneas citadas no están verificadas. (h:587) (Auditoría de sensación nativa, 18/11/2026)
- [ ] Baja · `medir-aire.mjs` marca dos huecos en el editor por la barra de acciones pegajosa; salen también sin la tanda. (tanda 1, 14/12/2026)
- [ ] Baja · Revisar los `<select>` de equipo solo si la lista crece de 12. (Elegir personas y equipos con pills, 02/12/2026)
- [ ] Baja · R-16 · Mi equipo · sev. 1: hecho: el formulario avisa que la tarea va a quedar «Vencida» (`area-prep.ts:223`). Falta comprobar si «Vencida» se distingue de «Necesaria» (sin clase propia en `globals.css`) (verificado 05/12/2026). (h:306) (Defectos del recorrido en navegador, 13/11/2026)
- [ ] Baja · Visual o de texto: en Responder la fecha se parte en 4 líneas con «Aún no lo sé»; «Por aprobar» y su número cortados en Personas. (repaso en celular, 14/12/2026)
- [ ] Baja · Textos a revisar en Disponibilidad: el párrafo de «Consultar a esta formación» pasa los 100 caracteres, y el aviso nuevo los pasa con nombres de función largos. (tanda 1, 14/12/2026)
- [ ] Baja · El título de las hojas mide 20/700 y el auditor pide 18/800; es del componente común. (auditor de diseño, 15/12/2026)
- [ ] Lector de pantalla: botones con el mismo nombre repetido en una pantalla («No puedo», «Deshacer», «Reemplazar») y saltos de nivel en títulos (h1 a h3) en el editor, Personas, Ver y Material. (Recorrido como usuario, 20/12/2026)
- [ ] Baja · Marca propia (logo, ícono; el nombre ya es «Crono US», 21/12/2026): la hace el propietario más adelante. Origen: opción 9 del lienzo de mejoras visuales, 07/12/2026. (Análisis después de publicar, 07/12/2026)

### Rendimiento y sensación nativa (5)

- [ ] Por decidir: `/cronograma` y la Bandeja (`src/lib/respuestas.ts`; `/respuestas` redirige a la Bandeja desde el 20/12/2026, ddb7b61) leen las confirmaciones reunión por reunión; probar una consulta liviana de «quién respondió qué» y medirla antes de construir (lleva migración y revisión de permisos; el lote con historial midió más lento). (diagnóstico de velocidad, 16/12/2026)
- [ ] Baja · La Bandeja (`src/lib/respuestas.ts`, que reemplazó a `/respuestas` el 20/12/2026) también pedía confirmaciones de reuniones donde la persona no tiene nada y vuelven «Forbidden». (diagnóstico de velocidad, 16/12/2026) Sin confirmar en la Bandeja: `respuestas.ts` ya no menciona «Forbidden»; revisar si se repite.
- [ ] Auditoría de sensación nativa (H1 a H6): ya están `enterKeyHint` en algunos campos, el cierre con «atrás» de menús (`src/components/menu-dismiss.tsx:108`), 34 `loading.tsx` y el manifest con colores oscuros (`src/app/manifest.ts:13-14`); `--touch-min` se descartó a propósito (PENDIENTES-HISTORIAL › H6). Lo demás ya tiene ítem propio (`popstate` del editor en H1, H9, `:hover`, toasts bajo `<dialog>`); sin verificar `:active` y `tap-highlight`. (h:794) (Verificación contra el código, 20/11/2026)
- [ ] Contenido de un equipo con muchos momentos sigue largo: 40 momentos miden 4,2 pantallas cerrados (reunión de prueba del límite). Origen: prueba del 07/12/2026. (Análisis después de publicar, 07/12/2026)
- [ ] ~300 KB comprimidos de JS por página; Supabase (53 KB) y zod (27 KB) entran en todas. Zod se usa en muchos componentes del navegador, así que sacarlo no es un cambio chico. (Revisión del escritorio, 07/12/2026)
  - Diagnóstico del 16/12/2026 (medido en local, CPU ×4, 9 Mbps/70 ms): 324–396 KB en la primera visita; base 224 KB (zod ≈27, sonner ≈10, tailwind-merge ≈9); ~72 KB son chunks lazy de Supabase tras hidratar. En pantallas normales el JS casi no mueve el LCP (con y sin JS, dentro del ruido): bajar KB rinde poco. Sin probar: rol «consulta»/Pastor y `program_managed`.

### Correos y cuenta (17)

- [ ] Media · El correo «Alguien se bajó» dice «no puede» también cuando la persona salió del equipo; el aviso de la app ya lo distingue. El envío rechaza campos nuevos: primero va el código y después la migración (origen: arreglos antes de testers, 23/12/2026).
- [ ] Media · Quien salió de un equipo todavía ve las preguntas de días que ese equipo le había mandado; «Confirmar» en sus puestos ya no aparece desde el 23/12/2026 (origen: arreglos antes de testers, 23/12/2026).
- [ ] Media · Administración › Diagnóstico muestra cuántos correos hay fallidos y en revisión, pero no cuáles (hoy, solo la consulta de `docs/EMAIL.md`): sumar la lista, sin direcciones, y cómo reenviar uno. (auditoría general, 22/12/2026; el conteo se sumó el 22/12/2026)
- [ ] Baja · Correo frenado: si la prueba de los 15 minutos termina en duda, cada cola siguiente puede probar una vez en esa misma corrida (hasta 4 correos, dentro de los 5 habituales); dejarlo en uno exige que el proceso sepa que está frenado. (arreglo del rechazo del proveedor, 22/12/2026)
- [ ] Baja · Inicio, aviso de correo frenado: «Ver diagnóstico» es un enlace dentro del texto, de menos de 44 px de alto; pasarlo a fila entera o botón, como pide el estándar para Inicio. (captura a 360 px, 22/12/2026)
- [ ] Baja · Correo frenado: el aviso a Admin sigue hasta que sale un correo, aunque la clave ya esté arreglada y no haya nada en cola; sumar una forma de probar o de levantarlo a mano desde Diagnóstico (hoy, la consulta de `docs/EMAIL.md`). (arreglo del rechazo del proveedor, 22/12/2026)
- [ ] Confirmar correo no muestra el correo: `/auth/confirm`. (h:887) (UI en el celular: lo elegido el 24/11/2026)
- [ ] Gmail pone los correos de la app en Promociones: por ahora, que cada persona mueva uno a «Principal»; si sigue molestando, evaluar otro proveedor. (prueba real, 21/12/2026)
- [ ] Baja · «Pedir días»: después de enviar, el mes elegido vuelve al siguiente; si se pidió otro, «ese mes» queda junto a un mes que no es. (prueba en pantalla, 22/12/2026)
- [ ] Probar el primer aviso real que manda la app desde «Crono US <avisos@unidos.digital>» (por ejemplo, publicar una reunión con alguien asignado) y que llegue a la bandeja de entrada. `cuenta@unidos.digital` ya se probó el 21/12/2026 con «Olvidé mi contraseña». (remitentes en unidos.digital, 21/12/2026)
- [ ] Correos «Tu semana» (lunes) y «Días» (día 20): comparten el tope de 250 masivos por día y lo que no sale vence a las 24 h sin avisar a nadie. Contar los `expired` de `private.mail_outbox` (kind `week` y `days`) y escalonar el envío si el uso crece. (revisión tandas 6a y 6b, 21/12/2026)
- [ ] E17 T8: sigue el «Account deleted» genérico; no hay mensaje al ingresar (h:117) (primera carga 12/11/2026, §3)
- [ ] Mensajes que faltan: cuenta eliminada y oferta repetida (h:790) (Verificación contra el código, 20/11/2026)
- [ ] Baja · Si se reenvía una invitación y la persona crea la cuenta con el primer correo, puede tener que aceptar el equipo en Inicio. Sin reproducir. (revisión de código, 14/12/2026)
- [ ] Pasar a elemento del servidor los ~35 `notFound()`/`redirect()` que se lanzan bajo el esqueleto de `loading.tsx`: tardan ~+1 s con CPU ×4 porque el navegador tiene que hidratar para pintarlos; se arreglan pantalla por pantalla al tocarlas. (#500, 16/12/2026)
- [ ] Baja · Investigar por qué un 404 real sin `loading.tsx` llega con el `<body>` vacío (TTFB 72 ms, FCP 1364 ms); sospecha sin verificar: el `dynamic(..., {ssr:false})` de `shell.tsx` sin `Suspense` encima. (#500, 16/12/2026)
- [ ] Baja · La pestaña dice «Editor de reunión» también para quien ve la vista de consulta en `/cronograma/[id]`; cambiarlo suma una consulta de permiso al `generateMetadata`. (#500, 16/12/2026)

## Por probar en celular o con cuenta real

Agrupados por dónde se prueba, para hacer cada recorrido de una sola vez.

### En el Android (Samsung S23) (29)

- [ ] «Agregar canciones», equipo del día y voces (Setlist) y «Agregar persona» (Equipo): varios guardados seguidos, «Atrás» del teléfono y la X, con el teclado abierto; e invitar a un correo real. (menos toques, tandas 1 y 2, 23/12/2026)
- [ ] Lo del 22/12/2026: responsables y canciones en el detalle de una actividad, la pregunta por la fecha nueva de un ensayo (Inicio y Bandeja) y «Equipos invitados». Solo se midió a 360 px en la computadora. (Decisiones antes de los testers, 22/12/2026)
- [ ] A7: requiere celular. A7b y A7c ya pasaron; queda la barra de Puestos del editor, el error de validación de «Nueva reunión» y «mensaje + predicador». (h:505) (Pasada en Android físico del 16/11/2026)
- [ ] Acordeón del bloque abierto frente al arrastre de filas (parte 1, pantalla 5): comprobar que reordenar siga siendo posible. (UI en el celular: lo elegido el 24/11/2026)
- [ ] Probar en el teléfono: Atrás de Android con una hoja de Mi cuenta abierta (el `<dialog>` nativo lo cierra en Chrome reciente), y las hojas del integrante en Equipo abierto. (UI en el celular: lo elegido el 24/11/2026)
- [ ] Censo de modales, toasts y `?error=`: se hace en el recorrido del celular, no como spec. Decisión 29/11. (Falta comprobar a mano, 29/11/2026)
- [ ] Cuenta suspendida, «Pedir que revisen mi caso» (#304): falta verlo en el celular. (UI en el celular: lo elegido el 24/11/2026)
- [ ] 4. Datos sin conexión y cierres de sesión (E9, subido a seguridad): hecho al salir: `logout-cleanup.tsx` borra la base offline y se revocan las cookies. Falta comprobar cuenta suspendida o eliminada y cambio de usuario en un teléfono compartido (verificado 05/12/2026). (h:355) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Desborde horizontal en el editor y en la ficha de actividad (celular). (Pendientes nuevos del 14/11/2026)
- [ ] Revisar el diseño en pantalla (claro y oscuro, 390 px y escritorio). El diseño ya está registrado en `DESIGN.md` («Ficha de canción, tramo 2: acordes y tono — etapa 7.4 (27/11/2026)», añadido al final). (Pendientes de la pasada en Android, 14/11/2026)
- [ ] E17, verlo en navegador y en móvil: sin evidencia de recorrido. (primera carga 12/11/2026, §3 Lo que el acta pide)
- [ ] Editor: probar el campo rápido con el teclado abierto en un celular real (la barra fija «Guardado / Publicar» puede taparlo); en local solo se probó a 360 px sin teclado. (Lista de Reuniones, 11/12/2026)
- [ ] En vivo, Fase 4 (lo usa el domingo): requiere dispositivo. (UI en el celular: lo elegido el 24/11/2026)
- [ ] Probar en pantalla: alta del ensayo desde Nueva reunión, modo simple, invitaciones en Personas e Inicio; falta a mano y E2E. (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Probar la hoja de la canción en el celular real, sobre todo con el teclado abierto. (hoja de la canción, 15/12/2026)
- [ ] «Mi área (`/mi-area`)»: Mi área en celular real (necesita el Samsung del propietario). (Prueba de funcionamiento por rol en pantallas ya reestructuradas, 04/12/2026)
- [ ] Probar en el celular con sesión: cargar el primer puesto de un equipo, tocar un día vacío del calendario de escritorio y los permisos de Música y Multimedia. (Cierre del 10/12/2026, PR #352–#358)
- [ ] Comprobar en un celular que la app se pueda instalar: en el navegador integrado el service worker no se registra aunque `sw.js` se sirve bien. (prueba en producción, 12/12/2026)
- [ ] Probar en pantalla y con un teléfono real: abrir el QR, escanearlo, crear la cuenta, aceptar la oferta en Inicio y ver el rol puesto; después, que el mismo código no sirva de nuevo ni al cerrar la pantalla. Falta a mano y E2E. (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Recorrido de comprobación R2–R9 en el celular: actividad que se pierde al cerrar, invitación, permisos sueltos, «Equipo listo» y vivo con relevo (unas 4 horas). (revisión independiente, 14/12/2026)
- [ ] Relevamiento de UI (capturas). (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Cuenta: probar en el celular real la pantalla «Revisá tu correo» y el reenvío al pasar los 60 s (no se esperó la cuenta regresiva); probar con sesión de una cuenta aprobada que `/recuperar` redirige a Inicio. (Pasada por el cronograma, 12/12/2026)
- [ ] Sin globo nativo: falta mirar en teléfono. (UI en el celular: lo elegido el 24/11/2026)
- [ ] Sin probar todavía: envío de formularios de alta, invitaciones/QR, cesión y suplente del vivo, sin conexión. (Auditoría de flujos por rol, 03/12/2026)
- [ ] Sin probar: gesto de Android en el Samsung, «Me encargo» y «Terminar», PDF y WhatsApp, En vivo y Cierre, asignar desde Cobertura (antes Puestos, #567), «Ver las N» con más de 5. (La reunión y Puestos, 04/12/2026)
- [ ] Ver Cierre en el celular real. (Después de la revisión de Cierre, 07/12/2026)
- [ ] Ver en pantalla real: Formaciones y «Equipo listo»; Recursos, Música y Material; y «Alabanza» armada desde Música. (Etapas 6.1 y 7.1 a 7.3 de la Crono reordenada y pedido del propietario, 27/11/2026) _(3 ítems unidos el 22/12/2026)_
- [ ] Control del vivo sin red: sin prueba. (primera carga 12/11/2026, §4)
- [ ] Mirar esqueletos y fundidos de la tanda de fluidez ([PLAN-FLUIDEZ](PLAN-FLUIDEZ.md)). (prueba de fluidez, 15/12/2026)

### En un iPhone (3)

- [ ] iPhone/Safari (E12): S14, S17, S22, S24, S28 y PWA en pantalla de inicio. (Segunda pasada corta en el celular, 19/11/2026)
- [ ] H3: falta `viewportFit: "cover"` en src/app/layout.tsx mientras `env(safe-area-inset-*)` se usa en 10+ sitios. Nota 29/11: no conviene sin un iPhone real (hay que ajustar el área segura de arriba). (h:574) (Auditoría de sensación nativa, 18/11/2026)
- [ ] Calendario: probar la suscripción con Google real y en iPhone. (04/12/2026) (Inicio y Avisos: lo que quedó de la revisión)

### Lector de pantalla, TalkBack y letra grande (6)

- [ ] Formaciones como Responsable y pantalla como Integrante, Coordinación y Pastor: sin medir. (Equipo simplificado, 03/12/2026)
- [ ] Sin red, confirmar una respuesta tiraba toda la pantalla a «No pudimos cargar esta página» y «Reintentar» recuperaba al tercer toque (B10): hecho 09/12/2026 en `fix/errores-celular-09-12`. Falta: letra grande del sistema no agranda la página (B10, a verificar). (revisión con celular 09/12/2026, [informe](https://github.com/damianjure/Crono-Docu/blob/main/informes/revision-celular-2026-12-09/INFORME.md))
- [ ] Segunda pasada corta: TalkBack, letra grande y rotación reales, aceptación de invitación, feedback tras 10 min, instalación y sin red en iOS (`https` local), suplente y vista escenario del vivo. (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Etapa 3.2: «Te toca» vuelve a Respuestas: probablemente resuelto (hoy `disponibilidad/actions.ts` y `respuestas/confirm-tab.tsx` manejan `volver=personas`, `aqui` y `respuestas`). Falta verlo en pantalla a 375 px, en oscuro y con letra grande. (h:435) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Baja · R-23 · Personas con aviso · sev. 1: solo comprobable con lector de pantalla o navegador; el nodo viene de `loading-region.tsx` y `page-skeleton.tsx`. (h:313) (Defectos del recorrido en navegador, 13/11/2026)
- [ ] Probar con VoiceOver o TalkBack reales los anuncios del vivo, el foco y «Cargando la agenda»: solo se comprobó en el navegador. (Recorrido como usuario, 20/12/2026; primera carga 12/11/2026) _(3 ítems unidos el 22/12/2026)_

### En producción o con cuenta real (16)

- [ ] Probar una invitación por correo real de punta a punta en `/registro` (la plantilla quedó pegada en el Supabase real el 21/12/2026). (Pasada F1, 18/11/2026)
- [ ] Probar en producción el alta con aprobación (#410) de punta a punta: que un Responsable (no admin) pida una persona y Administración la apruebe y la rechace. El 12/12/2026 ya se comprobó sin guardar nada: ingreso, vista de lectura (responsables y canciones) y editor sobre un borrador; no había pedidos pendientes. (cierre y prueba en producción, 12/12/2026)
- [ ] Autor de las 326 canciones importadas con «Crédito pendiente»: completar desde `Creditos.csv` cuando se verifique. (importación del repertorio, 11/12/2026)
- [ ] Probar con una casilla real «cambió la fecha», «te sacaron» y «alguien se bajó». (UX por rol, 13/12/2026)
- [ ] Ver en pantalla un cifrado real cargado por Música: que se vea por secciones, que transponga al tono de la reunión y que el aviso salga cuando falta el tono escrito o hay un acorde que no se entiende. Falta a mano y E2E. (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Hacer las cinco tareas de UX con personas (E11 parte b; hoja en `pasada-android-E11-tareas.md`). (Pendientes de la pasada en Android, 14/11/2026)
- [ ] En «Por aprobar» queda una cuenta sin persona vinculada («Matias»): revisarla. (prueba en producción, 12/12/2026)
- [ ] Datos reales en el directorio: sin evidencia de carga; depende de quién carga. (primera carga 12/11/2026, §1 Próximo a terminar)
- [ ] Revisar el estado en vivo real (reunión publicada y en curso) del seguimiento y del control: solo se vieron en borrador. Alineados el 10/12: cabecera del editor con punto, `back-link`, hueco bajo el título y «Programas paralelos». (Documentos y limpieza de código)
- [ ] **F1.2** · Recorrido autenticado en `/crono` sin crear datos: `/respuestas` (próximas primero y contador), `/personas` y `/mi-area/equipo` (botones según permiso), «Eliminar canción» solo para Responsable de Música y Administración, Administración › Solicitudes con el rol correcto. (faltafinal 11/12)
- [ ] `/mi-area` (revisada entera el 02/12/2026): falta probarla con roles Colaborador y Solo ve en una reunión con tareas. (Estándar de pantalla · tanda 3, 02/12/2026)
- [ ] **Permisos 3b:** «Editar funciones» de un Integrante de Programa ya no alcanza a otros equipos, ni en funciones ni en posiciones de una reunión (publicado el 12/12/2026, [#413](https://github.com/damianjure/cronounidos/pull/413)). Migraciones `20270121100000` a `20270121104000` aplicadas en producción. Falta probar con sesiones reales de cada rol. (auditoría de permisos del 10/12/2026; retomado el 12/12/2026)
- [ ] Recorrido general en producción con cuentas reales, sin registrar todavía: ingreso con Google, correo, tareas programadas (`pg_cron`), app instalada, segunda cuenta, sin red y volumen real de datos. (primera carga 12/11/2026, recorrido por rol 18/11/2026 y UI en el celular 24/11/2026) _(7 ítems unidos el 22/12/2026)_
- [ ] Verificación de E12 que falta (repaso del 12/11/2026 sobre la rama `integ/v2-e12-e13`): T4 y directorio vacío solo comprobables en navegador/cuentas reales. (primera carga 12/11/2026, §1)
- [ ] Probar en la app la variante «Cerrar sesión» de `/salida` (con sesión iniciada); hoy ningún enlace lleva a ella. (revisión de tres reglas, 12/12/2026)
- [ ] Las tres migraciones (`…0700`, `…0800`, `…0900`) están aplicadas al Supabase real, pero no se probó en producción con cuentas reales: conviene que Coordinación y un Responsable lo prueben una vez. (Asignar por rol, 19/12/2026)

### En paneles externos (Supabase, Brevo, Google) (2)

- [ ] Confirmar en Brevo qué código devuelve cuando se acaba el crédito: la app frena la cola con 401, 402 y 403 sin haberlo visto en un caso real. (arreglo del rechazo del proveedor, 22/12/2026)
- [ ] Activar «protección contra contraseñas filtradas»: solo panel de Supabase. (primera carga 12/11/2026, §4)

## Pruebas y deuda técnica

- [ ] E2E «Sprint 3: puestos, reemplazos…» (`tests/e2e-auth/flows.spec.ts`): se corta a los 3 minutos esperando «Confirmar» en «Asignaciones en Puestos». También fallaba el 24/12/2026 en otra rama, antes de juntar esta; actualizar el recorrido a la pantalla actual. (menos toques, 24/12/2026)
- [ ] «Agregar persona»: provocar en la app una falla a mitad del alta (funciones o invitación) y tocar «Reintentar»; hoy solo lo cubren tests. (menos toques, tandas 1 y 2, 23/12/2026)
- [ ] Hojas que quedan abiertas: test de navegador para «Atrás» justo mientras la pantalla se actualiza; hoy la cuenta de pasos tiene test, ese caso no. (menos toques, tandas 1 y 2, 23/12/2026)
- [ ] Personas y los catálogos del editor leen tablas enteras sin tope (`personas/page.tsx`, `lib/editor/server.ts`): con el corte de 1000 filas de la base desaparecerían personas de los selectores sin error. Comprobar el valor de producción. (auditoría general, 22/12/2026)
- [ ] Ajustes de reuniones: la hoja de «Guardar como plantilla» desde el editor se probó por E2E, y Contenidos solo como Admin. (Sin verificar, 03/12/2026)
- [ ] Auditoría de diseño antes de empujar y desplegar: revisión antes del push. (Puerta antes del push y del deploy, 19/11/2026)
- [ ] Fase 3a · chequeo automático del DOM (`scripts/auditar-diseno.mjs`): probado en 5 pantallas; falta correrlo en las 60 y probar `/notas/[id]` y las tres subrutas de cronograma que ahora usan el chip «volver». (Auditoría de pantallas, 02/12/2026)
- [ ] Corrida automática pendiente: pruebas del vivo no hechas. (Pasada F7, 19/11/2026)
- [ ] `DECISIONS.md`: sin entrada en DECISIONS.md (también: DECISIONS 21.4 sin anotar). (h:185) (primera carga 12/11/2026, §5)
  - Repetido en otra sección: (DECISIONS 21.4 sin anotar). (h:796) (Verificación contra el código, 20/11/2026)
- [ ] E17, carreras reales: `tests/concurrency/real-postgres.test.ts` ya cubre vivo, tarea, canje, oferta, guardado del editor, aprobar contra cancelar un cambio, respuestas y la cesión del control (revisado 21/12/2026); falta «dos personas con “puedo” sobre un puesto». (h:122) (primera carga 12/11/2026, §3)
  - Repetido en otra sección: (Pruebas que faltan: carreras no cubiertas; recorrido en navegador pendiente) (h:140) (primera carga 12/11/2026, §3)
- [ ] E17 T11: sin pantalla ni pruebas de ensayos privados o reuniones terminadas (h:119) (primera carga 12/11/2026, §3)
- [ ] E17, verificación independiente: registro de proceso. (primera carga 12/11/2026, §3)
- [ ] E20-c: sin e2e de observación en ningún spec de `tests/e2e-auth`; sigue abierto (verificado en `main` 05/12/2026). (h:281) (Pendientes nuevos de E20, 13/11/2026)
- [ ] E20-d: existe `sendFeedbackEmail` (`src/lib/feedback/email.ts`); no se pudo verificar el reenvío al reabrir; sin verificar. (h:282) (Pendientes nuevos de E20, 13/11/2026)
- [ ] E2E de la carga de Alabanza desde Música y de la oferta del borrador: se hará más adelante, dentro de un recorrido completo de la aplicación (decisión del 29/11/2026); no se hace como spec suelto. (h:1003) (Pedido del propietario: «Alabanza» se arma desde Música, 27/11/2026)
- [ ] Recorrido en navegador y E2E que nunca se registraron: E13 (segunda cuenta, avisos, escritorio), E15 (T3 a T10, interrupción y cesión), E16 a E20 y P11. (primera carga 12/11/2026) _(4 ítems unidos el 22/12/2026)_
- [ ] Correr los E2E `tests/e2e-auth/home.spec.ts` y `tests/e2e-basepath/prefix.spec.ts` (ahora confirman en el diálogo; no se corrieron): `home.spec.ts` pasa (14/12/2026); falta `prefix.spec.ts`. (UI en el celular: lo elegido el 24/11/2026)
- [ ] Ingreso en un solo paso: correr los e2e de ingreso uno por uno (`tests/e2e-auth/flows.spec.ts`, `tests/e2e/foundation.spec.ts`, `tests/helpers/demo-login.ts` y el resto): se quitó el clic en «Continuar con mi correo» de 33 archivos sin poder ejecutarlos. Probar también el error de contraseña y el ojo en el navegador real con un login verdadero. `npm run build` ya pasó (12/12). (Pasada por el cronograma, 12/12/2026)
- [ ] E2E: `tests/e2e-auth/v2-axe.spec.ts` usaba una dirección vieja; la línea 85 ya es «/cronograma» y no se pudo confirmar cuál quedó (la lista incluye `/disponibilidad/equipo`, que redirige, en la línea 84): revisar. (Etapa 6.1 de la Crono reordenada: Formaciones y «Equipo listo», 27/11/2026)
- [ ] Historial: faltan pruebas del deshacer y el historial de acordes no se poda (detalle en la sección que trae #355). (Cierre del 10/12/2026)
- [ ] Sin probar: lo listado en §7 y un integrante sin ningún cargo. (Inicio y Avisos, 04/12/2026)
- [ ] Integración: un no Admin con `assign` no lee roles ajenos ni los guarda; `remove_team_member` sobre un Responsable. (Ficha de persona unificada, 03/12/2026)
- [ ] Limpieza local: copias `crono-integracion`, `crono-main-e2e` y las de cada rama fusionada, rama `test/integracion-10-12` y la base local con las 9 migraciones aplicadas. (Cierre del 10/12/2026)
- [ ] Limpieza de la pasada. (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Medir a 360 px, claro y oscuro: el formulario «Datos de la canción» (#354) y el borde de atención (#356). (Cierre del 10/12/2026)
- [ ] Medir con `scripts/medir-aire.mjs` (ahora con regla de sangría) el resto de las pantallas del Estándar: en 10/12/2026 marcaba 16 en vez de 12 bajo la cabecera en Calendario (`coverage-tabs` no está en la lista de pestañas del medidor) y Más. (Revisión de Cronograma, 10/12/2026)
- [ ] «Nueva reunión (`/cronograma/nueva`)»: sin probar en pantalla: «Equipo» de «Nueva reunión de equipo» tras un error, con más de un equipo propio. (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] «Nueva reunión» general: sin medir como Coordinación con reuniones habituales y plantillas cargadas. (Textos largos, 03/12/2026)
- [ ] Etapa 3.6 (sin equipo): aviso de la revisión: `participation_excluded` se definió en `20261126110000` y se redefine en `20261216110000_non_team_participation.sql:94`; falta confirmar que la revisión nativa cubre la versión vigente (verificado 21/12/2026). (h:442) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] «Ajustes de reuniones (`/cronograma/catalogos`)»: sin probar en pantalla «Renombrar» y «Crear borradores» dentro de una plantilla con error (cubierto por pruebas de la acción). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] «Ajustes de reuniones (`/cronograma/catalogos`)»: sin probar aplicar una plantilla sin actividades (el código vacía la reunión) y eliminar un tipo de actividad en uso. (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Pruebas que faltan del deshacer (sin bloqueantes en la revisión RLS): ensayo de equipo sin invitación, vivo iniciado, deshacer después de compartir, `anon` en las funciones de acordes, otra organización y borrado de reunión o canción con historial. Además, el historial de acordes no se poda (el de repertorio guarda 10): decidir si hace falta un tope. (revisión RLS del 10/12/2026)
- [ ] Pruebas que faltan: parcial; `tests/concurrency/real-postgres.test.ts` cubre aceptar contra cancelar la cesión. Falta dos personas con «puedo» sobre un puesto y el recorrido en navegador (verificado 05/12/2026). (h:457) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Pruebas de navegador que faltan de este bloque. (Arreglos antes de seguir con el teléfono, 18/11/2026)
- [ ] Pruebas RLS que faltan (#409; ya cubiertos Admin, integrante, Admin de otra organización, cuenta pendiente y `anon` en `tests/integration/editor.test.ts`): `get_program_people` con editor no admin y con permisos incompletos; revisión publicada ya reemplazada; otra organización contra una publicada; ensayo de equipo y programa paralelo; `get_program_parts` con persona fuera del directorio. (revisión RLS, 12/12/2026)
- [ ] R12 (queda): revisión de migraciones. (Revisión de código del 16/11/2026)
- [ ] Recordatorios de pg_cron cortos para las pruebas: prueba en base local con cron. (Pasada en el celular, versión eficiente, 18/11/2026)
- [ ] Revisar en oscuro, escritorio, En vivo, Personas y Material. (Pasada por el cronograma, 12/12/2026)
- [ ] Revisión independiente, lo que sigue: Cobertura y Confirmar, cuando haya pendientes reales. (revisión independiente, 14/12/2026)
- [ ] Revisión nativa: sin evidencia. (Pedido del propietario: «Alabanza» se arma desde Música y el programa solo la muestra, 27/11/2026)
- [ ] Revisión nativa de la migración y del cambio de permisos: sin evidencia. (Etapa 6.1 de la Crono reordenada: Formaciones y «Equipo listo», 27/11/2026)
- [ ] Revisión nativa del trabajo del 03/12: hecha el 04/12 solo para `cb47308`, `dd2db65` y `b66ba15` (aprobados). El resto de los commits sigue sin revisión. (Sin verificar, 03/12/2026)
- [ ] 5. Pruebas RLS del directorio de personas: existe `tests/integration/collaborator-people-directory.test.ts` (cubre `person_contacts`). Falta confirmar `person_birthdays`, `person_notes` y «ver personas» encendido y apagado (verificado 05/12/2026). (h:356) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Falta la prueba RLS de una persona de otro equipo asignada a un borrador de equipo (el mismo filtro la cubre, no está reproducida). (Cronograma y Calendario: revisión de flujo, 04/12/2026)
- [ ] Sin probar: aviso de permiso denegado del Calendario y el contenido de Puestos y Personas. (Cronograma y Calendario: revisión de flujo, 04/12/2026)
- [ ] Tanda 5: sin pruebas de las acciones nuevas (roles, personas, plantilla) ni del lector de la tarjeta; hoy se cubren las funciones puras y un recorrido a mano (R3-004 de la revisión de la tanda 5). (revisión de la tanda 5, 13/12/2026)
- [ ] Etapa 3.6: dos avisos de la revisión: los tests cubren membresía pendiente; falta el caso sin `approved_at` y el de revisión viva contra publicada (verificado 05/12/2026). (h:440) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Etapa 3.5: dos avisos de la revisión: los tests de `meeting-summary-team` no cubren `meeting_live_state` ni `rehearsal_ok` (verificado 05/12/2026). (h:437) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Etapa 4.1: cuatro avisos de la revisión: `meeting-teams.test.ts` prueba «Invalid team» pero no hay caso de 201 UUID (verificado 05/12/2026). (h:446) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Medir los textos también como Integrante, Responsable, Coordinación y Pastor. (Textos largos, 03/12/2026)
- [ ] Los toasts quedan debajo de cualquier `<dialog>` abierto con `showModal()`: hecho para los 2 avisos del panel de detalle (salen dentro del panel si hay un diálogo abierto); falta verlo en navegador. Los demás avisos ya escriben dentro del diálogo. (h:583) (Auditoría de sensación nativa, 18/11/2026)
- [ ] Baja · Spec `tests/e2e-auth/demo/editor-desktop.spec.ts:184` omitido sin condición: el `test.skip` incondicional está ahora en la línea 200 (verificado 21/12/2026). (h:448) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Baja · Cuatro casos de `editor-queue.spec.ts` fallan también sin los cambios de «Preguntar a N personas», según la subsesión; falta confirmarlo y corregirlos. (14/12/2026)
- [ ] Baja · La copia sin conexión de la reunión no trae a los responsables ni las canciones compartidas para quien solo sirve. (Decisiones antes de los testers, 22/12/2026)
- [ ] Baja · Falta probar el texto final de dos correos (segunda pregunta y cancelación con programas paralelos) y una oferta que falla al aceptar la invitación. Inicio hace una consulta en serie que podría ir en paralelo. (revisión de código, 14/12/2026)
- [ ] Baja · Probar `setTeamMeetingBaseArchived` con dato inválido y con error de la base. (Cobertura menor señalada por la revisión nativa, 04/12/2026)
- [ ] Baja · Probar `saveTeamMeetingBase` al editar con `id`. (Cobertura menor señalada por la revisión nativa, 04/12/2026)
- [ ] Baja · Un QR de Responsable sigue canjeándose si a quien lo creó le quitaron Administración dentro de sus 10 minutos de vida; `redeem_member_link` debería volver a llamar a `private.may_make_qr` con el nivel del QR (se frena igual al aceptar la oferta). (revisión de seguridad, 15/12/2026)
- [ ] Baja · Mirar si hay filas de `repertoire_items` con `musical_key` fuera de la lista de 26 tonos: el trigger nuevo haría fallar cualquier actualización de esa fila. (revisión de seguridad, 15/12/2026)
- [ ] Baja · No se pueden borrar los acordes de una canción (`chords_format_ok('')` da falso), aunque el comentario del código sugiere que sí. (revisión de seguridad, 15/12/2026)
- [ ] Baja · Tests de seguridad que el revisor no confirmó que existan: Responsable de otro equipo sin permiso de ensayo, `chords_key` oculto para quien no es de Música y `undo_song_chords` sin cruzar organizaciones. (revisión de seguridad, 15/12/2026)
- [ ] Diagramas C4 de contexto y contenedores ([c4-context.md](architecture/c4-context.md), [c4-containers.md](architecture/c4-containers.md)): tienen `owner: TBD`; asignar responsable y revisarlos contra el código actual. _(origen: 14/12/2026, rescatados de la carpeta principal)_
- [ ] Baja · El test de contrato de códigos solo ve `raise exception '<texto literal>'`; un texto armado con `%` no lo detectaría (hoy no hay ninguno). «Base team is locked» se distingue por texto (ya sale con `42501`). (códigos de error, 17/12/2026)
- [ ] Test E2E intermitente: `replacements.spec.ts:81` falló una vez de 187 en la corrida completa sobre `main` (móvil: esperaba «Pendiente» y la fila decía «Guardando…»); repetido solo, pasa en escritorio y móvil. Esperar a que termine «Guardando…» antes de comprobar. (E2E sobre `main`, 16/12/2026)
- [ ] Partir `meeting-editor.tsx`, `inicio` y `mi-area` (archivos muy grandes; mantenimiento, sin riesgo inmediato). (revisión de código, 16/12/2026)
- [ ] Baja · Tests lentos: `verify:push` tarda 7–10 min; `isolate: false` ahorraría ~23 s por corrida. (revisión de código, 16/12/2026)
- [ ] Retirar los restos de la función de intercambios entre integrantes: `src/lib/member-swap-proposals.ts` se borró el 20/12/2026 (ddb7b61); quedan el `test.skip` de `tests/e2e-auth/swaps.spec.ts:26` y `swap_candidates` en la migración `20261022150100`. (#495, 16/12/2026)
- [ ] 17 e2e quedaron omitidos en la corrida de los siete archivos que tocan asignar por rol; no se analizó por qué. (Asignar por rol, 19/12/2026)
- [ ] No se vio la ficha ni «Falta {rol}» con `rmus` (Responsable de Música) ni con `iprog` dentro del editor: el Programa no les abre. (Asignar por rol, 19/12/2026)
- [ ] No se midió aire a 360 px del enlace nuevo de la ficha ni de la pastilla «Falta quién lidere» del resumen (cambio de texto más largo). (Asignar por rol, 19/12/2026)
- [ ] Baja · Limpiar ramas locales, con OK del propietario: el 23/12/2026 había 108 ya fusionadas y 10 sin fusionar (una en uso). (revisión de decisiones pendientes, 23/12/2026)
- [ ] Baja · `supabase/config.toml`: comentarios y direcciones `/crono` corregidos el 24/12/2026. Falta reiniciar la base local y correr los e2e de ingreso. (decisión del propietario, 23/12/2026)

## Fuera de alcance por ahora (tercera etapa: varias iglesias)

Decidido el 15/12/2026: lo que solo importa al sumar una segunda iglesia queda para una tercera etapa y no se hace ahora.

- [ ] Baja · `accessContext.membership` no filtra por organización (baja, aviso de la revisión): sin acotar a ACCESS_REQUEST_ORG_SLUG. (h:640) (Arreglos antes de seguir con el teléfono, 18/11/2026)
  - Repetido en otra sección: (ownMembership sin org; baja: hay una sola iglesia). Hecho: my-teams ya filtra `teams.active`; `set_primary_function` exige persona activa (migración 20261221090000, aplicada en producción). (h:788) (Verificación contra el código, 20/11/2026)
- [ ] Blindar las funciones RPC (hallazgo de `rls-reviewer`, E14): ningún test cross-org de SECURITY DEFINER. Decisión 30/11: se hace antes de sumar una segunda iglesia; con una sola no protege a nadie. (h:168) (primera carga 12/11/2026, §4)

## Notas vigentes

- **«Letras» (29/11/2026):** al crear «Letras» en Multimedia hay que ponerle `role_code = 'letras'` a mano (no hay pantalla para eso); migración `20261217110000_roles_code_letras.sql`, aplicada a producción.
- **Producción (29/11/2026):** `supabase migration list --remote` mostraba todas las migraciones locales aplicadas hasta `20261220090000`; al 21/12/2026 la última del repo es `20270218122000` (las seis de «Simplificar por rol» están aplicadas). Lo que sigue pendiente de esas migraciones es su revisión nativa de permisos y verlas en pantalla real. Falta además la revisión nativa independiente de la migración de dirección de la iglesia (`20261219090000_church_address.sql`).
- **Turnos (29/11/2026):** no se hace «turnos de equipo»: se extiende lo existente (calendario con nombres desde `team_offered_days` y, en Puestos, «· ofreció este día» en el selector de «Persona del equipo», #283). Respaldo de la rama vieja: `~/Documents/ChatGPT/Crono Unidos/.archivo/respaldos/team-shift-plan-2026-11-29.bundle`.
- **Escrituras al mostrar una pantalla (16/12/2026, decisión del propietario):** Inicio ya no escribe al renderizarse (#485). Dos lugares siguen escribiendo al mostrarse y **se dejan así a propósito**: no son tareas. `/pendiente` reclama la invitación (`claim_my_invitation`) porque el resultado decide la pantalla; moverlo haría ver un instante «Estamos revisando tu cuenta» en la primera entrada de quien llega por invitación, o exigiría tocar contraseña, Google y el enlace de confirmación. Disponibilidad crea la persona (`ensure_my_person`) solo si la cuenta todavía no tiene; como Inicio ya la crea al entrar, casi nunca ocurre y queda como red de seguridad. (PR #485, 16/12/2026)
- **Nuevos pendientes:** se agregan en el tema que corresponda, con su origen y fecha entre paréntesis; lo terminado se mueve a [PENDIENTES-HISTORIAL.md](PENDIENTES-HISTORIAL.md).
