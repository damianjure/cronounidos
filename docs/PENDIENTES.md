# Pendientes — Crono US

Lista única de lo que falta construir, decidir o comprobar, **ordenada por lo que hace falta para cerrar cada ítem**: primero lo que sigue, después lo que espera una decisión tuya, lo que se arregla en código (por área), lo que solo se comprueba con celular o cuenta real, y las pruebas. Lo ya hecho está en [PENDIENTES-HISTORIAL.md](PENDIENTES-HISTORIAL.md). El estado de lo construido está en [STATUS.md](STATUS.md).

**Resumen (26/12/2026):** 239 abiertos: 4 en «Ahora», 4 por decidir, 170 de código, 36 para probar en celular o cuenta real, 23 de pruebas y deuda técnica y 2 fuera de alcance por ahora (tercera etapa). El 21/12/2026 se revisaron todos contra el código; el 22/12/2026, solo lo que cambió desde entonces: se tacharon los ya hechos, se unieron los repetidos y lo terminado pasó al historial. El 24/12/2026 se revisaron de nuevo contra el código los de código y pruebas, y 56 pasaron al historial. El 26/12/2026 se revisaron otra vez y el propietario aprobó sacar 102: hechos, repetidos y los que no conviene hacer. Se reorganizó el 15/12/2026 desde una lista de 30 secciones por fecha de origen; los ítems repetidos quedaron unidos y los tachados pasaron al historial. Las 43 decisiones del propietario del 29/11/2026 están en [DECISIONS.md](DECISIONS.md).

**Cómo agregar uno:** buscá antes con `grep -n` por palabras clave (si ya está, sumá el dato al ítem existente); ponelo en el grupo que corresponda; una línea por ítem, prioridad solo si es «Alta» o «Baja» (sin prefijo = media) y el origen con fecha al final entre paréntesis. Al terminarlo, tachalo con la fecha y movelo a [PENDIENTES-HISTORIAL.md](PENDIENTES-HISTORIAL.md).

## Ahora

- [ ] Alta · Barra inferior con letra grande (alta; F8-04): zoom 200 % en celular. (Pasada F8 y F9, 19/11/2026) Aproximación en el Samsung (25/12/2026), solo con la letra de la página al 200 %: la barra no se corta, pero «Reuniones» queda debajo del botón «+» y «SÁB» se corta en Inicio. Falta con el ajuste del sistema.
  - Repetido en otra sección: Barra inferior de 5 columnas con letra grande, sin cortar «Más» (F8-04); editor a 133 % y 200 % con título completo y botones enteros (F8-03, F8-05); «AHORA» en una línea (F7-14); botones de 44 px solo donde se aprobó (F9-11). (Segunda pasada corta en el celular, 19/11/2026)
- [ ] Etapa 7 de [PLAN-UX-POR-ROL](PLAN-UX-POR-ROL.md). Es lo próximo: un Integrante, un Responsable y alguien de Coordinación, en sus celulares. Guía: [GUIA-TESTERS](GUIA-TESTERS.md). (UX por rol, 13/12/2026)
- [ ] Seguir con lo que encontró la pasada en el celular: los cinco puntos de prioridad alta están hechos (25/12/2026) y quedan los de prioridad media y baja, en «Pasada en el celular (25/12/2026)». Falta ver los cinco en un teléfono real, sobre todo el teclado. Resultado: [PLAN-PASADA-CELULAR-25-12](PLAN-PASADA-CELULAR-25-12.md#7-resultado). (pasada en el celular, 25/12/2026)
- [ ] Rediseño de escritorio, punto 7: Cronograma como tabla compacta (fecha, reunión, estado, confirmados, ⋯) con la Table de shadcn. Es lo próximo a construir, después de la pasada en el celular (decisión del propietario, 25/12/2026); siguen el 8 (Recursos) y el 9 (Inicio en dos columnas), en «Diseño, textos y pantallas». (Rediseño de escritorio, 07/12/2026)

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
- [ ] Una reunión publicada se abre en edición para quien no puede publicar y le dice «No tenés permiso para publicar»: abrirla en «Ver» con un botón «Editar» (`src/lib/meeting-nav.ts`). (recorrido de la copia «Simplificar por rol», 20/12/2026)
  - Unido el 26/12/2026: para quien no publica, la primera pantalla del editor no muestra actividades. (pasada por el cronograma, 12/12/2026)
- [ ] Publicar un borrador que cambió después de enviarse a revisión: el motivo queda abajo de todo y «Reintentar» no sirve; avisarlo antes y ofrecer devolverlo. (recorrido de la copia «Simplificar por rol», 20/12/2026)
- [ ] Compartir el setlist no dice qué equipos ni cuántas personas reciben el aviso. (recorrido de la copia «Simplificar por rol», 20/12/2026)
- [ ] «¿Qué dejás?» muestra dos renglones casi iguales («Operador FOH · Sonido» y «… · Prueba de sonido»): agregar la hora o el nombre de la actividad al puesto general. (prueba en celular de la copia «Simplificar por rol», 21/12/2026)
- [ ] Textos distintos para lo mismo: «Aún no lo sé» en Inicio y «Aún no sé» en la reunión; «+ Nota» y «+ Nuevo» en la Bandeja según el rol. (prueba en celular de la copia «Simplificar por rol», 21/12/2026)
- [ ] Inicio del Responsable pone en «Ahora» un puesto por cubrir aunque tiene tres respuestas propias pendientes; lo decidido el 25/11/2026 es lo propio primero. Además, su puesto pendiente no sale en «Ahora» si no es de la reunión inmediata (recorrido final, 23/12/2026). (prueba en celular de la copia «Simplificar por rol», 21/12/2026)
  - Unido el 26/12/2026: también en Inicio de Coordinación, la reunión de hoy va antes que la propia asignación. Hoy es lo que dice DESIGN-PANTALLAS («Ahora»): lo propio va primero solo si es de la próxima reunión; decidir si se cambia.
- [ ] Lector de pantalla: las pastillas de días se leen solo como el número («27»), sin mes ni día de la semana. En Mi servicio ya se leen enteras (#582, 22/12/2026); falta en `day-picker.tsx` («Consultar a todo el equipo»). (prueba en celular de la copia «Simplificar por rol», 21/12/2026)

### Pasada en el celular (25/12/2026) (17)

Origen de todos: recorrido en el Samsung S23 con datos ficticios, versión `ec85cc2`. Resultado completo en [PLAN-PASADA-CELULAR-25-12](PLAN-PASADA-CELULAR-25-12.md#7-resultado).

- [ ] `/unirse` sin sesión: un enlace ya usado o inexistente dice «Te invitaron a unirte a un equipo» y recién avisa que no sirve después de crear la cuenta (`src/app/unirse/page.tsx:48`; `peek_member_link` pide sesión).
- [ ] Buscador de personas de la actividad: ofrece cuentas suspendidas y eliminadas, y deja asignarlas (`src/lib/editor/server.ts:149` solo mira `people.active`). Además, dos personas con el mismo nombre se ven idénticas; también en «Nombrar Responsable».
- [ ] Actividad › Más › «+ Nuevo mensaje»: el error por título vacío queda tapado por el pie fijo (`new-message.tsx`). Visto una vez.
- [ ] Campos obligatorios vacíos: sale el globo de Chrome «Completa este campo» o, con el teclado abierto, no se ve nada (Mis datos, Nueva nota, Cambiar contraseña, Nueva reunión, reunión de equipo). Todos los formularios con `required`, menos `auth-form.tsx`, usan el globo del navegador; falta el error propio de la app.
- [ ] Acordes: las secciones escritas como «# Verso 1» salen con el «#» a la vista y sin separar (`src/lib/chords.ts:184` y `:258`): el formulario manda saltos `\r\n` y la expresión no los reconoce. Comprobado también con `node`.
- [ ] «Atrás» del teléfono sale de la pantalla en vez de cerrar el panel abierto en Reuniones › Filtros (`cronograma/page.tsx:242`) y en los botones de duración del editor (`sortable-block.tsx`). Repetido 2 veces en cada uno.
- [ ] Mi cuenta › Mis datos: cerrar con «Atrás» no pregunta y al reabrir sigue lo escrito sin guardar; al irse aparece el «¿Deseas abandonar el sitio?» de Chrome sin ningún cambio a la vista.
- [ ] Baja · Quien entra por el enlace de un equipo lee «Admin, que revisa tu cuenta» y entra directo (`profile-form.tsx:125` y `:224`). Visto una vez.
- [ ] Baja · Ensayo › «Equipos invitados» ofrece el equipo propio y responde «No se pudo completar la acción.» Visto una vez.
- [ ] Baja · Ficha de actividad: «Nombre» comparte fila con «Minutos» y se corta.
- [ ] Baja · Actividad › Canciones: el buscador fijo tapa a medias las filas al desplazar.
- [ ] Baja · Bandeja: aceptar una propuesta ya retirada dice «Probá de nuevo». Visto una vez, solo en la computadora.
- [ ] Baja · Equipo: «1 de 1 confirmó» con la barra llena al lado de «Falta 1 respuesta»; una cuenta los necesarios y la otra también los opcionales (`positions-missing.tsx:170`).
- [ ] Baja · Reunión › «Tus tareas»: después de «Me encargo» la página vuelve arriba y el pliegue se cierra; el número del título cuenta una tarea ajena.
- [ ] Baja · En vivo: «Suplente del control» ofrece a la misma persona que inicia (`live_substitute_candidates`).
- [ ] Baja · Cierre: quien condujo sin tener un puesto figura como «Trabajó», y arriba dice «Servidores 1» con 2 personas debajo. Sospecha: falta confirmar la regla.
- [ ] Baja · En vivo: una integrante de Música sin puesto en la reunión no vio la lista de canciones, y quien conduce y la suplente sí. Sin investigar.

### Prueba completa por rol (24/12/2026) (15)

Origen de todos: prueba con los datos ficticios en 360 px simulados, versión `5bd3dc0`, con Admin, Pastor, Coordinación, Responsables, Integrantes y cuentas sin acceso.

- [x] ~~Alta · «En vivo» abre la reunión equivocada cuando hay dos el mismo día: con una en curso a las 19:00, la barra abrió la de las 23:30 sin forma de cambiar. Elige la primera publicada de hoy y ordena solo por fecha, no por hora ni por la que está en curso (`src/lib/nav-context.ts`). Inicio y Reuniones muestran el mismo orden.~~ Hecho el 24/12/2026. Abre la que está en curso y, si ninguna, la más cercana por hora. Inicio, Equipo y Reuniones ordenan también por hora.
- [x] ~~Alta · «No puedo» respondido en Inicio o Bandeja sigue «sin avisar» en Disponibilidad, y un toque lo pasa a «puedo». El 23/12 se resolvió solo para «Puedo» (`src/lib/availability/told-days.ts`).~~ Hecho el 24/12/2026. Los dos se ven. Si dos equipos preguntaron por el mismo día, un «Puedo» alcanza.
- [x] ~~Alta · A quien ya no está en el equipo le siguen preguntando «¿Podés el…?»: responde, lee «Respuesta guardada» y el Responsable no lo ve. `list_my_availability_requests` no mira si sigue en el equipo; requiere una migración.~~ Hecho el 24/12/2026. La lista mira si sigue en el equipo (migración `20270218125800`); si vuelve, la pregunta vuelve.
- [x] ~~Alta · Formularios que borran lo escrito cuando un campo tiene un error: Mis datos (el segundo «Guardar» deja el nombre viejo y dice «Datos guardados»), los links de una canción y «Agregar enlace» en el material de Multimedia. Ya existe `keep-form.tsx` para conservarlo. Revisar los que usan el mismo patrón, sin repetir en pantalla: `song-details-form`, `song-bpm-form`, `cross-team-request`, `parallel-program-form`, `my-message` y `program-invitations`.~~ Hecho el 24/12/2026. Mis datos, los tres formularios de una canción, «Tu mensaje», pedir un equipo, las invitaciones y los enlaces de Material y del setlist conservan lo escrito. `parallel-program-form` ya lo hacía.
- [ ] Al aprobar una cuenta no se ve el teléfono que cargó la persona, aunque se le dijo que Admin lo ve al revisar: la ficha lee solo `person_contacts` (`personas/[id]/page.tsx`).
- [ ] «Pedir que revisen mi caso» llega a Admin solo como aviso en Bandeja › Leer, sin enlace a la persona; no está en Responder ni en Inicio.
- [ ] Un pedido de cambio de alguien que dejó el equipo sigue en la Bandeja del Responsable; «Aprobar cambio» falla siempre y solo «Rechazar» lo saca.
- [ ] En vivo, quien opera y no es Coordinación ve «Suplente del control», pero al abrirlo dice «No tenés permiso para ver esta lista.» (`live-console.tsx`).
- [ ] En vivo, la suplente ya confirmada lee «Podrás tomarlo si quedás confirmado» y nada le dice que es la suplente. Sigue igual en la pasada en el celular (25/12/2026).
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

### Recorrido final por rol, antes de los testers (23/12/2026) (17)

Origen de todos: recorrido final por rol del 23/12/2026, revisado por dos jueces. Los seis más urgentes ya se arreglaron ese día.

- [x] ~~Alta · Aprobar una cuenta «Sin vincular» cuando la persona ya está cargada sin correo crea una segunda persona y los puestos quedan en la primera (`ensure_my_person`).~~ Hecho el 23/12/2026: la ficha pregunta «¿Ya está en el directorio?» y no deja aprobar sin responder. Compara nombre completo o correo; un nombre escrito distinto no se detecta.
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
- [ ] Al cambiar la fecha, la tarjeta de la Bandeja vuelve a «Pendiente» sin decir antes y ahora; Inicio sí lo dice.
- [ ] «Cambiar respuesta» abre la Bandeja arriba, con otra reunión a la vista; la buscada queda unos 1300 px abajo.
- [ ] Los diálogos «¿Confirmás que vas?» y «¿Confirmás que no podés?» no nombran reunión, fecha ni puesto.
- [ ] «Preguntar quién puede» manda a «Responder por otras personas», que no existe si no hay asignaciones (`team-availability.tsx`).
- [ ] Un pedido recibido no dice quién lo manda.
- [x] ~~La misma reunión dice «2 de 16 confirmaron» en la lista y «5 de 12 puestos confirmados» en Personas.~~ Hecho el 24/12/2026: la lista cuenta puestos obligatorios, igual que Personas.
- [ ] Coordinación no recibe un aviso cuando un Responsable deja un reemplazo de actividad en borrador: lo ve en Personas de la reunión.
- [ ] Comprobar: quien está solo en una parte del programa no recibe aviso ni correo; a quien se vincula después de publicar no le llega «Te asignaron». (planteado por un juez, sin repetir)
- [ ] Carga de personas en escritorio dio 500 y 504 una vez con la Mac saturada: repetir.
- [ ] Baja · «Estamos revisando tu cuenta»: contenido fuera de la tarjeta a 360 px.
- [ ] Baja · Al confirmar en Inicio no hay un «Listo, confirmaste»; aparece otra tarjeta igual. Es lo decidido el 14/12/2026: ver qué dicen los testers.

### Reunión y editor (21)

- [ ] Baja · Hojas de persona, integrante, reunión y canción: si el guardado falla, lo escrito deja de contar como sin guardar hasta volver a escribir, y cerrar no pregunta (`use-dirty-forms.ts`). Visto al leer el código; falta provocarlo en la app. (carteles y textos, 25/12/2026)
- [ ] Ensayo en celular: después de «Agregar actividad» el guardado automático podría quedar frenado. Sin confirmar en la app. (división de archivos grandes, 24/12/2026)
- [ ] Editor en celular: sin la barra fija, «Publicar», el estado de guardado y «Reintentar» se van con el scroll. Probar un fallo de guardado estando abajo en el programa y decidir si el aviso de error queda fijo. (rediseño de cinco pantallas, 22/12/2026)
- [ ] Editor: el autoguardado deshabilita los campos mientras guarda (`meeting-editor.tsx`, `fieldset disabled={busy}`); quien retoma la escritura justo ahí pierde el foco. Sin probar en navegador. (auditoría general, 22/12/2026) Medido el 25/12/2026: a los 4 s bloquea 29 controles y un toque en ese momento se ignora sin aviso; no se pierde nada ya cargado.
- [ ] Después de publicar se ofrece «Ver publicado» y «Compartir», no las respuestas (`published-next.tsx`): sumar «Ver quién confirmó» hacia Personas. (auditoría general, 22/12/2026)
- [ ] Formularios sin aviso de cambios sin guardar: ya avisan meeting-editor, person-create-panel y, con `UnsavedFields`, change-password, team-request, song-chords, lyrics, profile, cross-team-request, `material/[id]` y `notas/[id]`; revisar cuáles faltan. (h:584) (Auditoría de sensación nativa, 18/11/2026)
- [ ] El aviso de faltantes del editor puede repetir el nombre («PRUEBA Operador y PRUEBA Operador») y no se distingue cuál es cuál; mostrar también el equipo. (prueba en producción, 12/12/2026)
- [ ] «Ajustes de reuniones (`/cronograma/catalogos`)»: los campos propios de una actividad, en el editor: revisar si un campo escrito y no agregado también se pierde (origen: arreglo del 04/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] La pregunta de cancelar una reunión no dice a cuántas personas se avisa. (repaso en celular, 14/12/2026)
- [ ] «Se va a crear» no descuenta a quien ya está en otra reunión a esa hora al copiar. (etapa 5; UX por rol, 13/12/2026)
  - Repetido en otra sección: Además: al copiar una reunión, quien ya está ocupado queda fuera de los puestos pero sigue en las partes del programa. (repaso en celular, 14/12/2026)
- [ ] Los ensayos de equipo pueden quedar creados a medias. (UX por rol, 13/12/2026)
- [ ] Un mes sin reuniones no ofrece ninguna acción. (La reunión y Puestos, 04/12/2026)
- [ ] «Mis reuniones» de Admin no incluye una reunión de equipo donde su equipo es solo invitado (salvo que tenga puesto). Origen: revisión de datos de `dbf0afe`. (Cronograma y Calendario: revisión de flujo, 04/12/2026)
- [ ] Etapa 3.1: la pestaña «Personas» del encabezado no aparece para quien solo confirma por terceros; sin verificar: `loadMeetingNav` existe (`meeting-nav.ts:39`). (h:434) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Sin puestos requeridos, el resumen del mes puede decir a la vez «Sin puestos requeridos» y «Todo confirmado». (La reunión y Puestos, 04/12/2026)
- [ ] **Pedido** · Revisión completa de la pantalla de armado del programa (`/cronograma/[id]`): cómo funciona hoy, cómo se arman bloques y subbloques, y los circulitos con dibujo de la línea del cronograma (a veces se superponen); flujo + textos + roles, hallazgos antes de tocar. «Subir» y «Bajar» ya existen en el menú «···» de la actividad (b2234e2, 17/12/2026); queda confirmar que sean lo que se pidió el 10/12/2026. (propietario, 09/12/2026, después de la pasada)
- [ ] Programa: símbolo de atención por actividad. Para «tu actividad sin confirmar» hace falta que `get_agenda_relevance` devuelva el estado de la asignación. Para «cambió desde la última vez» hace falta una tabla de visitas, o leer los avisos `schedule_changed`. Las dos cosas necesitan migración. Origen: pedido del propietario, 07/12/2026. (Análisis después de publicar, 07/12/2026)
- [ ] Después de guardar en Personas, el gesto de volver puede mostrar primero la pantalla anterior al guardado. (La reunión y Puestos, 04/12/2026)
- [ ] La vuelta «‹ Calendario» / «‹ Inicio» se pierde al pasar a otra pestaña de la reunión. (Cronograma y Calendario: revisión de flujo, 04/12/2026)
- [ ] Baja · «Cancelar reunión» no está en los tres puntos de la reunión abierta; una reunión cerrada sigue diciendo «Publicada»; al publicar otra fecha, «Te toca» conserva la vieja hasta recargar; «Equipo › Cambiar» muestra solo 6 reuniones. (repaso en celular, 14/12/2026)
- [ ] Baja · «Preguntar»: contestar dos veces (pestaña vieja) dice «Esa fecha ya no está en tus consultas» aunque la respuesta se guardó, y «Pregunta enviada.» sale también si no quedaba nadie. (revisión de código, 14/12/2026)

### En vivo (9)

- [ ] «Cerrar reunión» a 360 px, con las actividades finalizadas: al abrirlo, los dos botones se salen del borde de la tarjeta y «…» queda estirado a lo alto. Ya estaba; falta mostrar antes y después. (carteles y textos, 25/12/2026)
  - Unido el 26/12/2026: sin margen contra el borde de la tarjeta (pasada en el celular, 25/12/2026).
- [ ] Baja · En vivo: en escritorio el botón dice «Siguiente:Alabanza», sin espacio; y con la reunión cerrada, la tarjeta «Mensaje en escenario» queda pegada al resumen. (división de archivos grandes, 24/12/2026)
- [ ] «En vivo» abre pantallas distintas según de dónde se toque: la barra y el aviso abren la consola para todos; Inicio manda a quien no edita a la vista de seguimiento (`nav.ts`, `inicio/meeting-cards.tsx`). (auditoría general, 22/12/2026)
- [ ] Material de Sonido (hallazgo 4 del recorrido por equipo 19/12/2026, **sin decidir**): una nota como «Ver la lista de canales en el material» manda a un Material que Sonido y streaming no ven; falta un lugar para el material de Sonido. Informe: docs/auditoria-flujos/recorrido-equipos-19-12.md.
- [ ] Personas de una reunión (`/cronograma/<id>/personas`), fila de «Choques de horario»: la página mide 372 px a 360 px de pantalla (12 px de desborde horizontal; la lista `.member-list` y la ayuda «Cómo se detectan»). Ya pasaba antes de renombrar los textos. Comprobado el 19/12/2026 con la reunión de prueba del recorrido por equipos.
- [ ] Vivo, seguimiento: entre tarjetas hay 16 px y el Estándar pide 8, y los títulos «Ahora» y «Te toca» miden 20 px/700 contra 18/800 de la regla de títulos (`scripts/auditar-diseno.mjs`); ya estaba antes de la tanda de indicaciones. (Medición 19/12/2026)

- [ ] En vivo: una jornada interrumpida no se muestra como tal en Inicio. (E15 T6/T7, primera carga 12/11/2026)
- [ ] H9: el atrás del sistema ya cierra el selector de actividad (#300), `BlockPicker`, la consola en vivo, `live-dialog` y los diálogos de confirmación (`useBackDismiss`); falta `TeamRequestForm` (su confirmación redirige; necesita e2e). (h:580) (Auditoría de sensación nativa, 18/11/2026)
- [ ] Reemplazo en vivo: Puestos y Confirmaciones sí; sin aviso en consola ni al original (h:137). Avance 14/12/2026: la consola En vivo ya muestra el estado del reemplazo; falta el aviso a quien fue reemplazado. (primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)

### Personas, equipos y permisos (18)

- [ ] Baja · «Enlace para esta persona»: si la base no responde al crearlo, el aviso dice que no tenés permiso en vez de «Probá de nuevo»; y si falla la lectura de los enlaces abiertos, la ficha no muestra ninguno ni avisa. (revisión de permisos, 24/12/2026)
- [ ] Baja · «Enlace para esta persona» no compara el correo de la cuenta que entra con el correo guardado en la ficha: si son distintos, entra igual. Decidir si avisa o lo rechaza. (deudas de permisos, 24/12/2026)
- [ ] «Agregar persona»: si la persona ya está cargada en otro equipo y no tiene cuenta, el aviso de repetida muestra solo a esa persona, con su equipo y «Sumar a {equipo}»; nunca la lista de otros equipos. Decidido el 24/12/2026. Requiere migración: va en una tanda aparte. (menos toques, tandas 1 y 2, 23/12/2026)
- [ ] Una cuenta aprobada sin equipo ve «Todavía no estás en ningún equipo» en Mi cuenta y no puede pedir uno (`cuenta/page.tsx`). (auditoría general, 22/12/2026)
- [ ] «Mi área (`/mi-area`)»: Media: el Colaborador de Programa no puede proponer tareas a otros equipos (segunda pasada de Mi área, 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- [x] ~~Reunión › Personas mide unos 4000 px a 360 y repite 10 veces «Proponer reemplazo» como botón principal: boceto antes de tocarla.~~ Rehecha el 22/12/2026: 1847 px. (Revisión general, 22/12/2026)
- [ ] Probar con dos o tres personas del equipo, sin explicarles nada, si entienden «1 toque: puedo · 2 toques: no puedo». Si se traban, volver a un selector. (Mi servicio, 21/12/2026)
- [ ] Baja · `offer_days` y `remove_offered_day` quedaron sin uso en la app: retirarles el permiso en una migración; ya se puede, #582 se publicó el 22/12/2026. (Mi servicio, 21/12/2026)
- [x] ~~Correr `tests/e2e-auth/availability.spec.ts` con el Supabase local.~~ Corrida el 22/12/2026: la lista única pasa; se corta más adelante, en el aviso de la Bandeja (ver arriba). (Mi servicio, 21/12/2026)
- [ ] Función principal: Form conectado; sin persona activa; auto-asigna borradores (h:138) (primera carga 12/11/2026, §3)
- [ ] H5 (B): acciones sin confirmación (suspender, quitar Responsable, quitar participante/enlace/tarea). (Auditoría de flujos por rol, 03/12/2026)
- [ ] «Manejar integrantes» en `/mi-area/equipo` para el Integrante (necesita wireframe). Los botones de `/personas` ya siguen la regla de la base (`can_edit_team_list`, 10/12/2026). Siguen con la regla vieja de «asignar»: la ficha `/personas/[id]` (`src/app/(interno)/personas/[id]/actions.ts`, `src/components/personas/person-teams.tsx`) y `remove_area_member` de `/mi-area/equipo`, que pide «asignar» del equipo antes de quitar la fila de la nómina. (verificación independiente del 10/12/2026) La pantalla `/mi-area/equipo` solo muestra «Sumar» y «Quitar del equipo» al Responsable (`canManageMembers`): quien tiene la facultad no tiene dónde usarla. (antes también en «Manejar integrantes del equipo», auditoría de permisos del 10/12/2026)
  - Repetido en otra sección: **F5.1** · Wireframes de «Manejar integrantes» en `/mi-area/equipo`, para aprobación (P12). La pantalla de deshacer ya está: wireframe aprobado (variante A) y fusionada en #405 el 12/12/2026. (faltafinal 11/12)
- [ ] Multimedia: el Responsable lee archivos de la biblioteca de recursos solo en bloques de su equipo (el resto da 404). (Lo del nombre del predicador quedó resuelto con `20270105090000`.) (auditoría de permisos del 10/12/2026)
- [ ] Permisos: la nómina admite alta directa en `team_memberships` (la parte de la persona inactiva se cerró con `20270106100000`, #369; sigue abierto el caso de una cuenta sin acceso); la migración `20270103110000` no tuvo segunda revisión de RLS. La guarda de `role_code` ya cubre borrar y desactivar (`20270106110000`, #369). (Cierre del 10/12/2026)
- [ ] **Ordenar roles y permisos:** quedan de [PLAN-PERMISOS.md](PLAN-PERMISOS.md) la etapa 6 (el predicador oculto se puede reemplazar a ciegas) y partes de la 4 y la 9; las demás están publicadas y las decisiones, respondidas (estado del plan, 14/12/2026). (auditoría de roles del 10/12/2026)
- [ ] «Ficha de persona › Equipos»: un Responsable suspendido sale de la lista y conserva el rol; la pantalla solo lo avisa a Admin. (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] «Mi área (`/mi-area`)»: se puede asignar una tarea de ensayo a alguien que no puede abrirla; la ve en sus pendientes (revisión de permisos del 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Baja · «Mi área (`/mi-area`)»: `my_feedback_requests` muestra el título del ensayo a quien salió del equipo y tiene un pedido propio (baja). (Prueba de funcionamiento por rol, 04/12/2026)
- [x] ~~Decidir si quien asigna en un equipo ve las fechas en que su Responsable no puede y si puede cambiarle las funciones.~~ Decidido el 24/12/2026: ve las fechas; las funciones solo las cambia esa persona o Admin (migración `20270218125500`).
- [x] ~~«Guardar funciones» falla siempre para el Responsable de Programa en otro equipo y para un Integrante con «Asignar».~~ Decidido y hecho el 24/12/2026: pueden guardarlas (migración `20270218125600`). (Prueba de «Funciones de un Responsable», 24/12/2026)
- [ ] Media · Un Responsable que baja a Integrante sigue marcado (`by_lead_role`): el nuevo Responsable no ve su teléfono ni puede cargarle ausencias, y volver a agregarlo falla por repetido (`add_team_members`). Hoy se arregla si Administración vuelve a guardar su acceso. Falta que agregarlo quite la marca y ofrecerlo en pantalla. (Revisión de permisos, 24/12/2026)
- [ ] Baja · Si un Responsable estaba suspendido o su equipo inactivo al aplicar `20270218124900`, no entra en la lista al reactivarse. Falta sincronizar al reactivar la cuenta o el equipo. (Revisión de permisos, 24/12/2026)

### Música y canciones (4)

- [ ] 12. Biblioteca de canciones (pedido del propietario): sugerencias al escribir el título hechas (`suggest_library_songs` en `songs-library.tsx`, 15/12/2026); los indicadores (BPM, letra, acordes) ya están en `src/components/songs/songs-library.tsx:419-428`; falta confirmarlos en pantalla. (h:370) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Confirmar una letra «en todas» no comprueba que la corrección sea la que se vio (igual que la confirmación por reunión). (rls-reviewer, 11/12/2026)
- [ ] **Pedido** · Materiales, cambio más grande: poder agregar el enlace o la letra desde el bloque en el programa («Pasar material a Multimedia», sin salir de ahí), y desde «Material de Multimedia» un botón «Pedir algo a…» que abra un Pedido con la reunión y el bloque ya cargados. Hoy llegar al material son cuatro toques desde «Más» y Multimedia no puede enviar nada a otro equipo (los Pedidos son de texto, sin adjuntos). Los dos cambios chicos (pestaña «Material» también para Programa y Admin, y estado por reunión en la lista) ya están hechos (10/12/2026). (pregunta del propietario sobre el flujo de Materiales, 10/12/2026)
  - Repetido en otra sección: **F5.2** · «Material desde el bloque del programa» (P15): diseño primero, después documento ODD propio. (faltafinal 11/12)
- [ ] Baja · Mientras la canción carga, «atrás» sale de Canciones en vez de cerrar la hoja. (prueba de fluidez, 15/12/2026)

### Inicio y avisos (12)

- [ ] Bandeja › tarjeta de invitación: no muestra la hora de la reunión porque la tarjeta no recibe ese dato; sumarlo a la lectura. (rediseño de cinco pantallas, 22/12/2026)
- [ ] Canciones y Confirmaciones: «Sacar de archivadas» ya está en la lista de notas (carpeta Archivadas, vuelve a la misma carpeta); el historial de Puestos ahora dice por quién fue reemplazado, con enlace a la ficha (migración 20261221130000, aplicada). Falta la tarjeta «Te reemplazó X» en Respuestas para la persona reemplazada: hoy esa lectura devuelve Forbidden cuando no queda nada vigente, hay que decidir cómo cambiarlo (h:791) (Verificación contra el código, 20/11/2026)
- [ ] Inicio del Responsable no dice que un cambio espera aprobación; solo está en Avisos. (repaso en celular, 14/12/2026) _(«alguien se bajó» ya se muestra con nombre y puesto en la tarjeta del equipo, 15/12/2026; aire medido a 360 px, en regla)_
- [ ] Revisar: el Pastor a cargo de partes del programa no las ve en Inicio ni en «Mis reuniones». (repaso en celular, 14/12/2026)
- [ ] Responder desde la reunión no muestra «Respuesta guardada»: la tarjeta «Te toca» desaparece (modal del 04/12/2026). (Prueba de funcionamiento por rol en pantallas ya reestructuradas, 04/12/2026)
- [ ] Tarjeta de Respuestas: la nota del encargado no dice quién la dejó — hecho y aplicado (migración 20261221110000): la nota guarda autor y fecha («Lucas, encargado, 20 nov»; cuenta eliminada = «Cuenta eliminada»; notas viejas sin autor siguen como antes). Falta: quién respondió por un tercero (`responded_by`, decisión 5 del bloque D, aparte) y que Inicio diga Aún no lo sé (h:544) (Recorrido por rol 18/11/2026)
- [ ] Tanda 5: «Terminar después» usa la misma marca que «Ocultar» de «Primeros pasos»: a Coordinación también le oculta ese pliegue. (construcción de la tanda 5, 13/12/2026)
- [ ] Baja · «Mi área (`/mi-area`)»: menores de la segunda pasada: borrador en espera no se ve en Inicio y Admin no recibe notificación; reunión terminada «No encontramos esa reunión»; fecha límite que parece fecha de la reunión en la notificación de tarea vencida. (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Calendario: el botón «Calendario de Apple» y el bloque «Ver en el calendario del teléfono» ya existen (`calendario/page.tsx:260`, b9d1199); queda decidir si se borra la ruta `api/calendario/mis-asignaciones` (sin llamadores en `src`). (04/12/2026) (Inicio y Avisos: lo que quedó de la revisión)
- [ ] «Escribinos por WhatsApp» en el menú «Más», para que los testers avisen un problema. Construido el 24/12/2026: aparece al cargar el número en `SUPPORT_WHATSAPP` (Vercel). Falta que el propietario diga a qué número. El resto de [REPORTES-DE-LA-APP](producto/REPORTES-DE-LA-APP.md) espera a ver cuánto se usa. (decisión del propietario, 23/12/2026)
- [ ] Baja · Avisos por WhatsApp, optativos por persona: elegir el proveedor cuando se encaren; ver antes si alcanza con Brevo ([PLAN-AVISOS](PLAN-AVISOS.md)). (Plan de avisos, 21/12/2026)
- [ ] Baja · Con lo que digan los testers, ver si confunde que Inicio muestre por separado la tarjeta del equipo y la lista «Falta» a quien ve las dos. (decisión del propietario, 23/12/2026)

### Diseño, textos y pantallas (41)

- [ ] Baja · Reunión › Personas: «Te toca…» se ve más fino que en las otras pestañas, porque `.vista-personas-reunion strong` afina todas las negritas de la pantalla. Ya estaba. (ficha de la reunión, 25/12/2026)
- [ ] Baja · Administración › Reportes a 360 px: con un período inválido, el aviso de error queda pegado al botón «Actualizar» y el de Puntualidad, a su texto. Ya estaba. (carteles y textos, 25/12/2026)
- [ ] Hojas de dos niveles que siguen abiertas después de guardar (las demás que usan `useDetailStack`: ficha y alta de persona, filas del equipo, editor, agenda): revisar si la X deja de cerrar tras varios guardados, como pasaba en Setlist y «Agregar persona»; ahí se corrigió con la opción `stays`. (menos toques, tandas 1 y 2, 23/12/2026)
- [ ] Baja · Hoja de una canción del Setlist: hueco de más entre «Guardar», «Letra» y «Nota interna» (cerca de 32 px a la vista; medir). (menos toques, tanda 3, 24/12/2026)
- [ ] Mi cuenta › Correos dice «En Avisos ves todo igual» (`notice-preferences.tsx`); esa pantalla ya es la Bandeja. (auditoría general, 22/12/2026)
- [ ] `DESIGN.md` se contradice (espaciado 24/32/48 en una sección y 12/8/20 en otra; título de sección 18 y 20) y describe Avisos, Pedidos, Notas y Respuestas como pantallas: dejar un estándar corto y vigente y pasar el resto al historial. `CLAUDE.md` todavía dice «aire 16/8/32». (auditoría general, 22/12/2026)
- [ ] Borde de tarjeta: todavía usa `--line` en unas pantallas y `--card-edge` en otras. La flecha de los pliegues ya es una sola desde el 22/12/2026. (reglas únicas de interfaz, 22/12/2026)
- [ ] Calendario, Lista y Cobertura: el cambio entre las tres se muestra de tres maneras (pestañas en Calendario, un ícono en la lista, pestañas «Calendario · Cobertura» en Cobertura). Falta decidir una sola. (pasada visual de las reglas únicas, 22/12/2026)
- [ ] Segunda fase, escritorio (decisión del propietario: primero celular): editor con las pestañas arriba del título, al revés que sus pantallas hermanas; botón de crear en la barra superior en Inicio, Reuniones y Personas y en la página en Bandeja y Recursos; lista de Reuniones con el texto pegado al borde; Iglesia con el rótulo pegado al campo; Nueva reunión con el título a la izquierda y el contenido centrado; migas y resaltado del menú distintos en las cuatro pestañas de Administración. (pasada visual de las reglas únicas, 22/12/2026)
- [ ] Reuniones › Lista a 360 px: el tercer filtro queda cortado en «Hi» por la lupa y el ícono de calendario. (segunda tanda de las reglas únicas, 22/12/2026)
- [ ] Hojas: hueco en blanco desparejo bajo el título («Este dispositivo», «Agregar persona»). (segunda tanda de las reglas únicas, 22/12/2026)
- [ ] Hoja de actividad › Personas: «Pedir puestos» mide 44 px pero se ve como texto común; no parece un enlace. (segunda tanda de las reglas únicas, 22/12/2026)
- [ ] Nueva reunión: la flecha de la fila de una reunión habitual es mucho más chica que las demás flechas de fila. (segunda tanda de las reglas únicas, 22/12/2026)
- [ ] Dos botones rellenos a la vez: «Crear reunión» junto a una invitación en Inicio, y «Aprobar cambio» en Bandeja. La regla 4 pide uno por pantalla. (segunda tanda de las reglas únicas, 22/12/2026)
- [ ] El total junto al título de sección se escribe de dos maneras: «Para hacer · 4» (Inicio de Admin) y una pastilla con el número (Inicio de Integrante y Responsable). (segunda tanda de las reglas únicas, 22/12/2026)
- [ ] Equipo › Disponibilidad: sin el relleno de «Preguntar por más días» la pantalla quedó sin acción principal destacada; decidir si lleva un botón relleno. (segunda tanda de las reglas únicas, 22/12/2026)
- [ ] Plan UI/UX 17/12 · Editor de actividad, sin decidir: «Indicación para en vivo» y su ayuda (el boceto no la mostraba; se conserva) podrían ir también «a pedido»; y el selector de tono del Setlist corta «Tono Do#m» en 96 px (en el editor se ensanchó a 128 px).
- [ ] Acento: pantallas que todavía mezclan familias (por ejemplo `/cronograma/[id]/personas`; `/confirmaciones` ya redirige a la Bandeja); volver a medir. (Correcciones de la auditoría de pantallas)
- [ ] Ayuda y manual de uso para personas nuevas: escribir la ayuda de la app y un manual por rol a partir de los flujos reales anotados en [Crono-Docu: https://github.com/damianjure/Crono-Docu/blob/main/informes/revision-celular-2026-12-09/FLUJOS-MANUAL.md](https://github.com/damianjure/Crono-Docu/blob/main/informes/revision-celular-2026-12-09/FLUJOS-MANUAL.md). (pedido del propietario en la revisión con celular, 09/12/2026)
- [ ] Calendario a 768/1280: leyenda de 180 caracteres a la vista y selector de día con 31 opciones (dudas del chequeo). (Cronograma y Calendario: revisión de flujo, 04/12/2026)
- [ ] «Equipo (`/mi-area/equipo`)»: al cancelar una invitación no se muestra confirmación: la fila cambia de estado (arreglo del 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Revisar los toasts (avisos que aparecen y desaparecen: «Borrador creado», «Actividad agregada…», errores): ya usan solo tokens (`src/components/ui/sonner.tsx:31-34`); falta comprobar el contraste y el color por tipo (éxito, aviso, error), en claro y oscuro. Pedido del propietario el 12/12/2026. (Lista de Reuniones, 11/12/2026)
- [ ] La misma cosa se llama «Cronograma», «Programa» y «Vista del cronograma»; y el equipo se nombra «Programa» y «Coordinación»: el renombre a «Coordinación» es parcial, solo cambia la etiqueta en algunos lugares (`program-invites.ts:25`) y `teams.name` sigue «Programa» en las migraciones (verificado 05/12/2026). (La reunión y Puestos, 04/12/2026; antes también en «Renombrar «Programa» a «Coordinación»», h:393, y en «Visual o de texto», 14/12/2026)
  - Unido el 26/12/2026: el mismo rol aparece como «Responsable · Programa», «Coordinador de reunión» y «Coordinación» según la pantalla. (recorrido final, 23/12/2026)
- [ ] 8. Recursos: búsqueda, Filtros y Agregar en una barra; canciones en tabla. Los formularios ya se montan al abrir la ficha en la copia local (14/12/2026, ver [STATUS](STATUS.md#rendimiento-de-la-ficha-de-canciones-14122026)). Por qué primero: sigue al 7; está aprobado y medido (4.001 elementos en Recursos). (Rediseño de escritorio, 07/12/2026)
  - Unido el 26/12/2026: Recursos es la pantalla larga que falta acortar (5025 px a 360 px el 06/12/2026), y `/administracion/historial` mide 3082 px. El detalle de la fase está en el historial.
- [ ] «Ficha de persona › Equipos»: al guardar el rol de un Responsable (con confirmación) la hoja queda abierta y el aviso queda detrás (arreglo del 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] «Equipo (`/mi-area/equipo`)»: Formaciones: el «Formación guardada.» anterior sigue arriba cuando el intento siguiente se rechaza (arreglo del 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Llevar la foto con aro de color a las demás pantallas con foto y nombre: Equipos (`team-positions`), Personas (`directory-view`), Historial (`history-days`); hace falta una lectura central de fotos que respete `photo_shared`. (propietario, 11/12/2026)
- [ ] Manija de arrastre de 28 px de ancho (regla: 44). (Pasada por el cronograma, 12/12/2026)
- [ ] «Nueva reunión»: el aviso «Ese día ya tiene un borrador» queda apretado al lado del botón (visto a 360 px, previo). (Textos largos, 03/12/2026)
- [ ] 10. Persona en uso (M9): «Eliminar» da un error genérico; decir dónde se usa. El mensaje mejoró («El registro está en uso o no se puede eliminar», `delete-form.tsx`) pero no dice dónde se usa (verificado 05/12/2026). (h:368) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] «Puestos»: en el celular las flechas de «Para atender» también quedan desparejas (fuera de lo aprobado para escritorio; visto el 08/12/2026). (Rediseño de escritorio, 07/12/2026)
- [ ] Calendario: una reunión con puestos solo opcionales dice «Sin puestos» (`calendar-month.tsx`). En Personas ya se aclara cuántos opcionales hay. (La reunión y Puestos, 04/12/2026)
- [ ] «Mi área (`/mi-area`)»: después de editar o cerrar una tarea la pantalla vuelve arriba (la 7 se corrigió solo para indicaciones). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] **Pedido** · Que cada acción con efecto confirme con un aviso breve cuando sale bien: recorrer la app y listar las que todavía no lo hacen. (propietario, pasada en Android, 14/11/2026)
- [ ] Lo que ocupa todo el ancho y se achica al apretar (botones a lo ancho, filas de «Más», pliegues) puede perder toques en el borde, como le pasó a la canción. (falla de la flecha, 15/12/2026)
- [ ] Baja · «Sin asignar» y «Vacante» juntos en un puesto; «Volver al calendario» en el ensayo sin acceso; pestañas al borde en Cobertura y Personas. (revisión independiente, 14/12/2026)
- [ ] Baja · 9. Inicio en dos columnas: Ahora y Para vos a la izquierda, Después a la derecha. Por qué primero: último punto aprobado del rediseño de escritorio. Nota 15/12/2026: es V06, que el propietario dejó para después (14/12/2026). (Rediseño de escritorio, 07/12/2026)
- [ ] Baja · Visual o de texto: en Responder la fecha se parte en 4 líneas con «Aún no lo sé»; «Por aprobar» y su número cortados en Personas. (repaso en celular, 14/12/2026) El 25/12/2026, «Invitaciones» tampoco entra en la tira de pestañas.
- [ ] Lector de pantalla: botones con el mismo nombre repetido en una pantalla («No puedo», «Deshacer», «Reemplazar») y saltos de nivel en títulos (h1 a h3) en el editor, Personas, Ver y Material. (Recorrido como usuario, 20/12/2026)
- [ ] Baja · Marca propia (logo, ícono; el nombre ya es «Crono US», 21/12/2026): la hace el propietario más adelante. Origen: opción 9 del lienzo de mejoras visuales, 07/12/2026. (Análisis después de publicar, 07/12/2026)
- [ ] Baja · La flecha de las filas plegables gira igual con «reducir movimiento» activado: la regla de `globals.css` que lo apaga pierde por especificidad. (deuda técnica, 24/12/2026)

### Correos y cuenta (6)

- [ ] Media · El correo «Alguien se bajó» dice «no puede» también cuando la persona salió del equipo; el aviso de la app ya lo distingue. El envío rechaza campos nuevos: primero va el código y después la migración (origen: arreglos antes de testers, 23/12/2026).
- [ ] Media · Administración › Diagnóstico muestra cuántos correos hay fallidos y en revisión, pero no cuáles (hoy, solo la consulta de `docs/EMAIL.md`): sumar la lista, sin direcciones, y cómo reenviar uno. (auditoría general, 22/12/2026; el conteo se sumó el 22/12/2026)
- [ ] Baja · Inicio, aviso de correo frenado: «Ver diagnóstico» es un enlace dentro del texto, de menos de 44 px de alto; pasarlo a fila entera o botón, como pide el estándar para Inicio. (captura a 360 px, 22/12/2026)
- [ ] Baja · «Pedir días»: después de enviar, el mes elegido vuelve al siguiente; si se pidió otro, «ese mes» queda junto a un mes que no es. (prueba en pantalla, 22/12/2026)
- [ ] Probar el primer aviso real que manda la app desde «Crono US <avisos@unidos.digital>» (por ejemplo, publicar una reunión con alguien asignado) y que llegue a la bandeja de entrada. `cuenta@unidos.digital` ya se probó el 21/12/2026 con «Olvidé mi contraseña». (remitentes en unidos.digital, 21/12/2026)
- [ ] Cuenta eliminada: el mensaje sigue siendo el genérico «Account deleted» y al ingresar no se explica. Falta también un mensaje propio para una oferta repetida. (E17 T8, primera carga 12/11/2026; verificación contra el código, 20/11/2026)

## Por probar en celular o con cuenta real

Agrupados por dónde se prueba, para hacer cada recorrido de una sola vez.

### En el Android (Samsung S23) (8)

- [ ] En vivo con la pantalla apagada o con Chrome en segundo plano: ver si el reloj y el control siguen bien al volver. Necesita una persona con el teléfono. (pasada en el celular, 25/12/2026)
- [ ] Escanear el QR de invitación con la cámara. El 25/12/2026 se leyó el código con un programa y se abrió esa misma dirección en el teléfono: funcionó. (pasada en el celular, 25/12/2026)
- [ ] Aceptar «Instalar app» en Chrome. El chequeo de Chrome en el teléfono no dio ningún impedimento (25/12/2026). (pasada en el celular, 25/12/2026)
- [ ] Arrastrar una fila del editor con el pulgar, con una actividad abierta. Con el arrastre por cable funcionó (25/12/2026). (pasada en el celular, 25/12/2026)
- [ ] Lo que no llegó a probarse el 25/12/2026: enlace de invitación vencido, «mensaje + predicador» con el teclado, invitar a un equipo a un ensayo y aceptar desde ese equipo, «Consultar a esta formación», «Guardar e invitar», y en vivo «Interrumpir jornada», enviar un mensaje, la vista escenario, Imprimir y Descargar. (pasada en el celular, 25/12/2026)
- [ ] Tocar un día vacío del calendario de escritorio y ver los acordes en escritorio: en el teléfono no aplica. (Cierre del 10/12/2026, PR #352–#358)
- [ ] Relevamiento de UI (capturas). (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Mirar esqueletos y fundidos de la tanda de fluidez ([PLAN-FLUIDEZ](PLAN-FLUIDEZ.md)). (prueba de fluidez, 15/12/2026) El 25/12/2026 no se pudo juzgar con capturas: hay que mirarlo en la mano.

### En un iPhone (3)

- [ ] iPhone/Safari (E12): S14, S17, S22, S24, S28 y PWA en pantalla de inicio. (Segunda pasada corta en el celular, 19/11/2026)
- [ ] H3: falta `viewportFit: "cover"` en src/app/layout.tsx mientras `env(safe-area-inset-*)` se usa en 10+ sitios. Nota 29/11: no conviene sin un iPhone real (hay que ajustar el área segura de arriba). (h:574) (Auditoría de sensación nativa, 18/11/2026)
- [ ] Calendario: probar la suscripción con Google real y en iPhone. (04/12/2026) (Inicio y Avisos: lo que quedó de la revisión)

### Lector de pantalla, TalkBack y letra grande (6)

- [ ] Formaciones como Responsable y pantalla como Integrante, Coordinación y Pastor: sin medir. (Equipo simplificado, 03/12/2026)
  - Unido el 26/12/2026: medir también los textos con esos roles.
- [ ] Sin red, confirmar una respuesta tiraba toda la pantalla a «No pudimos cargar esta página» y «Reintentar» recuperaba al tercer toque (B10): hecho 09/12/2026 en `fix/errores-celular-09-12`. Falta: letra grande del sistema no agranda la página (B10, a verificar). (revisión con celular 09/12/2026, [informe](https://github.com/damianjure/Crono-Docu/blob/main/informes/revision-celular-2026-12-09/INFORME.md))
  - Unido el 26/12/2026: en la Bandeja sin conexión, al responder saltaba a la página de error del navegador (en emulación, sin service worker): repetir en el celular. (prueba completa por rol, 24/12/2026)
- [ ] Segunda pasada corta: TalkBack, letra grande y rotación reales, aceptación de invitación, feedback tras 10 min, instalación y sin red en iOS (`https` local), suplente y vista escenario del vivo. (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Etapa 3.2: «Te toca» vuelve a Respuestas: probablemente resuelto (hoy `disponibilidad/actions.ts` y `respuestas/confirm-tab.tsx` manejan `volver=personas`, `aqui` y `respuestas`). Falta verlo en pantalla a 375 px, en oscuro y con letra grande. (h:435) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Baja · R-23 · Personas con aviso · sev. 1: solo comprobable con lector de pantalla o navegador; el nodo viene de `loading-region.tsx` y `page-skeleton.tsx`. (h:313) (Defectos del recorrido en navegador, 13/11/2026)
- [ ] Probar con VoiceOver o TalkBack reales los anuncios del vivo, el foco y «Cargando la agenda»: solo se comprobó en el navegador. (Recorrido como usuario, 20/12/2026; primera carga 12/11/2026) _(3 ítems unidos el 22/12/2026)_

### En producción o con cuenta real (16)

- [ ] Probar una invitación por correo real de punta a punta en `/registro` (la plantilla quedó pegada en el Supabase real el 21/12/2026). (Pasada F1, 18/11/2026)
- [ ] Probar en producción el alta con aprobación (#410) de punta a punta: que un Responsable (no admin) pida una persona y Administración la apruebe y la rechace. El 12/12/2026 ya se comprobó sin guardar nada: ingreso, vista de lectura (responsables y canciones) y editor sobre un borrador; no había pedidos pendientes. (cierre y prueba en producción, 12/12/2026)
- [ ] Autor de las 326 canciones importadas con «Crédito pendiente»: completar desde `Creditos.csv` cuando se verifique. (importación del repertorio, 11/12/2026)
- [ ] Probar con una casilla real «cambió la fecha», «te sacaron» y «alguien se bajó». (UX por rol, 13/12/2026)
- [ ] Ver en pantalla un cifrado real cargado por Música: que se vea por secciones, que transponga al tono de la reunión y que el aviso salga cuando falta el tono escrito o hay un acorde que no se entiende. Falta a mano y E2E. (Pendientes de la pasada en Android, 14/11/2026) En el Samsung (25/12/2026) la transposición salió bien y las secciones no: ver «Pasada en el celular».
- [ ] Hacer las cinco tareas de UX con personas (E11 parte b; hoja en `pasada-android-E11-tareas.md`). (Pendientes de la pasada en Android, 14/11/2026)
- [ ] En «Por aprobar» queda una cuenta sin persona vinculada («Matias»): revisarla. (prueba en producción, 12/12/2026)
- [ ] Datos reales en el directorio: sin evidencia de carga; depende de quién carga. (primera carga 12/11/2026, §1 Próximo a terminar)
- [ ] Revisar el estado en vivo real (reunión publicada y en curso) del seguimiento y del control: solo se vieron en borrador. Alineados el 10/12: cabecera del editor con punto, `back-link`, hueco bajo el título y «Programas paralelos». (Documentos y limpieza de código)
- [ ] **F1.2** · Recorrido autenticado en `/crono` sin crear datos: `/respuestas` (próximas primero y contador), `/personas` y `/mi-area/equipo` (botones según permiso), «Eliminar canción» solo para Responsable de Música y Administración, Administración › Solicitudes con el rol correcto. (faltafinal 11/12)
- [ ] `/mi-area` (revisada entera el 02/12/2026): falta probarla con roles Colaborador y Solo ve en una reunión con tareas. (Estándar de pantalla · tanda 3, 02/12/2026)
- [ ] **Permisos 3b:** «Editar funciones» de un Integrante de Programa ya no alcanza a otros equipos, ni en funciones ni en posiciones de una reunión (publicado el 12/12/2026, [#413](https://github.com/damianjure/cronounidos/pull/413)). Migraciones `20270121100000` a `20270121104000` aplicadas en producción. Falta probar con sesiones reales de cada rol. (auditoría de permisos del 10/12/2026; retomado el 12/12/2026)
- [ ] Recorrido general en producción con cuentas reales, sin registrar todavía: ingreso con Google, correo, tareas programadas (`pg_cron`), app instalada, segunda cuenta, sin red y volumen real de datos. (primera carga 12/11/2026, recorrido por rol 18/11/2026 y UI en el celular 24/11/2026) _(7 ítems unidos el 22/12/2026)_
  - Unido el 26/12/2026: incluye los recordatorios de `pg_cron`, que no tienen prueba en la base local.
- [ ] Verificación de E12 que falta (repaso del 12/11/2026 sobre la rama `integ/v2-e12-e13`): T4 y directorio vacío solo comprobables en navegador/cuentas reales. (primera carga 12/11/2026, §1)
- [ ] Probar en la app la variante «Cerrar sesión» de `/salida` (con sesión iniciada); hoy ningún enlace lleva a ella. (revisión de tres reglas, 12/12/2026)
- [ ] Las tres migraciones (`…0700`, `…0800`, `…0900`) están aplicadas al Supabase real, pero no se probó en producción con cuentas reales: conviene que Coordinación y un Responsable lo prueben una vez. (Asignar por rol, 19/12/2026)

### En paneles externos (Supabase, Brevo, Google) (3)

- [ ] Confirmar en Brevo qué código devuelve cuando se acaba el crédito: la app frena la cola con 401, 402 y 403 sin haberlo visto en un caso real. (arreglo del rechazo del proveedor, 22/12/2026)
- [ ] Activar «protección contra contraseñas filtradas»: solo panel de Supabase. (primera carga 12/11/2026, §4)
- [ ] Supabase real, «Max rows» (Project Settings › API): confirmar que es 1000. Con un valor menor, las listas largas seguirían cortadas sin aviso (`PAGE_SIZE` en `src/lib/read-all.ts`). (deuda técnica, 24/12/2026)

## Pruebas y deuda técnica

- [ ] Falta una prueba de pantalla de «Enlace para esta persona»: que «Unirse» muestre el nombre antes de confirmar, y que el botón aparezca en el equipo y en la ficha. La base sí está probada. (revisión de permisos, 24/12/2026)
- [ ] Correr los E2E `tests/e2e-auth/home.spec.ts` y `tests/e2e-basepath/prefix.spec.ts` (ahora confirman en el diálogo; no se corrieron): `home.spec.ts` pasa (14/12/2026); falta `prefix.spec.ts`. (UI en el celular: lo elegido el 24/11/2026)
- [ ] Ingreso en un solo paso: correr los e2e de ingreso uno por uno (`tests/e2e-auth/flows.spec.ts`, `tests/e2e/foundation.spec.ts`, `tests/helpers/demo-login.ts` y el resto): se quitó el clic en «Continuar con mi correo» de 33 archivos sin poder ejecutarlos. Probar también el error de contraseña y el ojo en el navegador real con un login verdadero. `npm run build` ya pasó (12/12). (Pasada por el cronograma, 12/12/2026)
- [ ] E2E: `tests/e2e-auth/v2-axe.spec.ts` usaba una dirección vieja; la línea 85 ya es «/cronograma» y no se pudo confirmar cuál quedó (la lista incluye `/disponibilidad/equipo`, que redirige, en la línea 84): revisar. (Etapa 6.1 de la Crono reordenada: Formaciones y «Equipo listo», 27/11/2026)
- [ ] Integración: un no Admin con `assign` no lee roles ajenos ni los guarda; `remove_team_member` sobre un Responsable. (Ficha de persona unificada, 03/12/2026)
- [ ] Pruebas RLS que faltan (#409; ya cubiertos Admin, integrante, Admin de otra organización, cuenta pendiente y `anon` en `tests/integration/editor.test.ts`): `get_program_people` con editor no admin y con permisos incompletos; revisión publicada ya reemplazada; otra organización contra una publicada; ensayo de equipo y programa paralelo; `get_program_parts` con persona fuera del directorio. (revisión RLS, 12/12/2026)
- [ ] Falta la prueba RLS de una persona de otro equipo asignada a un borrador de equipo (el mismo filtro la cubre, no está reproducida). (Cronograma y Calendario: revisión de flujo, 04/12/2026)
- [ ] Etapa 3.6: dos avisos de la revisión: los tests cubren membresía pendiente; falta el caso sin `approved_at` y el de revisión viva contra publicada (verificado 05/12/2026). (h:440) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Etapa 3.5: dos avisos de la revisión: los tests de `meeting-summary-team` no cubren `meeting_live_state` ni `rehearsal_ok` (verificado 05/12/2026). (h:437) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Los toasts quedan debajo de cualquier `<dialog>` abierto con `showModal()`: hecho para los 2 avisos del panel de detalle (salen dentro del panel si hay un diálogo abierto); falta verlo en navegador. Los demás avisos ya escriben dentro del diálogo. (h:583) (Auditoría de sensación nativa, 18/11/2026)
- [ ] La copia sin conexión de la reunión no trae a los responsables de cada actividad para quien solo sirve. Las canciones ya son las del Setlist (25/12/2026). (Decisiones antes de los testers, 22/12/2026)
- [ ] Baja · Probar `setTeamMeetingBaseArchived` con dato inválido y con error de la base. (Cobertura menor señalada por la revisión nativa, 04/12/2026)
- [ ] Baja · Probar `saveTeamMeetingBase` al editar con `id`. (Cobertura menor señalada por la revisión nativa, 04/12/2026)
- [ ] Baja · Mirar si hay filas de `repertoire_items` con `musical_key` fuera de la lista de 26 tonos: el trigger nuevo haría fallar cualquier actualización de esa fila. (revisión de seguridad, 15/12/2026)
- [ ] Baja · No se pueden borrar los acordes de una canción (`chords_format_ok('')` da falso), aunque el comentario del código sugiere que sí. (revisión de seguridad, 15/12/2026)
- [ ] Baja · Tests de seguridad que el revisor no confirmó que existan: Responsable de otro equipo sin permiso de ensayo, `chords_key` oculto para quien no es de Música y `undo_song_chords` sin cruzar organizaciones. (revisión de seguridad, 15/12/2026)
- [ ] Test E2E intermitente: `replacements.spec.ts:81` falló una vez de 187 en la corrida completa sobre `main` (móvil: esperaba «Pendiente» y la fila decía «Guardando…»); repetido solo, pasa en escritorio y móvil. Esperar a que termine «Guardando…» antes de comprobar. (E2E sobre `main`, 16/12/2026)
- [ ] Pruebas de navegador que ya fallaban: 18 en celular, comparadas con la versión anterior el 25/12/2026; en escritorio fallan las mismas, sin comparar. Con causa vista: `editor-queue.spec.ts:16` (dos) espera que no haya «Guardar ahora», que hoy aparece a propósito si el guardado queda sin confirmar; `editor-permissions.spec.ts:7` espera el enlace viejo de «Volver al inicio»; `navigation-settings.spec.ts:22` busca un texto que ya no está; `availability.spec.ts:26`, ver la nota de abajo. Sin investigar, y alguna puede ser una falla real: `access-denied-roles.spec.ts:137` y `:151`, `feedback.spec.ts:38`, `historial.spec.ts:17`, `navigation-settings.spec.ts:58` (tres) y `:173`, `notices.spec.ts:25`, `recorrido-roles.spec.ts:217` («admin» y «programa»), `ux-followup.spec.ts:111` y `v2-axe.spec.ts:31` (accesibilidad de «Bandeja»). `demo/editor-mobile.spec.ts` ya pasa. (división de archivos grandes, 24/12/2026; ampliado el 25/12/2026)
  - Unido el 26/12/2026: `availability.spec.ts` (cerca de `:232`) busca «respondió que no puede» en Bandeja › Leer, pero mientras el puesto siga sin cubrir va en Responder.
- [ ] La corrida completa de navegador deja responsables de prueba y corta otras con «Too many responsibles»: `live-day.spec.ts:190` y `no-editor-destino.spec.ts:53` pasan solas. (carteles y textos, 25/12/2026)
- [ ] Retirar los restos de la función de intercambios entre integrantes: `src/lib/member-swap-proposals.ts` se borró el 20/12/2026 (ddb7b61); `tests/e2e-auth/swaps.spec.ts`, el 24/12/2026; queda `swap_candidates` en la migración `20261022150100`. (#495, 16/12/2026)
- [ ] 17 e2e quedaron omitidos en la corrida de los siete archivos que tocan asignar por rol; no se analizó por qué. (Asignar por rol, 19/12/2026)
- [ ] No se midió aire a 360 px del enlace nuevo de la ficha ni de la pastilla «Falta quién lidere» del resumen (cambio de texto más largo). (Asignar por rol, 19/12/2026)
- [ ] Baja · `supabase/config.toml`: comentarios y direcciones `/crono` corregidos el 24/12/2026. Falta reiniciar la base local y correr los e2e de ingreso. (decisión del propietario, 23/12/2026)

## Fuera de alcance por ahora (tercera etapa: varias iglesias)

Decidido el 15/12/2026: lo que solo importa al sumar una segunda iglesia queda para una tercera etapa y no se hace ahora.

- [ ] Baja · `accessContext.membership` no filtra por organización (baja, aviso de la revisión): sin acotar a ACCESS_REQUEST_ORG_SLUG. (h:640) (Arreglos antes de seguir con el teléfono, 18/11/2026)
  - Unido el 26/12/2026: la lectura de avisos tampoco filtra por iglesia; quien esté en dos vería los suyos de ambas.
  - Repetido en otra sección: (ownMembership sin org; baja: hay una sola iglesia). Hecho: my-teams ya filtra `teams.active`; `set_primary_function` exige persona activa (migración 20261221090000, aplicada en producción). (h:788) (Verificación contra el código, 20/11/2026)
- [ ] Blindar las funciones RPC (hallazgo de `rls-reviewer`, E14): ningún test cross-org de SECURITY DEFINER. Decisión 30/11: se hace antes de sumar una segunda iglesia; con una sola no protege a nadie. (h:168) (primera carga 12/11/2026, §4)

## Notas vigentes

- **«Letras» (29/11/2026):** al crear «Letras» en Multimedia hay que ponerle `role_code = 'letras'` a mano (no hay pantalla para eso); migración `20261217110000_roles_code_letras.sql`, aplicada a producción.
- **Producción (29/11/2026):** `supabase migration list --remote` mostraba todas las migraciones locales aplicadas hasta `20261220090000`; al 21/12/2026 la última del repo es `20270218122000` (las seis de «Simplificar por rol» están aplicadas). Lo que sigue pendiente de esas migraciones es su revisión nativa de permisos y verlas en pantalla real. Falta además la revisión nativa independiente de la migración de dirección de la iglesia (`20261219090000_church_address.sql`).
- **Turnos (29/11/2026):** no se hace «turnos de equipo»: se extiende lo existente (calendario con nombres desde `team_offered_days` y, en Puestos, «· ofreció este día» en el selector de «Persona del equipo», #283). Respaldo de la rama vieja: `~/Documents/ChatGPT/Crono Unidos/.archivo/respaldos/team-shift-plan-2026-11-29.bundle`.
- **Escrituras al mostrar una pantalla (16/12/2026, decisión del propietario):** Inicio ya no escribe al renderizarse (#485). Dos lugares siguen escribiendo al mostrarse y **se dejan así a propósito**: no son tareas. `/pendiente` reclama la invitación (`claim_my_invitation`) porque el resultado decide la pantalla; moverlo haría ver un instante «Estamos revisando tu cuenta» en la primera entrada de quien llega por invitación, o exigiría tocar contraseña, Google y el enlace de confirmación. Disponibilidad crea la persona (`ensure_my_person`) solo si la cuenta todavía no tiene; como Inicio ya la crea al entrar, casi nunca ocurre y queda como red de seguridad. (PR #485, 16/12/2026)
- **Nuevos pendientes:** se agregan en el tema que corresponda, con su origen y fecha entre paréntesis; lo terminado se mueve a [PENDIENTES-HISTORIAL.md](PENDIENTES-HISTORIAL.md).
