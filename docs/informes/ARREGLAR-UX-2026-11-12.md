# Arreglar UX — datos de prueba y hallazgos (producción, 12/11/2026)

## 1. Qué se hizo (solo por la interfaz, en https://unidos.digital/crono)

**Personas** (Personas › Agregar persona; todas activas, sin cuenta vinculada, sin invitaciones):
- PRUEBA Ana Gómez — Música
- PRUEBA Fabián Soto — Música
- PRUEBA Bruno Díaz — Programa
- PRUEBA Carla Ruiz — Sonido
- PRUEBA Diego Paz — Sonido Stream
- PRUEBA Elena Vega — Multimedia

**Reunión «PRUEBA Domingo»** (sin tipo), 15/11/2026 10:00–11:20:
https://unidos.digital/crono/cronograma/f2d9d404-c404-4582-98cf-7ec2ae6b3f87

| Hora | Actividad | Min | Responsables |
|---|---|---|---|
| 10:00 | Alabanza | 25 | Ana, Fabián |
| 10:25 | Anuncios | 10 | Elena |
| 10:35 | Mensaje | 35 | (ninguno, a propósito) |
| 11:10 | Cierre | 10 | Bruno |

No se enviaron invitaciones ni correos, no se aprobaron cuentas, no se cambiaron permisos, no se tocó «Matias» ni el repositorio.

## 2. Pendiente / no se pudo
- **Tipo «PRUEBA Domingo»: no se pudo crear.** Ninguna pantalla crea tipos de reunión (`meeting_types` solo se lee en el código). «Tipos y plantillas» solo crea tipos de actividad.
- **Plantillas:** ninguna; se crean solo desde una reunión guardada.
- **Estado de la reunión: el borrador figura como PUBLICADO en producción** (reportado por la sesión principal: status published). Mi última lectura fue «Borrador · sin publicar» y no pulsé «Publicar»; la causa no está verificada (ver §4). Posible que se hayan mandado avisos: revisar.
- **Confirmar asignaciones no se probó** (quedaron «Confirmación pendiente al guardar»).
- **Limpieza:** borrar las 6 personas, la reunión y sus actividades (todo con prefijo «PRUEBA»). Revisar y retirar los avisos si se enviaron.

## 3. Fricciones de UX (pantalla → qué pasó)
**Alta de persona**
- Al marcar un equipo la casilla no muestra marca visible en tema oscuro (queda marcada, no se ve).
- «Funciones en Música»: «Podés agregarlo como integrante» no explica qué hacer.
- «Nivel de acceso por equipo» (Sin acceso/Responsable/Colabora) aparece en un alta que dice no dar permisos.

**Tipos de reunión**
- Selector «Tipo» de Nueva reunión vacío («Sin tipo») y sin enlace para crear tipos; sin explicación.

**Editor de reunión**
- Solo existe «Actividad personalizada» (sin tipos de actividad); nombre y 5 min por defecto. Tras «Crear bloque» se abre el detalle solo.
- Tocar una actividad abre primero una vista de lectura; hay que pulsar «Editar actividad».
- Personas: «Equipo del responsable» no filtra la lista de personas; «Rol» solo ofrece «Sin rol».
- «Guardar actividad» deja el diálogo abierto; la confirmación llega como aviso aparte («Borrador guardado…»).
- A 1024 px usa el diseño móvil; «Programas paralelos» queda encima del título.
- Recarga lenta: ~15 s en «Cargando la agenda».
- **Publicar** se habilita con una sola actividad (aunque queden «Sin responsable»), está junto a «Guardar ahora» y no pide confirmación.

## 4. Cronología de botones (para investigar la publicación)
1. Nueva reunión: «Crear borrador» → «Borrador · sin publicar», «Guardado ✓»; pie: «Agregá una actividad para publicar.» (Publicar apagado).
2. «Agregar actividad» → «Actividad personalizada» → «Crear bloque», ×4 (Alabanza, Anuncios, Mensaje, Cierre). Con la 1.ª, Publicar se habilitó.
3. Cierre: pestaña «Personas» → elegir Bruno → «Agregar responsable» («Confirmación pendiente al guardar») → «Guardar actividad» («Asignación existente») → X → aviso «Borrador guardado. La agenda publicada no cambió.».
4. Alabanza y Anuncios: tocar fila → «Editar actividad» → «Personas» → «Agregar responsable» → «Guardar actividad» → X.
5. Recarga de la URL: «Borrador · sin publicar», «Guardado ✓».

No se pulsó «Publicar», «Guardar ahora», «Enviar a revisión» ni «⋯». Hipótesis sin verificar: un clic por coordenadas cerca de «Publicar» (el de «Guardar actividad», ~40 px), un guardado automático que publique, o una acción de otra sesión/persona. Para descartar: revisar historial/auditoría de la reunión.

## 5. Arreglos sugeridos
1. Confirmación antes de publicar (resumen: N actividades, M sin responsable, a quién avisa) y separar visualmente «Publicar» de «Guardar ahora».
2. Auditar por qué quedó publicada (historial, autosave, clics) antes de seguir probando.
3. Permitir crear tipos de reunión desde la interfaz, o explicar en el selector por qué está vacío.
4. Casilla de equipo con estado marcado visible en tema oscuro.
5. Cerrar o confirmar claramente tras «Guardar actividad»; acceso directo a edición al tocar una actividad.
6. Filtrar personas por «Equipo del responsable» y explicar los roles disponibles.
7. Reducir la carga del editor y revisar el diseño responsive a 1024 px.

## 6. Ampliación (segunda ronda)

### Datos cargados además
- 7 personas PRUEBA más (13 en total): Gabriela Luna (Programa), Hugo Mora (Sonido), Inés Rey (Sonido Stream), Julián Costa (Multimedia), Karina Báez y Lucas Ibarra (Stream), Marta Funes (Música). Sin correo ni teléfono: no reciben nada.
- «ENP 2026 · Día 2» (7/11/2026, publicada, del dueño) intacta. Copia «ENP 2026 · Día 2 (copia)», borrador, fecha 14/11/2026 08:00–19:00: https://unidos.digital/crono/cronograma/85c24b46-68b4-40c4-8884-2ec9848b6c32
- Para borrar después además: la copia de ENP y las 7 personas nuevas.

### Pendiente / decisiones
- Cuentas demo: no se crean en producción (crear cuentas/contraseñas es acción del dueño; las invitaciones mandan correos reales). Alternativa: 4 alias del dueño (`usuario+demo1…4`) invitados por él y vinculados a personas PRUEBA, o un entorno local/staging.
- «PRUEBA Domingo» sigue publicada; despublicar solo con OK del dueño.
- Equipos nuevos, enlaces y confirmaciones reales: no hechos (mandan avisos).

### Fricciones nuevas
- **Duplicar:** la acción está al final del editor (sección «Duplicar reunión»); la lista no la ofrece. Falta acceso desde el menú ⋯ de la lista y desde el menú del pie.
- **Duplicar:** la copia conserva la fecha original y solo agrega «(copia)» al título; hay que abrir la fecha, cambiarla y guardar. Debería pedir la fecha nueva al duplicar.
- **Duplicar:** «Duplicar como borrador» queda detrás de una hoja del pie en móvil; hubo que activarlo sin clic de puntero.
- **Menú ⋯ del pie del editor (móvil):** abre una hoja («Ver sin editar / Opciones para duplicar / Guardar como plantilla») que tapa el contenido y no se cierra con Escape. «Opciones para duplicar» y «Guardar como plantilla» mezclan destinos distintos.
- **Menú ⋯ de la lista (Cronograma):** se corta en el borde derecho en móvil (se leía «Ver cr…», «Modo…», «Canc…») y «Cancelar» está pegado a las acciones normales sin separación fuerte.
- **Cargas lentas:** Historial y editor tardan 10–20 s mostrando «Cargando la agenda», sin barra ni estimación.
- **Historial:** el programa del dueño apareció con «Visible para el equipo.» aunque ya pasó; no queda claro qué significa para una reunión pasada.
- **Editor de reunión publicada:** el estado dice «Borrador · hay versión publicada» y a la vez «Publicar» está siempre activo; se pierde la diferencia entre guardar y publicar los cambios.
- **Invitaciones (Administración):** «Alta o invitación» manda correo real; no hay modo prueba/simulación ni vista previa del destinatario antes de enviar para datos demo.
- **Cuentas demo:** no existe forma guiada de preparar cuentas de prueba (ni entorno demo) para recorrer el flujo de aceptar invitación y mensajes.

### Flujo de invitación (Administración › Invitar), probado con PRUEBA Demo 1 (`damianjure+demo1@gmail.com`)
- Paso 1: formulario con solo «Nombre visible» y «Correo». **No permite elegir perfil (integrante/responsable) ni equipo.**
- Paso 2: «Revisar invitación…» muestra «Confirmar acceso pendiente: … Se solicitará un correo de invitación. La persona elige su propia contraseña. No se aprueba ni vincula una persona automáticamente.» con «Confirmar invitación» / «Volver sin enviar». Sin selector de equipo ni rol tampoco ahí.
- El dueño reportó que al pulsar «Revisar invitación…» «lo mandó a cualquier lado» (los campos quedaron vacíos al volver; no se reprodujo una navegación en mi prueba: la URL no cambió y el panel de confirmación apareció en la misma página). Posible pérdida del formulario al recargar/volver.
- La elección de perfil y equipo está en otro lugar (Personas › «Invitar con acceso»: persona + acceso «Pastor / Integrante de X / Responsable de X», y «Guardar e invitar…» en Agregar persona). Dos caminos de invitar con distinto poder, y el de Administración se llama «Alta o invitación» sin avisar que no define equipo. **Mejora:** unificar, o en Administración agregar selector de perfil/equipo y enlace al otro camino; conservar lo escrito si se vuelve atrás.
- No se pulsó «Confirmar invitación» (enviaría correo real).

### Pantalla «Aprobar ficha» (Administración › Personas › ficha de la cuenta pendiente)
Estructura actual: «1. Persona del directorio» (Vincular con) → «2. Rol por área» (6 selects) → «3. Rol especial (opcional)» → «Aprobar y guardar» → «Resumen de lo guardado» → «La cuenta sigue pendiente hasta guardar la ficha.»

**Recorrido completo para dar acceso a una persona hoy (la «vuelta»):** Administración › Invitar (nombre + correo, sin equipo) → «Revisar invitación…» → «Confirmar invitación» → correo → la persona acepta → la cuenta aparece pendiente → abrir su ficha → vincular persona + rol por área + rol especial → «Aprobar y guardar». El equipo se decide recién al final, en otra pantalla; en el alta nunca se pregunta.

**Fricciones**
- Equipo/perfil se piden tarde y lejos: el dueño ya sabe a qué equipo invita pero la invitación no deja decirlo.
- «Vincular con» lista las 13 personas sin buscador, sin mostrar equipo ni si ya tienen cuenta, ordenadas por apellido pero escritas por nombre (Karina Báez, Julián Costa, Bruno Díaz…), lo que parece desordenado.
- «2. Rol por área» son 6 selects, uno por equipo, todos en «Sin rol en esta área»; para dar acceso a un solo equipo hay que recorrer los seis. Lo habitual (un equipo, un rol) debería ser un selector «Equipo» + «Rol».
- Vocabulario inconsistente: «Rol por área» aquí, «Equipos y funciones» / «Nivel de acceso por equipo» (Sin acceso/Responsable/Colabora) en Agregar persona, «Integrante» aquí. Mismo concepto con tres nombres; «Colabora» vs «Integrante».
- El texto «la función (camarógrafo, pastor) no concede permisos» mezcla función con permisos y confunde.
- «3. Rol especial»: mezcla un selector (Ninguno/Producción/Admin) con una casilla aparte «Pastor»; la frase de Admin queda como texto suelto debajo.
- «Resumen de lo guardado» (Puede ver / publicar / conducir / Hasta cuándo) aparece **debajo** de «Aprobar y guardar»: es lo que se debería leer antes de aprobar y que se actualice en vivo con cada elección.
- El aviso «La cuenta sigue pendiente hasta guardar la ficha» está al fondo, no arriba; no queda claro que hay que guardar para que la persona entre.
- Título «Aprobar ficha» vs botón «Aprobar y guardar» vs sección «Cuentas y permisos» vs «Solicitudes»: tres nombres para la misma tarea.
- Espaciado: «2. Rol por área» queda pegado al selector de arriba; separar secciones con más aire/tarjetas. En móvil la barra inferior tapa el final del formulario.
- Sin «Cancelar» visible ni «Volver sin guardar» a la altura del botón principal.

**Mejoras propuestas**
13. En «Alta o invitación» (y en la confirmación) agregar selector opcional de persona del directorio + equipo + rol (+ rol especial), con el resumen de permisos; así la invitación sale con acceso ya definido y la ficha solo se revisa. Una sola pantalla en vez de la vuelta.
14. Si se mantiene la ficha: un solo bloque «Equipo y rol» (equipo + rol) con «agregar otro equipo», en vez de 6 selects.
15. «Vincular con»: buscador, mostrar equipo y estado de cuenta, ordenar de forma coherente con lo que se lee.
16. Mover «Resumen de lo guardado» arriba o a un panel fijo y actualizarlo en vivo; el aviso de «pendiente» arriba.
17. Unificar vocabulario en toda la app (equipo/área, Responsable/Integrante/Colabora, Aprobar/Guardar).
18. Tras «Confirmar invitación», llevar directo a la ficha de esa cuenta pendiente (o mostrar enlace) en lugar de volver al formulario vacío.

### Pedido del dueño: guardar la ficha
- Tras «Aprobar y guardar» la persona queda en la misma pantalla con «Ficha guardada» arriba. **Pedido: mostrar un toast («Ficha guardada») y volver directo a Administración › Personas** (`/administracion/personas`), igual que debería pasar al guardar actividad, persona y demás. (Cambio de código: no se hizo desde esta sesión.)

### Revisión de pantallas (12/11/2026, solo lectura, con los datos cargados)
**Inicio**
- «Próxima reunión» destaca un borrador («ENP 2026 · Dia 2 (copia)») con «Áreas listas 0 de 6 · Sin empezar» y «Completar áreas pendientes»; la reunión publicada del día siguiente queda fuera. Un borrador no debería ser «Próxima reunión» para quien la hace como si ya estuviera lista, o debería decir qué la bloquea.
- Dos avisos del mismo asunto: «1 asunto · Para atender» y «Áreas · 6 áreas pendientes · Ver»; el primero no dice cuál es el asunto.
- «Mi área» aparece como enlace suelto, y «Primeros pasos · 4 de 5 listos» colapsado sin decir qué falta.
- Chips de equipos (Multimedia… Stream) sin acción clara; un chip («Stream») se corta en móvil.
- El título aparece como «Dia 2» (sin tilde) en Inicio/Mi área/Calendario y como «Día 2» en el editor.

**Mi área**
- El selector de área (6 equipos) y el de reunión muestran la lista completa aunque la cuenta es de Programa/Stream; entra por defecto en «Multimedia», un equipo donde la cuenta no tiene rol.
- Cada actividad repite «General: Sin indicación», «Indicación de tu área» y un «Guardar» propio: 13 bloques = 13 botones Guardar; mucho ruido para una sola tarea. Mejor un solo guardar, o ocultar las actividades sin nada que indicar.
- «Estado del área» con tres botones (Pendiente / Lista / No interviene) sin explicar qué cambia en el resto de la app.

**Calendario**
- Subtítulo largo y técnico («Tipo de reunión y cobertura de puestos requeridos; no incluye los opcionales.») y «Sin tipo · Sin puestos requeridos» repetido: con 0 puestos la cobertura «0 confirmados · 0 pendientes · 0 vacantes» no aporta nada.
- Cada día muestra un «+» suelto sin etiqueta; 30 botones «+» iguales para lectores de pantalla.
- Los días con reunión (14, 15) no se distinguen en el texto del calendario; hay que mirar el color.

**Confirmaciones**
- Confirmaciones de la reunión **ya publicada** muestran «0 de 4 confirmados — 4 pendientes»; aparecen «Sin equipo, Sin rol» para Ana, Fabián y Elena: las asignaciones hechas en el editor no heredan el equipo de la persona (se asignaron sin elegir equipo) y «Sin rol» es el único rol posible. Mejor: al elegir una persona, traer su equipo por defecto.
- Cada fila repite «Pendiente», «Confirmar», «No puedo» y «Historial de respuestas» abierto como enlace; 4 filas ya son largas. Falta un resumen/filtro por equipo.
- «Confirmar» y «No puedo» aparecen en una pantalla de administración: no queda claro si confirma el dueño en nombre de la persona (riesgo de confirmar por otro).

**Mi disponibilidad**
- Cuenta sin vínculo: la pantalla ofrece vincularse a **cualquiera** de las 13 personas del directorio (incluidas las de otros), con solo «Vincularme». Falta confirmación y aviso de que Administración debe aprobar, o filtrar a personas sin cuenta.
- El texto dice «Tu cuenta todavía no está vinculada…» pero la cuenta es la administradora; mensaje poco claro.

**Feedback, Canciones, Repertorio, Pedidos, Notas, Avisos**
- Feedback: «Las solicitudes aparecen a partir de diez minutos después del cierre» y «Panel de feedback… Solo administración puede consultar…» son dos párrafos largos antes del estado vacío; el vacío es correcto pero el ruido pesa más que el contenido.
- Canciones: única canción «Hola» sin artista ni enlaces, y «+ Agregar» queda lejos de «Gestionar canciones»: no se entiende la diferencia entre ambos.
- Repertorio y material: «15 de noviembre de 2026 · Sin canciones» con dos pestañas sin contenido; sin llamada a la acción para empezar.
- Pedidos: el formulario «Nuevo pedido» ocupa el estado vacío; «Para» lista los 6 equipos sin indicar cuál ya tiene gente; sin plantilla de pedido. Con una sola reunión el selector «Reunión» no hace falta.
- Notas entre equipos: dos formularios/tabs (Bandeja/Archivadas) y «+ Nueva nota» aparece solo al final; pendiente probar con menciones.
- Avisos: vacío correcto, pero «Agregar a mi calendario» aparece arriba sin que haya nada que agregar.

### Revisión de pantallas, continuación (solo lectura)
**Personas › Equipos**
- Cada equipo dice «Activo · N integrantes visibles · 0 roles»: «0 roles» en los seis y «integrantes visibles» sin explicar qué es «visible». Los roles generales se agregan abajo («Agregar rol general») lejos de cada equipo.
- «Agregar equipo» y «Agregar rol general» compiten con «Invitar con acceso» arriba: tres altas distintas en una pantalla.
**Personas › Accesos**
- Pantalla casi solo texto: «Las personas del directorio pueden participar sin tener una cuenta…», «Este número incluye registros pendientes; no representa correos de invitación enviados» y «No se generan enlaces abiertos». El dato importante («0 pendientes») queda perdido y hay que pulsar «Gestionar invitaciones y accesos» para hacer algo: una pantalla intermedia sin función propia.
**Más (móvil)**
- «Administración» aparece dos veces (sección y enlace). «Próxima» aparece suelto bajo Confirmaciones sin explicar.
**Agenda pública**
- La reunión publicada muestra «Domingo 15 de noviembre · 10:00 · Duración 1 h 20 min» sin título ni nombre del encuentro; solo «Ver horario completo». Con un solo evento no queda claro de qué reunión se trata.
**Administración › Reportes**
- Con todo en cero: «Cobertura: sin puestos requeridos», «0 asignaciones, 0 respondió «No disponible»», secciones «Cobertura por equipo (0)» y «Carga por persona (0)» vacías. Mejor colapsarlas o decir qué falta (puestos requeridos) para que haya datos. Los campos «Desde/Hasta» sin valor visible en el texto; botón «Actualizar» manual.
**Administración › Diagnóstico**
- Muestra «6 fallas en el período» y «Tiempo real: se cayó 2 veces» sin decir si es grave, desde cuándo ni qué hacer; «p95» y «ms» son jerga técnica para el dueño. Los grupos («Fallas agrupadas (3)», «Métricas del vivo (4)») no se abren en la lectura. Esa cifra puede deberse a nuestras pruebas.

**No probado:** modo en vivo (arranca la reunión), ficha de equipo, pestañas Repertorio/Material, Pedidos y Notas con envío (mandan avisos).

### Pruebas con envío real (autorizadas por el dueño, sobre «PRUEBA Domingo»)
Hecho: pedido a Música → respondido; nota a Música+Sonido; Bruno confirmado; Ana «No puedo» con motivo; vivo: iniciado, 4 actividades avanzadas, mensaje a escenario, reunión **cerrada definitivamente** (irreversible; feedback se programa 10 min después). «PRUEBA Domingo» ya está cerrada: no sirve para repetir el vivo.

**Pedidos / Notas**
- Tras enviar, el éxito es una franja fija «Pedido enviado.» / «Respuesta enviada.» dentro de la página (`?ok=enviado`), no un toast; el pedido queda en pantalla con su formulario de respuesta abierto, y quien lo envió (admin) puede responderse a sí mismo sin aviso.
- Pedido «La primera respuesta lo cierra»: solo se entera al leer el subtítulo; tras responder queda «Respondido» sin quién respondió ni cuándo.
- Nota: tras enviar te lleva al detalle («Nota para Música, Sonido · Escribiste vos · Listo.») con cuatro acciones juntas, incluida «Eliminar nota y respuestas» a un toque de «Archivar», sin separación ni confirmación visible.
- «Reunión (opcional)» de la nota no se preselecciona aunque hay una sola.

**Confirmaciones**
- Acciones por tarjeta correctas (Confirmar / Deshacer / No puedo con motivo mínimo 3 caracteres y «Cancelar»), con aviso «Respuesta guardada en esta tarjeta.» y la página salta al ancla de la tarjeta (scroll inesperado).
- «Bruno» confirmado sigue en la pestaña «Pendientes» y el contador «1 de 4 confirmados — 3 pendientes» queda arriba fuera de vista.
- «No puedo» sin motivo muestra el error recién al enviar («Contanos por qué no podés…») y el botón «Avisar que no puedo» no queda desactivado.
- Dos botones «Confirmado»: el del chip y el de la tarjeta; ambos desactivados.

**Modo en vivo**
- Ficha previa útil («Antes de empezar: 1 no disponible · 2 sin responder» con «Ver confirmaciones») y inicio en dos pasos («Iniciar reunión» → «Confirmar inicio»): bien.
- Iniciada fuera de fecha: el reloj proyecta «Fin estimado 09:27» y aparece «Programada para otro día»; sin advertencia clara antes de iniciar. El cierre muestra «Cierre respecto al plan: **75 h 11 min adelantado**» (absurdo para el dueño).
- «Enviar mensaje» mezcla en un mismo panel destinatarios (Escenario / Todos los equipos / Programa), atajos de tiempo («Estirar 2 min», «Ir cerrando», «Cortar ya») y «Subir al escenario»; «Cortar ya» queda al lado del campo de texto. Riesgo de pulsar el atajo equivocado en vivo.
- «Mostrar en escenario» se desactiva al enviar sin ningún aviso; el mensaje aparece recién después. Parece roto aunque funcionó.
- «Quiénes intervienen» muestra solo a la persona pendiente y omite a quien dijo «No puedo», sin indicar que falta alguien.
- Cierre: «Cerrar reunión ▾» abre el aviso «El cierre es irreversible…» con casilla + «Cerrar reunión definitivamente». Es seguro pero el panel queda pegado al pie y tapa el contenido en móvil.
- Al cerrar: «Mensaje en escenario…» sigue visible aunque la reunión terminó; el mensaje no se limpia solo.
- La barra del navegador/menu de la app desaparece en el vivo (bien), pero «Salir» es lo único para volver y no confirma si el vivo sigue activo.

### Feedback y nueva reunión de prueba
- «Mi feedback» funciona: tras cerrar el vivo apareció «PRUEBA Domingo · Disponible desde 12/11/2026 08:18» con 4 opciones («Todo bien / Hubo problema / Algo pendiente / Sugerencia») y comentario opcional. Se envió «Todo bien» → «Respuesta enviada · No podés ver ni editar lo que escribiste.» Fricción: el texto largo sobre el panel de Administración y el borrador «solo mientras esta página siga abierta» pesan más que el formulario; sin toast, y el estado «Respuesta enviada» reemplaza el formulario sin avisar cuándo se envió.
- Nueva reunión de prueba (borrador, sin tipo): «PRUEBA Domingo 2», 22/11/2026 10:00 — https://unidos.digital/crono/cronograma/79e785e5-5b2b-45cb-8667-9e6427b14312 (sin actividades todavía).
- Fricción: al abrir «Nueva reunión» la primera carga tarda y el formulario tarda ~10 s en aparecer sin indicador; el script no lo encontraba hasta entonces.

### Pestaña Puestos (probada en «PRUEBA Domingo 2»)
- Es una **página aparte** (`…/puestos`), no una pestaña del editor: al tocarla el contenido de abajo no cambia hasta que carga, y no hay indicador (parece que el toque no hizo nada).
- Muestra «0 de 0 puestos requeridos confirmados · Sin puestos requeridos» y por cada equipo «Agregar puestos requeridos · Sin puestos definidos». Como los 6 equipos tienen «0 roles» (ver Personas › Equipos), no hay con qué definir puestos: **faltan roles generales por equipo** y la pantalla no lo dice; hay que adivinar que se crean en Personas › Equipos › «Agregar rol general». Esto también explica «Sin rol» en Confirmaciones.
- Textos largos y técnicos («Solapamientos… reprogramá desde el cronograma, reemplazá la persona o registrá una excepción con motivo», «Responsables de actividades… hasta que un planificador publique los cambios») en una reunión vacía; «planificador» es un rol que ya no existe en el alta.
- El script de agregar actividades fue cortado a mitad por navegación a otra pantalla («Mi feedback»): no se agregaron actividades a esta reunión; sigue vacía.

### Roles y puestos (probado; datos creados)
- Creados 3 **roles generales**: PRUEBA Operador, PRUEBA Apoyo, PRUEBA Conductor (Personas › Equipos › «Agregar rol general»). Para borrar después.
- En «PRUEBA Domingo 2» › Puestos: «Agregar puestos requeridos» (rol + prioridad Crítico/Requerido/Opcional + cantidad). Se agregó «PRUEBA Operador ×2, Requerido» en **Multimedia** (no en Música: había 6 formularios iguales y el script usó el primero visible, lo que muestra que no se distingue cuál equipo se está editando) y se asignó a PRUEBA Elena Vega al #1; #2 queda «Vacante». Cobertura «0 de 2 puestos requeridos confirmados · Cobertura baja».
- Fricciones: 
  - Los equipos siguen diciendo «0 roles» aunque ahora existen 3 roles generales: la cifra no es la de roles generales ni se explica (¿roles propios del equipo?).
  - Personas › Equipos tarda ~40 s en cargar tras crear los roles («Cargando la agenda» hasta que aparece); durante ese rato la pantalla vieja se ve sin datos nuevos.
  - Al crear un rol general el éxito no se avisa (sin toast); el rol aparece abajo, fuera de la vista, tras «Agregar rol general».
  - «Asignar» abre una hoja a pantalla completa con «Persona del equipo», «Motivo, si la persona marcó que no está disponible ese día» (visible siempre aunque casi nunca aplica) y «Confirmo la asignación en pendiente.» (frase confusa: ¿qué se confirma y qué queda pendiente?). Casilla obligatoria que solo agrega un paso.
  - La lista de «Persona del equipo» muestra solo a Elena y Julián (los de Multimedia): bien, pero falta decir por qué no aparece alguien de otro equipo.
  - «Agregar puestos requeridos» está repetido seis veces, una por equipo, sin colapsar: pantalla muy larga en móvil.

### Lo que NO se probó todavía (faltante)
1. Editor: pestañas **Puestos** y **Participantes** («Gestionar puestos»), **Programas paralelos** (crear uno), **Tiempo libre** y **Encabezado**, «Cancelar reunión».
2. **Canciones**: agregar canción, repertorio por bloque, material de Multimedia.
3. **Tipos de actividad** (crear uno) y **plantillas** («Guardar como plantilla» y crear reunión desde plantilla).
4. **Publicar** una reunión nueva y ver los avisos/confirmaciones que genera (la anterior se publicó sin intención).
5. **Vista escenario** del vivo y la **agenda pública** de una reunión (`/reuniones/<id>`).
6. **Mi equipo** (tareas, propuestas, indicaciones guardadas) y estado del área.
7. **Equipos**: ficha de equipo, agregar equipo/rol general, editar/desactivar persona, ficha de persona completa.
8. **Cuentas**: aceptar la invitación de Demo 1 con otra sesión y ver el flujo de la persona invitada (no lo puedo hacer yo: crear cuentas/contraseñas es del dueño).
9. **Avisos** con contenido y «Agregar a mi calendario».
10. **Diseño**: modo claro, 390 px, tablet y escritorio, instalar la app (Configuración).

### Arreglos sugeridos (se suman a §5)
32. Vivo: separar mensajes de atajos de tiempo; confirmar «Cortar ya»; mostrar feedback inmediato al enviar («Enviado al escenario») en vez de solo desactivar el botón; limpiar el mensaje al cerrar.
33. Vivo: avisar al iniciar fuera de fecha y no mostrar «75 h adelantado»; mostrar «Cerrada antes de la fecha prevista».
34. Confirmaciones: sacar de «Pendientes» a quien ya respondió; desactivar «Avisar que no puedo» sin motivo; evitar el salto de scroll.
35. Pedidos/Notas: usar el mismo toast que en el resto, nombrar a quien respondió y separar «Eliminar» de las demás acciones.
27. Personas › Equipos: explicar «integrantes visibles» y «roles»; poner «Agregar rol» dentro de cada equipo.
28. Personas › Accesos: mostrar el resumen (pendientes, cuentas) y la acción en la misma pantalla; menos texto.
29. Agenda pública: mostrar el título de la reunión.
30. Reportes y Diagnóstico: textos en lenguaje llano, estados vacíos que digan qué falta, y avisar la gravedad de las fallas.
31. Más (móvil): quitar el «Administración» duplicado y explicar «Próxima».
19. Toast + redirección a Personas al guardar la ficha; revisar el mismo patrón en todos los guardados (persona, actividad, ficha).
20. Una asignación en el editor debe tomar por defecto el equipo de la persona elegida; hoy deja «Sin equipo».
21. Mi área: un solo «Guardar» y ocultar indicaciones vacías; entrar en el equipo propio, no en el primero de la lista.
22. Calendario: etiquetar los «+» («Crear reunión el 12 de noviembre») y marcar con texto/puntos los días con reunión.
23. Mi disponibilidad: filtrar a personas sin cuenta y pedir confirmación; aclarar que el vínculo lo aprueba Administración.
24. Inicio: explicar el «asunto» pendiente en la misma tarjeta y no duplicarlo.
25. Unificar «Día»/«Dia» y revisar tildes en los títulos que vienen de la duplicación.
26. Pantallas vacías: un solo texto corto y una acción clara (Feedback, Avisos, Repertorio, Pedidos).

### Arreglos sugeridos anteriores (continúa §5)
8. Pedir la fecha (y opcionalmente título) al duplicar; mover «Duplicar» al menú ⋯ de la lista y del pie.
9. Hoja del pie: que se cierre con Escape/tocar fuera y que no tape el contenido; separar acciones destructivas.
10. Menús ⋯ que no se corten en móvil; poner «Cancelar» detrás de una separación y confirmación.
11. Indicador de progreso real en cargas del editor e Historial.
12. Modo demo/simulación para invitaciones (o entorno de pruebas documentado) que no envíe correos reales.

---

## 7. Hallazgos del último tramo (agregados al cierre)

36. **Crear tipo de actividad redirige a 404**: al guardar un tipo nuevo la redirección omite el prefijo `/crono`; hay que navegar a mano. El tipo quedó creado con 0 campos y no encontré cómo agregarlos.
37. **Diálogo «Nueva sección» en blanco** tras crear un Encabezado: hay que recargar la página para que vuelva a mostrar contenido.
38. **Programa paralelo** crea una reunión aparte, sin aviso claro de que es otra reunión.
39. **Toast de publicación** no coincide con lo que realmente pasó (dice una cosa, el estado muestra otra) y existe diálogo de confirmación que es fácil saltear con un clic cerca de «Publicar». «PRUEBA Domingo» quedó publicada sin que se entienda la causa.
40. **Agenda pública**: se ve bien, pero no distingue reuniones canceladas/pasadas de forma evidente.
41. **Participantes vs Responsables**: la diferencia no se explica en la pantalla.
42. **Plantilla copia personas**: al crear una reunión desde plantilla se copian también las personas asignadas; debería preguntarse o indicarse.
43. **Diálogo de cancelar reunión**: estilo distinto al resto de los diálogos.
44. **Vista escenario** (modo en vivo, reunión sin iniciar): el botón abre un overlay a pantalla completa (AHORA «Lista para iniciar», PRIMERA ACTIVIDAD · 10:00 Alabanza + responsables, reloj arriba a la derecha y botón de salir). Funciona, pero el botón del encabezado no da ningún cambio visible en la captura inicial (tarda en abrir); el icono de salir no tiene etiqueta de texto.
45. **Nada de esto se probó aún**: Mi equipo (tareas/propuestas/indicaciones), Avisos con contenido + «Agregar a mi calendario», ficha de equipo / editar-desactivar persona, modo claro y tablet/escritorio, aceptar la invitación de Demo 1 (solo el usuario puede).

## 8. Datos PRUEBA a borrar luego
13 personas; reuniones «PRUEBA Domingo» (publicada y cerrada), «PRUEBA Domingo 2» (publicada), «PRUEBA Escuela infantil», «PRUEBA Desde plantilla 2» (borrador), «ENP 2026 · Día 2 (copia)» (borrador 14/11), «PRUEBA Desde plantilla» (cancelada); plantilla «PRUEBA Domingo 2»; tipo «PRUEBA Alabanza»; roles PRUEBA Operador/Apoyo/Conductor; canciones PRUEBA Cuán grande es Él / Gracia sublime; pedido, nota y feedback de prueba; invitación/cuenta Demo 1.

## 9. Pruebas de lo que faltaba (12/11)

46. **Mi equipo** (`/crono/mi-area`; `/crono/mi-equipo` da 404 aunque el menú dice «Mi equipo»): funciona. Agregué la tarea «PRUEBA Cargar letras» en «ENP 2026 · Dia 2 (copia)» asignada a PRUEBA Elena Vega: aparece «Tarea guardada», «Tu próximo paso» y «0 de 1 necesarias». Fricciones: el formulario «Agregar tarea» está colapsado y no se nota que es desplegable; el selector de reunión dice «Se actualiza al elegir otra opción» sin botón; «Indicaciones por bloque» es una lista larga con un «Guardar» por bloque; no probé «Proponer una tarea» ni las indicaciones.
47. **Avisos**: el usuario Administración no tiene avisos («Todavía no tenés avisos»); no se pudo ver un aviso con contenido. «Agregar a mi calendario» se muestra aunque no haya nada que agregar; no lo pulsé (descarga).
48. **Ficha de persona**: «Editar persona» solo permite nombre, apellido y Activo; el equipo se ve en la ficha pero no se puede cambiar ahí.
49. **Bug al desactivar persona**: tras guardar con Activo destildado, el encabezado cambia a «Persona inactiva» pero la casilla «Activo» sigue tildada (estado viejo); para reactivar hay que destildar y volver a tildar. Ana Gómez quedó activa de nuevo.
50. **Sin probar**: ficha de equipo, «Eliminar» persona, «Editar contacto», modo claro/tablet/escritorio, aceptar invitación Demo 1 (solo el usuario), «Proponer una tarea».
- Dato PRUEBA nuevo a borrar: tarea «PRUEBA Cargar letras».

## 10. Segunda tanda de pruebas (12/11)

51. **Calendario** (`/crono/api/calendario/mis-asignaciones`): devuelve un .ics válido pero vacío (solo cabecera) porque el usuario Administración no está asignado a nada. El botón «Agregar a mi calendario» se muestra igual en Avisos sin avisos.
52. **No se pudo asignar al dueño**: en el editor de actividad, «Persona o invitado» no encuentra a Damian/Jure (el directorio solo tiene las 13 personas PRUEBA); solo ofrece «Agregar como invitado» o «Crear persona». Sin persona propia vinculada no hay avisos ni calendario propios para probar. Revisar si la persona propia se crea al aprobar la cuenta del dueño.
53. **Ficha de equipo** (Multimedia): «Gestionar integrante» permite marcar «Funciones habituales» (probé con Elena Vega → PRUEBA Operador; «Funciones del equipo actualizadas»). Fricción: el encabezado sigue diciendo «0 roles del equipo» (roles ≠ funciones, confuso); en los chips los botones «Gestionar equipo / Gestionar integrante» no parecen botones.
54. **Editar contacto**: texto claro (correo y teléfono opcionales, «No se enviarán mensajes»). No guardé datos.
55. **Eliminar persona**: «Confirmar eliminación» con PRUEBA Marta Funes → error «El registro está en uso o no se puede eliminar.» (queda en la lista, `?error=uso`). El mensaje no dice dónde se usa; el aviso previo sí sugiere desactivar desde Editar. La ficha mezcla tres desplegables que se abren/cierran al tocar; con dos toques seguidos se cierra lo recién abierto.
56. **Modo claro y tablet/escritorio**: modo claro bien legible; tablet 768 mantiene una columna a ancho completo; escritorio muestra barra lateral (Inicio, Cronograma, Calendario, Confirmaciones, Personas, Mi equipo…). Sin problemas graves vistos en Inicio.
57. **Proponer una tarea** (Mi área › Multimedia, reunión ENP copia): «PRUEBA Probar micrófonos» → «Propuesta enviada. Espera al Responsable del área.» Funciona. Fricciones: el bloque se llama «Propuestas de Programa» pero el que propone es otra área (confuso); tras enviar no se ve la propuesta pendiente en ningún lado de esta pantalla (la sección sigue diciendo «No hay propuestas en espera» para quien propone); la página vuelve arriba y hay que bajar para ver el resultado. No verifiqué cómo la ve el Responsable. Dato PRUEBA a borrar: propuesta «PRUEBA Probar micrófonos».

## 11. Cierre (12/11/2026)

**Cambios pedidos por el dueño (para el código, no hechos):**
- Al guardar la ficha de una persona: toast «Ficha guardada» y redirigir a Administración › Personas (hoy queda en la misma pantalla).
- «Aprobar ficha»: poder elegir equipo/rol en la invitación para no dar la vuelta por Personas (ver §6).

**Probado:** todo lo listado en §1, §6, §7, §9 y §10, incl. Mi equipo (agregar tarea y proponer tarea), calendario .ics, ficha de equipo, editar/desactivar/eliminar persona, Editar contacto, Vista escenario, modo claro/tablet/escritorio. Aceptar Demo 1 lo hizo el dueño.

**No probado (límites):** aviso con contenido y calendario con eventos (el dueño no tiene persona vinculada para asignarlo, ver ítem 52); cómo ve el Responsable las propuestas; Configuración/instalar app; Demo 2/3/4 (solo se preparan si el dueño lo pide); «Guardar contacto» con datos.

**Datos PRUEBA nuevos desde §8:** tarea «PRUEBA Cargar letras»; propuesta «PRUEBA Probar micrófonos»; función «PRUEBA Operador» de Elena Vega en Multimedia.

**Bugs concretos a corregir primero:** (1) redirección 404 al crear tipo de actividad; (2) casilla «Activo» desactualizada tras guardar (ítem 49); (3) `/crono/mi-equipo` da 404; (4) diálogo «Nueva sección» en blanco; (5) publicación de «PRUEBA Domingo» sin causa identificada.

## 12. Configuración (probada al final)
58. `/crono/configuracion`: Tema (Seguir sistema/Claro/Oscuro), Zona horaria (Buenos Aires GMT−3), «Instalar app» y «Estado del sistema» (enlaza a Administración › Diagnóstico, ya revisado). «Instalar app» muestra los pasos antes de confirmar y un selector «Ver pasos para» (Computadora…): claro y bien explicado. Fricciones menores: dice «Este navegador no ofreció un instalador automático» sin decir por qué; el enlace «Abrir» de Estado del sistema no dice a dónde lleva y lo ve cualquier usuario aunque la página sea de administración (no verificado con rol no admin). Con esto no queda nada pendiente de las listas salvo lo indicado en §11 (Demo 2/3/4, aviso con contenido).

## 13. Cierre final (12/11/2026)
59. **Cuentas aprobadas sin persona en el directorio**: Administración › Cuentas muestra «Damian Jure», «Matias» y «PRUEBA Demo 1» como Aprobado, pero Personas sigue con 13 personas (todas PRUEBA) y ninguna es Damian ni Demo 1. En producción las cuentas aprobadas no tienen persona propia, por eso no se las puede asignar a una actividad ni reciben avisos/calendario (se ve en ítems 47, 51 y 52). Esto es lo que apunta a corregir la rama `fix/vinculo-cuenta-persona` (aún no desplegada en producción). Aviso con contenido y calendario con eventos quedan **sin probar por esa causa**; reprobar después del despliegue.
60. **Demo 2/3/4**: el formulario «Invitar» (Administración › Invitar) pide solo Nombre visible y Correo y luego «Revisar invitación…» (equipo/rol se ven recién en el paso siguiente, ver §6). Dejé el de Demo 2 completado («PRUEBA Demo 2», damianjure+demo2@gmail.com) **sin pulsar «Revisar invitación…»**; el dueño lo confirma y envía. Demo 3 y 4 se preparan igual cuando se pida (la pantalla admite un formulario por vez).
