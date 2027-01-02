# Estado actual — Crono US

Qué está publicado, qué está encendido y qué falta comprobar. El detalle de cada cambio, con sus pruebas, está en [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md); lo que falta hacer, en [PENDIENTES.md](PENDIENTES.md).

## Hoy (31/12/2026)

- **App:** <https://unidos.digital/crono>. `crono.unidos.digital` es un atajo que lleva ahí. Está publicado todo lo fusionado en `main`.
- **Base real:** aplicadas todas las migraciones del repositorio, hasta `20270218142800`. Plan Pro de Supabase desde el 30/12/2026, con servidor Micro y límite de gasto activado.
- **Diseño:** Tinta en toda la app; En vivo y Escenario, siempre en oscuro. Los correos y el ícono también. El logo nuevo va en la app y en todos los correos, también en los cuatro de cuenta que manda Supabase (la versión nueva de esos cuatro falta cargarla a mano). En Gmail, el círculo de los dos remitentes (`avisos@` y `cuenta@`) también lo muestra.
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
| Ingreso con Google que vuelve a la app | 30/12/2026 | Borrar `GOOGLE_CLIENT_SECRET` (Vercel) y volver a publicar; sigue por Supabase ([GOOGLE-AUTH](GOOGLE-AUTH.md)) |
| Bloqueo de contraseñas filtradas de Supabase | 30/12/2026 | Supabase › Authentication › Sign In / Providers › Email (requiere el plan Pro) |
| Lectura para ProDeck | 28/12/2026 | Administración › Iglesia › «Conectar ProDeck», con una clave por iglesia |

## Últimos cambios

- **02/01 · «Quién hace Talkback» y los equipos A&A y Stream** (rama `feat/talkback`, **sin publicar**; migración `20270218142900`, va antes de la app): se elige entre quienes ya tienen un puesto en A&A, y lo ven Sonido y quienes sirven ese día. Falta un celular real.
- **02/01 · Ventanas a la medida de su contenido y «Completar equipo»** (PR 732, publicado el 02/01; sin migraciones ni permisos): las que tienen pestañas o buscador quedan altas. En Disponibilidad, el campo de fecha mide igual que su botón. Falta un celular real.
- **02/01 · Deslizar el mes, más fluido** (sin migraciones ni permisos; falta publicar): en el Calendario del celular el mes vecino acompaña al dedo y no se prende la flecha. Falta un celular real.
- **02/01 · Calendario y Cobertura** (sin migraciones ni permisos; PR 733, publicado): las flechas de Cobertura responden al toque; el día elegido se conserva al volver de una reunión; «Hoy» solo desde otro mes, en las dos pantallas; en el celular el mes también cambia deslizando y los días con reunión van pintados, con un globito que dice cuántos faltan. Falta un celular real.
- **02/01 · Cada toque responde** (PR 731, publicado el 02/01; sin migraciones ni permisos): pestañas, filtros y mes del Calendario se marcan enseguida; «Tomar el control», «No puedo seguir» y «Enviar cambios al vivo» dicen que están trabajando y avisan si falla; «Invitar a varios» conserva el equipo elegido; el enlace del calendario se copia con «Copiar enlace». Falta un celular real.
- **01/01 · Repaso de todas las pantallas y arreglos de aspecto** (PR 730, publicado el 02/01; sin migraciones ni permisos): tarjeta de la próxima reunión, mancha gris en Personas de la reunión, «días» ilegible en Calendario y encabezado de Cierre en computadora. Falta un celular real.
- **01/01 · Correcciones de la revisión de código** (publicado, PR 726): Puestos guarda el motivo con la asignación y lo limita a esa fecha. En vivo conserva los reemplazos ante una falla de lectura. Los pedidos de alta permiten retomar la invitación y se protege la propuesta de Responsable. Setlist puede actualizar una lista compartida al quitar la última canción, el BPM se guarda por separado y la copia offline admite más de cien asignaciones. Migraciones `20270218142600` a `20270218142800`, aplicadas.
- **01/01 · Seguir el vivo y la foto de perfil, con muchos menos pedidos** (sin migraciones ni permisos): quien sigue la reunión lee solo el estado del vivo, y la foto se baja una vez. Falta un celular real.
- **01/01 · Estilos sin uso afuera**: 80 clases que ninguna pantalla usaba, sin cambio a la vista.
- **01/01 · Editor: todo el nombre abre la actividad, y pruebas viejas afuera**: la zona táctil de la duración ya no tapa el borde de arriba del nombre (C179). Salieron las pruebas que solo cuidaban código o estilos sin uso, junto con ese código.
- **01/01 · Pruebas de navegador al día** (solo pruebas): la del predicador oculto vuelve a comprobar la privacidad en todas las salidas, y la suite bajo `/crono` refleja la app de hoy.
- **31/12 · Agenda pública: se elige al publicar** (migración `20270218142300`, antes de la app): sale «Visibilidad» de cada actividad; al publicar se elige qué se ve, cómo se lee y si queda como plantilla; Administración suma «Agenda pública». Falta un celular real.
- **31/12 · Prueba final y sus cuatro arreglos** (sin migraciones ni permisos): la persona invitada pasa directo de la contraseña a sus datos; el Inicio del Responsable muestra primero lo más cercano; «no puede» sin puesto aparece en «Responder»; y la pestaña abierta de Bandeja queda centrada. Los demás hallazgos, en la tanda 13 de PENDIENTES.
- **31/12 · Sumar a alguien sin cuenta a una actividad, siempre a la vista** (sin migraciones ni permisos nuevos): en «Personas» de la actividad, solo por esa vez o guardándolo en el directorio. Falta un celular real.
- **31/12 · Tarjeta de faltantes del editor, sin textos cortados en el celular** (sin migraciones ni permisos; C164): «No impiden publicar» va debajo del título. Falta un celular real.
- **31/12 · Guía del Responsable y reuniones finalizadas en Contenidos** (copia local, pendiente de publicación): la guía de escritorio señala dónde elegir la reunión y continúa al asignar. Contenidos muestra las reuniones finalizadas en «Pasadas», incluso si se cerraron antes de la fecha.
- **31/12 · Tiempos de las animaciones elegidos por el propietario** (sin migraciones ni permisos): hojas, modales, menús y pliegues entran y salen con movimiento; En vivo no cambia. Falta un iPhone y un Android reales.
- **31/12 · Íconos con el peso de su texto y barra de abajo en tinta** (sin migraciones ni permisos): los íconos junto a negrita van más gruesos en toda la app, y la página actual se distingue de un vistazo. Falta un celular real.
- **31/12 · Repaso de todos los mensajes** (sin migraciones ni permisos): en modo oscuro el logo ya no sale invertido y el botón se distingue; siete textos corregidos en correos y WhatsApp. Las cuatro plantillas de cuenta ya están cargadas en Supabase (las cargó el propietario). Falta verlo en Gmail.
- **31/12 · En vivo permite pedir el primer reemplazo a quien gestiona puestos. Bandeja espera una sesión aprobada para consultar el contador. Verificado con cuentas ficticias en Supabase aislado.**
- **31/12 · Siete dependencias al día** (sin migraciones ni permisos): cliente de Supabase, íconos, piezas de botones y menús, y herramientas de prueba. TypeScript 7 queda para más adelante: `typescript-eslint` todavía no lo acepta.
- **31/12 · Repositorio y documentos ordenados** (solo documentos): README nuevo, 18 documentos cerrados pasan al archivo, índice completo y enlaces rotos corregidos. Queda por decidir si el repositorio sigue público.
- **31/12 · Tema oscuro con más diferencia entre capas** (sin migraciones ni permisos): fondo más oscuro, tarjetas más claras y la destacada más clara todavía, en toda la app. Falta un celular real.
- **31/12 · Las pestañas de «Editar actividad» ya no se mezclan con los campos** (sin migraciones ni permisos): al deslizar, «Datos · Personas · Más» queda fija sobre un fondo liso. Falta un celular real.
- **31/12 · El resto de las pantallas en computadora** (migración `20270218142200`, aplicada al Supabase real; no cambia permisos): Personas, Equipo, Mi servicio, Bandeja, la reunión por dentro, Materiales y Contenidos, con la lista y lo elegido a la vez. En el celular solo cambia Inicio del Responsable: «Sin nadie» y «Sin responder». Falta con cuentas reales.
- **31/12 · La presentación se ve entera y distingue iPhone y Android** (sin migraciones ni permisos): ninguna pantalla se corta arriba y, en el celular, termina con los pasos para instalar la app. Falta un celular real.
- **31/12 · Inicio y Recursos en computadora** (sin migraciones ni permisos): la semana, lo que falta y la próxima reunión a la vista en Inicio; en Recursos, la lista, la canción y el Setlist juntos. En el celular no cambia. Falta con cuentas reales.
- **31/12 · «Ayuda» corta, presentación en `/conoce` e invitación nueva por WhatsApp** (sin migraciones ni permisos): tres filas para todos los roles; la presentación se abre sin cuenta y se comparte. La plantilla del correo ya está cargada en Supabase. Falta verlo en un celular real y un correo real.

## Falta comprobar

- El ingreso real con contraseña y el de una cuenta nueva con Google.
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
