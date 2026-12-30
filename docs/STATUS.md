# Estado actual — Crono US

Qué está publicado, qué está encendido y qué falta comprobar. El detalle de cada cambio, con sus pruebas, está en [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md); lo que falta hacer, en [PENDIENTES.md](PENDIENTES.md).

## Hoy (30/12/2026)

- **App:** <https://unidos.digital/crono>. Está publicado todo lo fusionado en `main`; no hay ninguna rama de la app esperando.
- **Base real:** aplicadas todas las migraciones del repositorio, hasta `20270218141300_avisos_de_respuesta_sin_acceso`.
- **Diseño:** Tinta en toda la app; En vivo y Escenario, siempre en oscuro. Los correos y el ícono también. El logo nuevo va en la app y en todos los correos, también en los cuatro de cuenta que manda Supabase.
- **Uso real:** falta la prueba con testers ([GUIA-TESTERS](GUIA-TESTERS.md)).
- **Verificación:** `npm run verify` (incluye `knip`) una vez por tanda y por rama; no hay CI. Flujo en [CONTRIBUTING](../CONTRIBUTING.md).

## Qué está encendido

| Qué | Desde | Cómo se cambia |
| --- | --- | --- |
| Correos de asignaciones | 14/12/2026 | `ASSIGNMENT_EMAIL_ENABLED=false` en Vercel y volver a desplegar |
| Los demás correos | 21/12/2026 | `MAIL_OUTBOX_ENABLED` (Vercel) y `crono_unidos_mail_outbox_enabled` (Vault) |
| Remitentes `avisos@` y `cuenta@unidos.digital` | 21/12/2026 | `FEEDBACK_FROM_EMAIL` (Vercel) y Supabase Auth; detalle en [EMAIL](EMAIL.md) |
| Silencio de correos de 22 a 8 | 21/12/2026 | En la base. No frena los de cuenta y seguridad, los reintentos ni «Mañana te toca» |
| Borrado de registros de correo a los 90 días | 22/12/2026 | Tarea diaria de la base |
| Visita cada cinco minutos, para que la app no se duerma | 27/12/2026 | Tarea de la base |
| Pedido por minuto a Supabase, para que no se duerma | 30/12/2026 | Tarea de la base (`crono-unidos-keep-supabase-awake`) |
| Borrado del historial de tareas de la base a los 7 días | 30/12/2026 | Tarea de la base (`crono-unidos-cron-history`) |
| «Escribinos por WhatsApp» | 27/12/2026 | `SUPPORT_WHATSAPP` (Vercel) |
| Guía «Cómo se usa Crono US» | 27/12/2026 | Borrar `HELP_GUIDE_URL` (Vercel) y volver a publicar |
| Lectura para ProDeck | 28/12/2026 | Administración › Iglesia › «Conectar ProDeck», con una clave por iglesia |

## Últimos cambios

- **30/12 · Volver a una pantalla ya vista es inmediato** (publicado el 30/12/2026; sin migraciones): las siete pantallas principales se recuerdan 30 segundos. En la copia local, de unos 320 ms a entre 14 y 41. Falta un celular real.
- **30/12 · En vivo dice que la jornada está interrumpida** (publicado el 30/12/2026; sin migraciones): también en la pantalla de En vivo y en Escenario, para quien mira y para quien opera. Y «Cerrar reunión» ya no se sale de la tarjeta en el celular. Falta un celular real.
- **30/12 · Equipos con Responsable** (publicado el 30/12/2026; migración `20270218141600`; cambia permisos): solo Admin los desactiva o borra. Falta con una cuenta real.
- **30/12 · Puestos de noche y avisos de reuniones privadas** (publicado el 30/12/2026; migraciones `20270218141400` y `20270218141500`; la segunda borra avisos): un puesto de hoy se ve hasta la medianoche, y quien deja de participar de la reunión privada de un equipo pierde los avisos de sus pedidos. Falta con una cuenta real.
- **30/12 · Logo nuevo** (sin migraciones): «Ya viene» reemplaza al reloj en la barra, el menú lateral, el ingreso, el ícono y el arranque, y se mueve mientras carga una pantalla. En el ícono, la C va un poco más chica y apenas a la izquierda, para que se vea centrada. Falta un celular real y buscar marcas parecidas.
- **30/12 · Siete arreglos de la auditoría UX/UI** (sin migraciones ni permisos nuevos): avisos cortos que se leen, Personas y Cobertura con cuentas que coinciden, «En vivo» en el menú una hora antes, «Deshacer» al agregar una canción y Puntualidad en palabras. Probado con tres roles en la copia local; falta un celular real.
- **30/12 · Avisos de respuesta de una reunión privada** (publicado el 30/12/2026; migración `20270218141300`; borra avisos): quien deja de poder abrirla pierde también los avisos de respuesta a sus pedidos. El pedido y su respuesta se conservan. En la base real no había ninguno para borrar. Falta con una cuenta real.
- **30/12 · Pedidos sobre la reunión privada de un equipo** (publicado el 30/12/2026; migraciones `20270218141100` y `20270218141200`; cambian permisos). Probado por rol en la copia local a 360 px, claro y oscuro; falta con una cuenta real y un celular:
  - El pedido y su aviso llegan solo a quien puede abrir esa reunión. Si no hay nadie, no se envía; la base también lo rechaza (`CU540`).
  - «Nuevo pedido» marca a quien «no puede verla», explica por qué y nombra el equipo dueño de la reunión. «Para» arranca en «Elegí a quién».
  - Al retirar un equipo invitado, sus avisos de pedidos de esa reunión se borran. La respuesta a un pedido se avisa solo a quien todavía puede abrirla.
- **30/12 · Supabase ya no se duerme** (migración `20270218141000`, aplicada; sin cambios en la app): un pedido por minuto baja la espera de la puerta de entrada de unos 740 a 66 ms. El historial de tareas se limpia solo: la base pasó de 68 a 33 MB. Medidas en [PERFORMANCE](PERFORMANCE.md).
- **29/12 · Cuenta no aprobada y «No puedo seguir» en vivo** (publicado el 30/12/2026, PR 671; migraciones `20270218140800` y `20270218140900`; cambian permisos). Probado por rol en la copia local; falta con una cuenta real y un celular. Al publicar no había ninguna cuenta suspendida, así que a nadie le cambió el texto:
  - Quien no fue aprobado lee «No aprobaron tu cuenta» y puede pedir que la revisen. Solo Admin recibe y cierra ese pedido; hasta que la aprueben, sigue sin acceso.
  - En vivo, quien tiene un puesto puede avisar «No puedo seguir». Le llega a quien responde por su equipo y el puesto no se pierde hasta que alguien acepta.
- **29/12 · Siete arreglos del recorrido por rol** (publicado el 30/12/2026, PR 670; seis migraciones, de `20270218140200` a `20270218140655`). Probado por rol en la copia local; falta con una cuenta real y un celular:
  - Si un envío falla por la conexión o el servidor, lo escrito queda y se puede reintentar.
  - El programa paralelo se abre, se sigue en vivo y se cancela desde su reunión.
  - Quien invitó a un ensayo, propuso un reemplazo o propuso una tarea recibe un aviso con la respuesta, si todavía puede abrir esa reunión.
  - Quien ofrece el control de En vivo ve si no lo tomaron.
  - No se puede mandar un pedido ni invitar a un ensayo a un equipo donde nadie lo recibiría; la base también lo rechaza (`CU540`).
  - Quien pide sumarse a un equipo recibe la respuesta y puede volver a pedir; el Responsable contesta desde la Bandeja.
  - Contenidos muestra las canciones sin enlace a quien no puede abrir el setlist.
- **30/12 · Un solo estilo para los mensajes** (sin migraciones): los correos pasan a Tinta y sus asuntos dicen qué reunión y qué día; la invitación de equipo saluda y el PDF compartido lleva la reunión y la fecha. El ícono de la app también pasa a Tinta, con el mismo reloj. PR 674, publicado; las cuatro plantillas de cuenta ya están cargadas en el panel de Supabase.
- **29/12 · Invitar a varios** (publicado el 30/12/2026, PR 669; sin migraciones): la lista de «Cargar personas» acepta el correo y, al terminar, invita al equipo entero: por correo a quien tiene, con un enlace a quien no. El enlace llega a WhatsApp con una tarjetita. Falta un celular y correos reales.
- **30/12 · Ningún puesto obligatorio se esconde en la Bandeja** (sin migraciones): si alguien deja en vivo un puesto opcional, el obligatorio con el mismo nombre sigue en la lista de puestos sin cubrir. Probado en la copia local; falta un celular real.
- **29/12 · Solo Admin nombra Responsables** (migración `20270218140100`): el Coordinador ya no nombra, quita ni invita Responsables, tampoco en los equipos que gestiona; sigue invitando Integrantes y Pastor. «Agregar persona» le ofrece «Invitar a Pastor», sin elegir el acceso. Probado como Coordinador y Admin en la copia local a 360 px, claro y oscuro; falta un celular real.
- **29/12 · Menos carga y un solo camino** (entregas 7 a 9 del [plan antes de los testers](PLAN-ANTES-DE-TESTERS.md); cinco migraciones, de `20270218135700` a `20270218140000`): la ficha de la actividad muestra solo lo de su tipo; las canciones se cargan únicamente en el Setlist, con los grupos y especiales ahí mismo; «Agregar persona» es una sola hoja y, si no es tu equipo, lo confirma el Responsable. Con esto quedan publicadas las nueve entregas. Probado por rol en la copia local a 360 px; falta un celular real.
- **29/12 · Cada cosa le llega a quien corresponde** (entregas 2 a 6 del [plan antes de los testers](PLAN-ANTES-DE-TESTERS.md); diez migraciones, de `20270218132500` a `20270218135200`; PR 666): el pedido de un puesto va solo al Responsable y se cierra al cubrirse; el Responsable lee siempre las notas y los mensajes a su equipo; Disponibilidad no pregunta a quien ya tiene puesto y avisa una sola vez; una baja es un aviso por persona; la ficha muestra cumpleaños, nota interna y estado de la invitación. Probado por rol en la copia local a 360 px; falta un celular real.
- **29/12 · Lo que la app dice es cierto** (entrega 1 del [plan antes de los testers](PLAN-ANTES-DE-TESTERS.md); sin migraciones; PR 665): al cambiar el día, Bandeja y la reunión dicen cuál era antes; la cobertura se actualiza al publicar; el Setlist se lee en el celular; rol, función y puesto ya no se mezclan. Probado con ocho cuentas en la copia local; falta un celular real.
- **29/12 · Tinta** en toda la app, con En vivo y Escenario en franjas oscuras, y mensajes de ingreso que dicen qué pasó (PR 661 y 662).
- **28/12 · Ingreso «Tu lugar»**, con movimiento (PR 659).
- **28/12 · ProDeck** puede leer el orden de la reunión y la actividad en vivo (PR 655).
- **27/12 · Sin cuenta no se ven reuniones**, y el enlace compartido dice de cuál es (PR 653 y 657).
- **27/12 · Ayuda:** guía visual en el menú y chat de WhatsApp (PR 652 y 650).
- **27/12 · En vivo:** nueve arreglos y el mensaje de escenario en medio segundo (PR 647 a 649).
- **26 y 27/12 · Velocidad:** las pantallas de la reunión, entre 2 y 3 veces más rápidas; Inicio abre antes (PR 643, 645 y 646).
- **26/12 · Volver a una actividad en vivo**, «Quitar del puesto» y plantillas solo del Coordinador (PR 641).
- **26/12 · Calendario** con tus días, lo que sigue y lo que ya pasó (PR 634, 636 y 638).

## Falta comprobar

- El ingreso con una cuenta real, con contraseña y con Google.
- Escenario con el celular acostado y en una sala a oscuras.
- Los correos de revisión, del Responsable y de invitación, con un envío real.
- ProDeck en la cabina, con una clave real.
- iPhone y lector de pantalla.
- Que la copia diaria de la base real llegue también fuera de la Mac.

La lista completa está en [PENDIENTES › Por probar en celular o con cuenta real](PENDIENTES.md#por-probar-en-celular-o-con-cuenta-real).

## Reglas de mantenimiento

- Este archivo ocupa una página. Cada PR escribe su entrada completa arriba de todo en [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md), un renglón en «Últimos cambios» y lo que cambie en las otras secciones. Todo va en el mismo PR y se redacta como va a quedar al fusionarlo: así no hace falta moverlo después.
- «Últimos cambios» tiene diez renglones: al sumar uno, sale el más viejo, que ya está en el historial.
- Lo que quede sin comprobar se anota en [PENDIENTES.md](PENDIENTES.md), no solo en la entrada.
- Si un dato no está claro, enlazar la sección histórica en vez de resumirlo o marcarlo como hecho.
- Después de fusionar CSS a mano, correr `npm run build`: los tests unitarios no compilan la hoja y una llave perdida en `globals.css` ya rompió el build (hoy lo cubre `tests/css-valid.test.ts`).

## Historial

El registro fechado está en [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md). Lo publicado del 21 al 29/12/2026 está en [su primera sección](STATUS-HISTORIAL.md#movido-desde-statusmd-el-29122026). Lo anterior al 27/11/2026 (sprints, V2, auditoría de pantallas de noviembre, «En main / producción», «Pendiente» y «Primeros pasos») está [más abajo](STATUS-HISTORIAL.md#movido-desde-statusmd-el-08122026).
