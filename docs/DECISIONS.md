# Decisiones aprobadas — Crono Unidos

## Pedir una reunión por voz: Claude primero, Telegram después — 02/01/2027

Decisión del propietario, sobre bocetos. No está construido. Cambia la del 29/11/2026 («no se carga por texto ni Telegram»).

- **Hasta el borrador.** El asistente consulta y crea borradores. No publica, no confirma por nadie y no envía avisos: eso se hace en Crono US.
- **Los permisos de cada persona, ninguno más.** Crean el borrador Admin, el Coordinador de reunión y el Integrante de Coordinación. Los dos primeros lo publican en la app; el Integrante lo envía a revisión. Un Responsable pide solo reuniones de su equipo. Lo que alguien no ve en la app, como un predicador oculto, tampoco lo ve por acá.
- **Primero Claude, después Telegram.** La parte que convierte el pedido en borrador se construye una sola vez y sirve para los dos.
- **Cómo conversa:** repite lo que entendió, muestra el resumen y crea solo cuando la persona toca «Crear borrador». Con «Cambiar algo» se corrige antes. Si falta un dato, lo pregunta y no lo inventa; si dos personas se llaman igual, muestra las opciones con su equipo.
- **En Telegram** también se puede reenviar un mensaje con el programa escrito. La cuenta se vincula una sola vez y se desconecta desde «Mi cuenta», igual que la de Claude.
- **Se apoya en lo que ya existe:** `create_meeting_whole` y `copy_meeting_once`, con un identificador por pedido para no crear dos veces, y el aviso de que ya hay una reunión ese día.

Propuesto, sin confirmar: empezar después de los testers y probar primero solo con la cuenta del propietario.

Costos vistos el 02/01/2027: en Claude cada persona usa su cuenta; el plan gratuito admite un solo conector propio. El bot de Telegram es gratis, pero la IA y la transcripción las paga la iglesia: entre menos de 1 y unos 10 centavos de dólar por reunión, estimado y sin medir. WhatsApp queda afuera por ahora: Meta cobra las respuestas después de las primeras 1.000 por mes.

## Seguir el vivo sin volver a pedir la página — 01/01/2027

- La pantalla que sigue el vivo lee `get_live_state` directo desde el navegador, con los permisos de quien mira, igual que la consola.
- Vuelve a pedir la página solo si cambian el estado, el programa publicado, las personas asignadas, el turno propio o el permiso para operar, si el vivo no se puede leer, y cada 5 minutos.
- La foto de perfil propia se reutiliza 50 minutos, siempre para la misma cuenta.

## Íconos con el peso de su texto y barra de abajo en tinta — 31/12/2026

El propietario mandó un consejo de diseño sobre el peso de los íconos y preguntó si el de la página actual resalta en la barra de abajo. Eligió sobre bocetos hechos con la app.

- **Íconos:** junto a negrita, trazo grueso; junto a texto normal, fino. La flecha al final de una fila queda siempre fina. La regla ya existía, pero solo la cumplían los botones y pocos lugares más.
- **Barra de abajo:** la página actual va con fondo de tinta (opción B). Reemplaza el fondo gris suave. Descartada: A, solo engrosar el ícono.
- **Sin cambios:** el brillo de los íconos.

## Tiempos de las animaciones — 31/12/2026

El propietario vio en un muestrario cómo se movía cada cosa y eligió 28 tiempos. La tabla está en `DESIGN.md › Movimiento`.

- **Cambio de criterio:** todas las hojas, los modales y los menús entran y salen con movimiento; antes solo subía la hoja de una canción y todo se cerraba de golpe. Reemplaza el tope de 360 ms del 15/12/2026.
- **En vivo queda como estaba.**
- **Cómo se cierra:** se dibuja una copia muda que sale, en vez de demorar el cierre real. Así «Atrás», el foco y el guardado funcionan igual que antes. Descartado: esperar a que termine la animación para cerrar.
- **Avisos cortos:** la herramienta (Sonner) los retira a los 200 ms, así que de los 230 elegidos se ven 200; la diferencia no se nota.

## Repaso de todos los mensajes — 31/12/2026

El propietario mandó una captura de «Te piden tu opinión» en Gmail, en modo oscuro, y pidió revisar todos los correos y los mensajes de WhatsApp. Sobre la devolución respondió «sí».

- **Logo y botón en modo oscuro:** el logo lleva el nombre en la misma imagen, para que Gmail no lo invierta, y el botón principal, un borde gris.
- **Feedback:** «Contanos cómo salió la reunión. Toma un par de minutos.», el botón y, debajo, quién lo lee. Ya no habla de mencionar «con @»: en el formulario se tilda a quién avisar.
- **Un solo botón, «Responder»,** en «¿Podés?», la propuesta de Responsable y la tarea ofrecida.
- **Invitación:** los 30 días son de la invitación; el enlace vence antes. Si venció, se pide otro en `/recuperar`, no en `/registro`: ahí Supabase descarta la contraseña que elige alguien ya invitado.
- **Palabras:** «Ya no estás en este puesto» en el asunto; «Marcá los días que podés servir» en la cuenta aprobada; la invitación a un Admin ya no dice «Todo lo anterior».
- **WhatsApp:** «Pedir vínculo» dice que la cuenta «no está unida a mi nombre en la lista de personas». Los demás quedan como están.

## Tema oscuro con más diferencia entre capas — 31/12/2026

El propietario mandó una foto de Inicio en su celular: «se ve todo medio plano». Entre tres variantes sobre la app corriendo eligió la C.

- **Qué cambia:** el fondo es más oscuro (`#121215`), las tarjetas un poco más claras (`#2e2e35`) y la tarjeta destacada más clara todavía (`#4a4a56`). La tarjeta contra el fondo pasa de 1,18:1 a 1,39:1, y la destacada contra las demás, de 1,29:1 a 1,54:1.
- **Reemplaza** «el fondo oscuro es lavado» (Tinta, 28/12/2026). El aviso corto sigue lavado y el tema claro no cambia de paleta.
- **En vivo y Escenario** usan los mismos tonos y conservan la regla del 29/12/2026: lo que no es «Ahora» casi no da luz.
- **Descartadas:** A, solo el fondo más oscuro; B, solo las tarjetas más claras.

## El resto de las pantallas en computadora — 31/12/2026

El propietario aceptó los bocetos («Sí, construilas así») y pidió revisar los datos dibujados que la app no tenía. Sobre esa lista respondió «Sí, construí todo».

- **Personas:** equipos, lista y ficha a la vista a la vez. «Última vez» y «2 veces este mes» solo para quien ya ve esas asignaciones; WhatsApp y Correo solo para quien ya ve el teléfono y el correo. No se cuenta por año.
- **Bandeja:** se elige a la izquierda y se responde a la derecha. En «no puede» están ahí mismo el motivo y quién puede reemplazar.
- **Equipo:** programa, puestos, preparación, indicaciones y quién puede, juntos. Las tareas dicen solo el día.
- **Mi servicio:** próximas fechas, con quién toca servir y el calendario, sin pestañas.
- **La reunión por dentro:** el estado de cada persona y el tono, solo para quien ya los ve; los demás ven nombres y canciones.
- **Materiales y Contenidos:** el boceto dibujaba una biblioteca de archivos en Materiales, que en realidad es el Setlist y lo de Multimedia de cada reunión. La biblioteca con «Dónde se usa» va en Contenidos, sin equipo, autor ni fecha de subida.
- **Mi cuenta, Historial y Administración:** solo se limita el ancho.
- **Reuniones:** cada puesto dice quién lo tiene, y «Qué falta» suma las tareas vencidas.
- **Canciones:** la lista dice cuándo se usó cada una por última vez, solo en computadora.
- **Inicio del Responsable:** «Sin nadie» y «Sin responder» en lugar de «Faltan…». Es lo único que también cambia en el celular.
- **«Última vez» de una canción** deja de contar la que se quitó de un Setlist ya compartido (C88).
- **Reuniones canceladas:** no cuentan como «Última vez» que alguien sirvió, tampoco en el celular al elegir a quién asignar.
- **Descartado:** la hora en las tareas, y el autor y la fecha de los archivos.
- **Para después de los testers:** sugerir la duración real de En vivo al armar el programa.

## Inicio y Recursos en computadora — 31/12/2026

Segunda y tercera pantalla del mismo rediseño, sobre la segunda vuelta de bocetos que el propietario aceptó.

- **Inicio de quien planifica:** los siete días arriba, los pendientes a la izquierda con su botón y la próxima reunión a la derecha. Debajo, «Más adelante».
- **Inicio de quien sirve:** su próxima fecha a todo el ancho con el programa dibujado y «Vos», y debajo sus fechas, sus canciones y el mes.
- **Recursos › Canciones:** la lista, la canción elegida y el Setlist de la próxima reunión, a la vista a la vez. Siempre hay una canción abierta.
- **Diferencias con el boceto:** a quien solo sirve no se le muestra el tono ni los BPM en Inicio, porque hoy la app no se los da. En el Setlist de Recursos no se arrastra: el orden y el tono se cambian en el Setlist. El buscador y «Agregar» quedan sobre la lista. Quien no escribe música no ve la columna del Setlist.
- **En el celular** no cambia nada.

## Reuniones en computadora — 30/12/2026

El propietario rechazó los primeros bocetos («como haber estirado un celular») y aceptó la segunda vuelta: «Empezar por uniones, suaviza apenas el fucsia y […] en el programa donde estoy yo […] aparezca una referencia […] que no sea muy invasivo, pero que se note.»

- **Elegir a la izquierda, trabajar a la derecha.** Desde 1024 px, la lista queda al costado y la reunión elegida se ve entera al lado, sin entrar y volver.
- **El programa se dibuja como tiempo:** cada actividad ocupa lo que dura, con el color de su equipo. En la lista, la misma tira en chico.
- **«Vos»:** una línea fina blanca sobre las actividades propias. Si el puesto es de toda la reunión, la línea la cruza entera y lo dice.
- **Fucsia más suave** solo en estas tiras; en el celular y en En vivo no cambia.
- **Quien planifica** ve los puestos por equipo y qué falta, cada cosa con su botón. **Los demás** ven el programa y su parte. Nadie ve algo que no viera ya en la página de la reunión.
- **Las tres vistas, iguales en las tres pantallas:** «Lista · Calendario · Cobertura»; Cobertura, solo para quien ya la veía. Se van el ícono de calendario de la lista y «Cobertura del mes».
- **«Sin puestos»** se dice en la lista en lugar de no decir nada.
- **En el celular** la lista no cambia, salvo las pestañas y la lupa sin texto.

## Aprobar una cuenta: elegir el equipo — 30/12/2026

El propietario no entendía por qué, para habilitar a alguien, la app pedía «Persona del directorio» y «Nivel en cada equipo». Aprobó el antes y después («Sí, construila»).

- Quien entra sin invitación se aprueba eligiendo su equipo, como Integrante. Responsable, Admin y Pastor quedan en «Más opciones».
- Aprobar exige al menos un equipo o un rol. Antes se podía aprobar a alguien sin nada. Desde el 31/12/2026 vale también al volver a habilitar una cuenta no aprobada o suspendida que no conserva equipo ni rol.
- Si ya hay una persona cargada con el mismo nombre o correo, se pregunta antes de aprobar, para no duplicarla.
- No cambia: la invitación sigue siendo la aprobación, y solo Admin aprueba cuentas.

## «Ayuda» corta, presentación pública e invitación por WhatsApp — 31/12/2026

El propietario vio que «Ayuda» era larga (hasta seis filas con varios roles) y que la guía dependía de una página privada. Aprobó los bocetos («Sí, construilo así»).

- **«Ayuda»:** tres filas para todos los roles; los recorridos pasan a «Paso a paso».
- **La presentación tiene su propio enlace** en la app (`/conoce`), sin cuenta. Se comparte el enlace y no un archivo, para que todos vean siempre la versión corregida.
- **La invitación por WhatsApp sigue con un solo enlace,** para que nadie se confunda: la presentación se ofrece al abrirlo. Mirarla no gasta la invitación. En el correo va debajo de «Aceptar invitación».
- **La tarjetita de la invitación** pasa del logo solo a las caras del ingreso con «Hay un lugar para vos». Sigue sin decir a quién ni a qué equipo. Reemplaza la del 30/12/2026.
- **El texto del mensaje:** saludo en su renglón, equipo en negrita y enlace al final.
- **La presentación distingue el aparato:** en iPhone y Android cambia el teléfono dibujado y se suma «Tenela a mano», con los pasos para instalar («Sí, construilo así», sobre boceto). Las pantallas de la app son las mismas. No se intenta adivinar si ya está instalada, porque no se puede saber con seguridad.
- **Ninguna pantalla se corta arriba:** llega entera y baja solo si lo resaltado no entra.
- **En la computadora se va a preguntar** qué versión quiere ver, cuando esté publicado el diseño nuevo de escritorio.

## Logo de Crono US — 30/12/2026

El propietario eligió «Ya viene» entre las rondas de `logo-sencillo` («Me gusta el Outfit y me gusta la número 2») y aprobó el antes y después («Construilo así»).

- **Símbolo:** cuatro barras iguales en ronda, que arman la C; la última es lo próximo. Que recuerde al círculo de «cargando» es a propósito: viene el programa.
- **Color:** violeta en esa barra. Es el mismo de En vivo en el tema claro; la regla de que el color queda para equipos y estados sigue, y el logo es la única excepción.
- **Letra:** Outfit SemiBold (licencia OFL), en trazos y solo en el logo. La app sigue en Nunito Sans.
- **No está registrado.** Falta buscar marcas parecidas antes de imprimir o pagar algo.

## Un solo estilo para los mensajes — 30/12/2026

El propietario pidió ver todos los mensajes de WhatsApp y los correos, y aprobó el antes y después («construirlo así»).

- **Correos en Tinta,** con una sola banda para todos. Los de seguridad ya no se distinguen por el color, sino por su texto.
- **Asuntos parejos:** qué pasó, qué reunión y qué día. «Venció la de…» pasa a «Venció la invitación de…» y «Tu feedback en Crono US», a «Te piden tu opinión».
- **WhatsApp:** la invitación de equipo saluda y el PDF del programa lleva la reunión y la fecha. Los demás mensajes quedan como están.
- **Ícono de la app en Tinta,** con el mismo reloj, sin esperar el logo («Sí, pasá el ícono a Tinta»). Ese mismo día lo reemplazó el logo.

## Invitar a varios de una vez — 29/12/2026

El propietario preguntó si el camino de las invitaciones era correcto. Lo era de a una persona; con un equipo entero eran muchos toques. Aprobó el boceto («Construilo así»).

- **La lista acepta el correo:** «nombre, apellido y correo (opcional)». Al terminar de cargar un equipo se ofrece invitarlo.
- **Quien tiene correo recibe el correo; quien no, un enlace** que se comparte de a uno. El enlace se crea recién al tocar «Compartir».
- **Entran siempre como Integrantes de un equipo.** Responsables y Coordinación se invitan aparte, como hasta ahora.
- **No cambia quién puede invitar:** Admin, y cada Responsable en su equipo. El Coordinador lo hace en los equipos que gestiona Coordinación y no tienen Responsable; en los demás sigue pidiéndolo por «Agregar persona».
- **«Compartido» no es «recibido»:** dice que se abrió el mensaje para enviarlo.
- **El mensaje nombra a la persona y al equipo,** también en «Enlace para esta persona».
- **La tarjetita del enlace (30/12/2026, aprobada sobre boceto):** en el chat, toda invitación con enlace muestra el reloj y «Te invitaron a un equipo en Crono US». No dice a quién ni a qué equipo. Los demás mensajes de WhatsApp quedan como están: el propietario los vio comparados y eligió «Solo la tarjetita».

## Solo Admin nombra Responsables — 29/12/2026

Decisión del propietario: «solo Admin nombra Responsables, y el año de nacimiento dejalo así».

- **Responsables:** nombrar, quitar, invitar como Responsable, retirar la propuesta y sacar del equipo a quien es Responsable lo hace solo Admin, en todos los equipos. La persona sigue teniendo que aceptar, salvo que Admin la nombre desde «Editar acceso».
- **Reemplaza** lo que decían T3–T4 (sucesión), la línea «Coordinador de reunión» del 25/11/2026 y «Quién invita Responsables» del 10/12/2026: el Coordinador podía hacerlo en los equipos que gestiona Coordinación.
- **Por qué:** nombrando a alguien Responsable, el Coordinador se salteaba la confirmación para sumarlo al equipo.
- **El Coordinador conserva** crear equipos, manejar la lista y las facultades de los que gestiona mientras no tengan Responsable, e invitar Integrantes y Pastor.
- **Propuestas en espera:** una propuesta hecha por alguien que ya no es Admin no nombra a nadie al aceptarla. No había ninguna pendiente al publicar.
- **Año de nacimiento:** el Coordinador y el Responsable ven día y mes; el año, solo la persona y Admin. Ya era así.

## Ingreso con movimiento: «Tu lugar» — 28/12/2026

El propietario pidió una pantalla de ingreso con más carácter, mirando la de caja chica, y eligió la opción A de tres bocetos animados («Construí «Tu lugar»»).

- **Qué es:** una reunión de ejemplo a la que le falta una persona, vos. Al escribir el correo, tu inicial ocupa el puesto. Detalle en [DESIGN-PANTALLAS](DESIGN-PANTALLAS.md), «Ingreso: «Tu lugar»».
- **Reemplaza** la regla del 15/12/2026 que dejaba el ingreso sin animación. Sigue sin demoras: el formulario se usa desde el primer instante.
- **Un solo botón relleno:** «Continuar con Google». «Ingresar» pasa a llevar borde.
- **La nota de Google es una línea:** «Google solo nos da tu nombre, correo y foto.»
- **El logo se hace después** y no traba esta pantalla: solo cambia la marca de arriba a la izquierda.

## Volver en vivo, puesto vacío y plantillas — 26/12/2026

Decisión del propietario, construida el mismo día con el boceto de las tres aprobado («Sí, aprobados»).

- **En vivo:** se agrega «Volver a «{actividad}»» para corregir un «Finalizar y avanzar» tocado por error. Retrocede un paso por vez y la actividad sigue con la hora en que había empezado. Solo lo usa quien tiene el control.
- **Puestos:** se agrega «Quitar del puesto», que lo deja vacío sin anotar que la persona no puede. Pregunta antes y, si la reunión está publicada y la persona tiene cuenta, le avisa. Lo usa quien puede asignar en ese puesto. Si después la persona responde «Puedo», la app no la vuelve a poner sola en ese equipo: la asigna alguien. Si el equipo estaba «Listo», vuelve a «Armando».
- **Plantillas de reunión:** crearlas, renombrarlas y eliminarlas es solo de Admin y el Coordinador. Aclara lo del 25/11/2026, que decía lo mismo pero lo ataba a `can_edit_meetings`, que incluye al Integrante de Coordinación. El Integrante las sigue eligiendo en «Nueva reunión». Las plantillas de actividad no cambian.

## «Responder» y «Avisos»: un nombre por lugar — 13/12/2026

El menú que abre `/respuestas` se llama «Responder»; la campana, que abre `/avisos`, se llama «Avisos» (antes el menú decía «Avisos» y la página de la campana «Notificaciones»). Origen: auditoría de gestión de personas; se aplica en la tanda 7 de [PLAN-GESTION-PERSONAS.md](PLAN-GESTION-PERSONAS.md).

## «Deshacer» de la carga automática: única excepción al historial — 12/12/2026

Decisión del propietario: «Deshacer» puede borrar de `assignment_events` los registros de las asignaciones que **la app cargó sola** en una reunión **nunca publicada**, junto con esas asignaciones. Nada hecho a mano se borra: responder, cambiar de persona o anotar quita la marca de «cargada sola». Quién quitó a quién y cuándo queda en `private.auto_load_skips`. Es la única salvedad a «nada borra el historial» (E21); la prueba `action-history` solo admite `undo_auto_load`. Migración `20270124100000_undo_auto_load.sql`.

## Nombre del predicador oculto: Multimedia ya no lo ve — 10/12/2026

Decisión del propietario, en la revisión de permisos: el nombre oculto lo ven solo Administración, el Pastor y el Responsable de Programa (antes también el Responsable de Multimedia, etapa 9 de V2). Lo ocultan Administración y el Responsable de Programa, sin cambios. Un nombre no oculto lo sigue viendo quien lee el mensaje. Migración `20270105090000_predicador_sin_multimedia.sql`; el test `hidden-preacher` lo fija.

## Título y artista de una canción: quien carga canciones lo corrige — 10/12/2026

Decisión del propietario: quien puede cargar canciones (Música Encargado e Integrante, cualquier miembro de Multimedia y Administración) también cambia el título y el artista de una canción; antes era solo de quien edita el catálogo (`plan`), así que un error de tipeo pedía a Programa. Función `update_song_details` (migración `20270103120000_song_details_edit.sql`) con los mismos límites y la misma regla de duplicados que el alta. Eliminar la canción, la letra, los acordes, el BPM y los links conservan su dueño. En `/canciones`, «Datos de la canción» muestra «Título» y «Artista (opcional)» a esas personas.


## Publicar el repertorio: también el Integrante de Música — 10/12/2026

Decisión del propietario, en la revisión de permisos de Música y Multimedia: publicar («Compartir») el repertorio deja de ser solo del Responsable de Música y de Administración (decisión del 28/10/2026 en «Paso 5») y pasa a ser de cualquiera que escribe en Música: Responsable, Integrante y Administración. Va junto con el pedido de un registro de cambios y un deshacer para lo que se escribe en Música (trabajo aparte). Migración `20270103130000_integrante_publica_repertorio.sql`: parcha las definiciones vigentes (`share_repertoire`, la bandera `canShare` de `get_repertoire` y las tres funciones del repertorio previo) para no perder las puertas que agregaron migraciones posteriores, como la de ensayos. Multimedia, el pastor y el resto siguen sin publicar. Esta decisión reemplaza las menciones anteriores de que publicar es solo del Responsable (también en `docs/DATABASE.md` y `docs/UNIFICACION-CODEX.md`, A14).

## Roles por equipo y área Programa — decisión 03/11/2026 (PR #121 integrado en main según STATUS)

Esta sección **reemplaza** lo anterior donde choque (los apartados viejos siguen más abajo como historia; los puntos reemplazados llevan una nota).

- **Un solo modelo de acceso.** Globales: Admin y Consulta. Por equipo: Responsable, Colabora y Solo ve. «Solo Admin es global; todo lo demás vive dentro de un equipo.»

  **Aclaración:** la frase citada se conserva como antecedente, pero no describe todo el modelo: Consulta también es un rol especial de organización; los niveles Responsable, Colabora y Solo ve son por equipo. Consulta no equivale a Admin ni recibe sus permisos.
- **Programa reemplaza a Producción.** Cinco equipos base con candado (Música, Sonido, Stream, Multimedia, Programa; no se renombran, archivan ni borran). El Responsable de Programa hace lo que hacía Producción; el Colabora de Programa edita y prepara el borrador, pero **no publica**. Las cuentas Producción y Editor se migraron a niveles en Programa (respaldo en `private.legacy_access_backup_*`); las filas `special_roles(production)` quedan guardadas y sin efecto. El menú y «Mi área» ya no leen `production`.
- **Perfil Editor retirado del alta.** El valor `edit_schedule` queda en la base. Las solicitudes viejas de Editor o Planificador se bloquean («Solicitud antigua: elegí el acceso nuevo»).
- **Nombrar niveles:** Responsable solo lo nombra Admin; Colabora y Solo ve, Admin, el Responsable del equipo y el Responsable de Programa; nadie toca su propio nivel ni baja a un Responsable.
- **Interruptores por área** (no por persona) para los Colabora. **«Puede asignar» arranca apagado también en Programa** (decisión del propietario, 03/11/2026). Fijos solo Responsable: gestionar el equipo, aprobar tareas propuestas, nombrar Responsables, dar cuentas, contactos.
- **Publicar** (`publish`): solo Responsable de Programa y Admin. Un Colabora «Envía a revisión»; quien publica aprueba o devuelve con motivo (1–500). Se revisa y publica el borrador completo, todo o nada. Quien envió recibe un aviso interno al devolverlo (título, fecha y motivo).
- **Vivo:** iniciar y cerrar la reunión, Responsable de Programa o Admin; ceder y tomar el control, Responsable o Colabora de Programa con el interruptor, o Admin. _Reemplazado el 10/12/2026 por E15 (12/11/2026, «Vivo: suplente, cesión e interrupción») en quién inicia y cierra: ver «Documentos sin contradicciones — 10/12/2026»._
- **Tareas de Programa a otras áreas** quedan como «Propuesta» (no cuentan para cobertura, estado ni avisos) hasta que el Responsable del área —o Admin— las acepta o rechaza. Quien propone las ve, pero no las decide (opción conservadora; el propietario puede cambiarla).
- **Cumpleaños, nota (280) y contactos** los ven Admin, Responsable de Programa y el Responsable del equipo de la persona. Un `manage_contacts` suelto o un líder solo por permisos dejan de leer contactos (confirmado 03/11/2026).
- **Reemplazadas por lo anterior:** «Producción = …» y «Tres preguntas por persona» (U1), «Producción consulta / matriz y calendario de Producción» (U13), «ceder solo a Producción» (U11), «Productores con permiso de publicación publican; el editor prepara» (ahora `publish`), y el perfil de cinco valores del alta.

## Contraseñas robustas — 03/11/2026

- **Largo mínimo 10**; sin reglas de composición. Claves filtradas: **chequeo propio y gratuito** con Pwned Passwords (solo 5 caracteres del hash SHA-1; si el servicio no responde, el alta continúa y se deja un aviso). La protección de Supabase no está disponible en el plan Free. **Actualización del 30/12/2026:** con el plan Pro, el propietario pidió activarla. Se suma al chequeo propio: cubre también cuando nuestra consulta no responde y a quien llama a Auth sin pasar por la app. Quien ya tiene cuenta sigue ingresando con su contraseña.
- **Sin captcha por ahora.** El de Supabase es un interruptor de todo el proyecto (ingreso, alta y recuperación a la vez) y uno solo en nuestra acción se esquiva llamando a Auth con la clave pública. Reconsiderar con más de ~20 altas sin confirmar por día o un caso de correo de recuperación bloqueado por cupo.
- **Se elimina «crear con contraseña temporal»** en las altas de administración; invitar por correo es el único camino.
- Se activan en el panel el aviso de cambio de contraseña y el cambio seguro, si el plan lo permite. Los PRs de contraseñas van separados del de perfil.
- **Decidido (03/11/2026): la invitación es una pre-aprobación.** Quien entra con un correo ya verificado (con Google o desde el enlace del mail) que coincide con una invitación vigente de un administrador queda habilitado con el rol y el equipo elegidos, sin un segundo paso. Salvaguardas: la invitación vence a los 30 días, se puede cancelar y reenviar, el administrador recibe un aviso cuando se usa, un correo distinto sigue esperando aprobación y quien no fue invitado no se habilita. **Invierte** lo decidido antes («no se aprueba por correo»); va como PR propio, con migración y revisión de seguridad. El texto del mail: [propuesta](producto/EMAIL-INVITACION-2026-11-03.md).

## Datos del perfil al primer ingreso — 03/11/2026

- Se piden nombre y apellido (obligatorios), teléfono, fecha de cumpleaños y foto (opcionales); elegido por el propietario, que pidió también la foto de Google y que sea opcional para quienes entran con correo. Viven en `profiles`, no en `person_contacts`: esa tabla cuelga de una persona del directorio y la cuenta todavía no está vinculada a ninguna. Teléfono, cumpleaños y foto los leen la propia cuenta y los administradores de su organización (política `read_profiles` existente); desde el 29/12/2026, el Coordinador de reunión y el Responsable del equipo reciben además el día y el mes del cumpleaños, nunca el año; al vincular la cuenta con una persona, el administrador puede copiar el teléfono al contacto.
- Google aporta lo que su consentimiento básico muestra (nombre, correo, foto); no se agregan permisos. El formulario no es una aprobación: el acceso sigue dependiendo de un líder.
- **La foto se copia, no se enlaza:** un enlace de Google puede vencer, avisaría a Google en cada vista y exigiría abrir la CSP a un tercero. Se guarda en el bucket privado `avatars` (`<user_id>/avatar.<ext>`), se sirve con enlaces firmados de 1 hora y solo se descarga desde `lh*.googleusercontent.com` por HTTPS, sin seguir redirecciones, con 5 s de espera y 1 MB de tope; el tipo se decide por los bytes, no por el encabezado. Una cuenta de correo nunca dispara esa descarga, aunque ponga una URL en su metadata. Si falla, el alta continúa.
- Las fotos subidas se achican en el navegador (512 px, JPEG): reduce el peso y elimina EXIF (ubicación, dispositivo). El servidor igual valida tipo y tamaño.
- Cumpleaños: se guarda la fecha completa; si el propietario prefiere no pedir el año, es un cambio local.
- Escritura únicamente por `complete_my_profile`; el formulario nunca elige de quién es el perfil ni a qué carpeta escribe.
- La visita guiada queda como [propuesta](producto/PRIMERA-VISITA-GUIADA-2026-11-03.md), sin implementar.
- **Aplicada a producción el 03/11/2026** por autorización expresa del propietario; ver [STATUS](STATUS.md).

## PR 1.2 · Excepción puntual de integración (#55–#58)

El propietario autorizó expresamente integrar la cadena y hacer merge a `main`, con conocimiento de que puede disparar el despliegue a producción. La excepción acepta la verificación local y la separación documentada de fallos de la base en lugar de GitHub Actions, cuyos jobs no arrancan por facturación. **Actions sigue no ejecutado/no disponible: no se considera verde.**

La autorización está condicionada a que no quede un fallo atribuible a PR 1.2 sin resolver. Se integran los hijos antes del tracker; el resultado y las limitaciones se registran en `STATUS.md` y `odd/tasks/crono-access-denied.md`. No es una derogación general de `CONTRIBUTING.md`, ni autoriza más rediseño, cambios de permisos/RLS, migraciones o acceso al Supabase real. Las comprobaciones manuales por rol siguen diferidas a la revisión final del propietario. Los recursos previos, sus volúmenes y el trabajo ajeno se conservan.

## Alcance de repertorio/material por área — confirmado el 29/10/2026

Durante la reparación de auditoría, el propietario eligió explícitamente **«Todas las reuniones del área»** para Colabora/Solo ve de Música y Multimedia al consultar repertorio/material. En estas superficies no se requiere una tarea o participación en cada reunión. Responsable/Admin conservan su alcance. Esta aclaración específica de A27 no abre otras organizaciones, no concede cifrados/notas privadas a Multimedia/Solo ve, ni amplía por inferencia el acceso a tareas u otras pantallas. `get_repertoire` y `get_material` ya usan este alcance; se agrega regresión sin simular una reparación de código innecesaria.

## Paso 6 · Programa y vivo — 28/10/2026

- **Pendientes del paso 6 cerrados (28/10/2026):** (1) el aviso de cobertura incompleta se decide por el código SQLSTATE `42501` de `participant_coverage`, no por el texto del mensaje. (2) Quien participa llega a `/cronograma/[id]/participantes` desde la tarjeta «próxima asignación» (primera entrada) y desde `/confirmaciones`; el menú por rol no se tocó (es de U2). (3) Los participantes salen en «Quiénes intervienen» del vivo y de la vista escenario con la regla de nombres del vivo; un grupo se muestra por su nombre. (4) La vista escenario muestra «Parte n de m · título», nunca persona, notas ni indicaciones. (5) `admin_report` cuenta participantes como fila «Participantes» (no se mezclan con un equipo real); `meeting_list` no cuenta puestos.
- **Participantes y grupos (U5):** viven en `block_participants`/`meeting_groups`, anclados a `(reunión, client_key del bloque)` y no a una revisión, para que la confirmación sobreviva a guardar el borrador. Los invitados de una vez (`block_guests`) no cambian. Cada participante o grupo es **un** puesto requerido (nunca crítico) en la cobertura; un grupo cuenta una vez sin importar cuántas personas tenga.
- **Partes (U6):** `block_parts` es contenido de la revisión (se congela al publicar) y es secuencial; las subactividades paralelas no se tocan. Las partes deben sumar la duración del bloque. En el vivo, `next_part` avanza dentro del bloque; con la última parte actúa como `next`; sin partes es un error. Los bloques predefinidos viven en el cliente (`src/lib/program/parts.ts`): Bautismo (con «Presentación de bautizados» y «Bautismo») y Santa Cena son públicos; Presentación de bebés, Oración por matrimonios, Ofrenda y Especial musical, internos; sin duración fija.
- **Matriz y calendario (U13):** la matriz (Puestos y Personas) es de Producción y Admin. El calendario muestra todas las reuniones a Producción/Admin y solo aquellas donde participa a los demás. Esto **cambia el comportamiento previo** de lectores con solo `read_agenda`, que veían todas las reuniones publicadas con su cobertura. «Libre»/«No asignado» y los demás estados: ver supuestos en STATUS.
- **Control del vivo (U11, A25):** `hand_over_live_control` cede solo a cuentas con rol Producción o Admin (más `operate_live`); lo hace el controlador actual o Admin. `take_live_control` queda como estaba para no romper el uso actual.
- **«Ahora» público (U12):** `public_now` devuelve solo el título del último bloque público iniciado de las reuniones en curso; durante un bloque interno conserva el último público; nada antes del inicio ni después del cierre.
- **Ingreso (U14):** `my_welcome` resume rol especial, áreas y próxima asignación solo de quien llama; `acknowledge_welcome` lo oculta. Una cuenta pendiente no recibe resumen y solo ve la agenda pública.
- **Confirmado por el propietario (28/10/2026):** «Libre» = disponible en un equipo con algún puesto vacío y «No asignado» = disponible sin puesto vacío en su equipo; participantes y grupos = puesto requerido no crítico; «Producción asignada» = rol especial Producción o Admin.
- **Fuera de alcance por decisiones pendientes:** «+3 min» (A29) y la ficha inferior de bloques publicados.
- Las migraciones se escribieron y probaron solo en PGlite; no se aplicaron al Supabase compartido con Production.

## U1 · Roles por área y ficha de Admin — 28/10/2026

- Los roles por área y el rol especial viven en `area_roles` y `special_roles` y los asigna solo Admin con `save_member_access`. Se reflejan en `permission_grants` con `source='area_role'`, de modo que `private.can`, los grants manuales y las pruebas RLS existentes no cambian. Mapeo completo en [DATABASE.md](DATABASE.md).
- ~~Producción = `plan`, `assign`, `edit_roles`, `confirm`, `read_people`, `read_content`, `operate_live` sin `manage_contacts` («contactos privados no se abren por ser Producción»). Es el preset `planner` actual menos contactos, así que cualquier chequeo de Producción basado en `plan` sigue valiendo.~~ _Reemplazado el 03/11/2026: el paquete lo derivan los niveles en Programa._
- Colabora y Solo ve no agregan facultades (A27). Responsable obtiene el preset `leader` del área. Consulta no agrega nada todavía. El Responsable no puede crear cuentas ni nombrar responsables; la gestión de Colabora/Solo ve es U3.
- Los roles se asignan a cuentas con membresía; las personas sin cuenta siguen en el directorio. «Hasta cuándo» hoy es siempre «Sin vencimiento» (los pases temporales siguen congelados).
- Las migraciones de U1 se escribieron y probaron solo en PGlite; no se aplicaron al Supabase compartido con Production.

## Cierre Unificación Códex — 28/10/2026 (vigente)

**Implementación postergada por pedido del propietario.** Acuerdos funcionales y visuales en [UNIFICACION-CODEX.md](UNIFICACION-CODEX.md), A01–A65. [Continuidad](archivo/CONTINUIDAD-CODEX-2026-10-28.md) resume el estado; [DESIGN.md](../DESIGN.md) registra intención visual, no estilos aplicados. Las secciones históricas inferiores se conservan; ante un conflicto por tema, prevalece esta revisión y el acuerdo posterior explícito.

- Menús y pantallas por rol; no menú global fijo. Admin tiene facultad global (incluye conducción y estado de áreas), sin requerir además Producción. Integridad, concurrencia y un único operador siguen vigentes.
- Responsable gestiona Colabora/Solo ve de cuentas existentes; no crea accesos ni nombra responsables. Producción no obtiene facultad administrativa por ver personas. Acceso por tarea abre información del área en esa reunión, no toda la organización.
- Responsable del área/Admin cambian estado global; Producción consulta. Tareas necesarias/opcionales, asignación múltiple con una persona responsable de cierre, título y nota opcional, sin vencimiento independiente. Colabora consulta tareas del área y completa aquella de la que es responsable; no añade/quita/asigna.
- Plantillas copian tareas vacías, sin asignaciones ni completado; eliminar en instancia no altera plantilla. Solo necesarias condicionan preparación; las opcionales no bloquean Lista. Si no hay intervención, marcar No interviene. Cambios relevantes reinician únicamente al área afectada, con aviso del cambio; si aparece trabajo, salir de No interviene a Pendiente.
- Editar descripción/material/asignados de una tarea Lista la vuelve a Pendiente y avisa a asignados. Asignar/quitar a una persona genera aviso. Casos sin cuenta o extras fuera de tareas de equipos armados se confirman por Producción como «Listo · Producción»; Admin conserva facultad global.
- Música responsable/Colabora cargan canciones; compartir corresponde al responsable, con excepción Admin global. Multimedia ve canción/letra en preparación desde la carga, nunca cifrados/notas internas. Las demás áreas conservan canciones/orden/letras/playlist de la copia compartida hasta el próximo compartir. El aviso detalla altas, bajas y cambios.
- Pedidos mínimos pendiente/respondido; responder no equivale a preparar material. No chat, derivaciones, adjuntos o correo de área por inferencia.
- Matriz: tocar puesto vacío muestra personas disponibles; excluir No disponibles. Mantener cruces y excepción con motivo. Personas/grupos confirmables, cobertura por puestos y roles críticos conservan el contrato.
- Pastor consulta su material privado; Admin también; terceros no. Escenario pastoral móvil dentro de la reunión, sin reabrir módulo Escenario/TV.
- **Calendario/elegir reunión → Publicado; Editar → Borrador; En vivo → consola ya iterada.** La consulta publicada no se transforma automáticamente en vivo si transcurre la reunión. Guardar borrador no publica. La ficha inferior de consulta sigue propuesta; no se aprobó sumar cronómetros de vivo a esa ficha.
- Vivo móvil: Ahora arriba y Sigue grande debajo con nota visible; desfase visible, plan conservado. Contraer cerrados en contexto de vivo, no por llegar su hora planificada. Precisar técnicamente «+3 min» sin falsificar tiempo real.
- Antes del piloto, PDF público/equipo y enlace público para compartir manualmente en WhatsApp. No API/integración/automatización WhatsApp. PDFs generados solo por Admin/Producción y solo desde publicado. Sin notas, indicaciones, contactos, feedback o borradores. Campos elegibles/preset A56–A57; el público no hereda nombres ni bloques internos. Archivo descargado puede reenviarse.
- Primera prueba con Admin, Producción y responsables. Se pidió construir lo acordado y probar, y posteriormente se postergó expresamente la implementación; no interpretar el plan como permiso vigente.
- Azul convencional del PDF `#1B4F89`, no coral ni petróleo; lateral con el fondo general. Oscuro aprobado, jerarquía Tareas B, escritorio sin Más, cabecera compacta con nombre (no avatar) solo en Publicado/Borrador. Medidas/contraste/dispositivos siguen por validar.

No se modificó aplicación ni base de datos en esta fase. El diagrama por roles y el mapa de ocho paneles se entregaron después como [láminas explicativas](producto/diagramas/crono-roles-2026-10-28/README.md); no alteran permisos ni incorporan funciones de la referencia. No se realizó investigación en Reddit/GitHub.

## Biblioteca de canciones y enlaces — 27/10/2026

- Además de las canciones una por una, el repertorio acepta un enlace de playlist de Spotify o YouTube como referencia para escuchar el repertorio completo. Reemplaza la restricción de solo `track` de [RECURSOS-Y-CANCIONES](RECURSOS-Y-CANCIONES.md). Las canciones se siguen cargando de a una en la biblioteca.
- Coro y Música comparten una sola biblioteca. Cada canción lleva una etiqueta: Coro, Música o ambos.
- Una canción nueva cargada en el repertorio de una reunión se guarda sola en la biblioteca, sin aprobación.
- Al escribir el título de una canción para cargarla aparecen, mientras se escribe, las canciones de la biblioteca (Coro y Música) que coinciden con el título, para agregarlas sin duplicar.
- Cargan canciones al repertorio el responsable y quienes tienen «Colabora» en Música (por ejemplo, la voz principal), sin un rol nuevo. Se ve quién cargó cada canción. «Compartir repertorio» sigue siendo del responsable.
- Enlaces en las notas (Canva, Drive o archivos para descargar): los pueden agregar Música, Multimedia y Producción en sus notas por bloque. Se abren en el proveedor; Crono no descarga ni cambia permisos.

## Modelo simplificado de acceso y repertorio compartido — confirmado el 27/10/2026

Simplifica la presentación de C01–C62 sin anularlos. Dirección de producto, no implementación. Lo que el [plan del 26/10](producto/PLAN-PROXIMOS-PASOS-2026-10-26.md) congeló (pases temporales por encuentro, colaboradores con vencimiento, solicitudes del pastor) sigue congelado para construir.

- _(Reemplazado el 03/11/2026: ya no hay rol especial Producción; ver la sección «Roles por equipo y área Programa».)_ **Tres preguntas por persona.** (1) Rol por área (Música, Sonido, Stream, Multimedia; Escenario fuera del piloto): Responsable, Colabora o Solo ve; con al menos un área la persona ya es parte del equipo. (2) Rol especial opcional, uno solo: Producción, Consulta o Admin (por defecto, ninguno). No existe un nivel «Equipo» que elegir (variante B, 27/10/2026). (3) Pases temporales con vencimiento: Productor temporal y Conducción. La función de trabajo ("camarógrafo", "pastor") describe la tarea y **no concede permisos**. La ficha de la persona resume: Puede ver / Puede publicar / Puede conducir / Hasta cuándo.
- **Visibilidad en cuatro capas.** Pública (cualquiera), Reunión (todos los asignados a esa reunión: programa publicado, indicaciones de áreas, responsables, estado, repertorio compartido), Mi área (borradores, archivos, notas, cifrados, material del mensaje), Privada (solo Admin: contactos y feedback posterior). Actualizado 19/12/2026: en el vivo, además, la general y las de equipo llegan a quien sirve en esa reunión (ver «Indicaciones por área»); leer la agenda sola no las abre.
- **Pastor:** rol especial Consulta más "puede hacer pedidos". No es un rol propio.
- **Repertorio en la capa Reunión:** canciones, orden, tonalidad, BPM y letra. Cifrados, arreglos y notas internas quedan en Mi área de Música.
- **"Compartir repertorio":** un único botón de Música, independiente de la publicación del programa general (por ejemplo, se comparte el miércoles y el programa se publica el sábado). Al compartir lo ven **todas las áreas** de la reunión, con aviso; solo ven el repertorio, no el borrador del programa. Volver a compartir avisa la actualización; editar no avisa. Los mismos datos aparecen en el programa principal y en el vivo al publicarse, sin recarga. Se bloquea al iniciar el vivo. No hay un segundo camino "directo al programa".
- **Versículos y material de la prédica:** quedan en Mi área del pastor; no se comparten como el repertorio. Multimedia (u otra área) los pide al pastor con un pedido.
- **Pedidos mínimos descongelados para el piloto:** texto, reunión, emisor, área o persona destinataria y estado pendiente/respondido. Los envían responsables de área, Producción y el pastor; los leen emisor, destinatarios y Producción de la reunión. Un pedido a un área lo responden su responsable o sus colaboradores; la primera respuesta lo marca respondido y muestra quién respondió. Sin chat, derivación, adjuntos ni correo. Paso 2b del [plan](producto/PLAN-PROXIMOS-PASOS-2026-10-26.md).
- **Equipo del área:** el responsable suma, cambia (Colabora o Solo ve) y quita personas de su área desde la pestaña Equipo del área, sin entrar a la ficha completa. Solo busca entre personas con cuenta. No nombra responsables, no da cuentas, ni toca niveles u otras áreas: eso queda en Admin. Los colaboradores quedan en el área **sin vencimiento** hasta que el responsable o Admin los quite; reemplaza C52 (solo por eventos/reuniones) y el vencimiento de C56.
- **Iniciar con pendientes:** Producción puede iniciar la reunión aunque haya pendientes. Antes de confirmar ve la lista de pendientes por área y si los roles críticos están confirmados; elige «Iniciar igual» o «Volver».
- **Indicaciones por área:** cada bloque tiene una indicación para el vivo por área (la escribe el responsable de esa área) más una general opcional de Producción. En el vivo cada persona ve la general y la de su área; Producción ve todas. Reemplaza el campo único «Indicación para en vivo» del Modo en vivo v2; se mantiene el máximo de 140 caracteres por casillero. El responsable y los colaboradores del área cargan las de su área desde la pestaña de su área, bloque por bloque (se muestra quién la editó por última vez), sin abrir el editor del programa; la general la carga Producción en el editor. **Actualizado 19/12/2026 (propietario: «Arreglá los tres»):** en el vivo (seguimiento y «Pantalla completa») la general la recibe, además de Producción, quien ya ve algún área o tiene una asignación vigente y no rechazada en esa reunión; la de un equipo la recibe quien ve esa área o está asignado con ese equipo. Se ven en «Ahora» y en el próximo turno propio, también durante la actividad, junto con las de las partes sin terminar. Leer la agenda sola no abre ninguna, y una asignación rechazada o de otro equipo tampoco. En la vista escenario la nota sigue siendo solo para quien opera.
- **Indicaciones al duplicar o usar plantilla:** al crear la reunión se pregunta «Copiarlas» o «Empezar vacías» (Copiarlas preseleccionado). Las confirmaciones siguen arrancando en pendiente.
- **Producción en el vivo, dos formatos:** en compu (por ejemplo, desde la sala de stream) ve todo junto en columnas: Ahora/Sigue, plan y real, mensajes, áreas y pedidos. En el celular (Producción en el salón) quedan fijos arriba el reloj, Ahora, «Finalizar» y Sigue; lo demás va en secciones plegables (Mensaje, Áreas, Pedidos, Plan y real, Indicaciones del siguiente bloque): al abrir una se pliegan las otras, y cada encabezado muestra un resumen o aviso.
- **Personas para Producción, solo lectura:** Producción ve el directorio (quién es cada persona, sus áreas y si confirmó) sin aprobar cuentas ni cambiar áreas o roles, que siguen en Admin. No ve contactos ni feedback privado.
- **Participantes del programa:** quienes suben en un bloque sin operar un área (bienvenida, oración previa, cierre) se cargan como participantes del bloque, persona más función, no como colaboradores de área. Los carga Producción y cuentan en la cobertura. Si el participante tiene cuenta, confirma él desde la app o Producción; sin cuenta, solo Producción, a mano, uno por uno o varios juntos. Queda registrado quién confirmó.
- **Grupos (coro, quinteto, voces):** Producción crea el grupo una vez y queda guardado. Se asigna a un bloque como una sola unidad, sin cargar a sus integrantes, y ocupa un puesto en la cobertura. Al crearlo, Producción elige si le pone un referente: si lo tiene y el referente tiene cuenta, confirma por el grupo desde la app; si no, confirma Producción.
- **Nota para Multimedia en lo musical:** en un grupo (coro, quinteto) o un especial musical, quien confirma deja, además de la nota para Producción, una nota para Multimedia con la canción y su letra. La ven Multimedia y Producción. Si quien canta no tiene cuenta (o el grupo no tiene referente), la nota la carga Producción.
- **Material de Multimedia por bloque:** en su área, Multimedia tiene la pestaña Material con lo que recibe por bloque (repertorio de Música, canción y letra de grupos o especiales, versículos pedidos). Cada bloque se marca «Preparado» antes del vivo; si el material cambia, vuelve a «Nuevo» con aviso. Producción ve ese estado en el de Multimedia. En el vivo sigue siendo solo consulta.
- **Bloques predefinidos opcionales:** al armar un programa, Producción puede sumar bloques predefinidos sin duración fija: la pone quien lo suma. Bautismo y Santa Cena son públicos; Presentación de bebés, Oración por matrimonios, Ofrenda y Especial musical son internos (solo los ven quienes tienen acceso). Traen funciones sugeridas, editables. También puede crear un bloque simple o un bloque con partes.
- **Bloque con partes (formato Bautismo):** un bloque tiene un encargado del momento y partes en orden, cada una con su persona, su duración, una nota opcional y la indicación de cada área (Multimedia, Música, Stream). Bautismo trae dos partes: Presentación de bautizados (con nota, por ejemplo cuántas personas son) y Bautismo. El público ve solo el título del bloque. Producción puede crear bloques nuevos con este formato. Santa Cena es un bloque simple, sin partes. En el vivo, un bloque con partes avanza parte por parte con «Siguiente parte» (solo quien controla el vivo); en la última parte el botón pasa a «Empezar <siguiente bloque>». Cada área ve la parte en curso con su indicación; el público ve solo el título del bloque con «Ahora».
- **Indicaciones en la pestaña Reunión:** cada área ve la indicación general de Producción y la suya, antes y durante el vivo. Solo Admin y Producción ven las indicaciones de todas las áreas. **Actualizado 19/12/2026:** lo mismo rige en el vivo; una persona asignada ve la general y la de su equipo antes y durante la actividad. Solo Admin y Producción ven las de todas las áreas.
- **Matriz por personas en el piloto:** la Matriz suma la vista «Personas» junto a la actual «Puestos»: cada persona por área (y participantes) frente a las próximas reuniones, con Confirmó, Asignado sin responder, No disponible (según Disponibilidad), Libre o No asignado. Tocar «Libre» asigna. La ven Producción y Admin.
- **Calendario:** Producción y Admin ven todas las reuniones con su cobertura; el resto ve solo las reuniones donde está asignado.
- **Ceder control del vivo:** un solo controlador por vez; solo se cede a otra persona con rol especial Producción asignada a la reunión. Pasar el control a alguien sin ese rol requiere los pases de Conducción, que siguen congelados.
- **Pastor en el vivo:** el tiempo de la prédica lo ve solo en la pantalla de escenario. Su vista en el celular sigue siendo de consulta y pedidos, sin cronómetro propio.
- **Áreas en el vivo, solo celular:** Sonido, Stream, Multimedia y colaboradores usan la vista de celular; la versión de compu es solo para Producción.
- **Avisos del piloto solo en la app:** repertorio compartido, pedido recibido y pedido respondido llegan a la campana de la app, sin correo. El correo por área sigue apagado.
- **Escenario fuera del piloto:** el piloto tiene cuatro áreas (Música, Sonido, Stream, Multimedia). Lo de escenario (entradas, atril, frente libre) va en la indicación general de Producción de cada bloque. Escenario como área o módulo sigue congelado.
- **Multimedia en el vivo:** ve, por bloque, lo precargado por su área (placas, videos, música, canciones con letra) solo para consultar. No marca ni avanza versículos o diapositivas desde Crono.
- **Bloques públicos o internos:** cada bloque se marca al cargarlo, público por defecto. Ya existe (`meeting_blocks.visibility`, default `public`; el editor muestra «Interna»); los bloques internos (prueba de sonido, oración del equipo) no llegan a la vista pública.
- **Público sin cuenta:** solo títulos de bloques (Alabanza, Bienvenida, Anuncios, Prédica, Cierre) con la hora y duración vigentes. Nunca canciones, letras, personas ni notas. Durante el vivo se resalta el bloque público en curso con «Ahora» (solo título; sin cronómetro, atraso ni horas reales). Si el bloque en curso es interno, sigue resaltado el último bloque público. Amplía la superficie anónima: exponer solo el identificador del bloque público actual y probarlo con RLS.

## Dirección de módulos y roles — confirmada el 26/10/2026, implementación pendiente

Estas precisiones son requisitos para la evolución, no permisos ya disponibles ni autorización de implementar/migrar/desplegar. Nombres y límites de módulos siguen en iteración; [propuesta y decisiones pendientes](producto/MATRIZ-MODULOS-Y-PERMISOS-2026-10-26.md#anexo-propuesta-completa-26102026).

- Puede concederse revisión de borradores de área sin edición/publicación. Puede comentar y pedir correcciones, sin modificar contenido ni aprobar publicación. Visibilidad/historial de comentarios quedan por diseñar; no se establece aprobación obligatoria.
- Información operativa publicada compartida entre áreas dentro del encuentro autorizado; materiales y notas privadas siguen restringidos. Categorías compartidas confirmadas: indicaciones operativas publicadas, responsables y estado de preparación. Excluye archivos, materiales del mensaje, notas privadas y solicitudes con destinatarios específicos. Clasificar campos técnicamente antes de implementar; no abre borradores ni solicitudes fuera de su audiencia. Esta regla precisa la lectura por permisos de C57.

- Lectura interna: el integrante consulta todo el programa general publicado (actividades y horarios) del encuentro autorizado; detalles, notas y materiales requieren los permisos correspondientes. No concede acceso a otros encuentros.
- Producción consulta información operativa publicada de todas las áreas de su encuentro. No abre por defecto borradores, contactos globales, feedback administrativo o notas privadas ajenas. Publicado no significa público; las solicitudes mantienen su audiencia específica.

- Colaboradores de área: administración, productores autorizados y responsables de área con facultad explícita pueden conceder/retirar autorizaciones dentro de su área/alcance. Solo por eventos o reuniones seleccionados, no colaboración habitual/permanente. _Reemplazado el 27/10/2026: colaboradores permanentes del área, gestionados por el responsable._ Editar/publicar no concede por sí mismo gestión de permisos.
- La colaboración puede abarcar área completa o actividades/partes seleccionadas; usa audiencia configurada y cambiarla requiere permiso adicional. Fecha máxima y fin anticipado por cierre del evento/reunión autorizado o revocación, sin quitar permisos independientes. Granularidad técnica y acceso histórico requieren diseño.
- Esa colaboración de edición/publicación se extiende también a Música y Sonido: Música solo antes del vivo en primera fase; Sonido antes/durante. Actualizar matriz/fichas sin inferir cambios de audiencia o facultades de producción.

- Puede haber varios productores y distintas personas conduciendo según el momento. Los productores pueden conducir; solo productores pueden habilitar a otras personas para conducir el programa.
- Conducción delegada: avanzar y finalizar actividades, sin cerrar la reunión. Mensajes operativos solo a destinatarios habilitados por producción; alcance por actividades/tramo con opción de toda la reunión. No se presume capacidad de iniciar el vivo ni avanzar fuera del tramo.
- Cualquier productor vigente del encuentro puede retirar una habilitación de conducción. Al finalizar su última actividad autorizada, el conductor deja pendiente la siguiente y producción la inicia.
- Solo los productores del encuentro pueden iniciar la reunión desde cero. Productores con permiso de publicación publican el programa/cambios; el editor prepara el borrador. Estos contratos futuros requieren separar facultades hoy reunidas en presets existentes.
- Precisión posterior para Música: el responsable/director musical prepara, edita y publica autónomamente repertorio, tonalidades, BPM, enlaces y materiales del área, incluso antes de confirmar el programa general. No publica borradores ajenos ni cambia horarios generales; esto no le concede producción global. [Ficha de Música](producto/MUSICA-MODULO-ALCANCE-2026-10-26.md).
- El responsable musical elige avisar a convocados del encuentro/ensayo o a todo su equipo. Cada actualización publicada dispara avisos automáticamente en Crono y correo a destinatarios habilitados, no durante edición/autoguardado. En esta primera fase solo se publica Música antes de iniciar el vivo. Primera entrega: repertorio, tonalidades, BPM y enlaces; visor propio/secciones después. Procesamiento/agrupación/versiones requieren diseño; no se autoriza por este registro un envío real.
- Sonido cubre sala/monitores; Stream gestiona su propio audio. Responsable de Sonido prepara/publica autónomamente la información técnica del área (micrófonos, entradas, necesidades por actividad), antes y durante vivo, sin modificar el programa general ni controlar consola. Elige avisar a convocados/equipo completo; cada publicación genera avisos automáticos Crono/email a destinatarios habilitados, no durante edición del borrador. [Ficha de Sonido](producto/SONIDO-MODULO-ALCANCE-2026-10-26.md). Diferencia explícita con Música, que solo publica antes del vivo en esta fase.
- Stream reúne transmisión, cámaras y audio del stream, con funciones distintas; no se separa Cámaras como módulo. Responsable y colaboradores autorizados editan/publican información técnica antes/durante vivo, sin cambiar horarios ni iniciar/controlar emisión real o cámaras desde Crono. Avisos como Sonido: responsable elige convocados/equipo completo, publicación dispara Crono/email a destinatarios habilitados, no edición del borrador. [Ficha de Stream](producto/STREAM-MODULO-ALCANCE-2026-10-26.md); designación/alcance de colaboradores pendientes, sin publicación automática por mera pertenencia.
- Multimedia/visuales es módulo propio conectado con Stream, pero separado. Responsable y colaboradores autorizados preparan/publican materiales/indicaciones (placas, videos, presentaciones, pantallas) antes/durante vivo, sin modificar horarios ni publicar el programa general. Avisos como Sonido/Stream: responsable elige convocados/equipo completo, publicación dispara Crono/email para destinatarios habilitados, no edición. No controla ProPresenter, proyecta/reproduce automáticamente ni aprueba subida nativa de videos por inferencia. [Ficha de Multimedia](producto/MULTIMEDIA-MODULO-ALCANCE-2026-10-26.md).
- Un evento puede agrupar varias reuniones o jornadas y tiene cierre explícito de producción, no automático al cerrar la última reunión. No se asume publicación/ejecución unificada por agruparlas.
- Producción temporal puede abarcar todo el evento o reuniones/jornadas seleccionadas, con alcance explícito; tiene período máximo y fin anticipado por cierre/revocación, sin eliminar permisos independientes. No confundir el cierre de una reunión intermedia con el del evento completo.
- Al vencer/revocarse producción temporal, las habilitaciones de conducción que otorgó se suspenden; otro productor vigente puede ratificarlas. Quedan por precisar vigencia propia y procedimiento de ratificación, sin extensión tácita de permisos.
- Debe poder concederse producción temporal por evento o reunión. Administración y productores con facultad explícita pueden nombrar/quitar productores temporales. Ser conductor habilitado no permite nombrarlos; la facultad de designación no se presume por recibir producción temporal.
- Pastor consulta su mensaje y el programa; envía pedidos, consultas o solicita devoluciones eligiendo directamente el equipo destinatario. No modifica el programa ni aprueba contenidos. Esto no concede acceso al feedback privado administrativo.
- Sus pedidos son solicitudes con respuestas y estado, no chat general. El texto es visible al pastor, destinatarios autorizados y producción del encuentro. Dentro del equipo reciben/responden responsables y operadores designados para ese encuentro, no toda su membresía; catálogo de estados/transiciones pendiente.
- El mecanismo de solicitudes es compartido entre áreas, según permisos. Producción del encuentro puede responder y derivar a otro equipo, con registro visible de actor y cambios de destinatario. No equivale a ejecutar cues ni a acceso al feedback privado; estados, resolución e historial tras derivación requieren definición.
- Escenario es coordinación de entradas/salidas, preparación puntual y backline, de uso menor; se distingue de la pantalla de retorno/escenario existente.
- Escenario/backline se activa cuando el encuentro lo necesita. Producción y responsable de Escenario con facultad explícita pueden activarlo/desactivarlo, sin conceder permisos a terceros. Responsable/colaboradores autorizados publican tareas e indicaciones antes/durante vivo sin modificar el programa general. Avisos completos como Sonido/Stream: responsable elige convocados/equipo completo, automáticos Crono/email al publicar, no edición. [Ficha de Escenario](producto/ESCENARIO-MODULO-ALCANCE-2026-10-26.md); estados de tarea, herencia evento/reuniones y desactivación con datos pendientes de diseño.
- La organización modular abarca toda la aplicación, con áreas conectadas y varias funciones por persona. La lista/nombres de módulos y la matriz técnica aún son propuesta.
- Siguen abiertos: protocolo entre varios conductores, vigencia propia/ratificación de conducción, detalles de cambios/cierre del evento, estados/resolución e historial al cambiar destinatarios de solicitudes, y recuperación administrativa del vivo. Solicitudes compartidas, respuesta/derivación de producción con registro, visibilidad/formato, alcance seleccionable y cierre explícito del evento, suspensión derivada, inicio, publicación, relevo y retiro de conducción ya están definidos; inicio/cierre/publicación excluidos de conducción delegada. No resolver los pendientes por inferencia de un nombre de rol.

Las siguientes decisiones son requisitos cerrados (17 preguntas):

1. Campos personalizados por instancia **y** por tipo de bloque reutilizable.
2. Administrador, planificador y responsable autorizado pueden gestionar confirmaciones; integrante confirma/rechaza sus propias asignaciones.
3. Reunión publicada: editar como borrador sin afectar lo visible, o publicar cambios inmediatamente.
4. Permisos granulares configurables por equipo y acción.
5. Roles/puestos por plantilla editables por reunión: críticos, obligatorios y opcionales.
6. Invitado: solo horarios, nombres de actividades y duración.
7. Enlace individual por reunión. La página pública con la lista se quitó el 27/12/2026 (ver «Sin cuenta no hay lista de reuniones»).
8. Lectura interna de equipos, canciones, recursos y notas definida por permisos.
9. Duplicación con casillas para elegir estructura, responsables, canciones, anuncios, notas y recursos.
10. Confirmaciones duplicadas vuelven SIEMPRE a pendiente.
11. Edición de plantilla: solo futuro por defecto, actualización selectiva de existentes con confirmación.
12. Persona con varios roles confirma todos de una vez o roles individualmente.
13. Solapamientos: advertir, ofrecer corrección/reemplazo o excepción justificada.
14. Rechazo: mantener historial y dejar posición sin cubrir hasta reemplazo.
15. Alta de usuarios por administrador, invitación email o autorregistro sujeto a aprobación.
16. Timeline principal con actividades secundarias simultáneas dentro de bloques.
17. Modo reunión EN VIVO completo en el MVP: cronómetro, horas reales, ETA, desvíos, actividad actual y próxima.

Otros requisitos aprobados:

- PWA desde el inicio, light/dark/system, desktop detallado y con switch Desktop/Mobile; móvil y PWA móvil usan siempre layout Mobile.
- Calendario: mes arriba, tres próximas reuniones debajo. Indicador circular con dos semicírculos: tipo de reunión (ej. domingo azul, sábado violeta, oración verde) + cobertura.
- Cobertura: rojo <60%, amarillo 60–89%, verde >=90% excepto si falta cualquier rol crítico. Iniciales: operador de streaming, operador de multimedia, predicador; roles configurables.
- Matriz de roles/reuniones en escritorio y tarjetas móviles.
- Feedback privado: 10 min tras cierre REAL de la reunión, solicitar breve todo bien/problema/pendiente/sugerencia a responsables e involucrados; solo admin puede leer respuestas.
- WhatsApp y sincronización ProPresenter son fases posteriores. Google OAuth también.
- Stack: Next.js/TypeScript/Tailwind/shadcn/dnd-kit/Supabase/Vercel. Codex implementa código y migraciones, controladas en GitHub.

## Implementación Sprint 3 — 16/10/2026 (sin ampliar alcance)

- Los puestos por reunión son operativos, no un snapshot de actividades: cambios de prioridad/asignación actualizan cobertura inmediatamente y se advierte en UI. La plantilla guarda requisitos y cantidades, nunca confirmaciones; editarla no modifica instancias previas. La aplicación selectiva existente de bloques sigue afectando solo bloques.
- Reemplazar un puesto crea una asignación nueva pendiente, conserva estado/fecha de la anterior y enlaza su sucesora. FK/constraint trigger diferidos permiten hacerlo atómicamente sin fabricar un rechazo para liberar el índice único; se rechazan ciclos, cruces de organización/reunión/posición y precondiciones obsoletas.
- Reemplazar un responsable de actividad modifica únicamente el borrador. Una propuesta privada enlaza anterior/sucesora y se activa al publicar, nunca antes. Varias propuestas previas a publicación enlazan al resultado final sin heredar confirmación. Las notas permanecen en servidor y no se incluyen en las proyecciones de puestos.
- Conflictos: intervalos semiabiertos `[inicio,fin)` calculados desde fecha/zona y duración del cronograma; un puesto ocupa la duración total de la reunión, un responsable su bloque y una paralela su offset/duración. Duración cero no ocupa tiempo. El análisis compara el borrador objetivo con publicados de otras reuniones; otros borradores iniciales son visibles solo al planificador global. No bloquea guardados: advierte y ofrece corrección/reemplazo/excepción.
- Las excepciones principales/paralelas se guardan en esquema privado con identidad y tiempos en su huella. Reprogramar o reemplazar invalida la coincidencia anterior. Exigir asignación + lectura de personas en ambos equipos; si falta alcance ajeno, mostrar solo advertencia genérica, no notas/títulos/motivo privado.
- Calendario/matriz son proyecciones agregadas globales sin personas; los responsables de equipo gestionan desde Confirmaciones los puestos autorizados. No se cambian permisos públicos ni se usan claves privilegiadas para estas operaciones.
- Regresión revisada al cierre: un snapshot histórico no puede volver a enlazar una asignación ya reemplazada para recuperar su confirmación. Un trigger valida vínculos nuevos/actualizados; los vínculos de publicaciones históricas permanecen intactos. Para volver a asignar la misma persona se crea una asignación nueva pendiente.

## Implementación Sprint 4 — operación en vivo

- Operar el cronograma principal completo requiere `operate_live` global; un grant de equipo no se convierte en global. Lectura interna con agenda/planificación/operación global, sin notas ni personas en el snapshot de ejecución.
- Iniciar congela la revisión publicada y comienza su primera actividad. Avanzar finaliza la actividad actual e inicia la siguiente en un único instante de servidor; también se puede finalizar la actual y dejar una espera antes de iniciar la siguiente. La última actividad no cierra automáticamente la reunión: cierre explícito, irreversible, con confirmación. Si se cierra antes, las pendientes quedan como no ejecutadas, no falsamente finalizadas.
- Locks de reunión, versión esperada y UUID de operación idempotente evitan doble avance por reintentos y operadores simultáneos. Se puede seguir editando un borrador, pero no publicar ni cancelar una reunión iniciada; publicado y ejecución permanecen vinculados a la revisión congelada.
- Instantes reales del servidor, reloj de UI monotónico recalibrado al consultar, ETA basada en duración restante (sin asumir que una actividad vencida terminó). Realtime notifica versión mínima bajo RLS; se vuelve a consultar el snapshot autorizado. Polling y reconciliación al reconectar como respaldo; nunca se encolan transiciones offline.

## Primer componente Sprint 5 — destinatarios congelados

- Capturar en esquema privado participantes del plan publicado al iniciar/cerrar, responsables autorizados de los equipos involucrados y operadores de cada transición. No incluir personas agregadas solamente a borradores. Capturar reemplazos operativos durante la reunión y conservar las personas anteriores.
- Deduplicar por reunión/persona y reunión/usuario, aun con varios roles; completar una cuenta originalmente ausente sin transferir silenciosamente una identidad ya capturada. Esta captura no crea solicitudes ni avisos antes de +10 min; scheduler, respuestas y notificaciones siguen pendientes en `archivo/SPRINT-5.md`.

## Feedback: identidad congelada y despacho privado (Sprint 5)

- Las solicitudes/respuestas viven en `private`, sin grants de tabla a clientes. La lectura personal es un DTO allowlist de estado; la categoría y el comentario solo salen por un RPC con autorización administrativa de organización. RLS de respuestas mantiene esa restricción incluso ante un futuro grant de lectura.
- Se crea una solicitud por participante capturado, con unicidad adicional reunión/usuario. Una identidad sin cuenta solo puede vincularse posteriormente mediante el vínculo persona/usuario administrado y membresía aprobada; una identidad ya vinculada nunca se transfiere automáticamente.
- El despacho es una transacción privada con exclusión mutua y restricciones únicas; usa el reloj del servidor y `closed_at + 10 minutos`. No acepta un reloj ni destinatario del navegador. Supabase Cron lo ejecuta cada minuto: nunca antes de los diez minutos, con hasta un minuto de latencia normal de sondeo.
- El envío de respuesta es inmutable. Un reintento con idéntico contenido es idempotente; otro contenido se rechaza. Máximo 500 caracteres de comentario, categorías cerradas. Los avisos no incluyen texto ni categoría de feedback.
- La migración del scheduler da NOTICE si `pg_cron` no existe (por ejemplo PGlite); esto NO equivale a scheduler operativo. Cada entorno real requiere verificar job activo e historial de ejecución. No se declara entrega de correo: proveedor/outbox siguen pendientes.

## Correo de feedback: worker Next.js, outbox y cambio de entorno

Se conserva el backend Next.js/Supabase aprobado: un worker POST de servidor usa una capacidad de máquina acotada para reclamar/finalizar filas privadas; Supabase Cron + pg_net lo despierta con un secreto independiente de Vault. No se agrega FastAPI, Edge Function ni Vercel Cron de minuto sujeto al plan. Brevo recibe texto genérico, sin contenido de feedback. Canal deshabilitado por defecto y separado del SMTP de Auth.

La idempotencia externa tiene TTL, no duración infinita: payload/key congelados, leases y reintentos auditados dentro de diez minutos; luego revisión sin reenvío automático. El cambio Preview→Production reveló un caso importante: congelar remitente/origen por sí solo permitiría enviar un retry antiguo con el remitente temporal. Se bloquea ese payload ante configuración distinta y queda `configuration_changed` para revisión, sin mutarlo ni enviarlo desde Production. Ver `EMAIL.md` para configuración y límites verificados.

## Correo: bloqueo de IP de Brevo — 17/10/2026

- Se desactiva el bloqueo de IP para API de Brevo (ajuste de cuenta) porque Vercel no tiene egress fijo. Se descartan IPs puntuales (inestables) e IPs estáticas pagas de Vercel. Riesgo y mitigaciones en `EMAIL.md`.

## Seguridad web: Content-Security-Policy — 17/10/2026

- Se agrega CSP en `next.config.ts` como **`Content-Security-Policy-Report-Only`**: no bloquea nada; las violaciones aparecen en la consola del navegador. Orígenes: `'self'` y el origen de `NEXT_PUBLIC_SUPABASE_URL` (HTTPS y WSS para Realtime). `frame-ancestors 'none'`, `object-src 'none'`.
- `'unsafe-inline'` en scripts/estilos es necesario hoy para Next.js sin nonces; endurecer con nonces es mejora posterior.
- Gate de Production: recorrer Preview (login, editor, subida, en vivo, feedback, PWA) sin violaciones y cambiar el header a `Content-Security-Policy`.
- **Actualización 17/10/2026:** recorrido hecho y header cambiado a `Content-Security-Policy`. La única violación propia era la prueba `new Function` de zod v4 (no rompe nada porque zod usa otro camino), y se evita con `z.config({ jitless: true })` en `providers.tsx`. El toolbar de Vercel (`vercel.live`) se permite en `script-src`/`frame-src` solo con `VERCEL_ENV=preview`; en cualquier otro entorno `frame-src 'none'`.

## Altas de usuarios: limpieza ante fallo — 17/10/2026

> **Reemplazado:** no seguir la instrucción de borrado de este apartado. La [corrección posterior](#corrección-de-compensación-de-cuentas--17102026) conserva la cuenta Auth y exige reconciliar la membresía. Se mantiene el texto original solo como historial.

- Si `register_invited_member` falla después de crear/invitar la cuenta en Auth, `provisionUser` elimina esa cuenta con el cliente privilegiado de servidor (`error=membresia`, se puede reintentar con el mismo correo). Si el borrado también falla, `error=membresia-huerfana` pide eliminarla desde Supabase Auth. Una invitación ya enviada queda con enlace inválido.

## Validación de acciones de administración — 17/10/2026

- `approveMember`, `linkPerson`, `suspendMember`, `grantPermission` y `revokePermission` validan con zod (`src/lib/auth-validation.ts`): UUIDs, rol (`admin/planner/leader/member`) y permiso (enum `permission_action`) antes de consultar la base; entrada inválida → `error=datos`. La autorización real sigue en RPC/RLS. Si se agrega un valor al enum SQL, actualizar `permissionActions`. Tests: `tests/admin-input.test.ts`.

## Editor: movimientos durante un guardado — 17/10/2026

- Antes, un arrastre/teclado/botón de mover mientras había un guardado en curso se ignoraba en silencio. Ahora se **encola**: se muestra de inmediato (optimista) con el aviso "Movimiento en cola" y, al terminar el guardado, los movimientos encolados se aplican en orden sobre el snapshot persistido (versión nueva, nunca la vieja) y se guardan en una sola operación. Se identifican por `clientKey`, que es estable entre guardados.
- Si el guardado en curso falla, el rollback también descarta los movimientos encolados y se informa. Solo los movimientos se encolan; guardar/publicar manual mientras hay un guardado en curso sigue sin duplicarse.

## Infraestructura y resiliencia tras pruebas de estrés — 17/10/2026

- **Región de funciones:** `vercel.json` fija `"regions": ["gru1"]` (São Paulo), igual que Supabase. Antes las funciones corrían en `iad1` (Washington) y cada página cruzaba varias veces entre continentes. Se aplica en el próximo deploy.
- **Modo en vivo, lecturas directas a Supabase:** la consola lee `get_live_snapshot` desde el navegador (RPC con RLS) en vez de la server action `readLive`, para no concentrar el tráfico de muchos dispositivos detrás de una IP compartida en funciones de Vercel (riesgo de mitigación automática). Las operaciones (`operateLive`) siguen siendo server actions con requestId y versión. El polling es de 10 s sin Realtime y de 45 s con Realtime sano; el refetch disparado por Realtime tiene un jitter de 0–2,5 s. Un error de transporte de supabase-js (sin `code`) se trata como corte de red: bloquea los controles y conserva la última lectura. La E2E de respuesta tardía ahora intercepta `**/rest/v1/rpc/get_live_snapshot`.
- **Doble envío:** los formularios con server actions usan `SubmitButton` (`useFormStatus`). Mientras se envía, todos sus botones quedan deshabilitados y el que se tocó muestra "Guardando…", para evitar errores de "conflicto" por doble toque.

## Corrección de compensación de cuentas — 17/10/2026

Reemplaza la decisión anterior de borrar Auth si falla la membresía. `inviteUserByEmail` puede devolver una cuenta pendiente preexistente, y un error de transporte del RPC no demuestra rollback. **No se borra Auth automáticamente ni en invitación ni en alta directa.** Ante error devuelto o lanzado se conserva identidad y cualquier membresía posiblemente confirmada; la UI exige revisión administrativa en Supabase. No se aconseja borrar cuentas ni se oculta el fallo como éxito. La revisión consiste en comprobar, en el proyecto correcto, la cuenta por correo y su fila de membresía: si existe, no repetir cambios destructivos; si falta, un administrador confiable debe reconciliar únicamente la membresía de esa organización. No se reenvían invitaciones ni se aprueba acceso automáticamente.

## Herramientas de estrés — propiedad y resultados

El setup crea PGDATA con `mkdtemp`, rechaza `PGDATA_DIR` heredado y limpia solo el directorio de su ejecución, después de detener su servidor. Las ráfagas exigen el número exacto de éxitos y solo admiten conflictos explícitamente previstos. Despacho exige destinatarios positivos y conteos exactos de solicitudes/usuarios/notificaciones; un error de preparación o una aserción fallida produce salida no cero. Estrés SQL secuencial no sustituye E2E de la cola del editor.

## Mejora del editor desktop autorizada — 17/10/2026

El propietario autorizó implementar las mejoras de la referencia recopilada, posponiendo el rediseño móvil. Se conserva la identidad petróleo/azul y tipografía actual: no se clona marca, banner ni código de Tecnoiglesia. Desktop concentra cabecera compacta, resumen de horarios, cronograma y detalle lateral; alta mediante selector de tipos configurables y nombre/duración antes de agregar al borrador. Navegación por secciones abre los paneles de la misma actividad sin crear fuentes de datos duplicadas ni ocultar catálogos según heurísticas.

Iconos/descripciones y apertura sugerida de contenido usan indicios del nombre solo como presentación: nunca determinan schema, permiso o entidad obligatoria. Búsquedas locales sobre catálogos autorizados, incluidas canciones por título/artista; se conservan IDs y selecciones aunque el filtro las oculte. Campos personalizados/paralelas y relaciones normalizadas siguen disponibles. No se agregan PDF, rich text, playback, duración objetivo ni columnas nuevas.

Se mantienen sensores/estrategia dnd-kit, cola/versiones/rollback y publicación separada. Se mejora feedback del arrastre y anuncios en español; reduced-motion evita transición. Advertencia para recarga/cierre y enlaces que abandonan cambios pendientes. No se promete bloqueo universal de navegación programática/historial SPA. El indicador de navegación usa `useLinkStatus` dentro de enlaces: **no** un `loading.tsx` superior, porque una prueba real detectó que ese boundary convertía el 404 de una ruta restringida en 200 de streaming. Conservar guards y respuestas verificables, no relajar las pruebas por una mejora visual.

## Directorio y equipos — autorización del 18/10/2026

El propietario aprobó adoptar la organización de la referencia visual: Personas, Equipos e Invitaciones/accesos, búsqueda/filtros, etiquetas y detalle por equipo, conservando el estilo de Crono Unidos. No cambia el alcance de identidad: las personas pueden existir sin cuenta; pertenecer a un equipo y tener un rol funcional no otorga acceso a la app. Los estados de cuenta y accesos quedan restringidos a administración y el circuito existente de invitaciones/aprobación. No hay enlace abierto, presencia online, fotos ni contactos adicionales. Los conteos son de datos visibles por RLS, no métricas globales obtenidas con privilegios. Detalle en `DIRECTORIO-EQUIPOS.md`.

## Consulta primero y UX mobile — autorización del 18/10/2026

El propietario autorizó comenzar el código tras aprobar recorridos escritos: equipos primero con pestañas Integrantes/Roles, alta múltiple a pantalla completa y ficha de persona previa a editar; cronograma compacto con detalles casi a pantalla completa, navegación por niveles y edición separada. Mobile usa handle exclusivo sin flechas permanentes; desktop conserva flechas y se mantienen accesibilidad, cola y rollback. Tocar una reunión abre consulta interna, no el editor ni una reducción a la agenda pública; publicado y borrador permanecen separados. Acuerdo y criterios completos en `MOBILE-UX.md`. La aprobación no equivale a implementación ni habilita Production.

## Ampliación autorizada — Google y enlaces multimedia, 18/10/2026

El propietario autorizó incorporar acceso con Google (excepción nueva a la exclusión inicial del MVP), completar los wireframes y revisar salida a Production. Google se implementa a través de Supabase Auth/PKCE, conservando aprobación y RLS; solo identidad básica, sin pedir Drive, contactos ni acceso offline. La activación remota y prueba real requieren el cliente OAuth de Google del propietario, sin secretos por chat.

Se amplía la biblioteca de canciones existente con URLs explícitas de Spotify/YouTube, validadas también en base. Drive/Canva se abren como enlaces HTTPS de recursos; no es sincronización de cuentas, importación, permisos automáticos ni subida al proveedor externo. Los archivos locales conservan Storage privado y límites actuales. APIs/MCP de ProPresenter y WhatsApp quedan expresamente para después, fuera de esta entrega. La guía visual permanece una propuesta aislada hasta aprobar la implementación en pantallas reales.

## Marca y matriz aprobadas — 18/10/2026

El propietario cambia el nombre visible a **Crono US** y aprueba llevar el wireframe de matriz a la app real: tabla densa desktop, selector de reunión y roles en mobile, leyenda textual. Se conservan las reglas de cobertura, RPC, RLS y acceso existentes. Nombre visible de app/PWA/correos y estudio actualizado; identificadores inmutables, repo, dominios, slug de organización, direcciones remitentes y secretos se conservan para no romper conexiones. Historial y capturas anteriores conservan el nombre original. Google debe mostrar Crono US cuando se complete la marca OAuth.

## Dominio propio y DNS — 18/10/2026

El propietario elige **`https://unidos.digital/crono`** y administrar DNS en Cloudflare, conservando GoDaddy como registrador. Se prepara primero una zona Free con los registros actuales sin proxy y sin cambiar la delegación. No se usa Cloudflare como proxy inverso para evitar adaptar la app: `/crono` requiere revisar Next.js, Auth, recursos y alcance PWA antes del despliegue. El corte DNS y el apuntado a Vercel quedan pendientes de inventario completo, verificación y coordinación; no habilitan Production ni cierran los gates restantes. Evidencia y rollback en `DOMINIO-UNIDOS-DIGITAL.md`.

## Prefijo opt-in sin interrumpir Preview — 18/10/2026

Se implementa soporte `/crono` detrás de `NEXT_PUBLIC_BASE_PATH` de compilación, vacío por defecto para conservar la Preview raíz. APP_URL debe coincidir con esa base; no se deriva del Host enviado por el usuario si hay URL canónica válida. Next gestiona Link/router/redirect de páginas/acciones; URLs nativas y callbacks HTTP usan helpers explícitos. Manifest/worker quedan limitados a `/crono/`, sesiones a path `/crono` y cachés públicas al namespace del alcance; logout/activación no borran datos de otras apps. La barra final de inicio es necesaria para permanecer en scope PWA. Correo/outbox conserva base completa y el guard de reintentos congelados. Cambios remotos de Auth/Vault/Preview requieren coordinación antes del corte; sin cambio DNS ni habilitación Production.

## Reparaciones UX autorizadas — 20/10/2026

El propietario autoriza cerrar los cuatro P2 y dos P3 de la auditoría complementaria, documentar y commitear. Se preserva la identidad aprobada y se evita poner nombres de personas en URLs. Preferencias nominales solo de pestaña por cuenta/organización, limpiadas al salir; filtros no nominales compartibles. Guardados del directorio permanecen en contexto con feedback accesible y valores conservados. Selector de bloques tiene foco no textual móvil por cada paso y búsqueda/nombre en desktop. Meta del navegador sigue tema efectivo. No hay nuevo sprint, migración, permiso, integración o promoción de Production. [Evidencia](archivo/UX-HARDENING-2026-10-20.md).

## Navegación: consultas de acceso paralelas — 20/10/2026

Aprobado optimizar la demora sin quitar controles: después de `getUser`, membresía y perfil se consultan con `Promise.all`; conservan usuario, filtros, aprobación, errores cerrados y caché React solo por request. No se agrega caché compartida ni se omite validación del proxy. Test determinista de tres fases de 40 ms: 120→80 ms; prueba de concurrencia rojo/verde y 43 tests Auth aprobados, regresión autenticada 41 aprobadas/1 no aplicable. No equivale a una mejora porcentual garantizada de latencia real. Revertible solo en `src/lib/auth.ts` y su test, sin migraciones ni cambios de RLS.

## PWA: lectura de caché sin recreación tras logout — 20/10/2026

Dos pasadas de prefijo detectaron que una lectura tardía de iconos podía recrear la caché pública borrada por logout: `caches.open` también escribe al crear el contenedor. Las lecturas de shell/fallback usan `caches.match` con `cacheName` exacto; solo instalación crea la caché. Cache miss de iconos usa red y fallback ausente devuelve 503; ninguna búsqueda en cachés de otras apps. Diez tests PWA aprobados (dos regresiones rojo/verde root y `/crono`) y prefijo completo 8/8 tras fix, sin cambiar aserciones ni timeouts. Revertible solo en `public/sw.js` y tests PWA; no cambios de scope, datos privados ni RLS.

## Contactos autorizados — 20/10/2026

Correo/teléfono opcionales separados del directorio de nombres y de la identidad Auth. Administración y planificación: lectura organizacional y edición. Responsables: lectura únicamente de personas de sus equipos mediante permisos existentes; sin edición de contactos. No crear/vincular cuentas automáticamente ni enviar comunicaciones. Validación y activación descritas en `CONTACTOS-DIRECTORIO.md`.

## Activación de contactos aprobada — 20/10/2026

El propietario autorizó la migración aditiva en Supabase compartido y el despliegue Preview, más actualización documental. Aplicados y verificados; aplicación Production sin promoción. No implica permiso para enviar invitaciones o mensajes, crear cuentas ni ampliar funcionalidades. Detalle en `CONTACTOS-DIRECTORIO.md`.

## Alcance de alta y Editor confirmado — 21/10/2026

> **Reemplazada en parte (03/11/2026, slice 9):** el alta ya no pide un perfil de cinco valores ni ofrece Editor; ver «Solicitudes de acceso en el modelo nuevo». Se mantiene que el acceso de aplicación es opcional y solo de administración.

Alta en una superficie con datos/contactos, varios equipos y varias funciones por equipo, más acceso de aplicación opcional reservado a administración. Editor solo modifica cronogramas y contenidos: no administra cuentas, permisos ni contactos. No renombrar Planificador ni reutilizar su acceso a contactos para simular Editor. Equipo/función sigue independiente del acceso Auth; guardar persona no envía invitaciones ni aprueba cuentas. Confirmados los requisitos; la interacción propuesta y cambios técnicos siguen sin implementar. Ver `briefs/ALTA-UNIFICADA-2026-10-21.md` y `UX-SKILLS-REVIEW-2026-10-21.md`.

## Evolución aprobada — checkpoint local 21/10/2026

Dirección de alta unificada aprobada. T1 Editor/contactos separado y T2 funciones habituales normalizadas implementados **solo localmente**; [contrato Editor](producto/EDITOR-CONTACTOS-2026-10-21.md), [funciones y pruebas](producto/FUNCIONES-EQUIPO-2026-10-21.md). Editor puede elegir responsables existentes dentro del cronograma, no administrar directorio/contactos/cuentas/permisos; los grants anteriores no se revocan al aprobar otro preset. Planificador conserva contactos vía `manage_contacts`; responsable mantiene lectura de su equipo.

Alta unificada, selector múltiple, invitación recuperable y resto de mejoras visuales aún pendientes; no hay nueva UI de funciones ni cambio de tokens. Ver `STATUS.md` para el cierre local 385 tests/41 suites y 127 E2E aplicables. Tres migraciones locales, ninguna compartida/remota; Production intacta y aceptación física PWA/piloto pendiente.

## Modo en vivo v2 — aprobado por el propietario el 22/10/2026

- «Ahora» en azul claro y «Sigue» en lila claro, siempre con etiqueta escrita; el ámbar queda para alertas de cobertura.
- Durante la reunión no se muestran estados de confirmación; solo antes de iniciar, un aviso con no disponibles y sin responder.
- Hasta 3 personas se nombran; con más, resumen por equipos.
- La nota destacada es un campo nuevo y corto («Indicación para en vivo», máx. 140), no las notas privadas. _Reemplazado el 27/10/2026: una indicación por área más una general de Producción (ver «Modelo simplificado de acceso»)._
- La vista escenario no muestra notas, indicaciones, archivos ni confirmaciones. _Precisado el 09/12/2026 (`e7b695f`, opción 8): la tarjeta «Sigue» de la vista escenario muestra la indicación de la siguiente actividad (hasta tres líneas), solo a quien puede abrir «Ver indicación del bloque». Las demás notas, los archivos y las confirmaciones siguen sin mostrarse._
- Mensajes en vivo solo dentro de la app (sin push), enviados por quien opera en vivo, a escenario, a todos los equipos o a uno, destinados a las personas asignadas en esa reunión.
- Archivos visibles solo con `read_content`: ver la agenda no implica ver contenidos.
- Puntualidad: una actividad está a tiempo si duró hasta 1 minuto más de lo previsto; el tablero entre reuniones queda para después.

## Campos obligatorios — 26/10/2026

El propietario eligió marcar los dos casos: asterisco rojo (`var(--danger)`) en la etiqueta de cada campo obligatorio y «(opcional)» en los opcionales, con la leyenda «Los campos marcados con * son obligatorios.» al principio de cada formulario que tenga uno. El asterisco es `aria-hidden`: el lector de pantalla anuncia «obligatorio» por el atributo `required` del control. Una casilla de confirmación obligatoria lleva el asterisco pero no exige la leyenda; un grupo de opciones lo lleva en su `legend`. Usar `RequiredLabel`, `RequiredMark` y `RequiredLegend` de `src/components/ui/required.tsx`; `tests/e2e/required-fields.ts` lo comprueba.

## Decisión 1 del plan 26/10/2026 — iniciar el vivo no invalida el editor

- **Decidido por el propietario el 26/10/2026:** `transition_live('start')` ya no incrementa `meetings.version`. Un editor abierto antes del inicio puede seguir guardando su borrador, como ya decía Sprint 4; publicar o cancelar una reunión iniciada sigue bloqueado por `private.guard_started_meeting`.
- Implementado en la migración nueva `20261028090100_live_start_keeps_editor_version.sql` (la migración de Sprint 4 no se editó). Reemplaza la intención del comentario «Invalidate editors opened before the live freeze» de `sprint4_live_operations.sql:78-79`. El cierre del vivo conserva su incremento.

## Paso 5 del plan 26/10/2026 — control del vivo y motivo de rechazo

- **Control único del vivo:** quien inicia la reunión es el controlador. Los demás operadores miran y pueden tomar el control tras una confirmación explícita; el traspaso queda registrado. Un controlador puede ceder sin dejar el vivo en manos de nadie: con el control libre, cualquier operador con `operate_live` puede avanzar. Es el modelo de Planning Center LIVE, sin permisos finos nuevos (la matriz C01–C62 sigue congelada).
- **Motivo al rechazar:** obligatorio (3 a 300 caracteres) para «No disponible»; privado, visible para planificación y líderes solo a través del aviso. Cambia el contrato de `respond_assignments`/`confirm_assignment` (parámetro opcional `p_reason`). Elegido por el plan (modelo Elvanto); no se pidió confirmación aparte al propietario.

## Decisiones abiertas cerradas — 27/10/2026

- **Motivo de rechazo en el historial:** el propietario decidió conservarlo al volver a confirmar. Hoy se borra; falta implementarlo (requiere una migración nueva).
- **Broadcast del vivo:** sigue siendo solo un aviso de «hay algo nuevo»; cada cliente pide el snapshot. Se revisa con las mediciones del piloto físico (objetivo p95 ≤ 1 s).
- **Correo:** queda apagado. El resumen diario no se hace por ahora.
- **Escenario:** la información sale de las notas de cada bloque del programa, sin módulo propio.

## Compartir programa — 28/10/2026
- **Permiso:** generar cualquiera de los dos PDFs requiere `can_edit_meetings` (Admin o el grant de planificación de toda la organización que hoy representa a Producción). Supuesto hasta que U1 esté en `main`; el rol especial Producción del PR #21 deriva esos mismos grants.
- **Campos apagados:** el nombre del bloque no se puede ocultar; todos los demás campos de A56 sí. Con todo apagado el PDF del equipo es la lista ordenada de bloques. Resuelve lo que A56/A57 dejaban abierto.
- **Generación:** el archivo PDF lo escribe un generador propio sin dependencias (texto, líneas y logo JPEG opcional). No se agregó librería de PDF.
- **PDF público:** no tiene opciones; replica la lista segura de `public_agenda` (sin el título interno de la reunión) y no hereda configuración del PDF del equipo.

## Slice vertical Multimedia (U2 + U3 + U4 + preparación de área) — 28/10/2026

- **Un área es un `team`.** El slice se escribió para Multimedia pero es genérico por `team_id`: sumar Música, Sonido o Stream no requiere cambios de esquema.
- **Menú por rol (U2):** `src/lib/nav.ts` decide qué mostrar; no concede nada (cada RPC y página decide). La barra inferior queda en tres pestañas más «Más»; el lateral de escritorio lista todo lo autorizado, sin «Más» (A01, A60). Mientras no se conocen los roles (visita, sin conexión) se muestra el menú anterior. Producción ve Personas con la marca de solo lectura.
- **Tareas y estado (A19–A27, A35–A36):** todo se escribe por funciones SECURITY DEFINER. Cerrar una tarea: su responsable de cierre, el Responsable del área o Admin; Producción solo cuando la responsable no tiene cuenta («Listo · Producción»). Producción nunca cambia el estado del área.
- **A27 aplicado a este slice:** pertenecer al área no abre ninguna reunión; una tarea asignada abre las tareas, los bloques y las indicaciones del área **en esa reunión**. Consecuencia: un Colabora sin tarea en una reunión no ve nada de ella.
- **Indicaciones (U4):** se mantiene `live_note` como indicación general (la consola del vivo sigue leyéndola) y se refleja en `block_indications` con autor; las de área viven solo en esa tabla. Así no se migra ni se pierde ningún dato y el editor no cambia. La indicación general la edita Producción/Admin desde el editor existente.
- **Qué reinicia el área (decisión abierta, A11/A36–A39):** en este slice solo la edición de una tarea hecha (A22) y el trabajo nuevo en un área No interviene. **No se implementó** el reinicio por cambios de canción, letra o material visual; requiere el diseño técnico de comparación de versiones y queda para la siguiente unidad.
- **Equipo del área (U3):** el Responsable gestiona Colabora/Solo ve de cuentas aprobadas de su organización; no puede nombrar ni quitar responsables, ni a sí mismo, ni tocar roles especiales ni otras áreas. Colabora/Solo ve no derivan permisos (U1), así que no cambia `permission_grants`.
- **Limitaciones conocidas:** las reuniones creadas como serie no copiaban tareas de plantilla _(resuelto: `20261111090000_series_template_prep.sql`, la serie copia las tareas a cada fecha)_; no hay pantalla para escribir tareas ni indicaciones de área en las plantillas (`template_area_tasks` y `areaIndications` existen pero se cargan por datos); el aviso de tarea no se muestra por correo (A24: solo campana).
- Las migraciones se escribieron y probaron solo en PGlite; no se aplicaron al Supabase compartido con Production.

## Auditoría de permisos de Música y Multimedia — 10/12/2026

Se leyó, rol por rol, qué puede tocar cada acceso y dónde lo hace cumplir el código (acciones del servidor, RLS y funciones SQL). Migración `20270103090000_permisos_musica_multimedia.sql` (falta aplicarla a producción), con pruebas en `tests/integration/permisos-musica-multimedia.test.ts`:

- **«Puede asignar» alcanza para asignar puestos:** la facultad trae también «consultar personas» en ese equipo (`staff_meeting_position` y `can_staff_meeting` piden las dos y la facultad solo daba una). Un Integrante con la facultad ve lo mismo del equipo que su Responsable.
- **Repertorio previo:** guardar, elegir reunión y reintentar el compartido pasan a ser del Responsable de Música y Administración (publican igual que `share_repertoire`). Ver la lista y descartar uno en espera siguen siendo de cualquier miembro de Música. _(Reemplazado el mismo día: publica cualquiera que escribe en Música; ver «Publicar el repertorio».)_
- **`role_code` de las funciones** (el que decide quién recibe el aviso de letras): solo Administración lo crea o lo cambia; quien edita funciones sigue pudiendo cambiar el nombre y crear funciones sin código.

- **«Puede asignar» se divide en dos facultades (decidido por el propietario, 10/12/2026):** «Asignar puestos» (`assign`: poner personas en puestos, pedir disponibilidad, proponer reemplazos) y «Manejar integrantes del equipo» (`manage_members`: sumar y quitar de la nómina, lo que da o quita el acceso, como decidió el 05/12). La segunda arranca apagada, no existe en Programa y no crea ningún permiso aparte; la da el Responsable del equipo o Administración. Sumar o quitar de la nómina pasa a pedir permiso de «asignar» en toda la organización (Administración, Programa), ser Responsable de ese equipo o tener la facultad nueva en ese equipo. Migración `20270103100000_facultad_manejar_integrantes.sql`. Nadie recibe la facultad nueva por defecto: quien tenía «Puede asignar» sigue asignando puestos y deja de poder sumar y quitar gente hasta que su Responsable le active «Manejar integrantes».

Queda sin decidir (en PENDIENTES): que el Integrante escriba en Música y Multimedia sin facultad. _Resuelto el 10/12/2026: sigue escribiendo, con registro y deshacer; ver «Registro y deshacer en Música y Multimedia — 10/12/2026»._

## Equipos: lista y acceso van juntos — 05/12/2026

Decisión del propietario: «Quitar del equipo» saca a la persona de la lista y le quita el acceso; sumar a alguien con cuenta le da acceso de Integrante. Se mantiene que un Responsable no quita Responsables ni se quita a sí mismo. Sumarse a uno mismo asignando no da acceso.

Aplicado también al aprobar (14/12/2026, `20270206100200`): quien tiene acceso de Integrante en un equipo entra en su lista al vincularse o crearse su persona. Reemplaza, solo para ese cargo ya concedido, «vincular identidad no agrega pertenencias» del 05/11/2026.

## Paso 5 — repertorio compartido, material y pedidos — 28/10/2026

Decisiones de construcción dentro de lo ya aprobado el 27/10 (no hay reglas de producto nuevas):

- **Repertorio por reunión, aparte del editor:** vive en tablas propias keyed por `meeting_blocks.client_key`, así sobrevive a cada revisión del editor. Integrarlo al programa principal y al vivo es del paso 6.
- **Qué ve cada quien:** cualquier miembro de Música (incluido Solo ve) ve el borrador (canciones, orden, tonos, letras y playlist); las notas internas solo las ven quienes escriben en Música (Responsable, Colabora) y Admin, igual que en `song_private`; los cifrados, ellos y Sonido (corregido el 30/12/2026: Sonido los lee desde el 26/11/2026). Desde el 30/12/2026 Coordinación también lo lee «En preparación» y Transmisión lee lo mismo que Multimedia ([ver](#qué-ve-cada-rol-siete-ajustes--30122026)). Cualquier miembro de Multimedia ve canción y letra «En preparación», sin cifrados, notas, tonos ni playlist. El resto de la audiencia de la reunión ve solo la copia compartida. Pertenecer a un área sin estar en la reunión no abre la copia (A27), salvo Multimedia, que es el destinatario del material.
- **Compartir:** solo el Responsable de Música o Admin; se bloquea cuando existe el estado del vivo; volver a compartir avisa con el detalle de canciones agregadas, quitadas y cambiadas; editar no avisa.
- **Material:** Nuevo/Preparado por bloque. Cambia a Nuevo (con aviso a Responsable y Colabora de Multimedia) solo si se modifican canciones, orden, letra o material visual; cifrados, notas privadas, tonos y playlist no lo reinician. Si ya estaba en Nuevo no se vuelve a avisar.
- **Grupos y especiales:** hasta que el paso 6 cree el modelo de grupos, la canción y la letra para Multimedia las carga Producción/Admin o la persona asignada a ese bloque.
- **Enlaces en notas:** Música, Multimedia y Producción agregan enlaces `https` por bloque (Canva, Drive, archivos); Crono solo guarda y abre el enlace.
- **Pedidos:** envían responsables de área, Producción/Admin y el pastor (Consulta); destinatario un área o el pastor; los responden Responsable o Colabora del área (o el pastor); la primera respuesta cierra; leen emisor, destinatarios y Producción/Admin. Colabora y Solo ve no envían.
- **A11/A36/A39:** el gancho `private.on_music_relevant_change` reinicia Música y Multimedia a Pendiente en `meeting_area_state` al compartir el repertorio (`20261030110500`).
- **Seguridad:** hallazgo de las pruebas: `area_level` devuelve NULL sin rol y `not (NULL)` no lanza, por lo que las comprobaciones se envuelven en `coalesce(..., false)`.
- **`area_key`:** se asigna comparando el nombre sin tildes, mayúsculas ni espacios sobrantes («musica», « MULTIMEDIA »); si el nombre es otro, el equipo queda sin clave y el área no funciona hasta asignársela. Nunca se repite en una organización.

## Correcciones de QA sobre A11 y A35 — 29/10/2026

- **A11 retenido:** un área reiniciada por un cambio de Música queda Pendiente (`meeting_area_state.review_pending`) hasta que su Responsable o Admin la fije con `set_area_state`; la promoción automática a Lista no aplica mientras esté retenida. Solo reinicia si el repertorio compartido cambió (canciones, orden, tono, letra o playlist).
- **A11 aviso:** los Responsables de las áreas reiniciadas (menos quien compartió) reciben `area_reset` con agregadas/quitadas/cambiadas.
- **A35 acotado (decisión del propietario):** Producción cierra una tarea solo si hay un responsable designado sin cuenta; sin responsable, cierran el Responsable del área o Admin.
- **`songs.lyrics`:** solo Música (Responsable/Colabora) y Admin; los demás titulares de `plan` conservan el resto de las columnas.

## Aislamiento de la copia offline — 29/10/2026, reparación solo local

- Un único registro en IndexedDB no acredita quién usa el dispositivo. El lector estático ahora exige coincidencia exacta de usuario y sincronización entre copia, marcador de cookie emitido por el endpoint con acceso aprobado y habilitación local. No lee tokens de Supabase. Estos marcadores **no son credenciales**, no reemplazan RLS ni autorizan API.
- Un cambio de identidad o logout revoca antes de enviar el formulario; las acciones/callbacks de Auth revocan también en servidor. Una generación de cookie separada y una generación local impiden que una respuesta ya en vuelo vuelva a habilitar la copia anterior. Ante 401 se revoca la generación y se intenta borrar la copia sin borrar una sesión local más nueva.
- El lector abierto limpia lo mostrado al ocultarse/salir de la página y revalida al volver, al cambiar storage y cada segundo (las cookies no emiten eventos de storage). Si faltan marcadores, son ambiguos o cookies/storage están bloqueados, no muestra datos. Las copias anteriores necesitan una sincronización online nueva; no se las autoriza por migración implícita.
- Se mantiene la lista mínima de campos, solo lectura y caducidad de siete días. Al montar, reconectar o volver a una pestaña online se consulta aprobación otra vez, aunque la copia sea reciente. **No se promete revocación remota instantánea sin conexión ni cifrado/borrado forense del almacenamiento.** Un dispositivo compartido debe cerrar sesión y confirmar limpieza.
- Service worker `v6`: actualiza el lector estático; no cachea documentos autenticados ni agrega operación offline. Una pestaña con código viejo no queda certificada hasta actualizarse; aceptación PWA/multidispositivo pendiente. Sin migraciones ni cambios remotos.

## Marcas laterales de estado — 30/10/2026

- Se conservan las marcas laterales de color en cobertura (`[data-coverage]`) y avisos sin leer (`.notice-item.unread`). Señalan estado y siempre van acompañadas de texto; no son decorativas. Decisión del propietario tras la segunda crítica Impeccable.

## Roles por equipo · slice 1, seguridad de equipos — 03/11/2026

- **Equipos base inmutables.** Un equipo con `area_key` no se renombra, no se archiva y no se borra, ni siquiera por Admin; la clave tampoco cambia una vez puesta. Los cinco equipos base son parte del modelo de roles y los usan los permisos y el material; si cambiaran de nombre o desaparecieran, se rompería el acceso de sus Responsables. Cambiarlos es trabajo de migración (contexto de sistema).
- **`area_key` solo la asigna Admin, y una sola vez.** Antes cualquiera con `edit_roles` sobre el equipo (el Responsable) podía ponerla o cambiarla por RLS. Quien tiene `edit_roles` global tampoco puede insertar un equipo con una clave ajena; un nombre estándar sigue recibiendo su clave solo.
- **Auditoría de quién suma a quién.** `team_memberships.added_by` y `added_at` quedan fijados por la base y no por el cliente. Motivo: sumar a una persona a un equipo le da al Responsable lectura de sus datos del equipo; ahora queda registro de quién lo hizo.
- **Aclaración sobre contactos.** Hoy el Responsable de un equipo ya lee los contactos de sus integrantes (`contact_read`). Eso es lo que decidió el propietario para cumpleaños, nota y datos (los ven Admin, Responsable de Programa y el Responsable del equipo de la persona); este slice no lo amplía.
- No se agregó `program` al check de `area_key`: es el slice 4.
- Al intentar editar o borrar un equipo base la interfaz muestra el motivo del rechazo (decisión del propietario, 03/11/2026), en vez del mensaje genérico de «No se pudo guardar».

## Roles por equipo · slice 2, permiso `publish` — 03/11/2026

- **`publish` quedó reservado en la base, sin uso, en este slice (el slice 3 lo hace cumplir, ver abajo).** Se agrega a `permission_action` en una migración propia (`20261103090100`), como en el precedente de `edit_schedule`: un valor nuevo de enum no puede usarse en la misma transacción. En este slice ningún preset lo otorgaba ni nada lo chequeaba, así que el comportamiento no cambiaba.
- **La separación de «editar» y «publicar» va en el slice 3.** Ahí se decide quién recibe `publish` y qué funciones lo exigen; este slice solo asegura que el valor exista y que el servidor lo acepte como permiso válido.
- **No se ofrece en el formulario de permisos sueltos.** Daría una opción que no hace nada hasta el slice 3.

## Roles por equipo · slice 3, editar y publicar son permisos distintos — 03/11/2026

- **Quién publica hoy (verificado en el código, no supuesto).** `publish_revision` exigía solo `private.can(org,'plan')` y `publish_editor_snapshot` lo hereda (antes pasa por `save_editor_snapshot` → `editor_allowed`). Ninguna otra función mueve `published_revision_id` ni marca `published_at`. `plan` sin equipo lo tienen: Admin (por `administer`), el preset Planificador (`approve_member`), el preset Editor (`approve_member`, mientras exista) y Producción (`save_member_access`). Un `plan` con `team_id` nunca alcanzó (`private.can` sin equipo no lo cuenta), así que no publicaba y no recibe `publish`.
- **`publish_revision` exige `plan` y `publish`.** Con `plan` pero sin `publish` falla con «Publish permission required» (distinto de «Forbidden», que sigue para quien no tiene `plan`); como `publish_editor_snapshot` corre en una sola transacción, el rechazo también deshace el guardado del borrador. Editar el borrador sigue con `editor_allowed`, sin `publish`.
- **Nadie pierde hoy lo que ya podía hacer.** La migración `20261103090200_publish_permission_enforced` copia a `publish` todo grant org-wide de `plan` (con su `source`, para que el resync de Producción lo siga siendo suyo). Los presets quedan así: Planificador, Editor y Producción reciben `publish`; Admin no necesita fila (`administer` lo satisface); Responsable, Colabora/miembro y Consulta no lo reciben. Un Editor o Colabora nuevo **no** recibe `publish` por defecto desde ninguna ruta salvo los presets Editor y Planificador, que lo traen porque hoy ya publican.
- **Producción (`save_member_access`).** `publish` entra al paquete `production` con `source = 'area_role'`; al quitar el rol especial se retira junto con `plan`.
- **Decisión de producto abierta (parcialmente resuelta en el slice 5: el Responsable de Programa conserva `publish` y el Colabora no; el resto sigue abierto).** Cuando llegue el slice 5 (Producción se vuelve Responsable de Programa) y el slice de «Enviar a revisión», hay que confirmar quién conserva `publish`: lo razonable es el Responsable de Programa y Admin, y el Colabora de Programa solo prepara. Este slice no lo decide: solo separa el permiso.
- **Interfaz.** El editor consulta `can_publish_meetings` y deja «Publicar» deshabilitado, con el texto «No tenés permiso para publicar. Podés guardar el borrador; quien publica lo revisa y lo publica.». El resumen de acceso («Puede publicar») pasa a exigir `plan` y `publish`. El formulario de permisos sueltos ofrece «Publicar cronogramas» para que Admin pueda dárselo a alguien. La limpieza general de `plan` (unas 106 comprobaciones) **no** se toca aquí.

## Roles por equipo · slice 4, área base Programa — 03/11/2026

- **Programa es el quinto equipo base** (`area_key = 'program'`), con el mismo candado del slice 1. Reemplaza al rol Producción (L1, L3 del feature).
- **Siembra sin duplicar (auditoría L3 (i)).** Para cada organización existente se reutiliza el equipo cuyo nombre normalizado coincide (minúsculas, sin tildes, sin espacios sobrantes), se le asigna la clave y se conserva su ortografía; solo se crea el que falta. Se aplica a las cinco áreas, no solo a Programa. Un equipo base archivado vuelve a activo porque S12 prohíbe archivarlo.
- **Organizaciones nuevas.** No hay en el código ni en las migraciones una forma de crear organizaciones, así que no se puso un trigger (chocaría con las fixtures y con `unique(org_id,name)`). Se deja `private.ensure_base_teams(org)` idempotente; quien cree una organización la llama.
- **(Reemplazado en el slice 5: `is_production` y `user_is_production` ya responden por el Responsable de Programa.)** **Predicado nuevo, sin cambiar permisos.** `private.is_program_responsible` / `user_is_program_responsible` leen `area_roles` (`responsible`) en el equipo activo `program`. `is_production` y `user_is_production` quedan **sin tocar**: devuelven true exactamente a quien hoy tiene el rol especial Producción (o Admin). Hacerlos devolver también true para el Responsable de Programa daría permisos de Producción a quien hoy ya sea Responsable de un equipo llamado «Programa»; eso lo decide el slice 5, junto con la migración de cuentas. Hasta entonces el predicado nuevo no lo usa ninguna función.
- **Interfaz.** No hay listas de áreas replicadas en `src` (ni `area_key`): las pantallas leen los equipos de la base, así que «Programa» aparece como cualquier otro equipo. No se tocó ninguna pantalla.
- **Abierto (sin cambios).** Quién conserva `publish` cuando Producción pase a Programa (ver slice 3).

## Roles por equipo · slice 5, Producción y Editor dentro de Programa — 03/11/2026

- **Producción → Responsable de Programa.** Cada cuenta con `special_roles(production)` pasa a `area_roles(responsible)` en el equipo Programa y conserva exactamente su paquete (plan, assign, edit_roles, confirm, read_people, read_content, operate_live, publish), ahora derivado (`source='area_role'`). La fila de `special_roles` se conserva hasta que los slices siguientes y el 13 retiren la opción; varios Responsables de Programa son válidos.
- **Editor → Colabora de Programa, y los Editores pierden `publish`.** Solo quien tiene exactamente el paquete Editor (plan, edit_schedule, read_people, read_content, publish) y ningún rol especial. El Colabora recibe plan, edit_schedule, read_people, read_content **sin `publish`**: hasta el slice 6 (interruptores por área) y el 12 («Enviar a revisión») publicar es del Responsable (S5: «el responsable es el que termina de dar el ok»). Es un cambio visible para los Editores actuales; el respaldo permite revertirlo.
- **Conservador con lo ambiguo.** Quien tiene Producción **y** paquete Editor queda como Responsable y conserva `edit_schedule` suelto. Quien es Editor pero ya es Solo ve en Programa no se toca (listado como `editor_with_other_program_level`). Planificador, paquetes parciales o mezclados y grants sueltos no se tocan y quedan en `private.legacy_access_unmapped`.
- **Los Responsables que ya existían en un equipo «Programa»** (el slice 4 les puso la clave) reciben el paquete de Producción: el predicado y los grants van juntos, si no `is_production` daría verdadero sin los permisos. Es una ganancia de capacidad para esas cuentas, aceptada por el usuario el 03/11/2026.
- **Un solo dueño de los grants derivados.** `private.sync_org_derived_grants` más un trigger en `area_roles`: guardar acceso, sumar o quitar a alguien del equipo desde el área, o bajar el nivel, mantiene los grants al día; al quitar o bajar, se retiran.
- **Navegación sin cambios.** `nav-context` sigue leyendo `special_roles`, así que las cuentas migradas ven lo mismo. Un Responsable de Programa creado de cero (sin rol especial) todavía no ve el menú de producción: lo resuelve el slice 13.

## Roles por equipo · slice 6, interruptores por área — 03/11/2026

- **Seis interruptores por área, no por persona** (lista confirmada por el usuario): asignar, confirmar, ver personas, ver contenido, editar funciones y operar en vivo. Gobiernan al nivel Colabora de ese equipo. Siguen siendo solo del Responsable (no son interruptores): gestionar el equipo, aprobar tareas propuestas, nombrar Responsables, dar cuentas y contactos.
- **Quién los cambia:** Admin y el Responsable de ese equipo (no el de otra área, ni el Responsable de Programa en otras áreas, ni el Colabora, ni nadie sobre el suyo). Se registra quién y cuándo.
- **Defaults conservadores («arrancan activados lo que hoy ya pueden hacer»).** Fuera de Programa el Colabora no recibe ningún grant derivado, así que los seis arrancan apagados. En Programa el Colabora ya tenía `read_people` y `read_content` (slice 5): esos dos arrancan activos. **`assign` arranca apagado en Programa** aunque S5 diga que el Colabora «puede asignar»: hoy no tiene el grant y se eligió la opción más restrictiva; el Responsable o Admin lo enciende. `operate_live` arranca apagado en todas las áreas.
- **Nivel organización vs. equipo.** `private.can(org, permiso)` sin equipo ignora los grants con `team_id`, y `operate_live` se chequea sin equipo en unas 18 funciones (por ejemplo `transition_live`). Por eso `operate_live` se deriva siempre a nivel organización cuando el Colabora de algún equipo lo tiene activo (misma semántica que el Responsable de Programa: quien opera el vivo lo opera en toda la organización). Los interruptores del equipo Programa también son de organización, igual que el paquete del Responsable de Programa (las pantallas de Programa los chequean sin equipo). Los otros cinco interruptores de las demás áreas son grants con `team_id`, como los de sus Responsables.
- **El paquete fijo del Colabora de Programa** queda en plan y edit_schedule; `read_people` y `read_content` pasan a venir del interruptor (activos por defecto, sin cambio de estado inicial).
- **Un solo dueño** sigue siendo `private.sync_org_derived_grants`; cambiar un interruptor resincroniza a todo el equipo por trigger, y bajar de nivel o quitar a la persona retira los grants.
- **UI mínima** en «Equipo del área» (`/mi-area/equipo`): la sección «Interruptores del área» la ven y editan el Responsable de su área y Admin (que elige cualquier equipo activo). Quien no es Responsable ni Admin ve el rechazo existente. «Mi área» y la navegación son del slice 13.

## Roles por equipo · slice 7, control del vivo — 03/11/2026

- Mapeo de `transition_live`: «iniciar la reunión» = `start`; «cerrar la reunión» = `close`; el resto (`next`, `next_part`, `finish_block`) son pasos intermedios con `operate_live`. Solo Responsable de Programa o Admin inician y cierran.
- Ceder: destinatarios válidos = Admin, Responsable de Programa o Colabora de Programa, siempre con `operate_live` a nivel organización (el Colabora lo tiene solo con el interruptor activo). Quién cede no cambia: el controlador actual (o Admin) con `operate_live`.
- Tomar: la opción conservadora: `operate_live` Y ser ese delegado. Consecuencia: un Colabora de otra área con el interruptor activo puede operar pasos solo si no hay controlador distinto, pero no puede tomar ni recibir el control. Decidido por S8 (confirmado por la sesión principal, 03/11/2026): el vivo se cede a Responsable o Colabora de Programa o a Admin.
- El rol especial `production` suelto ya no habilita ceder ni tomar (los Producción migraron a Programa en el slice 5).

## Roles por equipo · slice 8, cumpleaños, nota y contactos — 03/11/2026

- Audiencia única (S10, L1): Admin, Responsable de Programa y Responsable del equipo de la persona. «Equipo de la persona» = un equipo **activo** donde la persona tiene fila en `team_memberships` y quien consulta tiene `area_roles.level='responsible'`. Una persona sin equipo la ven solo Admin y Responsable de Programa. Una sola función (`private.can_read_person_private`) gobierna cumpleaños, nota y contactos.
- Cumpleaños y nota en tablas propias (RLS filtra filas, no columnas). Día y mes obligatorios, año opcional; nota de hasta 280 caracteres, recortada; vacío = borrar.
- Quién escribe: la misma audiencia que lee (opción conservadora). Al crear una persona, quien tiene `assign` pero no vería a la persona recién creada (por ejemplo sin equipo propio) puede crearla pero recibe `Forbidden private data` si manda cumpleaños o nota.
- **Reemplaza** «contactos solo Admin» (decisión del 27/10) y la lectura de contactos por `assign`+`read_people` del equipo (20/10): un Colabora con esos interruptores leía contactos, contra S4 («solo Responsable»). Contactos: lectura según S10; escritura sin cambios (`manage_contacts`).
- Consecuencia, **confirmada por el usuario 03/11/2026: dejan de leer contactos**: quien solo tiene `manage_contacts` suelto (Planificador antiguo) o un líder con permisos de equipo sin fila en `area_roles` ya no lee contactos (y por RLS tampoco actualiza los que no ve; insertar sigue permitido). Se eligió el menor acceso; devolver la lectura a `manage_contacts` es una línea en la política.

## Solicitudes de acceso en el modelo nuevo — 03/11/2026 (slice 9, S1, S3, S11)

- **Qué pide el alta.** Un rol especial global opcional (`admin` o `consulta`) y una lista de niveles por equipo (`responsible`, `collaborator`, `viewer`), un nivel por equipo y solo en equipos de la persona que se está creando. Se guarda en `directory_access_requests.special_role` y `area_levels` (`[{"team": uuid, "level": "..."}]`, la forma de `save_member_access`). `requested_role` queda nullable y solo conserva las filas viejas. **Reemplaza** el perfil de cinco valores (`member`, `leader`, `editor`, `planner`, `admin`) del alta.
- **Quién.** Pedir y aprobar acceso sigue exigiendo `administer` (solo Admin); un Responsable no puede pedir ni aprobar ningún nivel, Responsable incluido (S3). `editor`, `planner` y `production` ya no se pueden pedir.
- **Cómo se aprueba.** `approve_directory_access` llama a `save_member_access` con lo pedido; el resultado es idéntico a guardarlo desde el editor de accesos. No usa los presets de `approve_member` (que queda intacto para cuentas ya existentes). Si la cuenta invitada ya tiene rol especial o niveles, se rechaza (`Access already defined`) en vez de pisarlos: **menos acceso, decisión conservadora**.
- **Política para solicitudes pendientes viejas** (conservadora): `admin` → rol especial admin; `member` → sin permisos extra (Integrante sin área); `leader` con equipo → Responsable de ese equipo (la tabla ya exigía equipo para `leader`); **`editor` y `planner` → bloqueadas**: la aprobación falla con «Solicitud antigua: elegí el acceso nuevo» y la fila queda pendiente; el Admin debe rehacer el acceso. Ninguna aprobación otorga ya los paquetes planner/editor (auditoría L3 h).
- **Slice 10 (hecho):** el formulario ya ofrece rol especial y nivel por equipo. Cumpleaños y nota en el alta: solo Admin (conservador); Responsable de Programa y Responsable de equipo pueden escribirlos en la base pero la interfaz del alta aún no se los ofrece.
- **Slice 11 (hecho): tareas «Propuesta» (S7).** Modelo: columna `status` en `area_tasks` (`active` | `proposed`), no una tabla aparte, para que aceptar sea un `update` y las filas actuales queden iguales. Quién propone: Responsable o Colabora de Programa, hacia un equipo activo que no sea Programa (Admin no necesita proponer: crea directo). Quién acepta o rechaza: **solo Admin y el Responsable del área destino**, porque S4 fija «aprobar tareas propuestas» como poder exclusivo del Responsable; **esto es más estricto que lo pedido en el encargo del slice** («quien puede asignar»), conservador a propósito. Un proponente sin ese poder no aprueba lo suyo; el Responsable de Programa tampoco aprueba propuestas a otras áreas. Rechazar borra la propuesta. Sin aviso de «tienes una propuesta» (haría falta un valor nuevo del enum de avisos): queda para la pantalla de Mi área. Sin interfaz en este slice: S7 no la pide; proponer, aceptar y rechazar se muestran en los slices 12 y 13.

## Roles por equipo · slice 12, enviar a revisión — 03/11/2026 (S6)

- **Quién conserva `publish` (default conservador, **confirmado por el usuario 03/11/2026: «Sí, confirmado»**).** El Responsable de Programa y el Admin; el Colabora de Programa solo prepara y envía a revisión. No se amplió a nadie más (resuelve la decisión abierta de L9/L12).
- **Versionado.** La revisión cubre el borrador completo: publicar es todo o nada. Participantes y asignaciones no se versionan aparte (ya viven fuera de las revisiones); nada se publica parcialmente.
- **Transiciones en la base.** Enviar (`editor_allowed`), devolver con motivo (`plan` y `publish`) y publicar (`publish_revision`, sin cambios) son funciones con guardas; el cliente solo decide qué botón mostrar.
- **Aviso.** Un solo aviso interno agrupado por reunión y por quien publica, con título y fecha únicamente; idempotente mientras no se lea.
- **Ajustes de interfaz.** El pop-up sale como «Enviado. En espera de aprobación de Responsable de Programa.» (S6 trae el rol entre corchetes) y el estado como «En espera de aprobación». Quien puede publicar ve los cambios pendientes (quién y cuándo, y si el borrador se editó después) y puede devolverlos con motivo; publicar sigue en «Publicar».
- **Fuera del slice.** Aviso a quien envió cuando se devuelve (hoy ve el motivo en el editor al abrirlo) y la bandeja o «Mi área» con los pendientes: slice 13. Sin verificación en navegador (requiere sesión real contra Supabase).

## GitHub Actions apagado — 03/11/2026

- El propietario apagó GitHub Actions en el repositorio. Motivo: desde el 02/11 (última corrida verde, la #458) los trabajos no reciben runner (`runner_id: 0`) y terminan en 3–10 s sin pasos ni logs, también en `main`. La causa es de la cuenta o del cupo de Actions, no del workflow, y no se resolvió ni se confirmó.
- Consecuencia: no hay verificación automática en los PR. Antes de fusionar es obligatoria la verificación local (`npm run check` y los E2E que correspondan) y su resultado se anota en el PR. El hook `pre-push` sigue siendo una ayuda, no una garantía.
- `.github/workflows/ci.yml` se conserva (una corrida por PR; cancela las superadas): si se reactiva Actions, vuelve a ejecutarse sin más pasos.
- Vercel no depende de Actions: los previews del PR se desplegaron mientras los trabajos fallaban.
- Para reactivar: Settings → Actions → General → Actions permissions, y resolver antes el cupo o la facturación; confirmarlo con una corrida cuyos trabajos reciban runner.

## Limpieza del árbol — 03/11/2026

El propietario autorizó el 03/11 una limpieza en dos grupos; los hallazgos están en [INFORME-PROYECTO-2026-11-03.md](https://github.com/damianjure/Crono-Docu/blob/main/informes/INFORME-PROYECTO-2026-11-03.md) (H5, H9, H12 y H15). Todo lo retirado sigue en el historial de git: el último commit que lo contiene es `72af62e` (por ejemplo `git show 72af62e:docs/design/crono-azul-pdf/README.md`).

**Grupo A**
- Se quitó `src/lib/domain.ts` (`coverage`, `timeline`, `resetConfirmations`): nadie lo importaba y se conservaba «como candidato a consolidación» ([CIERRE-LIMPIEZA-REGRESION-2026-10-29.md](archivo/CIERRE-LIMPIEZA-REGRESION-2026-10-29.md)). La regla vigente es `matrixSummary` (`src/lib/staffing/coverage.ts`); sus límites exactos (60 % y 90 %) pasaron a `tests/staffing.test.ts`. El resto de `tests/domain.test.ts` (validación de acceso y variables de entorno) quedó como `tests/auth-validation-env.test.ts`.
- `.nvmrc` (24) y `engines.node >=24` en `package.json`.
- Prettier: `.prettierrc.json` y `.prettierignore` explícitos, **sin scripts ni reformateo**: 163 de 511 archivos TS/MJS no cumplen los valores por defecto, y reformatearlos va en un PR aparte para no tapar los cambios reales.
- `ULTIMO-ULTIMO-ULTIMO.md` pasó a [REDISENO-PENDIENTES.md](archivo/REDISENO-PENDIENTES.md), depurado: las fases 1 a 5 figuran como hechas.

**Grupo B**
- Paquetes: `@schedule-x/calendar`, `@schedule-x/events-service`, `@schedule-x/react`, `@schedule-x/theme-default`, `temporal-polyfill`, `date-fns` y `vaul`, instalados el 26–27/10 con «instalar, no integrar» y nunca integrados.
- Componentes de UI sin ninguna referencia: `drawer`, `dialog`, `sheet`, `tabs` y `select` (`src/components/ui/`).
- Directorios: `docs/design/` (109 archivos, 34 MB: referencias visuales y PDFs fuente), `.impeccable/` (75 archivos, 25 MB: críticas y maquetas), `.agents/` (203 archivos, 6 MB: las *skills* de agentes fijadas por commit), `odd/` (17 archivos: especificaciones de tareas), `qa/` (2 capturas) y `design-system/` (la guía antigua `MASTER.md` y una salida generada).
- Referencias: `.vercelignore`, el ignore de ESLint y `@source not` de `globals.css` apuntaban a `.agents/`; `DESIGN.md`, el índice de `docs/` y 5 documentos históricos tenían 28 enlaces a lo retirado, que pasaron a texto con aviso.

**Ramas de Dependabot:** `eslint` 10.13.0 y `typescript` 7.0.2 se borraron del remoto el 03/11 (las borró el propietario desde GitHub → Branches; el entorno de la sesión bloqueó el borrado).

**No se hizo**
- Quedaron fuera de lo autorizado los diagramas (7 MB), las capturas de QA (3 MB) y los 36 documentos fechados; se ordenaron después (ver «Reorganización de docs — 03/11/2026»).

**Consecuencias**
- `.agents/` contenía las *skills* de agentes del proyecto; las sesiones que las usaban dejan de encontrarlas. Para restaurarlas: `git checkout 72af62e -- .agents`.
- El «objetivo» azul-PDF de `DESIGN.md` y sus referencias aprobadas ya no tienen archivos en el árbol; la paleta vigente es Everforest / carbón (`src/app/tokens.css`; reemplazó a «Papel y tinta»).
- El repositorio no pesa menos: los archivos siguen en el historial.
- Dependabot puede volver a proponer ESLint 10 y TypeScript 7 en su próxima corrida semanal.

## Reorganización de docs — 03/11/2026

El propietario pidió ordenar lo que había quedado afuera de la limpieza anterior. Se movieron con `git mv` (el historial de cada archivo se conserva), se reescribieron los enlaces desde la ubicación vieja y la nueva de cada documento (253 enlaces) y se actualizaron las menciones de ruta en código en línea, un comentario de `src/components/live/live-console.tsx`, el HTML de `docs/wireframes/` y los README de `scripts/`. El verificador de enlaces da el mismo resultado que antes de mover: ningún enlace roto nuevo.

- [Crono-Docu: informes](https://github.com/damianjure/Crono-Docu/blob/main/informes) (2): informes fechados, uno por pasada (`INFORME-PROYECTO-2026-11-03.md`, `REVISION-TEXTOS-2026-10-30.md`).
- `docs/producto/` (16 fechados, más `diagramas/`): fichas de módulos, matrices y planes de producto, contratos de funciones (`EDITOR-CONTACTOS`, `FUNCIONES-EQUIPO`) y el kit del piloto. Son acuerdos o propuestas, no prueban que algo esté implementado.
- `docs/archivo/` (19 fechados, más `qa/`): cierres, revisiones, auditorías y pasadas de UX ya cerradas. Solo lectura.
- Los dos inventarios con hash de `docs/investigacion/crono-us/fuentes-*.json` se dejaron sin tocar: son registros de procedencia y siguen citando las rutas de entonces.
- Los 7 enlaces rotos de `docs/investigacion/`: 5 apuntaban a PDF que nunca estuvieron en git (se generaron fuera del repo) y ahora lo dicen en texto; 2 apuntaban a archivos hermanos que viven en la carpeta superior y se corrigieron.
- Convención: un archivo vivo no lleva fecha en el nombre; uno fechado es un registro y va en una de esas tres carpetas. Está escrita en [docs/README.md](README.md).

## Procedimiento local obligatorio y Prettier exigido — 03/11/2026

Con GitHub Actions apagado ([entrada anterior](#github-actions-apagado--03112026)) no hay verificación automática. A pedido del propietario se fijó un procedimiento local:

- **`npm run verify`** (`scripts/verify-local.mjs`): lint, tipos, formato, código sin uso (`knip`, desde el 18/12/2026), tests con cobertura, build sin backend y `npm audit --omit=dev`; se detiene en el primer fallo, avisa si el árbol tiene cambios sin commitear o si no es Node 24, y imprime un bloque en Markdown con el commit para pegar en el PR. Con `--e2e` y `--e2e-auth` suma los E2E.
- **Hook `pre-push`**: desde el 11/12/2026, `npm run verify:push` ejecuta lint, tipos, formato y tests antes de conectar. El hook, instalado con `npm install`, compara la verificación local con el commit ofrecido; un corte de red permite reintentar sin correr la suite otra vez. Los cambios solo Markdown sobre un destino conocido conservan la revisión rápida. No se saltea el hook ni se reemplaza la verificación de fusión.
- **Regla de fusión**: no se fusiona un PR sin el bloque de `verify` del último commit pegado en él, y sin pasos fallidos. La comprueba quien fusiona; no hay forma de imponerla desde GitHub (el plan Free no permite proteger `main`).
- **Prettier es obligatorio** para `src/`, `tests/`, `scripts/` y los `.ts`/`.mjs` de la raíz (`npm run format`, `npm run format:check`). Se reformatearon 163 archivos en un commit de estilo aparte, comprobado con `prettier --debug-check`, lint, tipos, 1471 tests y build; ese commit está en `.git-blame-ignore-revs`.
- **Límite reconocido**: es una convención que depende de las personas. Si se vuelve a activar Actions, `ci.yml` ya ejecuta los mismos pasos y este procedimiento pasa a ser un complemento.

## Permisos del Responsable de área y 404 único — 04/11/2026

Decisiones del propietario tras la auditoría UX/UI, aplicadas en la migración `20261104140000_responsable_area_permissions`:

> **Actualización posterior:** la pregunta del calendario de Solo ve/Consulta se resolvió el 05/11, y Colabora recibió acceso acotado al directorio nominal en el slice 8. Ver los apartados posteriores de este documento; los puntos siguientes conservan el alcance del 04/11.

- El Responsable de un equipo (no de Programa) **edita el contenido de los bloques de su equipo**, **comparte una reunión** publicada y **ve la cobertura de puestos de su equipo**. Sigue sin `plan`, `publish` ni `operate_live`.
- La cobertura de puestos se filtra a los equipos que lidera; la matriz de personas y la cobertura de participantes siguen solo para Producción.
- El calendario conserva su regla (el resto solo ve las reuniones donde participa), salvo el Responsable, que ve las publicadas. Qué ve Solo ve/Consulta queda como pregunta abierta.
- **Personas** es para Admin, Programa (incluido Colabora) y el Responsable de su equipo. Colabora, Solo ve y Consulta no la ven: se oculta el acceso, no se muestra una lista vacía. _Reemplazado el 10/12/2026 por «Personas para Colabora» (05/11/2026): el Integrante sí ve el directorio de nombres, solo lectura. Ver «Documentos sin contradicciones — 10/12/2026»._
- Una pantalla sin permiso responde siempre el mismo 404, sin revelar si el ID existe.

## Acceso a demos internas — 04/11/2026 (A-08)

El propietario pidió restringir `/demo/*` tras elegir entre acceso invitado e inicio de sesión. Se exige una sesión autenticada en cada página (incluidas cuentas pendientes); no se agrega un requisito de Admin ni se conceden permisos sobre datos reales. Sin sesión o sin configuración se devuelve el mismo 404. La comprobación corre en servidor en cada solicitud, no solo en un layout. No cambia grants ni políticas RLS y no necesita una migración de base.

## Participantes tras la auditoría — 04/11/2026 (FB-C-03)

El propietario aceptó mantener el 404 fuera de Admin/Programa, sin ampliar visibilidad. La página se limita al acceso existente de gestión de participantes (Admin y Responsable de Programa, comprobado por `list_meeting_groups`), no muestra una lista vacía a otros perfiles. Los RPC de consulta/confirmación personal conservan sus reglas: este cambio de pantalla no modifica grants ni políticas RLS.

## Calendario de Solo ve y Consulta — 05/11/2026 (FB-D-01)

El propietario aceptó conservar la regla vigente: Solo ve y Consulta ven en el calendario únicamente las reuniones donde participan. No se amplían permisos ni se muestran todas las reuniones publicadas por defecto. Un calendario vacío no implica error si la cuenta no participa en reuniones de ese período.

**Reemplazada para el Pastor el 10/12/2026:** ver «El Pastor ve todas las reuniones publicadas en el calendario». Para Solo ve y el resto de Consulta sin ser Pastor, esta regla sigue.


## Auditoría UX — slice 7, FB-E-02/03 — 05/11/2026

- El Responsable **y** Colabora de Música pueden leer la biblioteca compartida de canciones. Solo lectura de biblioteca; no cambia el permiso de escritura musical ni la visibilidad de contenido de otras áreas. Se conserva el filtro de RLS por organización; acordes/notas privadas siguen con sus políticas existentes.
- Pastor **y** rol especial Consulta pueden crear pedidos. El modelo vigente ya representa a Pastor mediante `special_roles.role = 'consulta'`; `private.is_pastor` ya concede creación a ese rol, y se conserva la respuesta del primer destinatario como cierre. No se agrega un permiso global ni se abre el envío a otros usuarios.


## Personas para Colabora — slice 8 — 05/11/2026

- Colabora puede consultar el directorio de nombres de las personas de sus propios equipos, los Responsables de todos los equipos activos y las personas con Administración (por rol especial o permiso `administer`). No puede gestionar el directorio. Solo lectura de identidad/equipo; contactos, cumpleaños y notas privadas siguen sujetos a la audiencia y políticas previas (Admin, Responsable de Programa y Responsable del equipo de la persona). Solo ve y Consulta no reciben acceso a la página por este cambio.

## Solicitudes de equipo y vínculo sugerido — 05/11/2026

- La pertenencia de equipo propuesta por una persona invitada es una solicitud pendiente, nunca concede acceso por sí misma. Admin puede ver/resolver solicitudes de su organización; el Responsable solo las de su equipo. La resolución continúa usando `resolve_team_request`, que revalida permisos y estado en la base.
- La bandeja del Responsable expone únicamente id y nombres de solicitudes pendientes mediante un RPC `SECURITY DEFINER` acotado. No se amplía RLS del directorio: la política de lectura directa de la tabla se limita al autor de la solicitud o a Admin, evitando que un Responsable consulte columnas adicionales o historial directo.
- La sugerencia de vínculo se recalcula en la RPC al confirmar; el cliente no envía ID de persona. Vincular identidad no concede permisos ni agrega pertenencias. Las migraciones son locales y requieren flujo normal de release antes de cualquier aplicación remota.

## Pendientes de la revisión independiente de UX — 06/11/2026

- **Aprobar no es pertenecer a un equipo.** Aprobar da acceso a la aplicación y agrega los permisos del perfil elegido; no quita permisos anteriores y no pone a la persona en ningún equipo. El campo «Equipo» del formulario de aprobación solo aparece, y es obligatorio, con «Responsable de equipo»; con los demás perfiles no se envía. Sin cambios de permisos ni de la RPC `approve_member_core`.
- **`.button` no tiene superficie propia.** Cada uso nombra su variante (`button-primary` o `button-outline`) y un test falla si aparece `className="button"` suelto; la única excepción es la pestaña actual de Cobertura (`span.button[aria-current]`).
- **Inicio del integrante:** cada asignación aparece una sola vez; la bienvenida reducida va arriba la primera vez; con una reunión que coincide con la asignada se muestra solo la asignación.
- **Tipos y plantillas:** filas compactas con un elemento abierto por vez y eliminación siempre en el menú ⋯.
- **Calendario:** la leyenda se pliega en móvil y queda abierta en escritorio; los umbrales (incluida la regla «verde = 90 % o más y críticos confirmados») siguen como texto dentro del pliegue.
- **Rutas sin permiso responden HTTP 200 (H7), aceptado:** las páginas que muestran «No encontramos esta página» por falta de permiso (p. ej. `/administracion` con un rol menor) responden 200 y no 404, porque el contenido se decide dentro del streaming de `loading.tsx`. Son rutas privadas, sin indexación y sin filtrar datos; no se corrige (decisión del dueño, 06/11/2026). `/no-existe` sí responde 404. Se evita así introducir verificaciones previas al streaming que cambien la navegación de todas las pantallas.
- **Consola en vivo sin navegación inferior (H15/M7, decisión del dueño 06/11/2026):** en `/en-vivo/*` la barra de navegación inferior se oculta y la barra de acciones es la única fija. La cabecera tiene un botón «Salir» (a Inicio), visible también en móvil, para no depender del gesto atrás del sistema.

## Relevo del control del vivo — 11/11/2026 (V2 etapa 10)

- **Toma manual, sin traspaso automático** (decisión del propietario). Se reutiliza `take_live_control` tal cual (autorización: `operate_live` + `user_is_live_delegate`); la nueva `claim_live_control` solo agrega la comparación con el instante de toma que vio la pantalla. Si alguien tomó o soltó entre medio, no cambia nada y devuelve quién tiene el control; un vivo sin controlador se toma libremente.
- **Señal de vida en tabla aparte** (`private.live_heartbeat`) para que el latido no dispare el broadcast de `private.live_control`. El silencio se mide con el reloj del servidor; el aviso aparece a los 30 s y los segundos mostrados siguen corriendo en la pantalla entre lecturas (cada 5 s para quien no controla).
- **Sin controlador:** solo tras soltar el control. Con el controlador perdido, Administración toma el control y recién entonces cierra (el cierre sigue exigiendo ser quien controla); no se cambió `transition_live`.
- **Suplente:** puntero opcional (`private.live_substitute`) fijado por Responsable de Programa o Administración antes de empezar; no otorga nada, solo destaca el aviso. Debe ser alguien que ya pueda tomar el control.
- **Regreso:** quien controlaba recibe «<nombre> tiene el control» (su señal ya no cuenta); si su acceso no permite volver a tomarlo, la consola le dice que espere a que se lo cedan (la comprobación es el rechazo de `take_live_control`, sin duplicar su regla).



## V2 · Etapa 2 — Accesos — 11/11/2026

- **Pastor vive en `public.pastor_access(org_id,user_id)`, no en `special_roles`.** Así es combinable con Administración y con cualquier nivel de equipo. Escritura solo por `save_member_access(..., p_pastor)`; lectura propia o de Administración. `private.is_pastor` y `pastor_recipients` lo leen. `'consulta'` queda como nombre heredado (solicitudes de invitación, navegación) que activa Pastor sin crear rol especial; las filas `consulta` existentes se copiaron y se quitaron de `special_roles` (que ahora solo admite `production` y `admin`). Pastor no suma permisos. Su lectura del borrador se decide en la etapa 9.
- **«Observa» se retira (decidido por el propietario el 11/11/2026).** Las filas `viewer` de Música, Multimedia, Sonido y Stream pasan a Integrante, sabiendo que así ganan, por nivel y no por permiso, la escritura en la biblioteca de Música, la subida de material de Multimedia, los pedidos entre equipos y el directorio de personas (`can_view_people`); respuesta del propietario: «Pasarlas a Integrante». Las filas de Programa se eliminan: un Integrante de Programa deriva `plan`/`edit_schedule` y daría facultades a quien no tenía ninguna; respuesta del propietario: «Borrarlas». Se aparta de la letra del plan y el borrado es irreversible; quien deba estar en Programa se suma a mano.
- **Sonido Stream** es una sexta clave base nueva (`sound_stream`), distinta de `stream` (Stream), con la misma protección (`ensure_base_teams`, `guard_base_team`, check de `area_key`) y se crea en las organizaciones existentes.
- **Facultades individuales** (`member_faculties`): asignar, confirmar a otros, editar funciones y, solo en Programa, controlar el vivo. Apagadas por defecto, solo para Integrantes, las gestiona el Responsable del equipo o Administración (`set_member_faculty`, con bloqueo de la membresía para que no sobrevivan al rol). Derivan `permission_grants` por `collaborator_team_grants` / `collaborator_org_grants`. **Una facultad de Programa es de toda la organización** (así funciona hoy el Programa): `edit_roles` de un Integrante de Programa permite crear, editar y borrar equipos que no son base, igual que el Responsable de Programa.
- **Los interruptores por equipo (`area_switches`) se retiran sin conversión.** Se borran `set_area_switch` y `area_switch_states`; los grants derivados se recalculan y nadie gana. La tabla queda de solo lectura únicamente para respetar un `read_people`/`read_content` de Programa que estuviera apagado. Fuera de Programa, un Integrante pierde esos dos permisos. _Matizado el 28/11/2026 por la decisión siguiente: el Integrante sigue sin `read_people`/`read_content`, pero ahora **lee el contenido de los bloques de su propio equipo**._
- **El Integrante lee el Contenido de sus equipos (28/11/2026, revisión por roles, H47).** `get_team_block_notes` acepta al integrante del equipo (`note_user_in_team`, la misma definición que usan las notas entre equipos) además de a quien gestiona el contenido (`can_edit_team_content`). Reglas: el integrante que solo lee ve **siempre la versión publicada**, nunca el borrador, y si la reunión no tiene publicación no hay nada que ver (sigue negando); el JSON suma `canEdit` y la pantalla muestra modo consulta en vez de formularios; las escrituras (`save_team_block_notes`, `save_team_block_fields`, `add_team_block_url`, `remove_team_block_resource`) no cambian y siguen pidiendo `can_edit_team_content` + `read_content`. Motivo: un Integrante recibía «No encontramos esta reunión» para la reunión de su propio equipo, con un texto que además mandaba a pedir acceso a Admin. Migración `20261217100000`; cubierto por `tests/integration/team-notes-member-read.test.ts` y por `editor.test.ts`.
- **Programa gestiona equipos con `teams.program_managed`** (por defecto `false`, así que nada existente pasa a ser de Programa). Lo pone en `true` un trigger cuando crea el equipo un Responsable de Programa, o Administración con `authorize_program_team`; solo Administración lo cambia. Programa gestiona las facultades de un equipo así solo mientras no tenga Responsable (`private.can_manage_faculties`) y nombra o retira Responsables con `set_team_responsible` únicamente en esos equipos, nunca en los base ni en Programa.
- **Borrador para Responsables:** `get_draft_snapshot(p_meeting)` devuelve el snapshot del editor a quien es Responsable de un equipo activo que sea base o cuyo Responsable nombró Administración (los Responsables de equipos que gestiona Programa no leen el borrador: así Programa no delega esa lectura); RLS de borradores sin cambios, guardar y publicar siguen cerrados. Falta la pantalla de solo lectura (etapas 6/7).
- **Pantalla mínima:** «Equipo del área» (`/mi-area/equipo`) usa `list_area_team` (ahora con la puerta de `can_manage_faculties`) y `list_manageable_teams`; agregar o quitar personas conserva la puerta de `can_manage_area`.


## V2 · Etapa 3 — Google OAuth e invitación directa de Administración — 11/11/2026

- **Google OAuth aprobado por el propietario** para la entrada a la aplicación (reconfirmado el 11/11/2026 al pedir la etapa 3). `AGENTS.md` solo sigue excluyendo WhatsApp y ProPresenter del MVP sin aprobación nueva.
- **Una invitación de Administración entra directo por Google, sin segunda aprobación manual** (sección 6 del plan V2), sabiendo que quien controle ese correo de Google queda con control total. Solo Administración puede crear esa invitación y se canjea únicamente con correo verificado.
- **Quién invita, una sola regla** (`private.user_may_invite`): Administración a cualquier acceso; Responsable de Programa a Integrantes, Integrantes de Programa y Pastor (Responsables, solo Administración desde el 29/12/2026); Responsable de equipo solo a Integrantes de su equipo y de su nómina. Se evalúa al crear, al gestionar y, para quien creó la invitación, otra vez al canjear: si perdió el derecho, la invitación no entra. Quienes no son Administración escriben por funciones, no por la tabla. _Corregido el 10/12/2026: Programa invita Responsables solo donde puede nombrarlos (`teams.program_managed`), no como describe esta línea; la base coincide desde `20270121103000`. Ver «Documentos sin contradicciones — 10/12/2026»._
- **Cuenta que ya existe:** la invitación suma (nivel más alto por equipo, rol especial conservado, Pastor agregado) y no manda correo de alta; se aplica al entrar a Inicio. No quita nada de lo que la cuenta ya tenía.
- **Enlace para Integrantes** (decisiones mías, a confirmar): excluye el equipo Programa (un Integrante de Programa deriva `plan` y `edit_schedule` globales); se muestra una sola vez y solo se guarda su hash; abrirlo no consume, se usa al confirmar con sesión y correo verificado; al canjear se crea una persona nueva desde el perfil si la cuenta no tiene una, lo que puede duplicar a alguien ya cargado en el directorio (se unifica a mano).
- **Pendiente de decisión menor:** una solicitud vieja con `requested_role = 'admin'` creada por un administrador ahora también entra directo (antes esperaba aprobación). Las de editor y planner siguen esperando.

### V2 · Etapa 3 — respuestas del propietario (11/11/2026)

1. Invitaciones de Administración pendientes de antes: «Que entren directo». Se mantiene lo implementado.
2. Enlace para Integrantes y el equipo Programa: «Permitir Programa». **Reemplaza** la exclusión de Programa anotada arriba: el enlace también da nivel Integrante de Programa (nunca Responsable ni Administración). Migración `20261114130000`.
3. Reutilizar la solicitud de quien ya entró y perder quién invitó antes: «Aceptable».
4. Pantalla en Personas para que el Responsable de Programa invite a Pastor, Responsables e Integrantes de Programa: «Agregarla ahora». Hecha (panel «Invitar con acceso»).

## Disponibilidad por fecha — 11/11/2026 (V2 etapa 4)

- **Datos en `private.availability_requests`**, sin acceso de cliente: una fila por equipo, persona y fecha; solo se lee y escribe por RPC (`request_availability`, `respond_availability`, `resend_availability`, `list_my_availability_requests`, `team_availability`, `list_askable_teams`). Consultan y ven el tablero planificación y quien asigna en ese equipo.
- **La ausencia gana:** una ausencia cargada devuelve «no puedo» en todos los equipos aunque la persona haya respondido «puedo»; al retirarla vuelve lo respondido. La nota de la ausencia nunca sale del tablero.
- **«Puedo» es un compromiso:** al asignar a esa persona (equipo y fecha) el puesto nace confirmado (`private.confirm_if_available`); no cambia cuándo sale el aviso, que sigue siendo al publicar. Una vez asignada no puede cambiar su respuesta.
- **Reenvío manual, sin recordatorios automáticos:** `resend_availability` solo sube la consulta en la lista de la persona; no envía un aviso aparte (decisión de alcance de esta entrega).
- **La persona no ve datos de reuniones sin publicar** en sus consultas.

- **Aviso de cruce:** `team_cross_assignments` dice quién del equipo ya sirve en otro equipo esa fecha, con solo el nombre del otro equipo, a quien consulta al equipo. Cuenta reuniones en borrador (sirve para armar antes de publicar) y excluye canceladas o terminadas; la revisión de seguridad lo marcó como fuga menor del borrador del otro equipo y se aceptó así.

## Resumen, publicación y «Me encargo» — 11/11/2026 (V2 etapa 7)

- **«Me encargo» sin tocar la lectura de tareas:** la lista de tareas del equipo sale de `meeting_tasks_for_me` (sin notas, solo reuniones publicadas, solo equipos de quien llama) en lugar de ampliar la política de `area_tasks`. `claimed` distingue lo tomado por la persona de lo asignado por el Responsable: solo lo primero se puede soltar, y soltar reabre la tarea si estaba hecha.
- **Edición del Responsable sobre una tarea tomada:** `save_area_task` borra y reinserta asignados, así que reasigna y quien la tomó pierde el «Soltar»; se acepta (el Responsable manda) y queda anotado.
- **Resumen de Programa solo para quien planifica o administra** (`meeting_summary`); lo interno es `meeting_summary_core`, no ejecutable por clientes. Los asuntos van por prioridad: crítico, requerido, tarea; los puestos opcionales no cuentan.
- **Un aviso por persona ya se cumple y es atómico con la publicación:** no existe un estado «publicado pero avisos fallidos» (wireframe 7B); la ventana informa a cuántas personas se avisará. El resultado incierto de publicar se comprueba como desde la etapa 1.
- **«Guardar borrador» pasa a «Guardar ahora»** con autoguardado silencioso a los 4 s; un error frena el reintento automático hasta que se guarde a mano.


## Ensayos privados de equipo — 11/11/2026 (V2 etapa 5)

- Un ensayo es una reunión con `owner_team_id`; ese campo no se cambia por la vía directa. Programa (`plan`) **no** lo ve salvo que sea del equipo o esté asignado; Administración sí.
- Invitar: solo el Responsable del equipo dueño (o Administración). Responder: solo el Responsable del equipo invitado, una vez. Cancelar: solo una invitación sin respuesta; retirar a un equipo que ya aceptó queda para después (ensayo en vivo).
- Lectura invitada: aceptada la invitación, el Responsable ve el ensayo publicado; el resto de su equipo, solo si queda asignado.
- Seguridad por defecto: toda función definer nueva o reescrita que lea `meetings` pasa por `private.rehearsal_ok`; las tablas con `meeting_id` llevan la política restrictiva `rehearsal_audience`.
- El programa del ensayo se edita con una lista simple (actividad y minutos) hasta que el editor completo admita al Responsable.


## Notas dirigidas entre equipos — 11/11/2026 (V2 etapa 8)

- Envía quien integra Música, Sonido, Stream, Sonido Stream, Multimedia o Programa (nivel o nómina); Administración, Pastor y Producción sin equipo leen según las reglas pero no envían. Los destinatarios son esos mismos equipos.
- Acceso calculado al abrir (`private.note_can_read`): nota general = autora, integrantes de los equipos destinatarios (si está vinculada a una reunión, solo quienes tienen en ella una asignación vigente y no rechazada con ese equipo: pendiente, «Aún no lo sé» o confirmada; «No puedo» o reemplazada no) y Administración; nota con menciones = autora y mencionados que siguen en un equipo destinatario. Administración NO la lee por su rol. Salir y volver al equipo o rechazar («No puedo») o perder la asignación y recuperarla quita y devuelve el acceso, sin mecanismo aparte. **Actualizado 19/12/2026** (propietario, hallazgo 9 del recorrido por equipo): antes se pedía haber confirmado; ahora basta la asignación vigente, la misma regla que `private.serves_in_live` del vivo.
- El título de la reunión vinculada solo se muestra (y solo se puede vincular) a quien lee esa reunión; los avisos `note_received`/`note_reply` no llevan texto, reunión ni fecha de reunión y apuntan a `/notas`. Para eso `assignment_notifications.meeting_id` admite nulo.
- Pantallas sin wireframe (el aprobado solo muestra la lectura): `/notas` (bandeja, archivadas, nueva nota con equipos, reunión opcional y menciones) y `/notas/[id]` (respuestas, archivar, no leída, eliminar), con el sistema de diseño vigente. Menú «Notas entre equipos» para quien integra un equipo o administra/planifica.
- Menciones: lista de personas de los equipos elegidos visible solo a quien puede enviar (`team_note_candidates`); decisión consciente, tope de 6 equipos y 50 menciones.


## Predicador oculto — 11/11/2026 (V2 etapa 9)

- **Único lugar:** `message_preachers` (por mensaje del catálogo; tabla cerrada, se lee solo con `message_preachers(org)`). Recibió sin pérdida `messages.preacher_person_id` (conteo verificado en prueba) y esa columna se retiró. Responsables, participantes e invitados de un bloque siguen siendo listas genéricas: el sistema no las trata como «el predicador», así que quien carga el nombre a mano en ellas lo muestra como cualquier otro dato.
- Ocultar y elegir se hacen en el catálogo de Mensajes (`/cronograma/contenidos`), no dentro del bloque: el wireframe solo muestra el resultado («Predicador»). Ocultar es por mensaje, no por bloque ni congelado por revisión: lo cambian solo Administración y Responsable de Programa; nombrar al predicador sigue requiriendo `plan`.
- Regla original, reemplazada el 10/12/2026: veían el nombre oculto Administración, Responsable de Programa, Pastor (`pastor_access`) y Responsable de Multimedia. La decisión vigente retira al Responsable de Multimedia; con varios accesos alcanza uno de los autorizados. Quien no lo ve recibe «Predicador», sin etiqueta «reservado»; su formulario del catálogo no muestra ni puede borrar al predicador.
- Salidas: hoy solo el programa (borrador/publicado, texto impreso o PDF y copia offline, que salen de `loadAgenda` por persona) muestra al predicador; calendario, vivo, escenario, avisos y compartir (enlace público con título y fecha) no leen mensajes. No hay búsqueda por mensaje.
- Límites: un Pastor sin lectura del contenido no ve el ítem del Mensaje en el programa (no hay regla nueva de lectura); la copia offline ya guardada no se invalida si después se oculta el nombre; no se registra quién cambió al predicador.


## Programas paralelos como reunión hija — 11/11/2026 (V2 etapa 11)

- Se aparta del plan (entidad «programa» y migración de cada reunión): un programa paralelo es una fila de `meetings` con `parent_meeting_id`. Cada programa tiene así, sin migrar datos, sus revisiones, borrador, publicación, vivo, control con relevo, cierre y feedback. Lo confirmó el propietario el 11/11/2026 al describirlo como «una reunión más, en el mismo lapso de tiempo», con cruces de personas solo como aviso y equipos que pueden no estar en la principal.
- Costo aceptado: hay que impedir que la hija salga como reunión aparte (agenda pública, listados, calendario, Inicio, disponibilidad, resumen); se resuelve y se prueba por superficie, y la lista de superficies cubiertas queda en `odd/tasks/v2-e11-paralelos.md`.
- Criterio único de «listar»: `parent_meeting_id is null` sobre la columna de `meetings`, definido una vez en la vista `meeting_list` (que usan calendario, Inicio, cronograma, Mi área, nav y snapshot offline) y repetido como la misma condición en las funciones org-wide, parchadas por la migración, que falla si un parche no aplica. Abrir por id usa `program_ok` (quien planifica, participa con la hija publicada o tiene un bloque de su equipo); el resto ve solo «Otra actividad en curso» (conteo, sin título ni hora). Una hija en borrador solo la leen Administración y planificación.
- Inventario que falla ante un listado nuevo: `tests/integration/parallel-listing-inventory.test.ts` (toda función que lee `meetings` org-wide lleva el criterio o está clasificada con su motivo; una hija testigo no sale en ningún listado de la organización) y `tests/parallel-listing-queries.test.ts` (consultas de servidor sobre `meetings`). Límite: la clasificación de funciones se apoya en los nombres de los argumentos (meeting/revision/block…) y en una lista revisada a mano.
- Alternativa descartada: una función `is_listable(meeting)` llamada desde cada lector; no se adoptó porque obliga a reescribir ~20 funciones en vez de extender el filtro ya presente, con más riesgo que la condición de columna. Otra descartada: entidad «programa» separada del plan (migrar cada reunión).
- Borrar la principal con hijas se rechaza por clave foránea (no deja huérfanas); cancelarla cancela las hijas.

## Cierre de la V2 — 12/11/2026

- **D1 · El Pastor lee los mensajes de la agenda publicada (decisión del propietario).** Un Pastor sin otras facultades ve el título del mensaje y la línea del predicador en la agenda. No obtiene `read_content`: canciones, anuncios y el resto siguen cerrados, y no escribe. Solo lee mensajes que están en una revisión **publicada** de una reunión sin `parent_meeting_id` y sin `owner_team_id`: nunca borradores, programas paralelos ni ensayos de equipo. Implementado con `private.pastor_reads_message/_block` (security definer) y las migraciones `20261119090000`, `110000` y `120000`; la revisión de seguridad halló tres problemas en las versiones previas y se corrigieron con pruebas.
- **Los defectos del cierre se corrigen con migración nueva y aditiva**, nunca editando una ya versionada (p. ej. `confirmation_meetings`, `20261119100000`).
- **Pruebas de pantalla en error:** el axe de V2 también exige que ninguna pantalla muestre «No pudimos cargar esta página», porque una pantalla en error puede pasar axe (así se escondía el fallo de `/mi-area/equipo`).
- **Tarjeta oscura de énfasis: no se aplica** hasta cerrar la paleta (el azul está por ajustar); no se inventan colores.
- **Producción:** no se aplica nada sin decisión explícita del propietario; el orden, las lecturas previas, el respaldo y el retroceso están en [RUNBOOK-V2.md](RUNBOOK-V2.md). Las tres migraciones que cambian datos de forma irreversible (borrar «Observa» de Programa, mover el predicador, retirar interruptores por equipo) se dejan para que el propietario las confirme antes.

## Alcance de E12 a E21 y criterio de los diferidos — 12/11/2026

- **Construir todo, por etapas (decisión del propietario).** Lo que el acta pide y no se construyó entra en las etapas E12 a E21, en el orden de [PENDIENTES.md](PENDIENTES.md) §6; el plan detallado es [V2-PLAN-ETAPAS-12-21.md](V2-PLAN-ETAPAS-12-21.md).
- **Los diferidos ya declarados no entran en E12–E21 (P18).** Eventos de varias jornadas, cancelación con espera, eliminación con histórico, mensajes del Pastor, Web Push, ProPresenter y el resto de la lista «Queda para después» del plan etapa 1. Criterio: cada uno «se decide cuando una reunión real lo necesite dos veces».
- **Paleta y tarjeta oscura de énfasis fuera de E12–E21 (P19)** hasta que el propietario cierre el azul en `src/app/tokens.css`.
- **Datos reales del directorio (P7):** los cargan el propietario o Administración, por Personas, después de E12. No es una tarea de código; E14 usa datos de prueba en local.
- **Nombres del menú (P8):** «Inicio» (por «Mi espacio»), «Mi equipo», «Mis datos», «Disponibilidad» y «Feedback» (sin «Mi»); el título de área pasa a «Equipo · <nombre>» en vez de «Mi área · <nombre>» (E13 T10).

## Invitaciones: modelo mixto — 12/11/2026 (V2 E16)

- **Aceptación por equipo siempre; Administración y Pastor entran directos (decisión del propietario; P2 confirmada dos veces).** Reemplaza, para los niveles de equipo, la entrada directa de la etapa 3 (entrada «Cuenta que ya existe» del 11/11/2026). La entrada directa de Administración se mantiene y se suma la de Pastor. Declarado en «Reglas que cambian» del plan etapa 1.
- **No se conservan «Otorgar acceso por correo» ni el aumento directo de nivel para equipos (P3).** Pasar de Integrante a Responsable también pide aceptación. Bajar de nivel o sacar de un equipo se aplica directo y se avisa por notificación interna (acta L661).
- **Invitaciones de equipo pendientes (P4):** se convierten en ofertas a aceptar y conservan su vigencia original. Antes de migrar se cuenta cuántas hay con una consulta de solo lectura en producción que requiere el «sí» del propietario (E16 T1–T2).
- **Una sola vía para invitar (P5):** Personas («Agregar persona» → «Invitar con acceso»). El panel «Invitar al equipo» del Responsable reutiliza el mismo componente acotado a su equipo; Administración enlaza a Personas (E12 T3).
- **Enlace de Integrantes sin nombre en el perfil (P6):** se pide el nombre en «Completá tus datos» antes de canjear (`needs_name`); ya no se crea «Nueva persona» (E12 T4).

- **Lo construido en E16 (13/11/2026, rama `claude/v2-e16-invitaciones-mixtas-acc5ed`, sin aplicar a ninguna base):** las ofertas viven en `invitation_team_offers` (de una invitación, de un enlace o de un pedido de Responsable) y se crean al registrar la cuenta invitada; el canje aplica solo Administración (con sus equipos, como hoy) y Pastor, y aprueba y vincula la cuenta sin acceso de equipo. La aprobación manual de Administración sigue dando todo el acceso y cancela las ofertas pendientes. Aceptar aprueba la cuenta igual que el canje (quien invitó la avaló). El editor de accesos de Administración (`save_member_access`) sigue siendo la herramienta explícita y no se convierte en oferta; solo avisa al bajar de nivel o sacar de un equipo (`access_reduced`). La nota de la solicitud (≤500) la leen quien la escribió, Administración, el Responsable del equipo destino y, si no tiene Responsable, Responsable de Programa; al aprobar una solicitud propia con cuenta aprobada se da Integrante sin otra aceptación. El pedido de un Responsable para otro equipo nunca lo resuelve quien lo hizo y, al aprobarse, deja una oferta (doble paso). La referencia o apodo se agrega al enlace de un solo uso (≤80); las invitaciones por correo ya se identifican por la persona. «Compartir» usa `navigator.share` desde un toque y copia si no existe; el texto aclara que no confirma entrega ni lectura.
- **Resuelto (14/11/2026):** Administración nombra Responsable directo desde la ficha (ver la precisión de T3–T4); queda abierto solo que las solicitudes antiguas `requested_role='leader'` siguen dando Responsable directo al canjear.

## Vivo: suplente, cesión e interrupción — 12/11/2026 (V2 E15)

- **El suplente recibe el control ofrecido (decisión del propietario).** Al perder la señal el titular, se le ofrece el control al suplente y lo acepta con un toque. Ventana exclusiva de 30 s más, 60 s desde la última señal (P1; duración confirmada por el propietario el 12/11/2026). Si no responde, cualquier persona autorizada puede tomarlo. Reemplaza lo anotado sobre el suplente el 11/11/2026 en la etapa 10 («no otorga nada, solo destaca el aviso»); el resto del relevo de la etapa 10 se conserva.
- **La cesión del control pide aceptación de un toque (P15).** Si quien recibe no acepta, quien cedió conserva el control. Con esto la cesión a un Responsable de equipo confirmado deja de estar diferida (E15 T9).
- **La cesión sin respuesta vence sola a los 2 minutos (decisión del propietario, 13/11/2026), y alguien habilitado puede tomar el control igual.** Mientras la cesión está pendiente, quien cedió conserva el control; pasados 2 minutos sin respuesta, la cesión se cancela sola y sigue quien cedió. En ningún momento deja de valer que cualquier persona habilitada (con `operate_live` y rol de delegado) pueda tomar el control como siempre. Se construye en E15 T9; cierra la duda abierta de P15.
- **La ventana exclusiva del suplente es de UX, no un límite de seguridad (13/11/2026, E15 T1).** Se aplica solo en `claim_live_control`, la toma con comparación que usa la consola. Quien llame directo a `take_live_control` (el RPC original, que no se toca por S10) puede tomar el control durante los 30 a 60 s aunque exista un suplente. No es una escalada: esa persona ya tenía permiso de tomarlo en cualquier momento. Endurecerlo exigiría mover la regla a un núcleo privado compartido por ambas funciones; no se hace salvo que un uso real lo pida.
- **«Renovar» la jornada interrumpida significa reanudarla (P20),** como lo desarrolla el acta L2042–2048 (E15 T5).
- **Cómo quedó construido el vivo completo (13/11/2026, E15 T1–T10).**
  - *Suplente:* con 30 a 59 s sin señal solo el suplente puede tomar con la toma con comparación; a los 60 s se abre a todos. Si no hay suplente, no hay ventana.
  - *Interrupción:* la pide Administración o Responsable de Programa; quien controla responde «terminar» o «interrumpir» la actividad; confirma quien pidió u otra persona de ese rango, y pasados 120 s sin respuesta se puede confirmar igual. Cancelarla es posible mientras esté pendiente. Reanudar la jornada es la «renovación» de P20.
  - *Cierre completo:* queda quién cerró y cuándo, y alimenta el informe de tiempos.
  - *Cambios durante el vivo:* el editor los envía aparte (no tocan la agenda publicada); la consola avisa y quien controla decide «Aplicar cambios», con confirmación si cambia o se quita la actividad en curso. Una pantalla vieja no puede aplicar.
  - *Facultad de vivo del Integrante de Programa:* puede iniciar, cerrar, tomar el control libre o perdido y recibir una cesión **solo si está confirmado en esa reunión**; no cede, interrumpe, reanuda ni envía cambios. Si le quitan la facultad pierde el control en el acto y ve un aviso único.
  - *Cesión:* es una oferta que vale 2 minutos y solo mientras siga el mismo control; recibe quien esté habilitado (y, en el caso de Integrante de Programa o Responsable de otro equipo, confirmado en esa reunión). La lista distingue nombres iguales con equipos y correo enmascarado.
  - *Pérdida de confirmación:* si quien controla debe estar confirmado y deja de estarlo, el control queda libre, se registra y recibe un aviso con el motivo. Administración y Responsable de Programa nunca lo pierden por esto. No hay ventana exclusiva para el suplente en este caso: lo toma quien pueda, como siempre.
  - *Comprobado en Postgres real:* dos confirmaciones de interrupción, aplicar frente a otra toma y aceptar la cesión frente a otra toma o a cancelarla terminan en un estado coherente (`npm run test:concurrency`).

## Cuentas, equipos y notas — 12/11/2026 (V2 E17)

- **«Stream» pasa a llamarse «Transmisión»** (video y cámaras); «Sonido Stream» sigue (audio de la transmisión). La clave interna `stream` no cambia: solo el nombre visible. Es una excepción, decidida por el propietario, al acta L66 (los equipos base no se renombran).
- **Notas con mecanismo propio, como el acta.** Se registra quién pierde y quién recupera acceso al cambiar su equipo o su confirmación; al volver a un equipo no se recuperan las notas anteriores. Reemplaza el acceso calculado al abrir de la etapa 8 («sin mecanismo aparte», entrada del 11/11/2026). Alto riesgo: contenido privado (E17 T9–T10).
- **Pastor como acceso propio:** se confirma tal como está construido (`pastor_access`).
- **Eliminar una cuenta es desactivación definitiva (P11):** estado «eliminada», sin borrar la fila de Auth hasta decidir la retención; no se borran la persona ni su historial (E17 T8).
  - *Alcance decidido por el propietario el 13/11/2026:* se bloquea el ingreso, se quitan las identidades de ingreso y se borran los datos de perfil; la persona, sus asignaciones y su historial se conservan; la fila de Auth no se borra hasta decidir la retención (E21). Pendiente de construir: hoy solo se bloquea el ingreso.

### Cómo quedó construido — 13/11/2026 (E17, rama `claude/v2-e17-cuentas-equipos-a91f47`, sin aplicar a ninguna base)

- **Transmisión (T1):** solo cambia el nombre visible del equipo con clave `stream`; `area_key_for` acepta `transmision` además de `stream`; «Sonido Stream» no cambia.
- **Historial de facultades (T2):** cada activación o desactivación deja evento con facultad, autor y fecha; la pantalla explica qué permite antes de activarla.
- **Sucesión y autonomía (T3–T4):** nombrar Responsable es una propuesta que la persona acepta; mientras no acepta, Programa sigue gestionando; al aceptar el equipo es autónomo y recibe un resumen de facultades; si queda sin Responsable, vuelve a Programa; se avisa a los Integrantes. Las facultades no sobreviven a la salida y al volver empiezan apagadas.
  - *Precisión del propietario, 14/11/2026:* Administración puede nombrar Responsable **directamente** desde la ficha de la cuenta («Editar acceso»), sin propuesta ni aceptación (atajo intencional; así lo hace `save_member_access` y cancela las propuestas pendientes). La propuesta con aceptación queda para quien la propone desde el equipo (`set_team_responsible`). Pendiente de decidir: si se permiten 2 Responsables por equipo.
- **Retirar a un Integrante (T5):** quita sus asignaciones futuras de ese equipo (también las confirmadas), avisa a la persona, al Responsable y a Programa, y registra autor y fecha; conserva la cuenta y los demás equipos.
- **Directorio para Integrantes (T6):** suma a las personas asignadas a su misma reunión o tarea; no abre teléfono ni correo.
- **Suspensión (T7):** las asignaciones futuras confirmadas pasan a «pendiente» con marca «para revisión» (así no cuentan como confirmadas en ninguna cobertura); avisos a Responsables y Programa (y a Administración si conducía un equipo); al reactivar no se devuelve lo que otra persona ya cubrió; registro con autor y fecha.
- **Eliminar una cuenta (T8):** estado definitivo «eliminada» con efectos a la vista y confirmación explícita; solo Administración, nunca la propia cuenta; ninguna ruta la reactiva ni le da accesos. **P11 se resolvió después** (ver «P11 resuelta», abajo).
- **Notas (T9–T10):** salir de todos los equipos destinatarios corta las notas existentes y volver no las recupera; los avisos acompañan (desaparecen al perder el acceso, vuelven una vez al recuperar la confirmación, cada respuesta avisa y desarchiva). **Suspender y reactivar no cuenta como salir del equipo** (confirmado por el propietario el 13/11/2026): la cuenta vuelve con las notas que ya leía, incluidas las enviadas durante la suspensión.
- **Responsable de participación (T11):** por reunión y equipo, entre quienes dijeron «puedo» para la fecha; lo elige el Responsable del equipo, Programa o Administración; sin elegir se muestra «Falta elegir responsable» en Puestos y en el Resumen, sin impedir publicar.

## P11 resuelta — 13/11/2026

- **Eliminar una cuenta** bloquea el ingreso, quita las identidades de ingreso y borra los datos de perfil (correo, nombre, apellido, teléfono, nacimiento, foto); la persona, sus asignaciones y su historial se conservan; la fila de `auth.users` no se borra. Decidido por el propietario; construido en la migración `20261128100000`.
- **Cuenta compartida:** si tiene membresía viva en otra organización, solo sale de esta; ingreso, identidades y perfil no se tocan (se muestra en la confirmación).
- **Abierto:** `auth.users.email`, la foto en Storage y el enlace persona↔cuenta quedan como están (PENDIENTES).

## Tareas y asignación — 12/11/2026 (V2 E18)

- **Entran todas las acciones de tareas (P10):** cancelar, eliminar, reactivar y restaurar (acta L708–712) y confirmar actividades específicas por separado de la reunión (L2100). Se aparta de la opción recomendada, que dejaba eliminar, restaurar y la confirmación por actividad para después. E18 pasa de 12 a 15 tareas.
- **Entra la hora personal de recordatorios (P12):** solo la preferencia, 17:00 por defecto, con el corte de 24 h (E18 T4).
- **Retirar un equipo invitado durante el vivo queda para después (P9):** los ensayos todavía no tienen vivo. Retirarlo de una reunión futura sí se construye (E18 T11).
- **Cómo quedó construido (13/11/2026):** *Función principal:* una por persona y equipo, entre sus funciones; la fija la persona o quien asigna en el equipo. Al decir «puedo» se la asigna, ya confirmada, al primer puesto libre de esa función en una reunión de ese día; sin puesto o con cruce sin excepción queda «disponible sin puesto», y nunca pisa una elección manual. *Cruces:* autorizar con motivo corresponde al Responsable de un equipo involucrado, Responsable de Programa y Administración; «Puede asignar» no alcanza (L2483). *Reemplazo en vivo:* pedirlo deja el puesto «no disponible» (sin cubrir) hasta que una persona concreta acepta o quien asigna registra a alguien sin cuenta; una propuesta por vez; quien estaba puede volver. *Reuniones idénticas:* misma fecha e inicio; «parcial» si el inicio cae dentro de otra con bloques; se avisa al crear y se permite con «Crear igual». *Retiro de equipo:* sus asignaciones quedan «no disponible» con historial, sus tareas se cancelan con motivo y se avisa; invitar de nuevo pide aceptar otra vez. *Confirmar actividades:* la acción superior confirma los puestos de la reunión; cada actividad específica se responde aparte. *Corte de 24 h:* una reunión que empieza en menos de 24 h no recibe un recordatorio nuevo de «confirmá tu asignación» (interpretación; el acta L804–808 no está en el repositorio).

## Agenda pública, feedback e historial — 12/11/2026 (V2 E19–E21)

- **La agenda pública no muestra nombre ni número de serie (P13).** Queda como hoy y `AGENTS.md:21` no cambia. Contradice el acta (L1786, aprobado en L1833) y se declara en «Reglas que cambian» del plan etapa 1. La numeración de series se construye solo dentro de la aplicación (E19 T8).
- **Se autoriza cambiar `AGENTS.md:17` para el feedback con menciones (P14).** El cambio se hace al abrir E20, antes de construir las menciones, con su propia entrada en este archivo y verificación independiente. Hasta entonces `AGENTS.md:17` sigue vigente.
- **Se difiere el borrado del historial (P16).** E21 construye solo la consulta; nadie borra historial por la aplicación.
- **Solo caduca el aviso operativo a 48 h (P17)** del cierre o la cancelación (acta L824). No se borra contenido de notas, mensajes, feedback ni registros hasta fijar plazos.

## Vínculo cuenta–persona — 12/11/2026 (V2 E12)

El vínculo entre una cuenta y su persona del directorio no da permisos: solo deja ver las propias asignaciones, confirmar y responder disponibilidad. Reglas, tal como están construidas:

- **Cuenta aprobada, una persona propia.** `ensure_my_person()` (migración `20261119130000`; Inicio y Disponibilidad la llaman) crea la persona de una cuenta aprobada en **una sola** organización y sin persona, con el nombre y apellido del perfil o el nombre visible partido; no suma equipos ni permisos. Es idempotente. Con dos organizaciones aprobadas devuelve `ambiguous` y no elige.
- **Duplicado: se busca antes de crear.** Con un correo de contacto del directorio igual al correo **verificado** de la cuenta, no se crea otra persona: queda la confirmación de un clic (`my_person_suggestion`, `reason: suggestion`). En el alta de Personas, antes de guardar se buscan personas con el mismo correo de contacto o el mismo nombre completo y se ofrece «Usar esta persona»; guardar un duplicado exige «Crear de todos modos» (E12 T3).
- **Nombre provisorio «Nueva persona»: eliminado (P6).** `redeem_member_link` (migración `20261120090000`) ya no lo usa. Sin nombre en el perfil (nombre vacío y nombre visible «Nueva cuenta») devuelve `needs_name` sin escribir nada ni consumir el enlace; `/unirse` guarda el enlace, manda a «Completá tus datos» y vuelve (E12 T4). **Corrección de la auditoría (migración `20261120110000`):** `ensure_my_person` tampoco inventa ya «Sin nombre»: sin nombre devuelve `needs_name`, no crea persona y la app manda a «Completá tus datos» primero.
- **El canje por enlace vincula por correo verificado, sin exigir membresía previa (decisión del propietario, 12/11/2026).** A diferencia de `my_person_suggestion`, el canje no pide membresía previa porque la crea el propio canje. Riesgo aceptado: quien pueda editar los contactos de una persona puede dejar que una cuenta con ese correo verificado se vincule a ella al canjear un enlace emitido por alguien autorizado. Se vincula solo con exactamente una persona activa de la organización del enlace, sin otro perfil vinculado y sin invitación viva de otra cuenta; nunca se elige entre dos.
- **Quien no se puede vincular solo** ve una salida: Administración, «Crear mi persona» con directorio vacío (E12 T1); el resto, «Pedir vínculo». Confirmaciones sin persona explica cómo vincular en lugar de prometer asignaciones, y «Primeros pasos» incluye «Vincular tu cuenta a tu persona» (E12 T9; lo ve solo quien ve «Primeros pasos»).
- **Una sola vía para invitar (P5):** Personas. Administración enlaza a Personas (se retiró «Alta o invitación»). El panel «Invitar al equipo» del Responsable reutiliza el mismo componente (`ProgramInvitations`) acotado a Integrante de su equipo y de su nómina (13/11/2026); el Responsable también crea personas nuevas desde «¿No está en la lista?» (decisión del propietario, 13/11/2026): `create_team_person` las deja solo en la nómina de su equipo (nunca Programa salvo Administración), sin contactos ni acceso; exige ser Responsable de ese equipo (o Administración), no basta la facultad «assign»; rechaza duplicados por nombre completo o por correo de contacto de alguien que quien llama ya puede ver, salvo confirmación explícita. Sin tope de tasa por llamante (límite declarado). La invitación sigue bajo `private.user_may_invite`, sin cambios. Límite: el Responsable ve la coincidencia solo en su nómina («Usar esta persona»); las de otros equipos las detecta la base sin revelar quién.
- **Texto de acceso único (E12 T5):** «Si te invitaron, entrás directo. Si no, Administración revisa tu cuenta.» en ingreso, alta, completar perfil y pendiente. Texto sujeto a validación del propietario.
- **Confirmación de publicar (E12 T6):** dice que la reunión aparece en la agenda pública (solo si no es de equipo ni hija) y por qué «No se avisará a nadie» cuando las personas asignadas no tienen cuenta. «Publicar» pasa a botón secundario junto a «Guardar ahora» porque una reunión de prueba quedó publicada creyendo que era un borrador.

## Feedback con menciones — 13/11/2026 (V2 E20, P14)

El propietario autorizó el 12/11/2026 cambiar `AGENTS.md:17` («Texto privado SOLO legible por administradores»). Regla nueva, del acta L241, L255, L257, L263 y L265:

- **Sin mención:** el texto del feedback lo leen solo la persona autora y Administración.
- **`@Responsable`:** además lo lee la persona Responsable del equipo mencionada (todo el envío).
- **`@Equipo`** (por ejemplo `@Sonido`): además lo leen las personas de ese equipo que **trabajaron en esa reunión** (registro de participación), no todo el equipo.
- **Avisos** sin el texto privado ni en la notificación ni en el correo; una sola vez por persona aunque la mencionen dos veces.
- **Histórico:** quien lo pudo leer lo sigue leyendo aunque después salga del equipo (L265).
- Sigue sin leerlo: un Responsable no mencionado, el resto del equipo, otro Integrante, `anon`.

## E20 · Interpretaciones al implementar — 13/11/2026
- «Base» del repertorio previo = tipo de reunión (`meeting_types`); el acta no está en el repo. Pendiente de confirmar (PENDIENTES E20-b).
- «Repetir con advertencia»: el repertorio no admite la misma canción dos veces (clave (reunión, canción)); se avisa sin agregarla (E20-a).
- El aviso de letra corregida va a las personas responsables o colaboradoras de Multimedia, Sonido y Sonido Stream, no solo a las asignadas a la reunión.

## E19 · Bases, series y plazos — 13/11/2026
- **Base de reunión (`meeting_bases`):** patrón habitual (tipo, día, hora, equipos). Crear una reunión desde una base copia la plantilla; si ya hay una igual ese día se avisa y se puede «Crear otra reunión». Consultar disponibilidad desde una base marca las solicitudes (`base_id`) y solo esas se vinculan a la reunión creada desde ella.
- **Series por nombre:** `find_or_create_series` busca sin distinguir mayúsculas (con bloqueo) y no duplica. Renombrar exige ver todas las reuniones de la serie (si hay privadas, «contactá a Administración») y confirma la cantidad. `public.series` ya no se escribe directo: solo por RPC (crear, renombrar, archivar, borrar vacía).
- **Numeración interna:** las finalizadas conservan su número; las futuras se numeran después de la última finalizada; no se renumera el pasado. Reuniones de equipo e hijas quedan fuera para que los números no revelen reuniones ocultas. La agenda pública sigue sin serie (P13).
- **Plazos relativos de tareas de plantilla:** días antes de la reunión; si la fecha ya pasó se elige entre fecha de hoy o sin plazo (por defecto se descarta). Al mover la reunión se desplazan los plazos.
- **Calendario:** las reuniones de equipo ya aparecían a quien puede verlas; ahora se rotulan «Reunión de equipo · [equipo]» y Programa/Administración filtran entre todas, principales y de equipo.
- **`meeting_types`:** se escribe con el permiso `plan` que ya daba la RLS (opción más conservadora, sin migración).


## E21 · Historial, retención y cierre — política A «mínima» — 13/11/2026

Decidido por el propietario el 13/11/2026 y construido en E21 (migraciones `20261129090000_action_history.sql` y `20261129090500_notice_expiry.sql`; el prefijo `20261129…` reemplaza al `20261127…` del plan porque P11 ya usó `20261128100000` y hay ramas sin fusionar con `20261128110000` a `130000`).

- **Historial y auditoría:** indefinidos y **solo lectura**. Ningún rol, tampoco Administración, los borra por la aplicación (P16 sigue diferido; lo demuestra `tests/integration/action-history.test.ts`).
- **Quién lo ve:** Administración, completo; cada Responsable, solo las filas de los equipos que lidera. Las fuentes sin equipo (en vivo, invitados, cuentas, accesos a notas, letras) son solo de Administración. Las filas de un ensayo privado de otro equipo no se muestran a un Responsable. Nunca se devuelve texto de notas, motivos, notas de participación, resúmenes de cambios en vivo, datos de invitados ni letras.
- **Qué no está en el historial:** el feedback y las observaciones de reunión no tienen tabla de eventos; no aparecen. Si se quiere «se envió una observación» como acción, hace falta una fuente nueva (sin cuerpo).
- **Contenido** (notas, mensajes, feedback, observaciones): sin borrado ni caducidad hasta fijar plazos (P17).
- **Avisos operativos:** se retiran a las 48 h del cierre efectivo (`meetings.closed_at` con la reunión finalizada) o de la cancelación (`meetings.cancelled_at`, columna nueva fijada por un disparador; las ya canceladas cuentan desde la migración). Una reunión sin cerrar conserva los suyos. «Operativos vinculados a una reunión» son los tipos: `assigned`, `removed`, `meeting_cancelled`, `schedule_changed`, `meeting_closed`, `live_*` (interrumpida, mensaje, reanudada, reemplazos), `replacement_needed`, `reminder_pending`, `swap_rejected`, `planner_*`, `task_*`, `material_new`, `repertoire_shared`, `lyrics_updated`, `review_returned`. Quedan fuera a propósito: notas, feedback, observaciones, invitaciones, pedidos, cuentas y equipos, `review_pending` y `lyrics_review_pending` (trabajo pendiente) y los avisos sin reunión. No se tocan historial, invitaciones ni contenido.
- **Trabajo programado:** `crono-unidos-notice-expiry` cada hora, solo si existe `pg_cron`; sin él la migración avisa y los avisos no caducan (el lado seguro). Verificarlo después de aplicar.
- **`auth.users`:** queda como está (correo y metadatos intactos). La foto en Storage se borra por una tarea aparte, después y sin SQL. La persona sigue vinculada a la cuenta eliminada.


## Decisiones del propietario para la salida a prueba — 15/11/2026

Origen: [PLAN-SALIDA-A-PRUEBA.md](archivo/PLAN-SALIDA-A-PRUEBA.md) §B.

- **D1 (Responsables por equipo):** se permiten **hasta 4 Responsables por equipo** (no uno solo, como recomendaba el plan). Afecta T5-b: en lugar de un índice único por equipo, un tope de 4 con consulta previa de cuántos hay hoy en producción; `rls-reviewer` obligatorio.
- **D2 (feedback propio):** la autora **ve su propio feedback, solo lectura**; hay que corregir el texto «No podés ver lo que escribiste» para que coincida con AGENTS.md:17. Afecta T7 (MC-2).
- **D7 (Google en la prueba):** se **oculta** el botón de ingreso con Google hasta probarlo en producción.


## Agrupación y navegación — 16/11/2026

Origen: [textos-antes-despues.html](https://github.com/damianjure/Crono-Docu/blob/main/informes/textos-antes-despues.html), [wireframe-agrupacion.html](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-agrupacion.html), [wireframe-menu.html](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-menu.html) y [wireframe-canciones.html](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-canciones.html). Son decisiones de diseño aprobadas por el propietario; **todavía no están aplicadas** en la app, por eso no se registran en `DESIGN.md`.

- **Menú y barra de abajo (aprobado):** seis grupos por tarea y un solo nombre en el menú lateral y en «Más». «Respuestas» ocupa el segundo lugar de la barra de abajo para todos los roles, con el número de pendientes; reúne Confirmaciones, Disponibilidad y Feedback. Calendario pasa a «Cobertura» dentro de «Más» para el Responsable y Producción/Admin; el Integrante lo conserva en la barra. «En vivo» sigue reemplazando el último ítem de trabajo.
- **«Repertorio y material» pasa a llamarse «Música por reunión» (aprobado):** es la lista de las próximas reuniones con su repertorio y su material, no una biblioteca. Sale del grupo «Biblioteca» y va con Reuniones.
- **Canciones (aprobado):** cada canción muestra «Con letra» o «Sin letra»; la letra se despliega; Spotify y YouTube son íconos que se apagan si falta el enlace; sin letra, quien escribe música ve «Cargar letra» y el resto ve «Música tiene que cargarla». La playlist no va en Canciones: es una por reunión y vive en «Música por reunión».
- **Contenidos (propuesto, sin wireframe):** dos vistas, «Por reunión» (próximas y pasadas, ordenadas por fecha de reunión) y «Catálogo» (lo de hoy). Falta dibujarlo y confirmar permisos al unir Canciones con Contenidos (`can_write_music` frente a las reglas de reuniones).
- **Mostrados y sin decidir:** Inicio en tres grupos (Ahora, Para vos, Después), Mis respuestas como pantalla con pestañas y la reunión por momento (Armar, En vivo, Cierre).
- **Vocabulario a unificar (propuesto):** un solo reintento («Reintentá»), un solo par de respuestas («Confirmar» / «No puedo»), una palabra por cosa («reunión», «En vivo»). Decisiones abiertas del propietario: «equipo» o «área», y cómo se escribe «Administración».

### Contenidos y enlaces — 16/11/2026

Origen: [wireframe-contenidos.html](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-contenidos.html) y [wireframe-enlaces.html](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-enlaces.html). **Aplicado el 17/11/2026** (paso 6 del plan de obra, rama `claude/obra-enlaces-fe0a7c`, sin push).

- **Decidido por el propietario:** la sección «Recursos y enlaces» del bloque queda **siempre cerrada**; se abre tocándola y «+ Pegar un enlace» es su primera fila (enlace, título y nota opcional).
- **Pedido por el propietario (wireframe aprobado):** pegar enlaces en el Mensaje (diapositivas de Canva), en los Recursos (con título y nota) y directo en los bloques del cronograma (por ejemplo, un video en Bienvenida o en Cierre).
- **Aprobado con los wireframes (16/11/2026):** «Sin enlace» es solo informativo y no cuenta en «Con faltantes»; «video» se carga como «Enlace» con título, sin tipo nuevo; Canciones sigue como pantalla propia porque Contenidos exige permiso de editor de reuniones y Música no lo tiene.
- **Permisos verificados (17/11/2026):** crear un recurso desde el bloque usa la misma regla de la base que Contenidos: `INSERT` en `resources` exige `plan` (`resources.insert_rows`), y quien edita reuniones (`can_edit_meetings`) siempre tiene `plan`; quien solo lee contenido, otra organización y el rol anónimo no pueden crear (probado en `tests/integration/enlaces-contenidos.test.ts`). No se amplió ninguna lectura ni escritura. Editar un recurso sigue limitado a los no vinculados y no archivo; la nota se edita por la nueva sobrecarga de `update_unlinked_url_resource` (mismas guardas). Como el editor sigue exigiendo `plan`, Música sin `plan` sigue sin crear recursos.
- **Construido:** `messages.slides_url` y `resources.note` (migraciones `20261207090000` y `20261207090100`, solo columnas aditivas con check de HTTPS/500 caracteres); «+ Pegar un enlace» en el bloque (`createBlockLink`); Contenidos con «Por reunión» (Próximas, Pasadas por mes, «Con faltantes») y «Catálogo» con «Usada en…» (`/cronograma/contenidos?vista=…`; por defecto «Por reunión», salvo tras guardar o borrar, que vuelve al Catálogo). «Con faltantes» pide mensaje solo si la reunión tiene un bloque de mensaje y canciones solo si tiene uno de música. Pendiente fuera de este paso: el enlace del menú a «Contenidos» y renombres (`nav.ts`), y mostrar el recurso con nota en la vista del bloque publicado.

### Inicio en tres grupos — 16/11/2026

Origen: [wireframe-inicio.html](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-inicio.html). Aún sin aplicar; wireframe aprobado por el propietario el 16/11/2026.

- **Decidido por el propietario:** «Para vos» muestra como máximo **3 pendientes**, con el total junto al título y un «Ver todo» al final que abre Respuestas.
- **Aprobado con el wireframe:** los grupos «Ahora» (una sola tarjeta: en vivo, algo que pide respuesta, la reunión que se prepara o «Estás al día»), «Para vos» y «Después» (plegado: Próximas reuniones, Áreas, Primeros pasos); «Tu cuenta está lista» dentro de Primeros pasos; invitaciones y propuestas en una sola tarjeta «Te piden una respuesta».

### Respuestas — 16/11/2026

Origen: [wireframe-respuestas.html](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-respuestas.html). Aún sin aplicar; wireframe aprobado por el propietario el 16/11/2026.

- **Decidido por el propietario:** el motivo de «No puedo» pasa a ser **opcional**. Revierte la decisión del 26/10/2026 («Paso 5 del plan»: obligatorio, 3 a 300 caracteres). Hay que cambiar una migración nueva (la tabla del motivo y `respond_assignment` exigen hoy 3 a 300 caracteres), la validación del formulario y los textos «Contanos el motivo…», y mostrar «Sin motivo» a quienes lideran. No se toca el motivo de los días marcados en Disponibilidad ni el de las propuestas de reemplazo.
- **Hecho el 17/11/2026 (paso 8):** migración `20261205090000_decline_reason_optional.sql` (`respond_assignments` y `notify_unavailable_response` redefinidas desde su texto vigente con `pg_get_functiondef`; la columna `reason` admite nulo). **Mínimo de caracteres: se elimina.** Si se escribe un motivo, el único límite es el máximo de 300 (error «Reason too long» en la base, «El motivo puede tener hasta 300 caracteres.» en la interfaz): un mínimo sobre un campo opcional solo estorba («No», «Viaje» son respuestas válidas). Un «No puedo» sin motivo guarda su fila de historial con motivo nulo; el aviso a quienes lideran no lleva `reason` y se lee «Motivo: Sin motivo».
- **Propuesto, sin aprobar:** pantalla «Respuestas» con las pestañas Confirmar, Disponibilidad y Feedback; los avisos de asignación enlazan a ella; las herramientas de gestión de puestos quedan en la reunión.
- **Pedido por el propietario (16/11/2026), a confirmar con el wireframe:** la tarjeta de asignación muestra el **equipo y el puesto** (hoy solo el puesto en la vista de gestión), una **nota opcional del encargado** y un botón **«Aún no lo sé»**. La nota no existe hoy: requiere columna opcional en la asignación. «Aún no lo sé» requiere un cuarto estado (hoy solo `pending`, `confirmed`, `unavailable`, y `pending` también significa «no lo vio»); debe seguir contando como pendiente. Ver [wireframe-respuestas.html](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-respuestas.html), sección 1b.
- **Decidido por el propietario (16/11/2026):** «Aún no lo sé» tiene recordatorio **7 días y 2 días antes** de la reunión, solo para quien respondió eso (quien nunca respondió sigue con el aviso actual). Si la reunión se arma con menos de 7 días, el primer aviso sale al responder. Quien gestiona ve «Aún no sabe», distinto de «Por confirmar». A verificar al construir: si se reutiliza el aviso `reminder_pending` y si Producción recibe algo cuando alguien sigue sin decidir a 2 días.
- **Hecho el 17/11/2026 (paso 9, tarjeta de asignación):** migraciones `20261206090000_confirmation_status_unsure.sql` (solo agrega el valor `unsure` al enum `confirmation_status`, aparte porque un valor nuevo no se puede usar en la misma transacción) y `20261206100000_assignment_card_note_unsure.sql` (columna `assignments.manager_note`, `set_assignment_note`, recordatorios, y las funciones existentes redefinidas desde su texto vigente con `pg_get_functiondef`). Lo que se decidió al construir:
  - **Equipo y puesto:** la tarjeta dice «Cámara y video · Cámara 1» (equipo y rol del puesto, que `get_meeting_confirmations` ya devolvía); una actividad concreta del programa se nombra debajo. Sin cambios en la base para esto.
  - **Nota del encargado — quién escribe:** quien puede `assign` sobre el equipo de esa asignación (Responsable del equipo, Programa/Producción y Admin; también un Colabora con ese permiso fino), con la RPC `set_assignment_note` (máximo 300 caracteres, vacío la borra; no se puede en una reunión cerrada ni en una asignación ya reemplazada). La persona asignada **no** la edita. Se escribe hoy desde «Confirmaciones» («Dejar una nota» / «Cambiar la nota» en cada fila).
  - **Nota — quién lee:** la persona asignada y quienes gestionan, exactamente la política de lectura de `assignments` (`read_assignments`: `assign` o `confirm` sobre el equipo); no se amplió ninguna lectura. Viaja en el payload del aviso de asignación (solo lo lee la persona asignada) y en `get_meeting_confirmations`. No sale en el calendario personal ni en el calendario ICS. Un cambio de nota **no** genera un aviso nuevo ni una fila de historial (`audit_assignment` ignora los cambios que solo tocan `manager_note`); el aviso de asignación lleva la nota que había al crearse (los avisos son «congelados»), así que una nota escrita o corregida después se ve en la tarjeta pero no reescribe un aviso ya enviado. No se guarda quién la escribió: la tarjeta dice «Nota del encargado» sin nombre (el wireframe mostraba «— Lucas, encargado»).
  - **«Aún no lo sé» (`unsure`):** cuenta como **pendiente** en el número de la pestaña Confirmar y de la barra, en «Para vos» de Inicio, en el resumen de Confirmaciones («2 pendientes (1 aún no sabe)»), en la cobertura del mes, en el calendario (`calendar_overview`), en el estado de «Personas» (`people_matrix`) y en el conteo del vivo (`get_live_snapshot`); la tarjeta de la persona sigue entre las pendientes mientras no responda otra cosa. Quien gestiona lo lee «Aún no sabe» (la persona, «Aún no lo sé»). Se puede pasar a Confirmar, «No puedo» o volver a pendiente cuando quiera. «Aún no lo sé» **no** se responde por otra persona desde Confirmaciones (quien gestiona sí puede confirmar o marcar «No puedo»).
  - **Dos excepciones, por no tocar el área del cronograma:** la pantalla Puestos y el editor del equipo (`get_team_block_responsibles`) solo conocen tres estados, así que ahí «Aún no lo sé» se lee como «Pendiente» (en Puestos lo hace el esquema de `src/lib/staffing/model.ts`; en el editor, la función SQL). Falta enseñarles «Aún no sabe» y mostrar/escribir la nota en Puestos: **lo hace la sesión del cronograma** (ver `PENDIENTES.md`).
  - **Recordatorios:** se reutiliza el aviso `reminder_pending` (con `reminder: "unsure"`, la etapa 7 o 2 y los días que faltan en el payload) y el trabajo diario que ya existe (`private.send_assignment_reminders`, 09:00 de Buenos Aires, que ahora también llama a `private.send_unsure_reminders`): ninguna cola ni trabajo nuevo. Sale uno 7 días antes y otro 2 días antes, una vez cada uno; quien responde «Aún no lo sé» con menos de 7 días recibe el primero en ese momento (disparador sobre la asignación). Si responde con 2 días o menos recibe solo el de 2 días, y una reunión que empieza en menos de 24 horas no recibe ninguno (misma regla que el recordatorio de siempre). El recordatorio de siempre (3 días, solo pendientes) no cambia y no lo bloquea haber recibido uno de «Aún no lo sé». *(Resuelto el 18/11/2026: ver abajo, «Tarjeta de asignación: lo que faltaba».)*
  - **Verificado: Producción no recibe ningún aviso cuando alguien sigue en «Aún no lo sé» a 2 días.** Hoy a quienes planifican solo les llegan `planner_unavailable_response`, `planner_unavailability_conflict` y `planner_swap_request`; nada avisa de una respuesta sin decidir. Hay mecanismo claro (`planner_recipients` y `planner_notice_payload`) pero habría que sumar un tipo de aviso nuevo (valor nuevo del enum, migración aparte, texto, vencimiento) y es una decisión de producto, así que **no se implementó**. Por eso la tarjeta no promete «Le avisamos a Producción» (como decía el wireframe): dice «Te vamos a recordar 7 y 2 días antes de la reunión». Quien gestiona ve «Aún no sabe» en Confirmaciones y en los contadores. *(Reemplazado el 18/11/2026: el propietario decidió el 17/11/2026 que sí recibe el aviso; ver abajo.)*
  - **Tarjeta de asignación: lo que faltaba (decidido por el propietario el 17/11/2026, hecho el 18/11/2026).**
    - **Aviso a Producción por «Aún no lo sé».** Tipo nuevo `planner_unsure_pending` (migraciones `20261208090000` el valor del enum y `20261208090100` la función). Lo genera `private.send_planner_unsure_notices()`, que el mismo trabajo diario de recordatorios (`send_assignment_reminders`, 09:00 Buenos Aires) ya llama: no hay cola ni trabajo nuevos, y las preferencias son las que ya tienen los avisos (no existen preferencias por tipo; el canal es la bandeja de Avisos, igual que `planner_*`). **A quién llega:** a los mismos destinatarios de los avisos `planner_*` (`private.planner_recipients`): Admin o quien tenga `plan` en toda la organización, y quien tenga `assign` en general o para el equipo del puesto (Producción y el Responsable de ese equipo). No lo recibe la persona que respondió ni el Responsable de otro equipo. **Por qué no amplía lecturas:** cada aviso va a la bandeja de su destinatario (RLS propia de `assignment_notifications`) y solo lleva lo que ya llevan los demás avisos de planificación (título, fecha, hora, equipo, puesto y nombre de la persona, más los días que faltan); nunca la nota del encargado ni el motivo.
    - **Cuándo sale:** una sola vez por asignación y destinatario (la reunión va implícita en la asignación; si la persona vuelve a «Aún no lo sé» después, no se repite), solo si la asignación sigue en `unsure` (si ya confirmó, dijo que no puede o volvió a pendiente, no sale), no fue reemplazada, la reunión está publicada, faltan 2 días o menos y la reunión no empieza en menos de 24 h. Caduca como los demás avisos operativos (48 h después de cerrada la reunión: se agregó a `expire_operational_notices`). Texto: «Ana sigue sin saber si puede», con «Respondió «Aún no lo sé»; faltan 2 días» y puesto y reunión; el enlace «Gestionar puestos» ya lo da `isPlannerNotice`.
    - **Puestos y editor del equipo.** Muestran «Aún no sabe» (migración `20261208090200`: `get_meeting_staffing`, `get_block_staffing` y `get_team_block_responsibles` devuelven el estado real, antes `unsure` se leía como «Pendiente», y la nota). Esto además arregla un fallo: al «Reemplazar» a alguien en «Aún no lo sé» la comparación de estado fallaba con «Staffing conflict» porque la pantalla mandaba «pending». La nota se escribe con `set_assignment_note` (misma regla: Responsable del equipo, Programa/Producción y Admin) desde el mismo componente de la tarjeta, en cada puesto y en cada responsable de bloque, y al asignar o reemplazar hay un campo de nota opcional (la acción llama a `set_assignment_note` con la asignación nueva; si la nota falla, la asignación queda y lo dice). Quién lee la nota no cambió: las tres funciones ya limitaban las filas a quien puede asignar y leer personas para el equipo. Los contadores (líderes de actividad por confirmar, cobertura) siguen contando `unsure` como pendiente.

### Personas y equipos — 16/11/2026

Origen: [wireframe-personas.html](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-personas.html). Aplicado en `/personas` (paso 5 del plan de obra); el menú se repunta en el paso 12. Wireframe aprobado por el propietario el 16/11/2026.

- **Aprobado con el wireframe:** una sola pantalla «Personas y equipos» con cuatro pestañas (Personas, Equipos, Por aprobar, Invitaciones). Hoy aprobar e invitar está repartido entre `/personas` (pestaña Accesos), `/administracion` (Accesos) y `/administracion/personas`, más una ficha aparte. Administración queda con Reportes, Historial y Diagnóstico.
- **Aprobado:** una ficha por persona con tres bloques (Contacto, Equipos y rol, Acceso) y «Permisos finos» plegado en «Avanzado».
- **Aprobado:** se sacan los textos que repiten el título o explican lo obvio (ver tabla 4 del wireframe).
- **Verificado al construir:** «Permisos finos» agrega o quita una acción suelta (cualquiera de las 12, también «Administrar») por cuenta, para un equipo o toda la organización, y vincula la persona; lo que viene del cargo no se revoca ahí. **Discrepancia abierta, sin resolver:** la regla «Personas es para Admin, Programa (incluido Colabora) y el Responsable de su equipo» (línea de «Personas») dice que Colabora, Solo ve y Consulta no la ven, pero `can_view_people` deja entrar a quien sea Colabora en cualquier equipo (migración `20261105020000`). La pantalla mantiene lo que decide el código; no se cambió ningún permiso. Las rutas viejas redirigen a la pestaña o ficha correspondiente. _Resuelta el 10/12/2026: vale «Personas para Colabora» (05/11/2026); `can_view_people` coincide con esa decisión._

### Cobertura — 16/11/2026

Origen: [wireframe-cobertura.html](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-cobertura.html). Aún sin aplicar; wireframe aprobado por el propietario el 16/11/2026.

- **Aprobado con el wireframe:** una pantalla «Cobertura» con pestañas Calendario, Puestos y Personas (esta solo para Producción/Admin) en lugar de tres rutas sueltas. Se van los enlaces cruzados entre calendario y matriz. Quienes solo ven el calendario no tienen pestañas.
- **Aprobado:** resumen del mes como porcentaje más tres datos; «Para atender» primero; leyenda de colores y aclaración sobre opcionales y críticos plegadas en «Cómo se calcula». Los umbrales y el cálculo no cambian.
- **A verificar antes de construir:** que ninguno de los cinco números actuales haga falta aparte; si «Para atender» es el mismo cálculo que en Inicio; que las rutas viejas sigan respondiendo.

### Entre equipos — 16/11/2026

Origen: [wireframe-entre-equipos.html](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-entre-equipos.html). Aún sin aplicar; wireframe aprobado por el propietario el 16/11/2026.

- **Aprobado con el wireframe:** una pantalla «Entre equipos» con las pestañas Notas y Pedidos, con el número de pendientes en cada una; Pedidos suma «Pendientes» y «Respondidos».
- **Aprobado:** se sacan los dos subtítulos explicativos; la privacidad de las menciones queda junto al campo y «La primera respuesta lo cierra» bajo el botón de enviar.
- **Sin cambios:** quién envía y responde, que la primera respuesta cierre el pedido y la privacidad de las menciones. Chat, derivaciones y adjuntos siguen fuera del piloto.
- **A verificar antes de construir:** qué ve quien solo tiene una de las dos pestañas; cómo se calcula el número de cada pestaña; que las rutas viejas sigan respondiendo.

### Mi cuenta — 16/11/2026

Origen: [wireframe-mi-cuenta.html](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-mi-cuenta.html). Aplicado en la ruta `/cuenta` (paso 4 del plan de obra); el menú y «Más» se repuntan en el paso 12. Wireframe aprobado por el propietario el 16/11/2026.

- **Aprobado con el wireframe:** una pantalla «Mi cuenta» con cinco bloques (Mis datos, Equipos y función, Entrar a la aplicación, Avisos y recordatorios, Este dispositivo) y «Cerrar sesión». Reúne «Más → Tu cuenta», «Tus datos», «Cambiar contraseña» y «Configuración». «Más» tiene un solo ítem «Mi cuenta» y «Avisos».
- **Aprobado:** se saca la zona horaria (no es editable), el subtítulo «Tu espacio de trabajo, a tu manera.» y otros textos decorativos; «Estado del sistema» va a Administración → Diagnóstico. El primer ingreso («Completá tus datos») no cambia.
- **A verificar antes de construir:** dónde queda «Agenda pública»; que las rutas viejas redirijan.

### Vocabulario y accesos — 16/11/2026

Decidido por el propietario el 16/11/2026. **Aplicado a los textos visibles el 18/11/2026 (paso 13 del [plan de obra](https://github.com/damianjure/Crono-Docu/blob/main/informes/plan-de-obra-agrupacion.md)).**

- **«Equipo», no «área»,** en toda la aplicación. Se cambian «Mi área», «Rol por área» y similares. Las claves internas no cambian.
- **«Admin»** para el rol y su etiqueta; «Administración» se mantiene como título de la sección. Se evita «administrador» suelto.
- **«Planificación» no es un rol:** en los tres textos donde aparece pasa a decir **«Programa»**.
- **«Agenda pública» sale del menú.** La página pública sigue existiendo por su dirección.


### Vocabulario aplicado (paso 13) — 18/11/2026

- **Solo textos visibles.** Sin migraciones, permisos ni renombres de rutas, tablas o identificadores. Registrado en `DESIGN.md` («Vocabulario vigente») y vigilado por `tests/vocabulario.test.ts` (ni «área» ni «administrador» en la interfaz).
- **Criterio sobre «Administración»:** se queda como título de la sección (menú y metadata) y en el nombre de la pestaña; cuando es quien actúa o el rol, dice «Admin».
- **Se dejó a propósito:** «Planificación y coordinación de reuniones…» (descripción de la aplicación, no un rol); «Planificar» y «permisos de planificación» (nombres de permisos); «planificada/o» (adjetivo de tiempo); «Administración» del menú; la palabra «administrador» en la lista de contraseñas prohibidas.
- **Textos que viven en la base y no se tocaron:** los mensajes de error de las funciones SQL («Staffing conflict», «Forbidden», etc.) no llegan a la pantalla: el código los traduce. Los avisos ya generados guardan su contenido en la base; los que se muestran se arman al leerlos (`notifications/model.ts`), así que ya salen con el vocabulario nuevo. No se encontró texto en la base que haya que migrar.

### Menú por rol aplicado (paso 12) — 17/11/2026

Aplicado en `src/lib/nav.ts`, `src/components/shell.tsx` y `src/app/mas/page.tsx`. El menú sigue sin conceder nada: cada página y cada función de la base deciden quién entra.

- **Un solo agrupamiento** (`menuGroups`) para el lateral y «Más»: Reuniones, Entre equipos, Biblioteca, Personas y Cuenta. La barra de abajo: Inicio y Respuestas para todos, más dos ítems de trabajo; «En vivo» reemplaza al último.
- **Calendario:** quien ve Cobertura (Admin, Programa Responsable, Responsable de equipo) lo tiene como pestaña de «Cobertura» y no como ítem aparte; el resto lo conserva.
- **Discrepancia entre el wireframe y lo decidido:** el wireframe deja «Repertorio y material» en «Biblioteca»; la decisión del 16/11/2026 lo renombra «Música por reunión» y lo pone con Reuniones. **Se siguió la decisión escrita.** «Contenidos» queda en Biblioteca, visible para quien puede editar reuniones (Admin y Programa, incluido Colabora).
- **Otras decisiones tomadas al construir:** «Notas y pedidos» es un solo ítem (un Integrante lo ve como «Notas»); «Administración» abre `/administracion/reportes` (la ruta raíz redirige a Personas); un Responsable conserva «Historial» en «Personas» (el wireframe no lo mostraba); «Personas y equipos» abre `/personas`, que elige la primera pestaña permitida. «Agenda pública» salió del lateral, de «Más» y del menú de cuenta (la ruta sigue).
- **Sin construir:** el número de pendientes en «Respuestas» (ver `PENDIENTES.md`).

### La reunión por momento — 16/11/2026

Origen: [wireframe-reunion-por-momento.html](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-reunion-por-momento.html). Wireframe aprobado por el propietario el 16/11/2026; **aplicado el 18/11/2026 (paso 11)**.

- **Pedido por el propietario (16/11/2026):** renombrar «Armar» a **«Preparar»**, dividirlo en **«Programa» y «Personas»**, y mover **«Enviar una observación»** a En vivo.
- **Aprobado con el wireframe:** tres momentos arriba (Preparar, En vivo, Cierre); dentro de Preparar, dos pestañas (Programa; Personas con Puestos, Participantes y Contenido por equipo); Cierre con Resumen y Participación; «Compartir» como botón del encabezado; «Confirmaciones» sale a Respuestas.
- **Resuelto al construir (18/11/2026):** la consola en vivo vuelve a la reunión con el botón «Reunión» (`/cronograma/[id]/en-vivo`). Cada rol ve lo que ya veía: Preparar siempre; En vivo si la reunión está publicada y no cancelada, o para quien planifica; Cierre para quien planifica o cuando terminó; Personas solo si hay alguna sección alcanzable (Puestos con `can_staff_meeting`, Participantes con `list_meeting_groups`, Contenido por equipo con `team_note_editor_teams`). Envía una observación quien no edita el programa (sin cambio: la base lo valida); la leen Programa y Admin desde «Ver observaciones recibidas». Sin migraciones ni cambios de permisos.
- **Diferencia con el wireframe:** «Ver respuestas» de Puestos sigue enlazando a la vista de gestión por persona (`/confirmaciones?meeting=`), que ya redirige a `/respuestas` para quien no gestiona a otros: ir directo a Respuestas haría perder esa vista. Personas no muestra el conteo «5 de 7 confirmados» (hoy exige leer toda la cobertura); queda pendiente.

### Ajustes del recorrido por rol — 18/11/2026

Decididos por el propietario tras el recorrido por rol de la misma fecha (hallazgos en [PENDIENTES.md](PENDIENTES.md) → «Recorrido por rol 18/11/2026»).

- **«Producción» pasa a «Programa» en lo visible** (siete textos y las etiquetas del rol especial heredado y de la invitación). Identificadores, rutas y datos no cambian. Las decisiones históricas de este archivo siguen diciendo «Producción» porque así se tomaron.
- **Personas: el acceso no cambia.** El Responsable de equipo ve a su equipo y a los Responsables de otros equipos (con equipo y rol), más a quienes comparten reuniones o tareas que tiene autorizadas (`private.can_view_directory_person`, migración `20261123130000`). Los 20 del recorrido venían de datos de prueba donde todos comparten reuniones. Se corrigió el wireframe y quedó fijado por `tests/integration/responsable-people-directory.test.ts`. El Colabora (Integrante) ve compañeros, Responsables y Admin, y a quienes comparten reunión o tarea; sin contactos.
- **«Enviar una observación» la pueden enviar también Programa y Admin.** Cambia una regla de escritura: la migración `20261211090000_meeting_observation_planners_send.sql` quita de `send_meeting_observation` el guard «Use the editor» y suma plan/administer a las personas autorizadas. No se abre ninguna lectura: `list_meeting_observations` sigue solo para Programa y Admin. Quien envía no recibe su propio aviso. Quien edita con el paquete suelto `edit_schedule` también puede enviar (antes quedaba afuera).
- **Cobertura:** el menú abre en la pestaña Calendario. **Ambigüedad resuelta por lo más simple:** el wireframe dice «Calendario a secas» para quien no ve Cobertura, pero la base le da `can_view_coverage` al Colabora de Programa y la pantalla ya le mostraba las pestañas; en vez de restringir la lectura, su menú dice «Cobertura».
- **Nota del encargado:** no se sabe quién la dejó (la columna `assignments.manager_note` no guarda al autor); decirlo exige una columna nueva, queda en PENDIENTES.

### Arreglos previos a la pasada Android — 19/11/2026

Decididos por el propietario al revisar [PLAN-ARREGLOS-PRE-PASADA.md](archivo/PLAN-ARREGLOS-PRE-PASADA.md) («hacemos como vos decís»). Aplicados en la rama `claude/arreglos-pre-pasada-c30422`.

- **Cuenta suspendida (U10, F1-04/F1-06):** `/pendiente` muestra una pantalla propia, «Acceso suspendido» con «Tu acceso está suspendido. Hablá con Admin.», «Ver agenda pública» y «Cerrar sesión». Quien ya pidió acceso ve «Solicitud enviada» y el botón deshabilitado; `requestAccess` no registra otra solicitud ni dice «Solicitud registrada» si la cuenta sigue suspendida o pendiente. `accessContext` suma el campo `membership` sin cambiar `state` (unos 20 consumidores comparan `state`). La base no cambia: `request_access` sigue sin reactivar.
- **F1-03, opción a:** se saca el enlace muerto «Cambiar o agregar contraseña» de `/completar-perfil`. No se abre `/cuenta` a quien no está aprobado.
- **Copia local del editor (U11, H1), opción B con aislamiento por persona:** los cambios sin guardar se copian en `localStorage` solo en los dos huecos que el autoguardado del servidor no cubre (hoja de actividad o diálogo de publicación abiertos, guardado fallido). La clave es `crono:editor-backup:<userId>:<meetingId>`: otra cuenta en el mismo navegador no ve la copia. `revokeOfflineIdentity` borra todas las copias (de cualquier persona y reunión, y las de la clave vieja) al cerrar sesión. Las copias con la clave vieja se borran al detectarlas y no se ofrecen. Si otra persona guardó mientras tanto, no se borra en silencio: el aviso dice «Otra persona guardó cambios; tu copia no se puede restaurar» y se descarta con un botón. «Restaurar» nunca guarda: solo llena el editor.
- **`/personas` sin permiso:** una persona sin `read_people` ve el 404 unificado y no «No pudimos cargar esta página». La autorización sigue en la base (`directory_team_references` lanza `Forbidden`).
- **Botones de `mi-area`:** Aceptar y «No puedo» pasan a `ghost` al usar `SubmitButton`; se deja así.
- **No decidido, queda abierto:** `window.confirm` en el editor (H2), atrás del sistema con los modales (H9) y `viewport-fit=cover` (H3, con `env(safe-area-inset-top)` y prueba en iPhone).


### Decisiones de producto tras la pasada Android — 19/11/2026

Decididas por el propietario al cerrar la pasada. Se aplican en una tanda posterior; hasta entonces no hay cambio en el código.

- **Sesión vencida (F1-19), opción A:** al vencerse la sesión, `/ingresar` dice «Tu sesión venció. Ingresá de nuevo.» y, al entrar, devuelve a la persona a donde estaba.
- **Oferta repetida de un equipo (F1-18), opción A:** si ya hay una oferta pendiente de ese equipo a esa persona, no se crea otra y se avisa «Ya hay una oferta pendiente para esta persona». Aparte, una invitación rechazada no puede mostrarse como «Aceptada» (error, se corrige sin decisión).
- **Atrás con datos sin guardar en «Mi cuenta» (S23), opción B:** se deja como está; el formulario es corto y un diálogo extra en cada atrás molesta más de lo que ayuda.

## Nombres de la barra de abajo y de Avisos — 20/11/2026
Decididos por el propietario tras ver la barra a letra muy grande en el celular (etiquetas cortadas con elipsis). **«Respuestas» pasa a llamarse «Avisos»** (menú, barra, título y encabezado de `/respuestas`) y **el actual «Avisos» pasa a «Notificaciones»** (campana, `/avisos`, «Más», mensajes). Las direcciones (`/respuestas`, `/avisos`) y los textos «Respuestas guardadas.» (respuestas de confirmación) no cambian. En la barra de abajo, y solo ahí, nombres cortos: Cronograma → **Crono**, Calendario → **Fechas**, Mi equipo → **Equipo** (`bottomLabel` en `src/lib/nav.ts`); «Inicio», «Avisos», «Personas», «En vivo» y «Más» quedan igual. Reemplaza lo dicho sobre «Respuestas» en «Menú y barra de abajo (aprobado)».

## Mover actividades: Subir/Bajar fuera del detalle — 20/11/2026

El propietario probó «Subir/Bajar» dentro del «⋯» del detalle de la actividad y lo descartó: la hoja de detalle tapa la lista, no se ve el movimiento y no tiene lógica ahí. Se retiró del detalle. Mover una actividad queda solo con el asa de arrastre (y la alternativa de teclado). Los tres puntos de los menús de acciones siguen siendo verticales.

## Disponibilidad: consultar por función y «Días que puedo» — 24/11/2026
Pedido por el propietario. **Consultar por función (opción B):** al consultar disponibilidad, el formulario del responsable muestra a cada persona con un selector de función ya marcado en su función principal; puede elegir otra de las que esa persona tiene en el equipo. La función pedida se guarda en la consulta (`availability_requests.role_id`, opcional), la persona la lee en Avisos → Disponibilidad como «como <función>», el tablero del responsable muestra «Consultada como …», y al decir «puedo» se asigna al puesto de esa función; sin función guardada rige lo de siempre (la principal). Una consulta sin responder se puede volver a pedir con otra función. **«Días que puedo» (opción A):** la persona marca por su cuenta los días que puede servir, sin que nadie le haya preguntado; el responsable los ve en «Se ofrecieron» con su función principal. Un día sin marcar es «sin informar», nunca «no puede»; las ausencias cargadas siguen ganando (esos días no aparecen en «Se ofrecieron»). Marcar un día no asigna a nadie. Migraciones `20261214090000_availability_function.sql` y `20261214100000_offered_days.sql` (aditivas; sin aplicar a producción hasta el OK del propietario).


## Inicio: tu asignación antes que completar el equipo — 25/11/2026
Decidido por el propietario. En la zona «Ahora» de Inicio (`ahoraKind` en `src/lib/home-groups.ts`), lo que le piden **a la persona** va antes que lo que **gestiona**: si alguien es Responsable de un equipo y además tiene una asignación por responder en la próxima reunión, «Ahora» muestra primero su asignación (con «Confirmar» en un toque) y después «Completar puestos». Motivo: si el Responsable no confirma lo suyo, su propio equipo queda incompleto. El orden en vivo y las invitaciones pendientes no cambian. Aún no está en el código.

## Inicio: los pedidos sin responder cuentan en «Te piden una respuesta» — 25/11/2026
Decidido por el propietario. Hoy Inicio no muestra pedidos: solo llegan por la campana y por «Notas y pedidos» en «Más». Los pedidos sin responder dirigidos a la persona (o a un área donde puede responderlos, según las reglas vigentes de pedidos) se suman al conteo de «Te piden una respuesta» en «Ahora», con enlace directo al pedido. Para el Pastor cubre su tarea más concreta (por ejemplo, los versículos que le pide Multimedia) sin un estado propio: si no tiene pedidos, «Ahora» le muestra la próxima reunión. No se amplía quién puede leer un pedido: Inicio muestra solo los que la persona ya puede leer hoy; el cambio pasa por `rls-reviewer` y lleva test de visibilidad. Aún no está en el código.

## Alta de reunión de equipo sin «¿Desde dónde?» — 04/12/2026
Aprobado por el propietario sobre boceto. La reunión de equipo pregunta solo cuándo y a quién invitar, sin numeración (el primer paso no dejaba elegir nada); con más de un equipo liderado queda el selector «Equipo». La reunión general conserva sus tres preguntas. Ajusta lo decidido el 25/11/2026.

## Crear una reunión en 3 preguntas — 25/11/2026
Decidido por el propietario tras compararlo con el asistente de Tecnoiglesia. «Nueva reunión» deja de ser un formulario largo con cuatro selectores de partida (Tipo, Plantilla, Reunión habitual, Serie) y pasa a tres preguntas, una por pantalla y con progreso:
1. **«¿Desde dónde arrancás?»** con cuatro tarjetas para tocar: «Copiar la anterior», «Reunión habitual», «Plantilla» y «En blanco», cada una con una línea que explica qué copia. «Reunión habitual» y «Plantilla» abren debajo la lista para elegir; las reuniones habituales se listan todas, con nombre, días y hora (por ejemplo «Culto dominical · dom 10:00»).
2. **«¿Cuándo?»**: fecha y hora. Si se eligió una reunión habitual, viene completo con su próximo día y su hora; solo se confirma.
3. **«¿Qué equipos participan?»**: marcados de antemano según el punto de partida.
Dentro de la reunión, una lista de pasos fija arriba: Programa · Puestos · Publicar, cada uno con su estado. No se copian la imagen de portada ni las notas del asistente de Tecnoiglesia. Falta verificar si una reunión hoy guarda qué equipos participan; si no, la pregunta 3 necesita migración aditiva y `rls-reviewer`. Aún no está en el código; requiere registrar el diseño en `DESIGN.md` al construirlo.

## Canciones: ficha por canción en 3 tramos — 25/11/2026
Decidido por el propietario tras compararlo con Tecnoiglesia. Cada canción tiene su ficha, con la misma distribución que la de Tecnoiglesia pero con los tokens de Crono: arriba título y artista; chips de tono, BPM y etiqueta; «Agregar a una reunión»; pestañas Letra · Acordes · Video · Historial. Se construye en tres tramos:
1. **Ficha con lo que ya existe:** letra (con su revisión), YouTube y Spotify, BPM, e historial de reuniones donde se usó (sale del repertorio).
2. **Acordes por canción con transponer:** los acordes se guardan una vez en la canción, con acordes entre corchetes dentro de la letra y separados por secciones (Intro, Verso, Coro). Cada reunión elige solo el tono. Migración aditiva, `rls-reviewer` (hoy los acordes son solo de Música) y tests del transpositor.
3. **Pegar letra con acordes** y separarlos solos: solo si Música lo pide.
No se hace: catálogo público («Explorar»), por derechos de letras y acordes; playlists, porque el repertorio por reunión ya cumple ese papel; ver acordes como números o grados. Aún no está en el código; el diseño se registra en `DESIGN.md` al construirlo.

## Una sola entrada «Música» en el menú — 25/11/2026
Decidido por el propietario. «Canciones» (`/canciones`, grupo «Biblioteca») y «Música por reunión» (`/repertorio`) se unen en una sola entrada **«Música»** con dos pestañas: **Canciones** (la biblioteca y desde ahí cada ficha) y **Por reunión** (el repertorio de cada reunión, como hoy). La pestaña «Historial» de la ficha enlaza al repertorio de cada reunión. Como no hay uso real, no se mantienen las direcciones viejas: se elige una dirección limpia y se actualizan todos los enlaces internos. «Contenidos» queda donde está. Aún no está en el código; se registra en `DESIGN.md` al construirlo.

## Simplificar sin cuidar compatibilidad mientras no haya uso real — 25/11/2026
Dicho por el propietario: la app no tiene uso ni datos reales; todo es prueba. Vale para toda la app, no solo para las decisiones del 25/11: al construir o al tocar cualquier parte se puede achicar tablas, columnas, rutas, enlaces y código si eso deja el diseño más simple y limpio, sin redirecciones ni capas de compatibilidad para lo viejo. Límites que siguen: las migraciones ya versionadas no se editan (se agrega una nueva, que puede quitar o renombrar); todo cambio de datos o permisos pasa por `rls-reviewer` y tests; aplicar una migración que borra al Supabase real sigue pidiendo el OK del propietario. Cuando haya uso real, esta regla se revisa.

## «Programa» pasa a llamarse «Coordinación» — 25/11/2026
Decidido por el propietario. Solo cambia el nombre, no los permisos: el área Programa se llama **«Coordinación»** y su Responsable se muestra como **«Coordinador de reunión»**. El Integrante del área sigue editando y enviando a revisión sin publicar. Sin tablas nuevas; por la regla de simplificar, el renombre se hace completo (textos, claves y nombres en el código) sin capas de compatibilidad.

## Suscripción a Google Calendar con enlace privado — 25/11/2026
Pedido por el propietario, tomando como referencia Tecnoiglesia (captura `calnot/08_calendario_vista.png`). Hoy `api/calendario/mis-asignaciones` solo **descarga** un `.ics` con la sesión iniciada: es una foto fija y Google Calendar no puede suscribirse, porque no tiene la sesión. Se cambia por **«Mi calendario»**: un enlace privado por persona, con un token secreto, que el calendario del teléfono consulta solo y se mantiene al día. Botones **«Añadir a Google Calendar»** y **«Añadir a Outlook u otro»**, y «Regenerar enlace» con confirmación (el enlace viejo deja de funcionar). Las asignaciones sin responder aparecen como tentativas. El token es una credencial: se guarda como hash, se puede revocar y pasa por `rls-reviewer`. Se suma también **«Calendario de la iglesia»**: un enlace de la organización con todas las reuniones **publicadas**, para compartir con el equipo, con los mismos botones y «Regenerar enlace». Ambos se gestionan en una pantalla «Calendario» como la de Tecnoiglesia (dos tarjetas: Mi calendario y Calendario de la iglesia). Quién puede regenerar el de la iglesia: Admin y Coordinador de reunión. No se copian las fallas de Tecnoiglesia: enlace largo truncado a la vista y «Regenerar» sin confirmar. Aún no está en el código.
- **Reemplaza (resuelto el 25/11/2026):** la regla del 05/11 (L589) de que Solo ve y Consulta ven solo las reuniones donde participan, **solo para el «Calendario de la iglesia»**. El enlace muestra las reuniones publicadas (lo mismo que la agenda pública): sin borradores, sin ensayos privados y sin nombres de personas.

## Bloque «Te toca» en la reunión y resumen del equipo en Puestos — 25/11/2026
Decididos por el propietario, tomando como referencia Tecnoiglesia (`servicios/02_detalle_top.png` y `05_equipo.png`).
- **Bloque «Te toca»:** si la persona está asignada, lo primero al abrir la reunión es su puesto, fecha y hora con **«Confirmar»** y **«No puedo»**. «Confirmar» responde ahí mismo y deja «Confirmaste ✓» con «Cambiar»; «No puedo» abre una hoja con el motivo y «Proponer reemplazo». Si no está asignada, el bloque no aparece. Es el mismo componente que la asignación de «Ahora» en Inicio.
- **Resumen en Puestos:** arriba, tres números (Confirman · Pendientes · No pueden) y «N puestos sin asignar» si los hay. Tocar un número filtra la lista. Cada número lleva un test que lo compara con los datos reales.
Aún no está en el código.

## Formaciones del Responsable y «Equipo listo» — 25/11/2026
Decidido por el propietario, en lugar del «Usar un grupo» de Tecnoiglesia: en esta iglesia los grupos varían cada vez y los arma el Responsable consultando disponibilidad. Hoy, cuando alguien dice «puedo», queda asignado en el puesto de esa función, y esa es la misma asignación que ve el Coordinador en Puestos: no se copia nada entre los dos.
- **Formaciones (opcionales):** en «Mi equipo», el Responsable puede guardar formaciones con nombre y personas con su función (por ejemplo «Banda completa»). Al preparar una reunión puede **«Consultar a esta formación»**: a cada persona le llega la consulta de disponibilidad con su función marcada, y quien dice «puedo» queda asignado. **Nunca asigna directo**, siempre consulta primero. Sin formación, se consulta persona por persona como hoy.
- **«Equipo listo»:** el Responsable marca su equipo como listo para una reunión y al Coordinador le llega un aviso. En Puestos, arriba del resumen, cada equipo muestra «Listo», «Armando · n de m» o «Sin empezar». Si alguien se baja después, vuelve solo a «Armando».
Reusa la consulta de disponibilidad y la asignación existentes (no hay un segundo camino para asignar). Necesita migraciones nuevas (formaciones y estado por equipo y reunión) y `rls-reviewer`. Aún no está en el código.

## Descripción del rol al elegirlo — 25/11/2026
Decidido por el propietario, tomando como referencia Tecnoiglesia (`invitar/04_qr_coordinador.png`). Donde se elige un nivel o rol (invitar, «Mi equipo», ficha de la persona) se muestra una frase corta y, debajo, «Ver todo lo que puede» que despliega la lista completa. Frases:
- **Integrante:** «Recibe sus asignaciones, las confirma y marca su disponibilidad».
- **Responsable:** «Arma su equipo: consulta disponibilidad, asigna puestos y suma o quita integrantes».
- **Integrante de Coordinación:** «Edita el borrador de la reunión y lo envía a revisión».
- **Coordinador de reunión:** «Arma y publica las reuniones y conduce el vivo». Su lista completa incluye: aprobar o devolver lo enviado a revisión, iniciar y cerrar el vivo, proponer tareas a otros equipos, nombrar Integrantes en cualquier equipo (reemplazado el 29/12/2026: lo confirma el Responsable), invitar a un Pastor y ver cumpleaños, notas y contactos de todos.
- **Administración:** «Todo lo anterior, más cuentas, permisos y nombrar Responsables en cualquier equipo». Es un rol aparte de los niveles por equipo, como hoy.
La lista completa sale de la misma fuente que el resumen «Puede ver / publicar / conducir» de la ficha (`src/lib/area-roles.ts`), no de textos escritos a mano: si cambia un permiso, cambia la descripción. No se copia el enlace o QR que deja entrar con un rol a quien lo abra. Hecho: `describeRole` en `src/lib/area-roles.ts`.

## QR para sumar a alguien en persona — 25/11/2026
Decidido por el propietario, tomando como referencia Tecnoiglesia (`invitar/03_qr.png`). Junto al «Enlace para Integrantes» se agrega **«Mostrar QR»**: el mismo enlace de un uso dibujado como código, para que la persona que está enfrente lo escanee, cree su cuenta y entre con el rol ya puesto.
- **Vencimiento:** el QR vale mientras la pantalla de invitación está abierta. Al cerrarla se anula, y al volver a abrirla se genera uno nuevo. Como el cierre de una página en el celular no siempre se puede detectar, además vence solo a los pocos minutos (tope corto, a definir al construirlo, del orden de 10 minutos) y sirve para una sola persona. El enlace que se copia para mandar por mensaje sigue con su vencimiento de 30 días.
- **Quién genera y con qué rol:** cada uno solo para roles por debajo del suyo. Un **Responsable** genera QR de **Integrante** de su equipo. **Administración** puede generarlo para **Integrante**, **Responsable de equipo** y **Coordinador de reunión**; nunca para Administración. Es un cambio de permisos: lo revisa `rls-reviewer`, con tests de que nadie genera un rol igual o mayor al propio.
No se copia de Tecnoiglesia el enlace sin vencimiento corto ni el rol alto para cualquiera que lo abra. Falta verificar si la cuenta que entra por enlace queda aprobada o espera a Administración. Hecho: migración `20261216180000_qr_invitation.sql` y `src/components/invitaciones/qr-invitation.tsx`.
- **Reemplaza (resuelto el 25/11/2026):** la regla del 14/11 (L652, «nunca Responsable ni Administración») **solo para el QR que genera Administración**: únicamente Administración entrega roles altos (Responsable, Coordinador), siempre por debajo del propio. El resto (Responsable, Coordinador) y el enlace que se copia siguen dando solo Integrante. Pasa por `rls-reviewer`.

## «Mi servicio»: todo lo de la persona en una pantalla — 25/11/2026
Decidido por el propietario, tomando como referencia el «Perfil de servicio» de Tecnoiglesia (`mas/12_perfil_servicio.png`). Una pantalla **«Mi servicio»** con: nombre y equipos (★ en la función principal); **«Te falta»** solo si hay algo pendiente (por ejemplo, disponibilidad del mes próximo sin marcar); tres números (veces este año, última fecha, próxima fecha); y pestañas **Mis fechas** (próximas y pasadas), **Disponibilidad** (la pantalla actual, movida adentro) y **Funciones** (equipos y qué hace en cada uno). La disponibilidad personal deja de ser una pantalla aparte y «Mi equipo» queda para gestionar el equipo (Responsables). No hay datos nuevos. No se copia que la persona se sume sola a un área: la suma el Responsable, como hoy. Aún no está en el código.

## «Recursos» en «Más» y contenido según el equipo en la reunión — 25/11/2026
Decidido por el propietario. **Reemplaza «Una sola entrada «Música» en el menú»** de hoy: la música le importa a un equipo, no a todos, y se van a sumar otros materiales (Canva, archivos, enlaces).
- **En la reunión:** junto a Programa aparecen **Música** y **Material** solo si alguno de los equipos de la persona tiene algo ahí. Quien está en varios equipos (por ejemplo Música y Multimedia) ve las dos pestañas, primero la de su función principal. Desde «Te toca» y la tarjeta de Inicio se llega en un toque («Ver la música», «Ver el material»).
- **Biblioteca general «Recursos»** en «Más», con pestañas **Canciones** (con la ficha de canción), **Materiales** y **Contenidos reutilizables** (solo para quien coordina). Junta lo que hoy está en `canciones`, `repertorio`, `material` y `contenidos`.
- **Barra de abajo** solo con lo que usa todo el rol: Integrante «Inicio · Avisos · Mi servicio · Más»; Responsable «Inicio · Avisos · Equipo · Más»; Coordinador «Inicio · Avisos · Crono · Más»; Pastor «Inicio · Avisos · Pedidos · Más». En día de reunión «En vivo» sigue reemplazando a la tercera para quien opera.
- **Reemplaza (resuelto el 25/11/2026):** el Calendario en la barra del Integrante (L860) y su etiqueta corta «Fechas» (L1007). Sus fechas quedan en «Mi servicio → Mis fechas»; Calendario pasa a «Más».
Aún no está en el código.

## Ensayos unificados con la reunión — 25/11/2026
Decidido por el propietario. En la base un ensayo ya es una reunión con `owner_team_id` (decisión del 11/11); se elimina su interfaz aparte (`ensayos`, `ensayos/nuevo`, `ensayos/[id]`):
- **Crear:** en «Nueva reunión», el Responsable ve la tarjeta **«Ensayo de mi equipo»** (mismas 3 preguntas).
- **Ver:** se abre en la pantalla de la reunión con la etiqueta «Ensayo · <equipo>» y aparece en Crono y en el calendario de quien puede verlo.
- **Invitar a otro equipo:** sección dentro de «Personas» de la reunión; mismas reglas (invita el Responsable del equipo dueño o Administración, responde el Responsable del invitado).
- **Programa:** el mismo editor, en un modo simple para el Responsable; desaparece la lista aparte.
- **Privacidad sin cambios:** el ensayo es del equipo; el Coordinador no lo ve salvo invitado o asignado; Administración sí.
El Responsable editando las reuniones de su equipo es un cambio de permisos: `rls-reviewer` y tests de que no edita reuniones de otros. Aún no está en el código.

## `/confirmaciones` se junta con «Personas» de la reunión — 25/11/2026
Decidido por el propietario. `/confirmaciones` no duplica «Avisos → Confirmar» (esa es de la persona asignada): es el tablero de quien arma el equipo. Con el resumen de Puestos (decidido hoy) queda como un segundo lugar para «¿quién viene?». Se borra: el reemplazo propuesto («Te proponen un reemplazo ahora») y las notas del encargado se mudan a «Personas» de la reunión, y los enlaces que hoy apuntan ahí (Puestos «Ver respuestas», Personas, vivo, avisos, pestaña Confirmar) pasan a «Personas». Va en la misma tanda que el resumen de Puestos. Sin datos ni permisos nuevos; test de que cada Responsable sigue viendo solo su equipo. Aún no está en el código.

## Se saca «Próxima» del menú — 25/11/2026
Decidido por el propietario. La entrada «Próxima» de «Más» (Coordinador y Administración, días sin reunión) repite lo que hacen la tarjeta de «Ahora» en Inicio y Crono. Se borra la entrada y el cálculo de la próxima reunión en `nav-context.ts` (una lectura menos por página); «En vivo» del día de reunión no cambia. Aún no está en el código.

## Las pantallas `demo/*` se ocultan en producción — 25/11/2026
Decidido por el propietario. `demo/editor`, `demo/cronograma` y `demo/sistema` usan datos inventados y hoy las ve cualquier cuenta con sesión, incluso pendiente. No se borran porque 9 pruebas E2E del editor dependen de `demo/editor`. `requireDemoSession` responde «no existe» fuera de desarrollo y pruebas, y se saca el enlace desde `setup-notice.tsx`. Aún no está en el código.

## Se saca el rol viejo «Producción» — 25/11/2026
Decidido por el propietario. La ficha de acceso (`access-block.tsx`) todavía ofrece «Producción» como rol especial y no hace nada desde el 03/11. Se saca del selector (queda solo Administración) y de los tipos del código (`area-roles.ts`, `welcome.ts`, `nav.ts`, `nav-context.ts`). Una migración nueva borra las filas `special_roles` con `production` y las tablas `private.legacy_access_backup_*` y `private.legacy_access_unmapped`; se adapta `tests/integration/legacy-access-migration.test.ts`. El valor `production` del tipo en la base queda: sacarlo obliga a recrear el tipo y todo lo que lo usa. Pasa por `rls-reviewer`; aplicarlo al Supabase real pide el OK del propietario. Hecho: migración `20261215090000_production_cleanup.sql`.

## Personas de la reunión y participación (25/11/2026)

- **Personas** de la reunión junta `personas`, `puestos`, `participantes` y `/confirmaciones` en una pantalla: resumen (Confirman · Pendientes · No pueden) y estado por equipo, puestos por equipo, y al final participantes que no son equipos. El panel de botones se borra.
- **Participación en Cierre** ya estaba aprobado con el wireframe de la reunión por momento (ver «Aprobado con el wireframe» más arriba); se confirma y se suman las observaciones.
- **Quién carga la participación:** Admin, todos los equipos; el Responsable, su equipo; el **Coordinador**, los equipos sin Responsable (los que ya gestiona Coordinación), los participantes que no son equipos (L117: ya los cargaba Producción, hoy Coordinación) y los invitados de un día (`block_guests`).
- **Participantes** sigue con su permiso actual: `is_production` ya responde por Admin y el Responsable de Programa (Coordinación), ver DECISIONS L117 y L585 y DATABASE.md. No necesita migración; al borrar el rol viejo «Producción» solo cambia el nombre del predicado si se quiere.
- Pendiente de verificar antes de construir: quién ve el resumen (`meeting_summary`).

## Cierre en una sola pantalla (25/11/2026)

- **Cierre** junta la pantalla `cierre`, `resumen` y `participacion` (completa lo aprobado en «Aprobado con el wireframe»): recap, Necesitan atención, estado por equipo (puestos, tareas, participación), participantes e invitados, vivo y observaciones. La ruta `resumen` se borra.
- **El Responsable ve el resumen de su equipo:** su recap, lo que necesita atención, puestos, tareas y la participación de su equipo. Hoy `meeting_summary` exige `plan` o `administer`; abrirlo por equipo necesita migración nueva, filtro por equipo en la base y revisión con `rls-reviewer`.
- Admin y Coordinador siguen viendo todo.

## Menú: «Calendario» para todos (25/11/2026)

- La pantalla Cobertura con pestañas ya estaba decidida (16/11) y construida (`coverage-tabs.tsx`). Cambia solo el nombre en el menú: **«Calendario» para todos**, abre en la pestaña Calendario; Cobertura y Personas siguen como pestañas para quien tiene permiso. Reemplaza «su menú dice "Cobertura"» de la sección del 18/11. Ahí vive también la suscripción a Google Calendar. Sin cambio de permisos.

## Catálogos como «Ajustes de reuniones» (25/11/2026)

- `/cronograma/catalogos` (tipos de reunión, bases y series, plantillas de bloques, tipos de bloque) **no se junta con Contenidos**: es cómo se arma una reunión, no lo que se reusa. Pasa a **«Ajustes de reuniones»**, con un ícono dentro de Crono junto a «Nueva reunión». Solo Admin y Coordinador (`can_edit_meetings`), sin cambio de permisos.
- Contenidos y Material siguen lo decidido hoy en «Recursos» (pestaña Contenidos en Recursos; Música y Material dentro de la reunión según equipo).

## Rutas que solo redirigen se borran (25/11/2026)

- El directorio único («Personas y equipos», 16/11) y la «Cuenta» única ya están construidos. Se **borran** las rutas que solo redirigen: `/administracion`, `/administracion/personas`, `/administracion/personas/[userId]`, `/configuracion` y `/cambiar-clave`; las referencias en código y tests apuntan directo a `/personas` y `/cuenta`. Sin migración ni cambio de permisos; un enlace viejo da 404 (no hay uso real).

## Nombres: campana y rol (25/11/2026)

- Se construye lo ya decidido: la campana (`notice-inbox`) se llama **«Notificaciones»** (20/11); `/respuestas` sigue siendo «Avisos».
- **Solo el rol** «Programa» pasa a **«Coordinación» / «Coordinador de reunión»**. La pestaña «Programa» de la reunión (los bloques en orden) **no cambia**. Se cambia archivo por archivo, nunca con buscar y reemplazar.

## «No tenés acceso» en vez de 404 (25/11/2026)

- **No existe** (id inválido, borrado, o de **otra iglesia**): sigue el 404, para no revelar que existe.
- **Existe en tu iglesia y no tenés permiso:** «No tenés acceso a esto» con botón a Inicio. Un solo componente para la app (reusar `AccessDenied` del vivo).
- **Falla al cargar:** «No se pudo cargar» con «Reintentar»; nunca 404 (hoy `loadMeetingNav` da 404 ante cualquier error).
- Sin cambios en la base (el error «Forbidden» ya es distinto). Se aplica pantalla por pantalla al tocar cada una (unos 35 archivos con `notFound()`), con tests.

## Menú desde una tabla por rol (25/11/2026)

- `navigationFor` (`src/lib/nav.ts`) pasa de banderas cruzadas a una **tabla rol → barra y «Más»** con las barras decididas hoy (Integrante: Mi servicio; Responsable: Equipo; Coordinador y Admin: Crono; Admin suma «Administración» en «Más»). Se mantiene lo que ya hacía (17/11): con varios roles, la barra del rol más alto (Admin y Coordinador > Responsable > Integrante) y en «Más» la suma sin repetir. «Próxima» sale.
- **Pastor** se combina con cualquier rol (`src/lib/area-roles.ts:76`): **solo Pastor** → barra Inicio · Avisos · Pedidos · Más; **Pastor con otro rol** → la barra de ese rol, y los pedidos en «Notas y pedidos» y en «Ahora».
- El menú sigue sin conceder nada: cada página y función de la base decide quién entra.

## Feedback de la reunión en Cierre (25/11/2026)

- El feedback de cada reunión pasa a ser una sección de **Cierre visible solo para Administración** (como hoy: L196, L813). Se borran `/feedback/admin` y `/feedback` (esta solo redirige a Avisos → Feedback, donde cada persona sigue contestando). Sin cambio de permisos ni migración.

## Disposición tomada de Tecnoiglesia (25/11/2026)

Aprobado por el propietario con la maqueta de Crono y de la reunión. Solo presentación: sin cambios de permisos ni datos.
- **Caras en el equipo:** en la tarjeta de la reunión y en el bloque «Equipo», avatares (iniciales si no hay foto) con un punto de estado (confirmó, falta, no puede). Nunca solo color: va con leyenda y chip con el número.
- **Íconos en las pestañas de Preparar:** Programa · Personas · Música · Material. Arriba siguen los momentos Preparar · En vivo · Cierre.
- **Filtros en Crono:** píldoras «Mis reuniones · Todas · Ensayos».
- **Contadores arriba en Crono:** «N próximas · N te tocan»; tocarlos filtra.
- **Botón «+» redondo** en el encabezado de Crono para quien coordina, junto al ícono de «Ajustes de reuniones».
- **No se toma:** foto de portada por reunión (peso y carga) ni barra de abajo flotante con etiqueta solo en la activa (empeora la lectura con letra grande).

## Paleta Grafito y Ciruela — 14/12/2026

> Reemplazada el 28/12/2026 por «Diseño Tinta», al final de este documento.

El propietario confirmó que Grafito y Ciruela es la identidad de la app y reemplaza Tinta y celeste. Los tokens vigentes se mantienen en `src/app/tokens.css`. La selección se indica con fondo y texto, con ciruela más moderada en modo oscuro. En vivo conserva el violeta y los estados mantienen sus significados. Esta decisión se limita al sistema de diseño. Los cinco cambios de pantalla aprobados siguen en propuesta.

## Paleta «Tinta y celeste» — 25/11/2026

Decidido por el propietario entre siete direcciones (la actual, B y D–G): **G, «Tinta y celeste»**. **Reemplaza la identidad Everforest / carbón del 03/11/2026**, que se veía demasiado sobria. Contraste medido (WCAG): texto 14,3:1 claro y 15,4:1 oscuro; acento 6,1:1 y 7,6:1; estados entre 5,4:1 y 9,8:1; bordes de control ≥ 3,5:1.
- **Claro:** fondo `#f4f5f7`, superficie `#ffffff`, texto `#1c2430`, secundario `#4a5565`, control `#7b8494`, acento `#1d4ed8` (texto blanco).
- **Oscuro:** fondo `#0f141b`, superficie `#18202b`, texto `#e6ebf2`, secundario `#a3adbb`, control `#6b7687`, acento `#6cb6ff` (texto `#0b1220`).
- **Estados:** urgente ámbar `#7a4a00` sobre `#fdebc9` / `#f6c665` sobre `#4a3a14`; confirmado `#1f7a3a` / `#7ddc9a`; error `#b42318` / `#ff9b94`. El ámbar solo para lo urgente.
- **Vivo pasa a violeta** («Ahora / En vivo»): `#6d28d9` claro, `#c4a5ff` oscuro (7,1:1 y 8:1), porque el acento ahora es azul. Migra `--live-now-*` / `--live-next-*`.
- Se consolidan los duplicados: un solo rojo (`--danger`, `--status-red`, `--sync-offline`) y un solo verde (`--status-green`, `--sync-online`); las rayas de cobertura pasan a alias.
- Se aplica en `src/app/tokens.css` y su espejo `src/lib/design-tokens.ts` (tema del navegador y manifiesto), con `tests/design-tokens.test.ts`. Aún no está en el código.

## Tanda de 43 decisiones pendientes — 29/11/2026
Respondidas por el propietario. **Ya resueltas por documentos o código** (se cierran sin construir): paleta y tarjeta de énfasis, ventana del suplente (E15 T10), corte de 24 h, no repetir canción (E20-a), «Agregar a una reunión» en la ficha (decidido; falta construirlo), pegar letra con acordes solo si Música lo pide, arranque sin red, atrás en «Mi cuenta» como está, mover actividad solo con el asa, leyenda del calendario, disponibilidad con calendario, pestaña Música solo con canciones.
- **Vocabulario:** la preferencia «Avisos y recordatorios» pasa a «Notificaciones»; se aprueba «Coordinación/Coordinador de reunión» con sus formas derivadas, Pastor sin frase y «Colabora» → «Integrante»; avisos e historial muestran el nombre real de quien actuó, no «Administración»; «Gestionar equipo» se queda en Mi equipo.
- **Modales y gestos:** las hojas no se cierran deslizando por ahora; de los tres `window.confirm` se reemplaza solo el del enlace (los dos de Atrás en hojas son guardas síncronas y quedan con el confirm del navegador; excepción a la regla de un solo diálogo); sin 404 real en el editor; se conserva la agarradera (el 20/11 sigue vigente).
- **Participación y equipo:** «Veces este año» cuenta participación real; el recap de equipo queda con conteos y falta definir el texto de fallo; solo el Responsable marca «Equipo listo» y guarda formaciones; «Armando · n de m» cuenta solo puestos requeridos.
- **Alabanza:** el título del borrador sigue la regla actual; **la hora del borrador pasa a 11:00**; el aviso de «alabanza habilitada» va a Responsables de Multimedia y «Letras»; **el líder de Música y el responsable de la actividad se mantienen separados**; el desempate de pestañas es Música primero; **un bloque con solo enlaces cuenta como material**.
- **Resto:** una reunión cerrada no permite eliminar ni restaurar tareas; «Base» es el tipo de reunión; los pasos de «Crear reunión» quedan como línea de texto; se confirma el formato del cifrado (`#` para secciones, acorde sin corchetes es letra); el censo de modales, toasts y `?error=` se hace en el recorrido del celular; el aviso de tarea usa solo fecha; Inicio no muestra avisos; Spotify y YouTube solo con enlaces; se agrega en Inicio el acceso directo «Crear reunión» para Coordinador y Admin; no se carga por texto ni Telegram (cambiado el 02/01/2027: ver «Pedir una reunión por voz»); la barra inferior pasa a solo íconos desde 150 % de letra; sin teléfono ni correo en las filas del directorio para quien no es Admin; la agenda pública suma «Agendar» y «Cómo llegar».
- **Migraciones escritas y APLICADAS a producción (29/11/2026, con el OK del propietario; verificadas con lecturas: funciones presentes, `security definer`, `search_path` vacío, `execute` solo para `authenticated` en las dos públicas y sin grants en `person_label`, y el borrador de Alabanza a las 11:00):** `20261218090000_my_participation_count.sql` (participación real), `20261218100000_person_label_display_name.sql` (nombre real de quien actuó) y `20261218110000_worship_draft_hour.sql` (borrador de Alabanza a las 11:00). Quedan solo en el repositorio, con tests locales; falta aplicarlas con OK del propietario.

## Quién lee y quién carga la biblioteca de canciones — 03/12/2026

- Todos los **Responsables de equipo** pueden abrir la biblioteca (solo lectura).
- **Todo Multimedia** (Responsable e integrantes) la lee y además carga canciones y letras, porque trabaja con las letras. Amplía «Cargan canciones el responsable y quienes tienen «Colabora» en Música» (27/10/2026).
- Siguen siendo solo de Música: cifrados, notas privadas, repertorio de la reunión y «Compartir». (Límite fijado al construir; el propietario puede cambiarlo.)
- **Inicio del vivo otro día:** no se bloquea; la confirmación avisa la fecha y que no se puede volver atrás.

### Ficha de persona: un solo bloque «Equipos» — 03/12/2026

Pedido y aprobado por el propietario con boceto. **Reemplaza** los tres bloques del 16/11/2026 («Contacto, Equipos y rol, Acceso») para las cuentas aprobadas: participación y rol por equipo van juntos, una fila por equipo; «Acceso» queda con Admin, Pastor, guardar y suspender; «Persona del directorio» y «Eliminar persona» pasan a «Avanzado»; se va el resumen «Puede ver / publicar / conducir». Sin migraciones ni permisos nuevos. «Quitar del equipo» hecho por Admin retira también el rol de Responsable de ese equipo. Cuentas pendientes, suspendidas o sin persona conservan el formulario de aprobación (guardar un rol aprobaría la cuenta).

## Cronograma lista, Calendario mes — 04/12/2026

El propietario aprobó aplicar la revisión de flujo: «Próximas reuniones» sale de Calendario (la lista vive en Cronograma, enlazada con la fila «Ver como lista»), la fila entera abre la reunión y las demás acciones van en «⋯».

## Quién ve la cobertura — 04/12/2026

Decisión del propietario: Admin y Coordinación de reunión ven toda; el Responsable, solo la de su equipo; Integrante y Pastor, ninguna, y los números no les llegan (migración `20261225090000_coverage_by_team.sql`, función `coverage_scope`). Producción cuenta como Coordinación.

Integrante con facultades delegadas (confirmar, asignar o ver personas): sigue leyendo los puestos y asignaciones que necesita para esa tarea (04/12/2026).

## «No puedo» sin motivo — 04/12/2026

Decidido por el propietario: al responder una asignación ya no se pide motivo. «No puedo» es un botón; el primer toque ofrece «Confirmar que no puedo» y «Volver», sin modal. Reemplaza el motivo opcional del 17/11/2026. La base lo sigue aceptando y muestra los motivos ya guardados; las respuestas nuevas se leen «Sin motivo».

## Botones apilados, modal y sin «Aún no lo sé» — 04/12/2026

El propietario pidió «Confirmar» arriba y «No puedo» abajo en toda la app, sacar «Aún no lo sé», y que los dos pregunten en un modal («¿Confirmás que…?») que se cierra con la ✕ o tocando afuera; al confirmar se queda en la misma página. Descartó la pregunta dentro de la tarjeta y el botón de dos toques. La base sigue aceptando `unsure`: no se borra ningún dato ni se cambian los recordatorios de lo ya respondido.

## Invitaciones también en Avisos y errores a la vista — 04/12/2026

El propietario pidió arreglar las fallas de la segunda pasada. Las invitaciones (a equipo, a ensayo y a ser Responsable) se contestan en Inicio o en Avisos › Confirmar y se vuelve a la misma pantalla. Una lectura fallida se dice y nunca se muestra «Estás al día» encima; cambia R-15, que dejaba Inicio sin aviso cuando fallaban las tareas. En vivo, quien no edita entra a seguir la reunión desde Inicio. El éxito de «ser Responsable» solo se anuncia si la base quedó en aceptada.

## Borrador visible e invitaciones en modal — 04/12/2026

El propietario decidió: un integrante sin cargo puede ver una reunión en borrador de su equipo (sin cambios), y las invitaciones (equipo, ensayo, Responsable) se aceptan o rechazan en un modal, como los turnos, en lugar de crear una página nueva.

**Alcance (precisado el 10/12/2026, no se amplía):** «borrador de su equipo» es solo el de las reuniones cuyo equipo dueño es el suyo (por ejemplo, un ensayo del equipo; `private.revision_visible` con `in_team`). De las reuniones generales, el Integrante ve únicamente la versión publicada (28/11/2026, H47, `get_team_block_notes`); sin publicación no hay nada que ver. Ver «Documentos sin contradicciones — 10/12/2026».

## Tu propio pedido — 04/12/2026

El propietario decidió: si quien manda un pedido es la única persona del equipo destinatario, la app se lo pide; si hay más gente en ese equipo, no le aparece. Cuenta quien tiene cargo de Responsable o Integrante en el equipo con la cuenta aprobada.

## «Agregar a mi calendario» sin descargas — 04/12/2026

Pedido del propietario: no se descargan archivos. Cada persona elige Google Calendar (también Android), Calendario de Apple o dejarlo solo en la app. Google y Apple usan el enlace privado de suscripción del 25/11 (se muestra una vez; crear otro apaga el anterior, por eso se pregunta). Reemplaza la descarga `.ics` en Inicio y Notificaciones.

## 05/12/2026 — Mi área, después de la prueba por rol

- «Listo · Coordinación» se ofrece solo como lo acepta la base (A35: hay quien cierra la tarea y no tiene cuenta).
- El encargo de una tarea solo se propone a quien tiene cuenta aprobada.
- Los ensayos privados vuelven a cerrarse en tareas, notas de equipo y compartir repertorio (`private.rehearsal_ok`).
- **Decidido por el propietario, 05/12/2026:** un equipo no puede marcarse «Lista» con tareas necesarias sin hacer («un equipo no puede marcar lista si no tiene todo terminado»), tampoco Admin. Las opcionales no bloquean; «Pendiente» y «No interviene» siguen disponibles. Migración `20261229110000_ready_needs_required_done.sql`; no reescribe estados ya guardados. `20261229120000` recalcula además el estado al soltar una tarea tomada y al copiar tareas de plantilla, que lo dejaban en «Lista».

## Agenda pública: iglesia, título y serie — 08/12/2026

El propietario aprobó (problema viejo 9, opción A) que el visitante anónimo vea el nombre de la iglesia, el título y la serie de una reunión **publicada**. Se leen con `public_meeting_header(meeting)` (migración `20270101100000_public_meeting_header.sql`), que sigue la misma regla que `public_agenda` y `public_meeting_place`: nada de borradores, personas, notas ni otras columnas.

## Decisiones tras la revisión con celular — 09/12/2026

Respuestas del propietario a lo que la [revisión con celular](https://github.com/damianjure/Crono-Docu/blob/main/informes/revision-celular-2026-12-09/INFORME.md) dejó «a decidir»:

- **Disponibilidad del equipo:** los días que alguien marcó «no puedo» se ven **marcados de entrada**, sin tener que consultar la fecha.
- **Playlist del repertorio:** la ven **todos los equipos** que reciben el repertorio compartido (Multimedia, Sonido, Música), no solo Coordinación.
- **Integrante de Programa:** **puede editar** Contenidos (series, anuncios, mensajes), igual que Coordinación. Queda como está.
- **«Equipo listo» con el equipo incompleto** (por ejemplo «0 de 1»): se deja marcar, pero **con una advertencia** del tipo «Te falta 1, ¿marcar igual?». No cambia la regla del 05/12 sobre las tareas necesarias, que siguen bloqueando.
- **Crear equipos:** además de Admin, **también Programa** (Responsable de Programa) puede crear equipos. Queda como está.
- **Contador junto a «Para hacer»:** queda **azul relleno**, como está.
- **Tonos de Multimedia y Música:** se **cambian** para alejarlos del verde de estado (regla del 08/12: los equipos nunca usan rojo, amarillo ni verde). Los tonos nuevos se muestran al propietario antes de aplicarlos.
- **Opción 15** (confirmar desde Inicio): se **acepta como quedó**, con el aviso «Confirmaste…» y «Cambiar respuesta»; no se pasa a «✓ Confirmado» con «Deshacer» en el botón.
- **Opción 8** (vivo de escenario): se **agrega la nota** de la próxima actividad en la tarjeta «Sigue», como se aprobó; hoy solo se ve en «Ver indicación del bloque».
- **Compartir una reunión** (09/12/2026): todo junto en una sola pantalla «Compartir» con PDF, enlace y WhatsApp; el ⋮ de «Ver» lleva ahí. El PDF arranca en «Público».
- **Botón primario por fila** (09/12/2026): se admite en Avisos, Pedidos y Notas (excepción anotada en DESIGN.md); en «Mi área › Equipo», «Marcar listo» pasa a secundario.
- **«Agregar a Ensayo de mañana» por canción** (09/12/2026): botón chico «+» por canción y la reunión nombrada una vez arriba.
- **«Repertorio» pasa a llamarse «Setlist»** (09/12/2026, propietario, verificando en el celular): en todo lo que se ve en la app (título, avisos, botones, Recursos › Materiales, mensajes); la dirección interna `/repertorio/…` no cambia. Se descartaron «Playlist» (choca con el enlace de Spotify o YouTube de la misma pantalla) y «Canciones» (choca con la biblioteca).
- **Avisos que necesitan tu decisión** (09/12/2026, propietario): sin el borde izquierdo de 3 px; la tarjeta entera lleva el borde del color de acento.
- **La pantalla Setlist es una subpantalla de la reunión** (09/12/2026, propietario, opción B frente a «cuarta pestaña»): arriba «‹ {reunión}» que vuelve a la reunión; título «Setlist» con el ⋮ al lado; debajo, en chico, fecha y hora y el estado de lo compartido; sin las pestañas Programa / Personas / En vivo.

## Registro y deshacer en Música y Multimedia — 10/12/2026

Decisión del propietario tras la auditoría de permisos: el Integrante de Música y de Multimedia **sigue escribiendo** contenido sin facultad (biblioteca, letras, acordes, repertorio, «Preparado»), pero **cada cambio queda registrado y se puede deshacer**. Orden aprobado: primero el registro de todo, después el deshacer, empezando por las letras.

- **Registro (tanda 1).** Cada escritura de contenido de Música y Multimedia deja un evento en el Historial existente (`public.action_history`), con quién, qué y cuándo. Tipos nuevos: `music` (canción agregada, BPM o enlaces, cifrado, nota interna, repertorio, voces, equipo del día, aclaración de salida, repertorio previo guardado, elegido o reintentado, enlaces de bloque) y `multimedia` («Preparado», «Revisé la letra», «Actualicé en ProPresenter», enlaces de bloque). Las letras no se duplican: siguen en su historial propio (`private.song_lyrics_history`).
- **Cómo se registra.** Con disparadores sobre las tablas que ya escriben (`private.music_change_events`), no redefiniendo funciones: otras ramas están cambiando `save_advance_repertoire`, `choose_advance_meeting` y `retry_advance_repertoire`, y una copia propia habría pisado esos cambios. Solo se registra lo que hace una persona desde su propia llamada (con usuario y a profundidad 1 de disparadores): los vínculos automáticos de un repertorio previo al crear una reunión no se le atribuyen a quien creó la reunión. Un fallo al registrar no frena el guardado.
- **Nunca se copia contenido.** El evento guarda tipo, autor, equipo, reunión y el título de la canción; no las notas internas, los acordes, la aclaración ni la etiqueta de un enlace (cada área lee solo sus enlaces).
- **Quién lo lee.** Las mismas reglas del Historial: Administración todo; cada Responsable lo de su equipo (los eventos de Música llevan el equipo Música, los de Multimedia el equipo Multimedia). Los enlaces de Producción o Administración no llevan equipo: solo los lee Administración. Integrantes sin Responsable no leen el Historial.
- **Dónde se ve.** Los dos tipos nuevos van en la pastilla «Reuniones» (junto a «Letras»), sin pastilla nueva: no cambia la pantalla.
- **Deshacer letras (tanda 2).** `undo_song_lyrics(org, entrada)` restaura la letra anterior de una entrada de `private.song_lyrics_history`. Solo lo hace quien hoy puede escribir letras (`private.is_library_writer`). Es en sí un cambio registrado: pasa por el mismo disparador de toda corrección (historial, copia compartida, revisión de Multimedia, avisos) y el Historial lo muestra como «deshizo la corrección de la letra». Si la letra actual ya no es la que dejó esa entrada, avisa («Lyrics changed since») en vez de pisar. `list_song_lyrics_history` entrega las entradas con `canUndo`. Esta tanda es solo de base de datos: **la pantalla para deshacer necesita wireframe y aprobación del propietario**.
- **Deshacer repertorio (aprobado el 10/12/2026).** Cada guardado que cambia la lista deja una foto (últimas 10 por reunión). `undo_repertoire` restaura la anterior solo en la lista de Música, sin volver a compartir, con las mismas validaciones del guardado y bloqueado desde el vivo; si la lista cambió, avisa en vez de pisar.
- **Deshacer acordes (aprobado el 10/12/2026).** Solo la última versión, cifrado y tono juntos; la nota interna queda fuera. `undo_song_chords` avisa si el cifrado cambió. Las fotos de ambos las lee solo quien hoy escribe en Música.

## El Pastor ve todas las reuniones publicadas en el calendario — 10/12/2026

Decisión del propietario tras la auditoría de permisos (etapa 7 de `docs/PLAN-PERMISOS.md`): el **Pastor ve en el calendario todas las reuniones publicadas**, no solo aquellas donde participa. Es el comportamiento que ya tiene `20270102100300_calendar_overview_pastor.sql` (arreglo B9 del 09/12), que quedaba sin decisión registrada; se conserva sin revertir.

- **Reemplaza** para el Pastor lo de FB-D-01 (05/11/2026: «solo las suyas»). Solo ve y las demás cuentas de Consulta que no son Pastor siguen viendo únicamente las reuniones donde participan.
- En el calendario solo se ven reuniones publicadas: los borradores siguen ocultos (lo comprueba `published_revision_id is not null` en la migración). El borrador y el predicador oculto tienen sus propias reglas.

## 10/12/2026 · Canciones: quién crea, edita y borra (etapa 2 de PLAN-PERMISOS)

Decisión del propietario: crea y edita canciones quien las carga (`is_library_writer`: Música Responsable e Integrante, Multimedia, Admin), igual que título y artista. Borra solo el Responsable de Música y Admin (`is_music_lead`). El Integrante de Programa deja de escribir la biblioteca por `plan`. Migración `20270105120000_songs_single_owner.sql`.

## Reuniones: Calendario, Lista y accesos de cobertura — 10/12/2026

Diseño aprobado por el propietario. Una sola entrada «Reuniones» con la elección «Calendario / Lista» visible arriba. En el mes, un punto neutro indica que hay reuniones y el azul marca el día elegido; los estados se leen en texto (reemplazado el 26/12/2026: ver «Calendario: el mes y lo que sigue»). La lista distingue el estado del programa de la cobertura del equipo. El programa se edita al abrir la reunión.

Debajo del selector, «Cobertura del mes» ofrece «Puestos» y «Personas» a un toque, mostrando solo los accesos que corresponden al rol. Cada acceso conserva el mes y abre la matriz existente. No cambia ningún permiso.

Respuestas del propietario al implementarlo: la barra de abajo dice «Reus» (reemplaza «Crono» del 25/11) y el Integrante sin Programa también tiene la Lista. `/cronograma` solo exige una cuenta aprobada y lee por RLS, así que mostrarle la entrada no abre lecturas nuevas. Las direcciones `/cronograma` y `/calendario` no cambian.

**18/12/2026 (tanda 7 del plan UI/UX):** «Cobertura del mes» sale de la Lista y queda solo en Calendario, donde ya estaba; la Lista no consulta nada solo para dibujarla. La Lista tiene un solo selector «Próximas · Mías · Historial» y «Publicada» deja de llevar pastilla. La pestaña Cierre de una reunión existe desde que empezó en vivo (no desde su fecha). Detalle en `DESIGN.md › Reuniones, Inicio y Cierre — tanda 7`.

## Primer ingreso: los datos antes que el enlace — 10/12/2026

- Un enlace interno ya no se pierde al iniciar sesión: la ruta de vuelta sale del request del servidor (nunca de una cabecera del navegador), se valida al construir el login y otra vez al entrar.
- «Tu sesión venció» aparece sólo si la sesión venció de verdad; el primer ingreso no muestra ese aviso.
- La regla de P6 sigue vigente: una cuenta aprobada sin datos completa «Completá tus datos» en cualquier página interna, no sólo en Inicio, y al guardar continúa al enlace original. El destino se valida con la misma lista cerrada (interna, sin `/auth`, `/api` ni `/ingresar`). `/completar-perfil` y `/salida` quedan exentos para evitar bucles.
- Si no se puede leer el perfil (fila antigua o error), no se bloquea: sigue siendo comodidad, no control de acceso.

## Revisión automática apagada en este clon — 10/12/2026

El revisor automático (modelo fijo, sin elección) agotó su cuota semanal. El propietario decidió apagar la exigencia de revisión **sólo en este clon** (`gentle-ai review mode disable --scope clone`; la configuración global sigue encendida) para publicar la rama. Los commits del inicio de sesión (`ccac3ed`, `d45ddd0`) salieron sin revisión nativa independiente; quedan señalados en el PR #367 para una lectura humana cuidadosa. Volver a encenderla cuando el revisor tenga cuota: `gentle-ai review mode enable --scope clone`.
## Personas: «Manejar integrantes» y quién desactiva o borra — 10/12/2026

Decisión del propietario tras medir qué puede hacer cada cuenta (prueba de la base, 10/12/2026).

- **«Manejar integrantes» ya cumple lo que se quería.** La da el Responsable del equipo a un Integrante de cualquier equipo (Música, Multimedia, etc.) para poner y sacar gente de **ese** equipo. No alcanza para desactivar ni borrar personas, ni para suspender cuentas, ni para quitar a un Responsable. En Programa la facultad sigue sin poder darse. No hay nada que cambiar ahí.
- **Solo Administración desactiva o borra a una persona.** Hasta ahora podía hacerlo cualquiera con «asignar» de la organización: el Responsable de Programa y un Integrante de Programa con «Asignar puestos». Editar el nombre, reactivar y crear personas siguen con «asignar». Suspender una cuenta ya era solo de Administración.
- **Cómo se cumple.** La base lo exige con el disparador `people_guard_lifecycle` (migración `20270106150000`); las acciones de `/personas` piden «administer» para borrar y, al guardar una persona sin ser Administración, no bajan «activo» (el resto del formulario se guarda); la ficha oculta «Eliminar persona» y bloquea la casilla «Activo» de una persona activa con la explicación.

## Reuniones › Lista: estado junto al título y anillos por equipo — 11/12/2026

Decidido por el propietario sobre wireframes (opción A de la leyenda, y después anillos por equipo): la píldora de estado va junto al título y reemplaza «Programa:»; la cobertura se muestra como «24 de 52 confirmaron» con barra y chips de los equipos que faltan (antes anillos por equipo y, antes, una cara por persona), y el detalle del equipo es una hoja de solo lectura con un acceso «Reemplazar» solo para quien puede asignar en ese equipo. Los nombres cortos salen de una tabla fija más el corte a 7 letras; un campo «nombre corto» editable por equipo queda como mejora posible (tocaría la base). Reemplaza la decisión del 10/12/2026 de nombrar «Programa:» y «Equipo:» en texto: el estado del programa y la cobertura siguen separados, ahora por forma.

## Foto de la persona visible para el equipo si ella lo autoriza — 11/12/2026

Decidido por el propietario: la persona puede tildar «Que mis compañeros vean mi foto» al subirla o usar la de Google (`profiles.photo_shared`, apagado para todas las fotos ya cargadas). Con el permiso, cualquier cuenta de su organización ve la foto; sin él, solo ella y Admin, como antes. Migración `20270108100000_confirmation_photos.sql` (aditiva salvo reemplazar `complete_my_profile` por una versión con un parámetro más): amplía la lectura del bucket privado `avatars` y hace que `get_meeting_confirmations` devuelva `avatarPath` solo con permiso y solo a quien ya ve el nombre. Primer uso: la lista de Reuniones; falta llevarla a las demás pantallas con foto y nombre (Equipos, Personas, Historial). Límite asumido: cualquier cuenta aprobada de la organización puede listar y descargar las fotos compartidas desde Storage (no solo quien ve el nombre en cada pantalla); el permiso es el consentimiento. Sacar a alguien de la organización o quitar su foto corta el acceso. «Reemplazar» sigue el permiso de asignar que ya existe: Administración lo tiene en todos los equipos y lo ve también en los que tienen responsable (decidido el 11/12/2026 dejarlo así; limitarlo a equipos sin responsable sería una regla de permisos nueva).

## Decisiones de la Fase 2 de faltafinal — 11/12/2026

Respuestas del propietario a las cuatro preguntas de `odd/tasks/faltafinal.md`. Solo se registran; ninguna se implementó.

- **F2.1 (P10) · Editor de reuniones y En vivo:** el propietario eligió «No, siguen con medidas propias (Recomendada)». Siguen fuera de la pantalla Estándar; no hay nada que migrar.
- **F2.2 (P11) · Calendario de escritorio:** el propietario eligió «No, escritorio sigue con chips (Recomendada)». Desde 1200 px se mantienen los chips de una línea de la etapa E9; el punto neutro queda para el celular.
- **F2.3 (P9) · Alcance de «Asignar puestos» y de Programa.** Ya estaba resuelto en parte (10/12/2026, `20270105130000`): el Integrante de Programa con «Asignar puestos» asigna personas a puestos en todas las reuniones pero no maneja nóminas. Sobre el Responsable de Programa, el propietario pidió revisar el costo de la opción B y dijo, textual: «cuando habla de los suyos, es los la gente de programa y los equipos que él cree, porque él va a poder crear equipos nuevos en los cuales él sea el responsable, por ejemplo, un equipo de anuncios y él es el responsable. Y va a tener también la facultad el día de mañana. De si el equipo de anuncios tiene un responsable equipo, pasarle el poder de responsable equipo, pero mientras tanto, todas las cosas para cerrar o o llamar gente la hace él. Igualmente, si tiene que poner una persona que no tenga cuenta, él va a poder tener ese poder también. Y el día de mañana, si quiere que esa persona sea un propio equipo. Pasarle la responsabilidad.» Regla resultante: Programa maneja la nómina de su gente y de los equipos que crea (`teams.program_managed`) mientras no tengan Responsable; al nombrar uno, la nómina pasa a ese Responsable; crear personas sin cuenta sigue permitido. Costo estimado y pasos en PENDIENTES (F2.3 · implementación): una migración de RLS más espejo en `team-permissions.ts` y pruebas por rol; riesgo alto. Hoy sigue vigente el alcance a toda la organización hasta que se apruebe el diseño y se implemente.
- **F2.4 · Commits con `Co-Authored-By`:** el propietario eligió «Dejarlos (Recomendada)». No se reescribe la historia de `main`: hacerlo rompería las ramas y PR abiertos y los hashes citados en la documentación. Los commits nuevos van sin esa línea.
- **Editor › agregar en dos pasadas (12/12/2026, propietario):** el cronograma se arma primero escribiendo nombres (campo rápido, Enter y siguiente) y después se completan responsables, partes y detalle. Una sola hoja «Agregar», abierta por «Más» y por el «+» entre filas, sabe dónde está parada: ofrece Parte y Paralela dentro de la actividad de arriba. Reemplaza lo del 08/12 («un solo Agregar actividad» con tres botones). Del estudio de Planning Center, Rundown Studio y Cuez se tomó el agregado rápido escribiendo, el «+» con menú de tipos y el tiempo total por sección en los encabezados (etapa 3); se descartó el aviso de solapes (los horarios salen de sumar duraciones) y canción y medios como tipos aparte. Lo de adentro de una parte queda en título, responsable, tiempo, nota e indicación por área; las canciones dentro de una parte necesitan una migración y quedan para una etapa posterior con OK del propietario.
- **Editor › duración desde la fila (12/12/2026, propietario):** tocar el tiempo de una fila abre chips de 5, 10, 15, 25 y 30 min y «Otro…» con un campo de minutos en la misma fila, en vez de abrir el detalle (en el celular son dos toques más). Con partes el tiempo sigue siendo la suma y no se edita desde la fila.
- **Editor › etapa 3 (12/12/2026, propietario):** el total de cada sección sale de sumar los bloques hasta el siguiente encabezado; «Para completar» solo cuenta responsables faltantes (lo que la fila ya marca en amarillo) y no inventa otros chequeos.
- **Editor › canciones dentro de una parte (12/12/2026, propietario):** la canción sigue siendo del bloque (`block_songs.block_id`) y una columna `part_client_key` dice en qué parte se toca; así Alabanza, biblioteca y vivo no cambian. Sin clave foránea porque las partes se reescriben en cada revisión y se identifican por su `client_key`; al guardar, una canción que apunta a una parte borrada queda como canción del bloque. Sin tabla nueva ni cambios de permisos.
- **Vista de lectura › partes (12/12/2026, propietario):** quien sirve tiene que ver las partes. `block_parts` sigue cerrada; la función `get_program_parts` devuelve solo título, duración, persona y canciones. Las partes las ve quien ve la actividad (regla de `meeting_blocks`); el nombre sigue la regla del directorio y las canciones exigen `read_content`, como `block_songs`.
- **Vista de lectura › responsables (12/12/2026, propietario):** quien puede editar la reunión ve los mismos responsables que en el editor, aunque no pueda asignar. `get_program_people` repite la regla `editor_allowed` y solo lee el borrador o la publicada; para el resto de las cuentas no cambia nada.

## Ingreso en un solo paso y «Crono Unidos» arriba — 12/12/2026

El propietario pidió rehacer `/ingresar` a partir de un wireframe y aprobó dos cambios:

- **Un solo paso.** Correo y contraseña juntos y un único botón «Ingresar». El paso intermedio «Continuar con mi correo» no consultaba al servidor (solo abría el campo), costaba un toque y estorbaba a los gestores de claves. «Olvidé mi contraseña» pasó a la fila de la etiqueta «Contraseña» y «Mostrar» es un ojo dentro del campo. El aviso «Ingresá un correo válido.» se mantiene, ahora al tocar «Ingresar».
- **Nombre arriba del ingreso: «Crono Unidos».** El encabezado de las pantallas sin sesión (ingreso, registro, recuperar, actualizar clave, confirmar enlace, salida) dice «Crono Unidos», sin la línea «Unidos para Servir». Esto **revierte en esas pantallas** la decisión de cambiar el nombre visible a «Crono US» (ver arriba). El resto de la app (manifest, título de la pestaña, menú, avisos, compartir) sigue diciendo «Crono US»; `tests/brand.test.ts` lo exige. Queda a decidir si el nombre se unifica.

## Documentos sin contradicciones — 10/12/2026

Decisiones del propietario tras la auditoría de permisos (etapa 8 de `docs/PLAN-PERMISOS.md`): en cuatro choques entre decisiones viejas, cuál vale. Donde vivía la frase reemplazada quedó una nota «Reemplazado el 10/12/2026» o «Corregido el 10/12/2026».

- **Quién inicia el vivo: vale E15 (12/11/2026, «Vivo: suplente, cesión e interrupción»)** y no la línea del 03/11/2026 («iniciar y cerrar la reunión, Responsable de Programa o Admin»). Inician y cierran Administración y el Responsable de Programa; un Integrante de Programa con la facultad de vivo también, solo si está confirmado en esa reunión (`private.can_start_close_live`, `private.live_needs_confirmation`). Un Responsable de otro equipo nunca inicia, aunque tenga la facultad. El código ya sigue E15; solo se corrigen los documentos.
- _Reemplazado el 29/12/2026: los invita solo Admin (ver «Solo Admin nombra Responsables»)._ **Quién invita Responsables: Programa los invita solo donde puede nombrarlos**, es decir, en los equipos con `teams.program_managed = true`, nunca en los equipos base ni en Programa; es la regla de `set_team_responsible` («Programa gestiona equipos con `teams.program_managed`», decisión de la etapa 3 de V2). Se corrigen `docs/ROLES-V2.md` (diagrama de la sección 1 y «Quién invita a qué») y la línea «Quién invita, una sola regla». **El código aún no coincide:** `private.user_may_invite` (`20261114090000_invitaciones_autoridad.sql`) deja que el Responsable de Programa invite Responsables en cualquier equipo activo que no sea Programa. Alineado el 12/12/2026 con `20270121103000`. Aclaración: la condición «sin Responsable» de la decisión de V2 es la de las facultades (`private.can_manage_faculties`); `set_team_responsible` exige `program_managed`, no que el equipo esté sin Responsable.
- **¿El Integrante ve Personas? Vale «Personas para Colabora» (05/11/2026)** y no la línea del 04/11/2026 («Colabora, Solo ve y Consulta no la ven»). El Integrante ve el directorio de nombres en solo lectura (personas de sus equipos, Responsables de equipos activos y personas con Administración) y no lo puede gestionar; contactos, cumpleaños y notas privadas conservan sus audiencias. `can_view_people` ya lo hace así, y el retiro de «Observa» (11/11/2026) ya lo supone. Solo ve y Consulta siguen sin la página.
- **Borradores para el Integrante: valen las dos decisiones, cada una en su caso.** De las reuniones generales, el Integrante ve solo la versión **publicada** (28/11/2026, H47, `get_team_block_notes`: nunca el borrador; sin publicación, nada que ver). Del borrador ve únicamente el de las reuniones cuyo equipo dueño es el suyo, por ejemplo un ensayo (`private.revision_visible` con `in_team`). La entrada «Borrador visible e invitaciones en modal» (04/12/2026) no amplía lo primero.

## «Asignar puestos» del Integrante de Programa — 10/12/2026

Decisión del propietario (etapa 3 de `docs/PLAN-PERMISOS.md`): «Asignar puestos» de un Integrante de Programa **asigna en todas las reuniones**, pero **ya no maneja las nóminas de los equipos ni inserta o borra personas del directorio**. La nómina queda para «Manejar integrantes» o para el Responsable del equipo. Fusionado en #366 (migración `20270105130000_assign_faculty_scope.sql`). Sobre el directorio vale después «Solo Administración desactiva o borra a una persona» (#375): crear, renombrar y reactivar siguen con «asignar».

## Posiciones por plantilla o copia — 12/12/2026

Decisión del propietario: **se deja como está**. Crear una reunión desde una plantilla o duplicar otra trae las posiciones de todos los equipos, aunque quien la crea no pueda configurarlas a mano (por ejemplo, un Integrante de Programa con «Editar funciones»). Recortarlas dejaría la reunión sin los puestos de Música o Sonido. El alcance de 3b (`20270121100000` a `20270121102000`) vale para configurar y ajustar posiciones, no para copiarlas.

## Cambiar la fecha devuelve las confirmaciones a pendiente — 12/12/2026

Decisión del propietario: **al mover una reunión de fecha, todos los confirmados vuelven a pendiente**, porque dijeron que sí para otro día. Vale para asignaciones y para Participantes de una actividad. Excepción: si la fecha se corrige con la reunión **en vivo**, no se tocan (la gente está ahí y perder la confirmación quitaría el control del vivo). Cambiar solo la hora no las toca; quien había rechazado sigue igual y lo reemplazado queda en el historial. Una copia («Duplicar» o «Copiar la anterior») trae a las personas en pendiente; las confirmaciones de la original no se copian. Quien ya había dicho «puedo» **para el día nuevo** entra confirmado, y si la copiada no contestó y otra persona dijo «puedo» para ese puesto, entra la que dijo «puedo». Migración `20270122100000_reset_confirmations_on_date_change.sql`.

## Carga automática: dos «puedo» para un puesto — 12/12/2026

Decisión del propietario: **entra quien contestó primero**; la otra persona no se carga y queda a la vista como disponible. Quien ofreció el día por su cuenta («Días que puedo») entra **en pendiente**, después de quienes contestaron «puedo», y en una copia no desplaza a la persona copiada (decidido 12/12/2026). Un ensayo de equipo no carga a nadie (así quedó construido).

## La campana no suma el feedback sin responder — 13/12/2026
El propietario decidió dejarlo así: la campana cuenta avisos sin leer y la línea «N feedback sin responder» de Inicio cuenta pedidos de feedback pendientes. Son cosas distintas y cada número dice qué cuenta; no se crea un aviso nuevo para igualarlos. Cierra el punto 3 de la tanda 7 de [PLAN-GESTION-PERSONAS.md](PLAN-GESTION-PERSONAS.md).

## Paleta «Grafito y Ciruela», ajustada — 13/12/2026

Decisión del propietario, mirando los [bocetos por rol](wireframes/ux-por-rol/README.md) con tres opciones (ajustada, como se recibió y los colores vigentes): **«Grafito y Ciruela» con los ajustes medidos**. Reemplaza a «Tinta y celeste» (25/11/2026), al fondo oscuro `#0b1017` y a la tarjeta destacada azul marino (02/12/2026). **Todavía no está en el código**: se aplica en la etapa 2 de [PLAN-UX-POR-ROL.md](PLAN-UX-POR-ROL.md), junto con `DESIGN.md`; hasta entonces `DESIGN.md` y `src/app/tokens.css` describen lo que se ve.

- **Claro:** fondo `#ebeef2`, superficie `#f8f9fb`, texto `#24232b`, secundario `#504953`, control `#756d79`, borde `#d9d5dc`, acento `#71435e`, selección suave `#f1ebf0`, tarjeta destacada `#4a2b3f`.
- **Oscuro:** fondo `#1c1b20`, superficie `#2b2930`, texto `#ece8ed`, secundario `#c9c0cb`, control `#988e9d`, borde `#514b56`, acento `#d9a8c3` (texto `#211b20`), selección suave `#3b333b`, tarjeta destacada `#46303e` con borde `#8f6f82`.
- **Estados:** se conservan, salvo el rojo del tema oscuro, que pasa de `#ff9b94` a `#fd736a` para no confundirse con el ciruela. El vivo sigue en violeta.
- **No cambian:** pestañas con subrayado, título de sección 18/800 y aire 12/8/20.
- **Falta definir al aplicarla:** caras, tonos de equipo, estados de carga, «Sigue» del vivo y marca.

## Pantallas por rol — 13/12/2026

Decisión del propietario: **aprobados los [bocetos A a P](wireframes/ux-por-rol/README.md)** y el orden de [PLAN-UX-POR-ROL.md](PLAN-UX-POR-ROL.md). Todavía no están en el código; cada etapa actualiza `DESIGN.md` en el mismo cambio que la construye. Cambian dos decisiones anteriores:

- **«Equipo», en la barra del Responsable, abre la próxima reunión del equipo** con lo que falta resolver. Personas, Disponibilidad y Formaciones quedan debajo, en la misma pantalla, y «Mi equipo» deja de ser una pantalla aparte. Reemplaza lo del 25/11/2026 (abría Personas).
- **La barra de Coordinación dice «Reuniones».** El Integrante de Coordinación la recibe en lugar de «Mi servicio», que pasa a «Más» (reemplaza lo del 25/11/2026), y deja de usarse «Reus» (reemplaza lo del 10/12/2026).

## Elegir, preguntar y publicar — 14/12/2026

Decisión del propietario. Las dos entregas están construidas (14/12/2026); falta publicarlas con sus migraciones.

- **Elegir:** los responsables de una actividad se eligen con la misma lista de los puestos: escribir, ver a las personas y tocarlas. El equipo y el rol no se piden antes que la persona.
- **Preguntar:** un solo botón, «Preguntar a N personas», en «Personas» de la reunión, también con la reunión en borrador. Cada uno les pregunta solo a quienes eligió: Coordinación, a las personas de las actividades y de los equipos sin responsable; cada responsable, a su equipo. El «no puedo» le llega a quien eligió a la persona.
- **El mensaje dice solo la fecha.** Si ese mismo día aparece una segunda actividad, va otro mensaje que nombra la nueva. Quien ya dijo «puedo» no recibe la pregunta otra vez, salvo que cambie la fecha.
- **Quien no tiene cuenta** no cuenta en el botón ni recibe la pregunta: se ve «Sin cuenta» y se la puede elegir igual.
- **Publicar** sigue igual; a quien no se le preguntó antes, le llega el aviso en ese momento.
- **Cancelar una reunión con programas paralelos** manda un solo correo a cada persona, aunque sirva en varios.

## La invitación del alta se acepta al crear la cuenta — 14/12/2026

Decisión del propietario («de la manera más simplificada»). **Reemplaza en parte** «Aceptación por equipo siempre» (12/11/2026): quien crea su cuenta desde la invitación queda en los equipos de esa misma invitación, sin «Aceptar» en Inicio. A una cuenta que ya existía se le sigue preguntando, equipo por equipo; ninguna otra oferta pendiente se acepta sola. El correo dice a qué equipo y con qué función entra. Migración `20270215100000`.

## «Solo participa» se mantiene — 14/12/2026

Decisión del propietario. No cambia lo que hacen las acciones: «Solo participa» saca el acceso y la persona sigue en el equipo; «Quitar del equipo» la saca de la lista y de sus turnos futuros; al cambiar la persona de una cuenta, la anterior sigue en el equipo. La ficha lo aclara en una línea.

## Reuniones sin ninguna próxima muestra solo la tarjeta — 14/12/2026

Decisión del propietario. **Amplía** la del 13/12/2026, que la mostraba solo si nunca había habido reuniones: con nada próximo, cobertura, personas y filtros no se usan. Si ya hubo reuniones cambia el título a «Armá la próxima reunión» y suma «Ver historial».

## La canción se edita en un solo lugar — 14/12/2026

Decisión del propietario. El cifrado, la letra, el BPM, los links y la etiqueta se editan en la ficha de la canción; la pestaña «Video» pasa a llamarse «Link» y solo lleva enlaces. **Reemplaza** la edición del cifrado desde el setlist, que queda con la nota interna y un acceso a la canción.

## Cada cuánto se pide la copia sin conexión — 14/12/2026

- Aprobado por el propietario. Al entrar al área interna o volver a la app, una copia de menos de 15 minutos que el navegador puede abrir (misma sesión y permiso vigente) no se vuelve a pedir. Al recuperar la conexión se pide siempre.
- Costo aceptado: una cuenta suspendida, un programa recién publicado o una respuesta recién dada pueden tardar hasta 15 minutos en reflejarse en la copia. La copia sigue venciendo a los 7 días y se borra al cerrar sesión.

## El nombre es «Crono US», en todos lados — 21/12/2026

El propietario corrigió el nombre de marca: es **Crono US**, con «US» en mayúsculas. Reemplaza la decisión del 15/12/2026 («Crono Us»). Se cambió en la app, la PWA, los correos, las plantillas de `supabase/templates/` y sus asuntos en `supabase/config.toml`, y en las pruebas. Lo vigila `tests/brand.test.ts`, que falla si aparece «Crono Us» en `src/`, `public/`, `supabase/templates/` o `supabase/config.toml`. El nombre del proyecto de Supabase («Crono Unidos») y el subtítulo «Unidos para Servir» no cambian.

## El nombre es «Crono Us», en todos lados — 15/12/2026 (reemplazada el 21/12/2026)

El propietario decidió que el nombre de marca es **Crono Us** (con «s» minúscula). Reemplaza a «Crono US» y a «Crono Unidos» arriba del ingreso (12/12/2026). Se unificó en la app, los correos, las plantillas de `supabase/templates/`, los asuntos de `supabase/config.toml` y los tests. Se dejó sin tocar el `PRODID` del calendario (`-//Unidos para Servir//Crono US//ES`): es un identificador técnico que no se muestra. Los documentos históricos (informes, evidencias, wireframes) conservan el nombre con el que se escribieron. «Unidos para Servir» sigue siendo el nombre de la organización.

## Códigos de error estables en vez de texto — 16/12/2026

- La app no decide más por el texto de un error de la base (`message.includes("...")`): lee `error.code`. Un texto se reescribe sin querer; un código no.
- Convención: sin permiso → `42501`; el resto (choques de versión incluidos), SQLSTATE propio de clase `CU` + tres dígitos (0xx transversales, 1xx disponibilidad y dotación, 2xx en vivo, 3xx editor y revisión, 4xx música, 5xx personas y equipos). La tabla vigente es `DB_ERRORS` en `src/lib/db-errors.ts`.
- La base emite `raise exception '<texto>' using errcode = '<código>'` y **conserva el texto**. La app aceptó el código nuevo o el texto viejo hasta que las migraciones estuvieron aplicadas en todos los entornos; el 17/12/2026 el propietario confirmó las tres (`20270218120200`, `…0300`, `…0400`) y se **retiró el respaldo por texto**: `isDbError` decide solo por `error.code`. Los `messages` de `DB_ERRORS` se conservan para el generador de migraciones, el contrato con el esquema y el test guardia.
- Un errcode propio deja de ser `raise_exception` (P0001): todo `exception when raise_exception` que dependa de ese error se pasa a `when sqlstate '<código>'` en la misma migración (`load_position`, `copy_meeting_staffing`, `save_usual_meeting` y `repertoire_song_counts`).
- Después de «Person unavailable», todo lo que resta va en **una sola migración generada** desde `DB_ERRORS` (decisión del propietario), con un test de contrato sobre el esquema final y otro por cada captura SQL.
- Los choques de versión no usan `40001`: en PostgREST responde HTTP 500 (medido en el Supabase local); con `CU…` responde 400.
- «Base team is locked» queda fuera de la tabla: ya sale con `42501` y la app la distingue por el texto.
- «Swap is stale» (`swapStale`, CU116) y «Resource in use» / «Resource file in use» / «Resource file still in use» (`resourceInUse`, CU319) entran a la tabla en una migración aditiva aparte (17/12/2026), generada con las claves nuevas; el cliente las lee por código como el resto.
- **Respaldo por texto retirado (17/12/2026, #518):** `isDbError` decide solo por `error.code`. Los `messages` de `DB_ERRORS` quedan para el generador de migraciones, el contrato con el esquema y el test guardia.
- **`forbidden` es cualquier `42501` (decidido el 17/12/2026, se deja así):** también cuenta como «sin permiso» el `permission denied` nativo de Postgres y un rechazo de RLS. Limitarlo a los textos de la tabla volvería a decidir por texto, que es lo que esta serie quitó; un GRANT que falta es un error de despliegue que atrapan las migraciones, el contrato y los E2E, y un rechazo de RLS sí es una falta de permiso.

## El «No encontramos» de quien no edita llega como HTML — 16/12/2026

- **Causa medida:** un `notFound()` o `redirect()` lanzado después de que salió el esqueleto (los `loading.tsx` de la raíz, de `(interno)` y de `cronograma`) no viaja como HTML: el navegador debe hidratar para pintarlo. Con CPU ×4, 9 Mbps y 70 ms: ~1,4–1,8 s contra ~0,3 s si el panel es un elemento del servidor. El estado 200 no era la causa.
- **Decisión:** en `/cronograma/[id]`, quien no edita ve la vista de consulta en el lugar (`Consultation`, la misma de `/ver`, sin redirigir: la redirección medía ~2,4 s) y, si la reunión no le es visible, `MeetingMissing` como elemento. Lo mismo para la reunión no visible en `/cronograma/[id]/personas`.
- **Descartado con medición:** decidirlo en el `proxy` (misma llegada, ~0,75 s, pero 2 consultas más en cada apertura del editor y la regla de permiso duplicada); quitar los `loading.tsx` (da 404 real pero sigue en ~1,3 s: el cuerpo llega vacío y se pinta en el cliente, y cambia la navegación de todo el árbol); enlazar a `/ver` desde el origen (ya está condicionado por rol; no cubre marcadores ni enlaces pegados).
- **No cambia:** H7 (estado 200 en rutas sin permiso). Otros `notFound()` del árbol (unos 35) tienen el mismo costo; el ajuste se aplica pantalla por pantalla al tocarlas.

## Al copiar una reunión, si la fecha ya está ocupada se ofrece la próxima libre — 17/12/2026

Decisión del propietario. En «Nueva reunión › Copiar una reunión», si la fecha propuesta ya tiene una reunión, el aviso (una sola vez, junto a la fecha) ofrece **la próxima fecha libre, el mismo día de la semana** («Pasar al {fecha}»), además de «Abrir esa». La fecha libre se calcula con una función pura y probada (`nextFreeDate`, `src/lib/new-meeting.ts`): salta de a siete días y no mira reuniones canceladas ni de equipo (ensayos). Sigue siendo una oferta: no cambia la fecha sin que se toque el botón, y «Crear otra» sigue permitiendo dos reuniones el mismo día.

## Una verificación, una subida y un PR por tanda — 18/12/2026

Decisión del propietario, para ir más rápido con varias subsesiones sin bajar el control. **Motivo medido:** entre el 17 y el 18/12 hubo 27 verificaciones largas, unas 7,5 horas de máquina, porque cada subsesión corría la suite y la principal la repetía al integrar. **Reemplaza** fusionar las ramas de a una con una verificación combinada cada vez. Hasta 4 ramas por tanda; permisos, RLS y migraciones van aparte. **Costo aceptado:** algunos errores aparecen recién al juntar las ramas. El flujo está en `CONTRIBUTING.md`.

## Publicar avisa lo que falta, «Sin responsable» se toca y el guardado se ve automático — 18/12/2026

Decisión del propietario sobre los bocetos de `docs/wireframes/publicar-y-guardar/` (tres personas simuladas, 5, 6 y 5 sobre 10, coincidieron en estos tres puntos; `docs/auditoria-pantallas/20-opinion-personas-carga-18-12.md`).

- **Publicar:** «Para revisar» suma actividades sin responsable (misma cuenta que «Para completar») y equipos sin puestos; título «¿Publicar la reunión?» la primera vez; «Publicar igual» si hay algo para revisar. Nunca bloquea. Los equipos sin puestos salen de `meeting_teams` y `meeting_required_positions` en `loadPublishPreview`; sin migración.
- **Responsable:** «Sin responsable · Elegir ›» abre la ficha en la pestaña Personas; «Para completar» también.
- **Guardado:** **reemplaza la decisión del 24/11/2026** de mostrar «Guardar ahora» mientras haya algo para guardar (la app ya guardaba sola a los 4 s y las tres personas creyeron que había que guardar a mano). Ahora el título sigue diciendo el estado de la reunión, la barra dice «Guardando…» / «Guardado» y, si falla, «No se guardó» con «Reintentar». El botón manual queda en el modo demo y con «Guardado sin confirmar».
- **No cambia:** el aviso al salir con cambios, la copia local, que «Publicar» guarde primero lo pendiente, y `shouldAutosave` (un fallo no se reintenta solo).
- **Fuera de alcance, explorado aparte:** unificar «Equipo principal», responsables, puestos y «Responsable de participación».

## Recorrido por equipo: indicaciones en vivo, «Te toca» y notas — 19/12/2026

Decidido por el propietario («Arreglá los tres», «Sí, arreglala», «Hacer 2, 3 y 4», «Aceptar así»). Origen: [informe](auditoria-flujos/recorrido-equipos-19-12.md).

- **Indicaciones en vivo:** quien sirve en la reunión recibe la general y la de su equipo, antes y durante la actividad (ver «Indicaciones por área» y «Indicaciones en la pestaña Reunión», actualizadas arriba).
- **«Te toca»:** sigue visible durante la actividad propia y dice la hora de esa actividad, no la de inicio de la reunión.
- **Avisos repetidos (hallazgo 7): se acepta que el aviso nombre la actividad** («Actividad: …» en el detalle). No se agrupan en un solo aviso por reunión; agruparlos queda como **mejora futura posible**.
- **Nota personal (hallazgo 8):** la nota que el responsable deja en la asignación se ve también en la tarjeta de la reunión y en el vivo, sin moverla de Responder y sin abrir permisos (la misma fila que la persona ya podía leer).
- **Nota al equipo (hallazgo 9):** la lee quien tiene la asignación vigente y no rechazada; ver la línea de «Acceso calculado al abrir».
- **Material de Sonido (hallazgo 4):** sin decidir; en PENDIENTES.
- **Textos de sistema (hallazgos 10 a 12, aprobado el 19/12/2026):** «Choques de horario» en lugar de «Solapamientos»; «Dejarlo así, con motivo» en lugar de «Registrar excepción con motivo»; cobertura «Todos confirmados / Faltan confirmaciones / Faltan muchas confirmaciones»; «Falta el “Listo”» cuando todos confirmaron y falta la marca del Responsable; vistas «Todo · Mi equipo · Lo mío» (reemplaza «General · Mi equipo · Mi programa» de la V2, etapa 6).
- **«Persona asignada» sin nombre (hallazgo 13):** sin decidir; ponerle «Vos» a la propia fila exige que `get_live_snapshot` marque cuál es la de quien lee (migración y revisión de permisos). En PENDIENTES.

## Simplificar por rol: copia de prueba — 20/12/2026

**Adoptada por el propietario el 21/12/2026** («manejalo vos», tras proponer sumar la copia a `main`): lo de abajo pasó a `DESIGN.md` («Bandeja y simplificar por rol»). Antes: el propietario aprobó construir las etapas A a F del [plan](propuestas/simplificar-por-rol/PLAN-DE-CONSTRUCCION.md) en una copia («la app actual no la toques», «solo en la Mac») para probarla con su gente. Mientras no la adopte, `DESIGN.md` y las decisiones anteriores siguen valiendo; si la adopta, esto pasa a `DESIGN.md` en el mismo cambio.

- **Decidido por el propietario:** las diapositivas del mensaje pueden ir a Multimedia. Solo el enlace, a Multimedia y Coordinación; nunca el mensaje ni quién predica.
- **Decisiones de construcción, a confirmar al adoptar:**
  - Un solo lugar, la Bandeja. Su número cuenta reuniones, pedidos y decisiones que esperan respuesta; lo no leído se ve al entrar en «Leer». No hay campana.
  - La Bandeja muestra solo lo que la persona puede decidir: cambios y huecos de equipos donde puede asignar. No muestra pedidos ni borradores de reuniones canceladas.
  - Abrir un aviso lo marca leído. La nota propia sin respuestas no cuenta como sin leer.
  - En Inicio, quien tiene fechas propias ve «Ver todas las reuniones» en lugar de la lista «Próximas».
  - Con dos puestos en la misma reunión, Inicio nombra el que falta contestar.
  - En Bandeja › Responder solo la primera reunión aparece abierta; las siguientes son una fila cerrada («27 de diciembre · 2 por contestar») que se abre al tocarla. Pedido por los tres jueces y aprobado para la copia por el propietario (20/12/2026).
  - «Ya no puedo» dice en el cartel qué deja y qué sigue confirmado.
  - Si la tarjeta de Inicio ya pide responder una reunión, la fila de abajo cuenta solo el resto («2 cosas más esperan tu respuesta»).
  - Las diapositivas se pasan con una marca por actividad que pone Coordinación. No se copia el enlace: si se corrige en la biblioteca, cambia sin volver a publicar, y al desmarcar se retira en el momento.
- **Hallazgo de permisos, también en la app publicada:** `team_stepped_down` no respetaba la privacidad del ensayo de un equipo: quien planifica y conoce el identificador podía leer quién se bajó. En la copia lo corrige `20270218121500`; en la base real sigue igual hasta que el propietario lo apruebe.
- **Preguntar por varios días (aprobado por el propietario, 20/12/2026; solo en la copia):** quien pregunta marca varios días en pastillas agrupadas por mes, con «Todo el mes» y «Agregar otro día» para días sueltos; el botón dice cuántos días pregunta. Los días siguen a la reunión fija elegida en «¿Para qué reunión?»; sin elegir, son domingos. Vale para todo el equipo, una formación y una persona. Con una reunión fija elegida no se agregan días sueltos (la base los rechaza). Desde las 21 h no se ofrece el día actual: la base ya cuenta el día siguiente y rechazaba el envío entero.
- **Disponibilidad del equipo, más corta (aprobada por el propietario, 20/12/2026; solo en la copia):** «Preguntar por más días» va primero; cada fecha es un renglón con cuántos pueden (✓), faltan responder (?) y no pueden (✕), que se abre con los nombres agrupados por respuesta; un solo «Recordarles» avisa a todos los que faltan, en todas las fechas, en lugar de un botón por fecha.
- **«Ya no puedo» (20/12/2026):** pregunta qué deja la persona de lo que tiene confirmado en esa reunión, puesto y actividades. Empieza todo marcado; lo que no marque sigue confirmado. Con un solo lugar, dice cuál deja. Construido en la copia, sin cambios en la base.
- **Mensaje del Pastor (20/12/2026):** el Pastor puede cargar el mensaje de la reunión sin pertenecer a Programa, y nada más del programa. Precisado el mismo día: **solo si predica**, es decir, si figura como predicador en ese mensaje; Coordinación lo crea antes, aunque sea con un título provisorio. Cambia título y enlace de diapositivas mientras la reunión esté publicada y no haya pasado. Si el mensaje también se usó en una reunión cerrada o pasada, un programa paralelo o un ensayo, se le pide el cambio a Coordinación. Construido en la copia (migración `20270218121700`, sin aplicar a la base real).
- **Versículo del mensaje (20/12/2026):** no se agrega.

### Cobertura en una sola pantalla (21/12/2026)

**Aprobado por el propietario el 21/12/2026** («Sí, avanzá», tras la revisión de flujo por rol y el boceto del lienzo «Cobertura para Producción y Admin»). «Puestos» y «Personas» pasan a ser una sola vista, «Cobertura»: la lista «Para atender» primero, la matriz del mes plegada y cada reunión abre su pantalla Personas, que es donde se asigna. La vista de gente por estado (la única que no existía en otro lado: «Libre» y «Sin asignar») pasa a Personas de la reunión como pliegue «Quién está libre», solo para quien planifica. Se propuso «Sin responder» como nombre común, pero se usa «Pendientes», como ya dice la reunión, porque el número incluye «Aún no lo sé» y los puestos sin asignar. Al sacar la pestaña se va también un error: asignar desde ahí no respondía el pedido del equipo. Detalle en `DESIGN.md` › «Cobertura (`/cobertura`)» y en `odd/tasks/cobertura-unificada.md`.

### Mi servicio › Disponibilidad y pestañas (21/12/2026)

- **Decidido por el propietario:** los domingos van agrupados por mes y se tocan para elegirlos, en lugar de una casilla por renglón («tendrías menos filas»). Las pestañas con relleno no llevan línea debajo, en toda la app («sacá la línea en todas»).
- **Decidido por el propietario** (boceto aprobado, «construilo así»): una sola lista para las dos respuestas. Un toque es «puedo», dos «no puedo» y tres lo limpia; se envían juntas. Reemplaza el selector «Puedo / No puedo» que se había propuesto antes, porque olvidarse de cuál estaba elegido hacía avisar al revés.
- **Consecuencia en la base:** `set_day_answers` guarda todo o nada y deja una respuesta por día. Un viaje no se parte: para cambiar uno de sus días se quita el viaje, y vuelve lo que se había avisado antes. Quitar un «no puedo» vuelve a cargar a la persona, como ya se había decidido el 12/12/2026.

### Primera tanda de la revisión general (22/12/2026)

- **Decidido por el propietario** («Dale, arrancá con la primera tanda»), sobre el informe de la revisión de toda la app: corregir textos, el aire de las pestañas y lo que estaba pegado. No cambia cómo se usa nada.
- **Historial:** un cambio de asignación dice qué pasó: «Tomás confirmó en Música», «avisó que no puede»; si lo cargó otra persona, «Carla marcó que Marcos no puede». Una cuenta eliminada no dice de quién era: ese nombre ya no existe.
- **Programa va entero en los chips de Reuniones.** Es una excepción más al corte a 7 letras del 11/12/2026, que sigue vigente para los demás.

### Segunda tanda de la revisión general: un nombre para cada cosa (22/12/2026)

- **Decidido por el propietario** («arrancá con la segunda tanda»): «actividad» en lugar de «bloque», «Publicada» para la reunión, «Diciembre de 2026» y «2 h 17 min» en toda la app.
- **No cambian** las direcciones, los nombres internos ni los datos: solo lo que se lee. Los avisos ya enviados conservan su texto.
- **Reportes:** reemplaza la regla de minutos hasta 3 horas; desde una hora se dice en horas.

### Correos enviados: 90 días y seguimiento anónimo (22/12/2026)

- **Retención:** el registro de cada correo enviado se guarda 90 días y después se borra solo («Sí, 90 días»). Alcanza para revisar un «no me llegó» sin acumular datos. Vale para las tres colas de correo; no toca avisos de la app, historial, pedidos ni respuestas de feedback. Detalle: [EMAIL.md](EMAIL.md).
- **Seguimiento de Brevo:** queda en anónimo (Ajustes › E-mails transaccionales › Seguimiento › Sí): cuenta aperturas y clics sin asociarlos a cada persona. El plan actual no ofrece apagarlo.

### Cinco decisiones antes de los testers (22/12/2026)

Decididas por el propietario una por una, con cada caso revisado antes en el código.

- **Canciones en la vista de lectura («Sí, mostralos»):** la actividad con canciones muestra los títulos, en orden y sin tono, a cualquiera que pueda abrir la reunión. Lo compartido por Música manda. Si Música preparó canciones y no las compartió, dice «Música todavía no compartió las canciones.» El tono queda en el Setlist.
- **Responsables («Sí, mostralos»):** en una reunión **publicada**, cualquiera que pueda abrirla ve el nombre y la función de quien está a cargo de cada actividad. Sin contacto, sin si confirmó y sin motivos; quien avisó que no puede no aparece. En los borradores no cambia nada. Amplía la regla del 12/12/2026, que solo alcanzaba a quien puede editar. Un predicador oculto sigue oculto para quien no puede saberlo, también si todavía no tiene persona cargada.
- **Cambio de fecha de un ensayo («Sí, hacelo así»):** la invitación aceptada por el Responsable de otro equipo vuelve a «pendiente» y se le avisa con la fecha nueva; mientras no contesta, sigue viendo el ensayo. Los programas paralelos se mueven con la reunión principal y sus confirmados vuelven a «pendiente». Si cambia solo la hora, no se vuelve a preguntar. Al construirlo (22/12/2026): el aviso es la invitación, que reaparece en Inicio y en Bandeja con las dos fechas, sin correo, igual que la primera; «No podemos» tiene el mismo efecto que «Retirar equipo»; le avisa además al Responsable del equipo que organiza; una respuesta vale solo para la fecha que la persona estaba viendo y no se acepta si el ensayo ya pasó; si el ensayo vuelve al día aceptado, no se pregunta; un programa paralelo que ya estaba en otro día no se mueve.
- **Quitar de un equipo («Sí, dejalo así»):** la regla no cambia (se van también las facultades y la propuesta de ser Responsable). Todas las pantallas dicen lo mismo antes de confirmar: «Pierde el acceso y los permisos que tenía en este equipo, y se quitan sus asignaciones futuras. Conserva su cuenta y sus otros equipos.», y si hay una propuesta pendiente, «También se cancela la propuesta de ser Responsable.» A quien no tiene cuenta se le sigue diciendo solo lo que le toca.
- **Recordatorio de letras («Sí, uno solo»):** un solo aviso, 48 horas antes. Se revisa con el uso de los testers.

### Reunión › Personas, sin anillo ni caras (22/12/2026)

**Aprobado por el propietario** («construilo como en el boceto»), tras la revisión de flujo y el boceto. Reemplaza la lista de equipos con anillo y caras del 08/12/2026.

- La pantalla responde tres preguntas en orden: a quién le falta puesto o reemplazo, quién no respondió y cómo está cada equipo. Un solo total.
- Se quitan el anillo, las caras, los filtros por número y las listas «Responsables de actividades» y «Equipos completos»: repetían a la misma persona con estados que parecían contradecirse.
- Todo lo de una persona (puestos y actividades) se resuelve en una sola hoja.
- Agregado al construir, fuera del boceto: «Ya respondieron» dentro de «Más», porque sin esa fila no había cómo llegar a quien ya contestó en una actividad sin puesto. El equipo se abre en el lugar, no en otra vista.

## Setlist: agregar canciones sin salir — 23/12/2026

Aprobado por el propietario con boceto y tabla de textos (tanda 1 de [PLAN-BAJAR-TOQUES.md](PLAN-BAJAR-TOQUES.md)). Sin migraciones ni permisos nuevos.

- «+ Agregar canción» abre una hoja que queda abierta: se busca al escribir y un toque agrega. «Listo · N agregadas» la cierra.
- **Actividad:** la primera vez la elige la persona; después se propone la de la última canción del setlist. Si la reunión tiene una sola actividad, es esa. Reemplaza proponer siempre la primera («Previa»), donde la canción no se veía en Programa.
- **Canción nueva:** se carga en la misma hoja, con letra opcional. Si el título y artista ya existían con letra, **no se pisa** y se avisa.
- «Quitar» junto a una canción recién agregada en esa hoja no pregunta: todavía no tiene tono, voces ni nota de esta reunión. «Quitar canción» del setlist sigue preguntando.
- Guardar una letra desde «Revisar y compartir» vuelve al setlist, no a Recursos.
- Los enlaces de YouTube y Spotify siguen en la ficha de la canción (04/12/2026).

## Persona nueva en una sola hoja — 23/12/2026

Aprobado por el propietario con boceto y tabla de textos (tanda 2 de [PLAN-BAJAR-TOQUES.md](PLAN-BAJAR-TOQUES.md)). Sin migraciones ni permisos nuevos.

- «Agregar persona» (Equipo › Personas) abre un solo buscador, en lugar del menú «Ya tiene cuenta» / «Invitar por correo» / «Enlace o QR». Cada resultado dice qué se puede hacer: «Sumar», «Invitar», «Invitación pendiente» o «Ya está en el equipo». Con hasta 12 personas para sumar o invitar se ven sin escribir. «Enlace o QR» queda al final.
- **Persona nueva:** nombre, apellido, funciones e invitación en un solo guardado. «Invitarla por correo» llega **desmarcada**: mandar un correo siempre es una elección. El correo sirve para buscar repetidos e invitar, y no se guarda como contacto.
- **Si algo falla a mitad de camino,** la persona queda cargada, se dice qué faltó y «Reintentar» hace solo eso: nunca se crea dos veces.
- **Repetida:** se avisa y «Es otra persona» la crea igual.
- La fila «Sin cuenta» suma «Invitar» y sus funciones para quien gestiona el equipo. Reemplaza «sin acciones» (03/12/2026).
- Cargan personas nuevas el Responsable del equipo y Admin; en Coordinación, solo Admin. Las facultades siguen aparte: exigen una cuenta.
- **Repetida en otro equipo y sin cuenta (24/12/2026):** el aviso va a mostrar solo a la persona que coincide, con su equipo y «Sumar a {equipo}»; nunca la lista de otros equipos. Requiere migración: queda en Pendientes.

## Setlist: equipo del día propuesto y primera voz a la vista — 24/12/2026

Aprobado por el propietario con boceto y tabla de textos (tanda 3 de [PLAN-BAJAR-TOQUES.md](PLAN-BAJAR-TOQUES.md)). Sin migraciones ni permisos nuevos.

- **Propuesta:** sin equipo guardado, «Equipo del día» llega marcado con quienes tienen un puesto de Música en esa reunión, hayan confirmado o no. Quien dijo «No puedo» queda afuera. Dice «Propuesto, sin guardar · N» y no escribe nada hasta «Guardar equipo del día».
- **Un equipo guardado nunca se pisa.** Si se guarda vacío, la propuesta vuelve a aparecer: la base no distingue «vacío» de «sin elegir».
- **Quién lidera** se toca entre las personas elegidas y no se adivina: los nombres de los puestos los inventa cada equipo. Para que lidere alguien que no está, primero se lo marca en el equipo.
- **Quién ve la propuesta:** quien ya puede leer los puestos (Responsable de Música, Admin y los integrantes con «Asignar puestos»). Un integrante común arma el setlist igual, sin propuesta. Mostrársela requiere una migración de lectura: queda para después.
- **Voces:** la primera ya está a la vista; vacía, no se guarda ni frena el tono. «+ Otra voz» suma hasta tres.
- **Integrantes comunes de Música (24/12/2026):** siguen sin ver la propuesta; se decide con lo que digan los testers.

## Reunión en blanco: fecha, hora y equipos propuestos — 24/12/2026

Aprobado por el propietario con boceto y tabla de textos (tanda 4 de [PLAN-BAJAR-TOQUES.md](PLAN-BAJAR-TOQUES.md)). Ajusta lo decidido el 25/11/2026: siguen las tres preguntas, cambia lo que viene puesto. Sin migraciones ni permisos nuevos.

- **De dónde sale:** de la última reunión general que ya pasó o es de hoy; si no hay ninguna, de la próxima. No cuentan las canceladas ni las de equipo. La pantalla la nombra.
- **Fecha y hora:** el mismo día de la semana y la misma hora, en la próxima fecha sin reunión. Si se entra desde un día del calendario, se respeta ese día y solo se propone la hora.
- **Equipos:** los de esa reunión que siguen activos, marcados; «Desmarcar todos» los saca. Si no tenía, no se marca ninguno.
- **El título nunca se propone:** nadie crea una reunión con el nombre de otra sin darse cuenta.
- **Si no se pueden leer las fechas ocupadas**, no se propone nada: llega como antes.

### Decisiones pendientes, tanda 1 (23/12/2026)

**Respondidas por el propietario** («Sí, las cuatro»). Falta construirlas; el trabajo está en [PENDIENTES.md](PENDIENTES.md).

- **Alta en un solo paso:** al guardar sus datos, quien no tiene invitación pide acceso en el mismo toque, y el botón lo dice. Quien tiene invitación sigue como hoy.
- **Choques de horario:** el puesto de una persona y una actividad suya dentro de la misma reunión no son un choque. Siguen avisando dos reuniones a la vez y dos actividades al mismo tiempo.
- **Un solo número de confirmados:** se cuentan puestos obligatorios confirmados, igual en todas las pantallas que muestran el avance de una reunión.
- **Avisar un problema:** para los testers, solo «Escribinos por WhatsApp» en el menú; falta el número. El sistema de reportes completo espera a ver cuánto se usa.

### Decisiones pendientes, tanda 2 (23/12/2026)

**Respondidas por el propietario** («Sí, las cuatro»). Falta construir las tres primeras.

- **«Equipo» en el menú:** va en el grupo «Personas», no en «Reuniones».
- **Borde de atención:** lo lleva «Te falta» de Mi servicio. La tarjeta «Ahora» de Inicio no, porque ya es la más destacada de la pantalla.
- **«Reunión de equipo» del Responsable:** se suma una entrada en Calendario; en Inicio no.
- **Inicio de quien ve el equipo y la reunión:** las dos tarjetas quedan separadas. Se revisa con lo que digan los testers.

### Decisiones pendientes, tanda 3 (23/12/2026)

**Respondidas por el propietario** («Sí, las cuatro»). Falta construir la primera.

- **Elegir personas en la ficha de una actividad:** si el equipo tiene puestos, la lista no se muestra. Quien ya estaba cargado sigue a la vista como «De antes» y se puede quitar. Elegir quién conduce no cambia.
- **Integrante de Programa:** no pide puestos a otros equipos. No cambian los permisos.
- **Ligar un puesto a una actividad:** no se hace. Se vuelve a mirar si lo piden los testers.
- **Cuentas con lista y acceso desparejos:** se emparejan caso por caso, con el sí del propietario en cada uno.

### Decisiones pendientes, tanda 4 (23/12/2026)

**Respondidas por el propietario** («los otros tres te doy el ok»). Falta construir la primera y la tercera.

- **Error al guardar letra o cifrado:** la hoja de la canción queda abierta, con lo escrito y el error a la vista.
- **«Quitar cifrado»:** no se agrega. «Deshacer» vuelve a lo anterior, y a vacío si era el primer cifrado; solo alcanza al último cambio.
- **Historial:** se registra la eliminación de una canción (quién, cuándo y título). La nota de materiales de Multimedia no.
- **Los Responsables también sirven** (idea del propietario; «Sí, así»): todo Responsable figura en la lista de su equipo, incluido Programa. Cuando empieza a armar su equipo para una reunión, la app le pregunta una vez «¿Vos también vas a servir?», y lo puede cambiar después. Se pregunta ahí y no al crear la reunión, porque quien la crea suele ser Coordinación. Completa la regla «quien pregunta no se pregunta a sí mismo» del 21/12/2026. Boceto aprobado y construido el 24/12/2026 (`20270218125400`): «Sí» vale como su propio «puedo» para esa reunión y el puesto queda confirmado, salvo que tenga una ausencia cargada; «No» lo saca de la lista para asignar y de la carga automática. Si la reunión cambia de fecha, o después contesta otra cosa para ese día, se le vuelve a preguntar.

### Decisiones pendientes, tanda 5 (23/12/2026)

**Respondidas por el propietario** («Sí, las cuatro»). Falta construir los textos y los reportes.

- **Textos aprobados:**
  - «Los datos enviados no son válidos.» pasa a decir qué falta: «Elegí al menos un día», «Escribí un nombre» o «Elegí una reunión».
  - «Guardar nueva versión del tipo» pasa a «Guardar cambios».
  - «Se reemplaza su contenido. Hasta 20.» pasa a «Se reemplazan las actividades de las reuniones elegidas. Hasta 20.»
  - El aviso largo que empieza «Listo. Si nombraste a alguien» pasa a «Propuesta enviada. Falta que la persona acepte.»
- **Cargar personas:** «ya está cargada» se sigue marcando al «Revisar», no mientras se escribe.
- **Reportes, carga por persona:** se cuenta por reunión. Quien tiene un puesto y una parte del programa en la misma reunión suma 1.
- **Pedidos de acceso:** se acepta por ahora que el nombre de una persona rechazada quede en los avisos internos después de la purga de 90 días, y que el tope de 20 pendientes no sea estricto ante envíos simultáneos.

### Decisiones pendientes, tanda 6 (23/12/2026)

**Respondida por el propietario** («Sí, fijos»).

- **Límites de la base local:** los valores altos de `supabase/config.toml` quedan fijos, porque las pruebas automáticas dependen de ellos. Las direcciones `/crono` se quitan. Solo vale en la máquina local; producción no usa ese archivo.

### Funciones de un Responsable (24/12/2026)

**Respondida por el propietario** («Sí, hacelo así»). Surge de que todo Responsable figura en la lista de su equipo.

- **Fechas:** quien asigna en el equipo ve las fechas en que el Responsable no puede, para no asignarlo mal.
- **Funciones:** las del Responsable en su equipo, y su función principal, solo las cambian esa persona o Admin. Tampoco las cambia otro Responsable del mismo equipo ni el de Programa.
- **Funciones de los demás:** las guarda quien asigna en el equipo, también el Responsable de Programa y un Integrante con «Asignar puestos» («Sí, que puedan guardar», 24/12/2026). Eso no les abre la lista del equipo.

## Equipo nuevo de corrido — 24/12/2026

Aprobado por el propietario con boceto y tabla de textos (tanda 5 de [PLAN-BAJAR-TOQUES.md](PLAN-BAJAR-TOQUES.md)). Sin migraciones ni permisos nuevos.

- «Equipo nuevo» es la misma hoja en Personas y equipos › Equipos y en Equipo › Gestión: nombre, roles opcionales y, después de crear, «Sumar a {equipo}». «Crear sin personas» abre el equipo directamente.
- **Nombre repetido:** no se crea «música» ni «Musica» si existe «Música». Lo controla la app; la base sigue frenando solo el nombre idéntico.
- **A mitad de camino:** el equipo se crea primero. Si fallan los roles, se dice qué faltó y «Reintentar» no crea otro. Cerrar la hoja con el equipo ya creado lo abre.
- «Activo» sale del alta y sigue al editar.
- La lista para sumar personas aparece solo si la base deja editar la lista de ese equipo.

## Enlace para una persona puntual — 24/12/2026

**Aprobado por el propietario** («Sí, hacelo», a «¿Hago el enlace para una persona puntual?»). Surge de que entrar por el enlace o el QR general duplica a quien ya está en el directorio sin cuenta y sin correo cargado.

- **Qué:** en alguien «Sin cuenta», «Enlace para esta persona» y su QR (lista del equipo y ficha). Quien entra lee «Vas a entrar como <nombre>», confirma con «Sí, soy yo» y queda vinculado a esa ficha, con sus puestos.
- **Quién:** Admin, para cualquier ficha. Un Responsable, solo si la persona está en su equipo y en ningún otro. Se comprueba al crearlo y al canjearlo.
- **Límites:** un solo uso; vence a los 30 días (QR: 10 minutos) y se anula como los enlaces de hoy. Da lo mismo que el enlace general: entra como Integrante del equipo del enlace.
- **Se rechaza sin gastar el enlace** si la ficha ya tiene cuenta o está desactivada, si la cuenta que entra ya está vinculada o si su correo figura en otra ficha. Nunca se vincula por nombre; el enlace general no cambia.
- **Antes de ingresar** no se muestra ningún dato de la persona.
- **Sin equipo:** para una ficha que no está en ningún equipo, Admin elige en cuál entra.

## «Equipo listo» y las tareas necesarias — 25/12/2026
Decidido por el propietario; completa lo del 25/11 y el 05/12/2026.
- Si después de marcar «Equipo listo» se reabre una tarea necesaria, o se suma otra, el equipo vuelve solo a «Armando», igual que cuando alguien se baja. Al terminarla, el Responsable lo marca de nuevo y al Coordinador le llega otro aviso.
- No hay botón «Deshacer».
- La base también impide marcarlo con tareas necesarias sin hacer. Las opcionales, las propuestas y las canceladas no cuentan.

## Calendario: el mes y lo que sigue — 26/12/2026
Decidido por el propietario sobre bocetos («Construila»).
- El mes queda como vista principal, más compacto, y debajo se lista lo que sigue en ese mes. Tocar un día muestra ese día.
- «Te toca» se marca pintando el número del día, no con un punto. Las demás reuniones llevan un punto hueco y «!» avisa que falta gente, solo a quien ve la cobertura.
- Hoy se marca siempre. El filtro elegido se conserva al cambiar de mes.
- Reemplaza el punto neutro del 10/12/2026 y, en parte, la salida de «Próximas reuniones» del 04/12/2026.
- **Reuniones terminadas (26/12/2026, pedido del propietario):** quedan en el calendario, para las mismas personas que ya las veían antes de terminar. Dicen «Finalizada» y no muestran confirmaciones. Las canceladas siguen fuera. En los días pasados que serviste, el número va pintado y dice «Te tocó»; con el puesto; cuentan solo los confirmados.

## Sin cuenta no hay lista de reuniones — 27/12/2026
Decidido por el propietario sobre boceto («No quiero que vean próximas reuniones»; «está hecho para las personas que están dentro de la gestión de la reunión»).
- **La portada (`/`) no muestra nada propio:** sin sesión lleva al ingreso; con sesión, a Inicio. Reemplaza la «Agenda» con «Reuniones abiertas a todos» (E8, 07/12/2026). La base tampoco entrega la lista a quien no tiene cuenta.
- **El enlace de una reunión sigue abriendo sin ingresar.** Es para pastores, líderes y colaboradores que sirven en ella, no para visitas; por eso muestra los minutos. No es privado: lo abre cualquiera que lo reciba, así que nunca lleva nombres. «Ver personas» abre el programa completo y pide la cuenta.
- **Terminada o cancelada:** el enlace lo dice, en vez de «No encontramos esta reunión». No muestra el programa ni lleva a otras reuniones.
- El detalle de la pantalla está en [DESIGN-PANTALLAS](DESIGN-PANTALLAS.md#enlace-de-una-reunión--27122026).

## ProDeck lee la reunión de Crono US — 28/12/2026
Decidido por el propietario.
- ProDeck, la app de escritorio de la cabina, consulta a Crono US cada pocos segundos con una clave. Crono US solo responde: ProDeck no controla el vivo.
- Hay una clave por iglesia. Solo Admin la crea, la regenera o la anula, y se muestra una sola vez.
- La clave va en **Administración › Iglesia**, no en Calendario: no todos van a usar ProDeck y no tiene que ocupar una pantalla de uso diario.
- Nunca salen borradores, notas, indicaciones, nombres de personas o invitados, mensajes, anuncios, archivos ni enlaces internos.

## Diseño Tinta — 28/12/2026
Decidido por el propietario sobre los bocetos de [wireframes/exploracion-ui](wireframes/exploracion-ui/), con ocho estilos comparados. Es solo presentación: no cambian datos, permisos ni rutas.
- **Una forma para cada cosa:** una fecha es un renglón de itinerario, un equipo es una cápsula, En vivo va en franjas, y buscar o cargar es una lista simple.
- **Inicio:** la tarjeta oscura es lo primero; el resto, renglones con los días que faltan. Con dos cosas el mismo día, la tarjeta es el día y la segunda va en un renglón adentro.
- **En vivo:** «Sigue» queda siempre abierto y lo demás en franjas que se abren al tocar. En los últimos dos minutos dice «Prepararse» y crece lo que sigue.
- **Paleta Tinta:** reemplaza Grafito y Ciruela. El color queda para equipos (ocho tonos) y estados. El fondo oscuro es lavado y el claro no encandila.
- **Carteles, menús y hojas siempre oscuros; aviso corto negro en claro y lavado en oscuro; borde en todos.**
- **Letra redondeada** en los números y títulos de En vivo y Escenario (Nunito, junto a la que ya se usaba).
- **«Seguir editando»** es el botón principal de «¿Cerrar sin guardar?».
- Queda afuera el logo, con los íconos y los correos.
- **Ingreso en Tinta:** en la primera versión había quedado en ciruela y con las caras grises. El propietario pidió revisarlo y aprobó, sobre el antes y después, la franja de tinta y las caras con el color de su equipo. No cambian los textos, el movimiento ni cómo se ingresa.
- **Escenario, botón siempre a la vista:** el propietario, al verlo en su celular, pidió que el botón de la siguiente actividad no quede escondido detrás de «Controles»: «si alguien toca sin querer algo, se puede volver hacia atrás». Reemplaza el pliegue del rediseño de 2026-10 (tarea 4.2). El 29/12/2026 sumó «los tres puntitos»: Escenario lleva la barra entera de la consola, no solo lo que sigue.
- **Solo «Ahora» con color (29/12/2026):** el propietario pidió que «Ahora» y «Sigue» no compartan color cuando son del mismo equipo, y recordó la norma del 08/12/2026: En vivo y Escenario van en oscuro y en grande «para que no deslumbre a las personas que lo ven». Se probó «Sigue» en versión clara y se descartó antes de publicarla: subía la luz media de Escenario de 16,7 % a 24,6 %. Entre tres bocetos oscuros eligió este. Es solo color: no cambian datos, permisos ni textos.
- **Aviso de demora, reloj pasado de hora y mensaje a la sala, en oscuro (29/12/2026):** eran lo último en blanco y aparecen justo cuando más gente mira la pantalla. El propietario aprobó el boceto: rojo claro sobre negro para el reloj y el aviso, y una franja oscura con raya amarilla para el mensaje. Es solo color.

## Plan antes de los testers — 29/12/2026
Decidido por el propietario sobre bocetos. El orden de construcción está en [PLAN-ANTES-DE-TESTERS](PLAN-ANTES-DE-TESTERS.md); cada regla rige desde que se publica su entrega.
- **Pedido de un puesto:** le llega solo al Responsable del equipo; sin Responsable con cuenta, a Coordinación.
- **Notas ligadas a una reunión y mensajes en vivo a un equipo:** el Responsable los lee siempre, sirva o no ese día. Reemplaza, para él, la regla del 19/12/2026; los integrantes siguen leyendo solo si están asignados. Las notas anteriores al cambio no se abren.
- **Nota de la actividad:** un solo nombre, «Nota para el equipo», que dice quién la lee. No se agrega una nota privada. Reemplaza «No se dice quién la ve» (17/12/2026).
- **Nota interna y cumpleaños de una persona:** se muestran en su ficha y se pueden corregir, para la audiencia decidida el 03/11/2026. Nadie ve la nota escrita sobre sí mismo. Si la persona cargó su cumpleaños en «Mi cuenta», vale ese y no se edita desde la ficha; el año lo ven solo ella y Admin (resguardo tomado al construirlo). El estado de la invitación lo ven los mismos tres, sin correo, enlace ni quién invitó.
- **Canciones:** una sola lista por reunión, el Setlist. Si Música no tiene Responsable con cuenta, carga el Coordinador. «En qué parte se toca» pasa al Setlist y copiar una reunión no copia canciones.
- **Grupos y especiales:** los carga quien canta, si tiene cuenta; si no, el Responsable de Música o el Coordinador, «cualquiera de los dos». Suma a Música a lo decidido antes para esas notas.
- **Sumar a alguien a un equipo:** el Coordinador lo pide y el Responsable confirma. Reemplaza «nombrar Integrantes en cualquier equipo» (25/11/2026). Las invitaciones ya enviadas siguen valiendo. Sin Responsable con cuenta, confirma Admin; se mantiene que Coordinación agrega directo en los equipos que gestiona y no tienen Responsable (F2.3, 12/12/2026).
- **Campos personalizados:** se definen solo en Ajustes; en la actividad se completan.
- **Baja de una persona:** se avisa a los mismos de hoy, con un solo aviso para cada uno.
- **Rol, función y puesto:** rol es Responsable o Integrante; función, lo que alguien sabe hacer; puesto, el lugar a cubrir en una reunión.
- **Pedido de un puesto, al construirlo:** se cierra solo cuando el puesto se cubre por cualquier camino, y vuelve a abrirse si esa persona se baja. Solo les llega a quienes pueden abrir esa reunión; el ensayo privado de un equipo sin Responsable va a Administración.
- **Consultas de disponibilidad, al construirlas:** «consulta» es un envío, aunque sean varios días. El ensayo de otro equipo no cierra la pregunta del mío. Si quien preguntó ya no puede hacerlo, la toma quien vuelve a preguntar.
- **Ficha de la actividad, al construirla:** las canciones, el mensaje y los anuncios se cargan solo en una actividad de ese tipo; en otra aparecen si ya tenían contenido.
- **Canciones, al construirlo:** las reuniones que tenían canciones solo en el programa las muestran en el Setlist sin copiar nada; quedan guardadas ahí la primera vez que alguien lo cambia. Una canción quitada del Setlist deja de mostrarse también en la actividad.
- **Grupos y especiales, al construirlos:** el Responsable de Música y el Coordinador pueden cargarlos siempre, también si quien canta tiene cuenta. Si dos personas corrigen la misma canción, la segunda recibe un aviso y no pisa a la primera.
- **Baja, al construirla:** el aviso guarda la cantidad y no los títulos: qué puestos muestra se decide cada vez que se lee, según lo que esa persona puede ver en ese momento.
- **Alcance y fecha:** las nueve entregas van antes de los testers, junto con ocho mejoras que estaban para después. La prueba del 3/1/2027 se mueve.

## Cuándo aparece «En vivo» — 30/12/2026

- **Decidido por el propietario:** «En vivo» entra en el menú una hora antes de la reunión publicada. Reemplaza «en día de reunión», que lo dejaba encendido desde la medianoche y sacaba «Reuniones» de la barra.
- **Se va** al cerrar el vivo. Si nadie lo inició, al llegar el final previsto. Un vivo en curso se muestra siempre en su día, y hasta seis horas después de empezar si pasó la medianoche.
- **Antes de esa hora** se entra desde la pestaña «En vivo» de la reunión. Los permisos no cambian.

## Avisos de respuesta de una reunión privada — 30/12/2026

- **Se borran al perder el acceso:** quien deja de poder abrir la reunión privada de un equipo pierde también los avisos de respuesta a sus pedidos que ya había recibido, incluidos los guardados de antes. El pedido y su respuesta se conservan. Decidido por el propietario. Falta cubrir a quien pierde el acceso por un cambio de puesto, de participación o de la lista del equipo ([PENDIENTES](PENDIENTES.md)).

## Recorridos guiados dentro de la app — 30/12/2026

- **Decidido por el propietario:** las tareas largas o complejas llevan un recorrido que señala las cosas en la pantalla. Se empieza por «Crear una reunión», con la biblioteca driver.js (MIT, sin dependencias). La regla para toda la app está en [DESIGN](../DESIGN.md), «Recorridos guiados».
- **Se ofrece y no se impone.** La persona hace la tarea real; el recorrido nunca crea, invita ni publica.
- **Los dos siguientes, aprobados sobre boceto el mismo día:** «Cargar equipos», para Admin, en Personas y equipos › Equipos; y «Preparar mi equipo», para el Responsable, en Equipo. Seis pasos cada uno.
- **Bienvenida por rol, aprobada sobre boceto el mismo día:** va arriba en Inicio, antes de lo pendiente, porque más abajo en el celular no se vería. Reemplaza «Tu cuenta está lista». Se contesta una vez por cuenta y queda en Más › Ayuda. Quien colabora en Programa ve cómo prepara las reuniones; quien no tiene equipo no la ve hasta que lo suman a uno.
- **Un paso más que en el boceto:** «Ponele un título», porque en una reunión en blanco es obligatorio y sin ese paso la persona se trababa al crear.

## Recordar las pantallas ya vistas — 30/12/2026

- **Decidido por el propietario:** volver a Inicio, Reuniones, Calendario, Mi servicio, Equipo, Recursos o Personas dentro de los 30 segundos las muestra al instante, sin volver a pedirlas.
- **El costo:** lo que cambió otra persona en ese rato puede tardar hasta 30 segundos en verse. Lo que guarda uno mismo se ve enseguida.
- **Quedan afuera** En vivo, Bandeja y la ficha de una reunión: ahí el dato tiene que ser el último.
- **No se hizo** dejar de comprobar la sesión en cada pantalla: ahorra unas 45 milésimas y un celular perdido podría seguir entrando hasta que venza la sesión.

## Desactivar o borrar un equipo con Responsable — 30/12/2026

- **Solo Admin.** Decidido por el propietario. Antes podía cualquiera que editara el equipo, y el Responsable se quedaba con un cargo sin efecto.
- **Cuenta como tenerlo** una propuesta o una invitación para ser Responsable que todavía espera respuesta.
- **El propio Responsable tampoco puede.** Sigue pudiendo cambiarle el nombre.

## Qué ve cada rol: siete ajustes — 30/12/2026

Decididos por el propietario sobre la tabla de roles; las pantallas, sobre antes y después. Migración `20270218141700`.

- **Responsable de equipo:** ve en Reuniones los borradores generales, de hoy en adelante, y los abre solo para leer. No ve notas, canciones ni el nombre de un predicador oculto, y a quien solo está en una parte lo ve si también lo vería en la publicada. Los ensayos privados y los programas paralelos quedan afuera.
- **Coordinación** (Responsable e Integrante): lee el setlist mientras se prepara, sin cifrados ni notas. En el ensayo privado de Música, un equipo invitado sigue viendo las canciones recién cuando se comparten.
- **Transmisión:** lee lo mismo que Multimedia: canción, letra y enlaces. Deja de ver el tono, que antes veía si estaba convocada y el setlist se había compartido. Quien además es de Coordinación lee lo de Coordinación, con el tono.
- **Predicador oculto:** solo lo reemplaza quien puede ver quién es.
- **Recursos:** los integrantes sin biblioteca de canciones entran directo a Materiales. Al Pastor no le aparece.
- **Integrante de Coordinación:** abre el material de Multimedia, sin marcarlo como preparado ni agregar enlaces. No incluye los enlaces de Música ni los ensayos privados de un equipo, aunque tenga un puesto ahí.
- **Pastor:** ve el setlist solo en reuniones publicadas y cuando ya se compartió. Con otro rol además, vale lo que ese rol permite.

## Google vuelve a la app — 30/12/2026

- **Pedido por el propietario:** que la pantalla de Google deje de mostrar la dirección técnica de la base.
- **Elegido:** que Google devuelva a la persona a la app y Supabase abra la sesión con la identidad firmada. Es gratis. Se descartó el dominio propio de Supabase, que cuesta 10 dólares por mes además de un plan pago.
- **El camino por Supabase queda como respaldo:** se usa si faltan las claves en Vercel.
- **El costo:** la clave del cliente de Google pasa a estar también en Vercel, solo del lado del servidor.

## Decisiones que frenaban las tandas de pendientes — 30/12/2026

Respondidas por el propietario con un ejemplo de cada caso. Sin construir todavía: el estado de cada una está en [PENDIENTES](PENDIENTES.md), con el mismo número.

- **C33:** Sí: solo cuando falla el guardado, un aviso fijo abajo con «Reintentar». Si todo va bien no aparece nada.
- **C127:** Sí: «+ Indicación» a pedido, igual que la nota; si ya tiene texto, el campo se muestra siempre.
- **C126:** Sí: «Recordarles» va relleno mientras falte responder alguien.
- **C21:** Quien condujo cuenta, aunque no tenga puesto: el número de arriba coincide con la lista.
- **C66:** Entra igual, y se avisa a quien invitó que el correo es distinto al de la ficha.
- **C74:** Sí: el Responsable de Multimedia abre los archivos de todas las actividades de una reunión en la que sirve su equipo. No los de otras reuniones ni los de ensayos privados.
- **C59:** Se cierra: borrar o cambiar el mensaje de un predicador oculto queda para quien puede ver el nombre.
- **C85:** Sí: Coordinación sigue viendo los enlaces después de compartido, también quien además está en Transmisión.
- **C86:** Sí: quien está en Multimedia y Coordinación ve el tono.
- **C87:** Para quien puede leerlo, «4 canciones · en preparación»; el resto sigue leyendo «Setlist sin compartir».
- **C50:** Sí: un lugar en la reunión para enlaces de Sonido, que ven Sonido y Sonido Stream. Sin subir archivos. Primero, boceto.
- **C152:** Sonido pasa a perillas de consola (`SlidersVertical`) y Sonido Stream a auricular con micrófono (`Headset`). Elegidos sobre boceto.
- **C118:** Las mismas pestañas en las tres, «Lista · Calendario · Cobertura», bajo el título; Cobertura solo para quien ya la ve. En la lista, «Buscar» pasa a una lupa al final de esa fila y se va el ícono de calendario: en el boceto a 360 px la primera reunión baja 24 px (con «Buscar» a la vista bajaba 64).

Quedan como están:

- **C8:** Se deja como está: lo propio va primero en «Ahora» solo si es de la próxima reunión.
- **C71:** Está bien que «Puedo» cargue también en los borradores: se puede cambiar antes de publicar.
- **C77:** Alcanza con que lo sepa Admin.
- **C61:** No hay datos que limpiar: el 30/12/2026 se contaron 0 reuniones privadas en la base real.
- **C151:** Sin aviso: la versión nueva se toma al cambiar de pantalla.
- **C129:** Quedan chicos (14/600), sobre boceto: es un menú y los títulos solo ordenan. Excepción escrita en `DESIGN.md`.

La de C8 reemplaza la del 25/11/2026 («lo propio primero»), que nunca se construyó para otras fechas.

Para más adelante: la portada de `unidos.digital` para Media US y los avisos por WhatsApp (C106), que se investigan otro día con más proveedores que Brevo.

## Agenda pública: se elige al publicar — 31/12/2026

Decisión del propietario, sobre boceto: lo que se ve afuera se elige una sola vez, al publicar, y no en cada actividad. Se puede no publicar en la agenda, escribir cómo se lee cada actividad, sumar renglones propios y guardar todo como plantilla de la iglesia, que se cambia en Administración.

- Una actividad que no está en la plantilla queda oculta hasta que alguien la elija.
- Guarda la plantilla quien puede publicar o administrar.
- Reemplaza la frase de la confirmación de publicar (E12 T6) y el campo «Visibilidad» de la actividad. El dato `visibility` sigue siendo el que manda.

## Equipos «A&A» y «Stream», y quién hace Talkback — 02/01/2027

Decisión del propietario, sobre boceto.

- **Nombres:** el equipo «Música» se llama «A&A» y «Transmisión» se llama «Stream» (deja sin efecto el cambio de noviembre de 2026). Las claves internas `music` y `stream` no cambian, ni los permisos, los colores o los íconos. «Música» sigue donde habla de la música en general: la pestaña de la reunión y las etiquetas de las canciones.
- **Talkback no es un puesto.** Lo hace una persona que ya toca o canta ese día y conserva su puesto. Una por reunión.
- **Se elige** al final de A&A, debajo de «Quién lidera hoy», entre quienes tienen un puesto y no dijeron «No puedo». Elige quien ya puede asignar en A&A.
- **Lo ven** quienes arman los equipos de esa reunión y, una vez publicada, quienes sirven ese día. Sonido lo lee arriba de sus puestos.
- **Es opcional:** «Falta elegir» no frena nada. Si esa persona deja el puesto o dice «No puedo», vuelve a «Falta elegir».
