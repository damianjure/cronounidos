# Estado actual — Crono US

Qué está publicado, qué está encendido y qué falta comprobar. El detalle de cada cambio, con sus pruebas, está en [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md); lo que falta hacer, en [PENDIENTES.md](PENDIENTES.md).

## Hoy (30/12/2026)

- **App:** <https://unidos.digital/crono>. Está publicado todo lo fusionado en `main`.
- **Base real:** aplicadas todas las migraciones del repositorio, hasta `20270218141300_avisos_de_respuesta_sin_acceso`.
- **Diseño:** Tinta en toda la app; En vivo y Escenario, siempre en oscuro. Los correos y el ícono también. El logo nuevo va en la app y en todos los correos, también en los cuatro de cuenta que manda Supabase. En Gmail, el círculo de los dos remitentes (`avisos@` y `cuenta@`) también lo muestra.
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

- **30/12 · Logo nuevo** (sin migraciones): «Ya viene» reemplaza al reloj en la barra, el menú lateral, el ingreso, el ícono y el arranque, y se mueve mientras carga una pantalla. En el ícono, la C va un poco más chica y apenas a la izquierda, para que se vea centrada. Falta un celular real y buscar marcas parecidas.
- **30/12 · Siete arreglos de la auditoría UX/UI** (sin migraciones ni permisos nuevos): avisos cortos que se leen, Personas y Cobertura con cuentas que coinciden, «En vivo» en el menú una hora antes, «Deshacer» al agregar una canción y Puntualidad en palabras. Probado con tres roles en la copia local; falta un celular real.
- **30/12 · Avisos de respuesta de una reunión privada** (publicado el 30/12/2026; migración `20270218141300`; borra avisos): quien deja de poder abrirla pierde también los avisos de respuesta a sus pedidos. El pedido y su respuesta se conservan. En la base real no había ninguno para borrar. Falta con una cuenta real.
- **30/12 · Pedidos sobre la reunión privada de un equipo** (PR 675 y 679; migraciones `20270218141100` y `20270218141200`; cambian permisos): el pedido y su aviso llegan solo a quien puede abrir esa reunión, y «Nuevo pedido» marca a quien no puede verla. Falta con una cuenta real y un celular.
- **30/12 · Supabase ya no se duerme** (migración `20270218141000`, aplicada; sin cambios en la app): un pedido por minuto baja la espera de la puerta de entrada de unos 740 a 66 ms. El historial de tareas se limpia solo: la base pasó de 68 a 33 MB. Medidas en [PERFORMANCE](PERFORMANCE.md).
- **30/12 · Cuenta no aprobada y «No puedo seguir» en vivo** (PR 671; migraciones `20270218140800` y `20270218140900`; cambian permisos): quien no fue aprobado puede pedir que lo revisen, y quien tiene un puesto puede avisar en vivo que no sigue. Falta con una cuenta real y un celular.
- **30/12 · Siete arreglos del recorrido por rol** (PR 670; seis migraciones, de `20270218140200` a `20270218140655`): lo escrito no se pierde si falla el envío, y quien pide o propone algo recibe la respuesta. Falta con una cuenta real y un celular.
- **30/12 · Un solo estilo para los mensajes** (sin migraciones): los correos pasan a Tinta y sus asuntos dicen qué reunión y qué día; la invitación de equipo saluda y el PDF compartido lleva la reunión y la fecha. PR 674, publicado; las cuatro plantillas de cuenta ya están cargadas en el panel de Supabase.
- **29/12 · Invitar a varios** (publicado el 30/12/2026, PR 669; sin migraciones): la lista de «Cargar personas» acepta el correo y, al terminar, invita al equipo entero: por correo a quien tiene, con un enlace a quien no. El enlace llega a WhatsApp con una tarjetita. Falta un celular y correos reales.
- **30/12 · Ningún puesto obligatorio se esconde en la Bandeja** (sin migraciones): si alguien deja en vivo un puesto opcional, el obligatorio con el mismo nombre sigue en la lista de puestos sin cubrir. Probado en la copia local; falta un celular real.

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
