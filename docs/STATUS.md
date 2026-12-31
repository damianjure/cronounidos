# Estado actual — Crono US

Qué está publicado, qué está encendido y qué falta comprobar. El detalle de cada cambio, con sus pruebas, está en [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md); lo que falta hacer, en [PENDIENTES.md](PENDIENTES.md).

## Hoy (30/12/2026)

- **App:** <https://unidos.digital/crono>. `crono.unidos.digital` es un atajo que lleva ahí. Está publicado todo lo fusionado en `main`.
- **Base real:** aplicadas todas las migraciones del repositorio, hasta `20270218141700`. Plan Pro de Supabase desde el 30/12/2026, con servidor Micro y límite de gasto activado.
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
| Ingreso con Google que vuelve a la app | 30/12/2026 | Borrar `GOOGLE_CLIENT_SECRET` (Vercel) y volver a publicar; sigue por Supabase ([GOOGLE-AUTH](GOOGLE-AUTH.md)) |
| Bloqueo de contraseñas filtradas de Supabase | 30/12/2026 | Supabase › Authentication › Sign In / Providers › Email (requiere el plan Pro) |
| Lectura para ProDeck | 28/12/2026 | Administración › Iglesia › «Conectar ProDeck», con una clave por iglesia |

## Últimos cambios

- **30/12 · «Puestos sin cubrir» también en la Bandeja** (sin migraciones ni permisos): el aviso de equipo publicado decía «lugares» y su correo ya decía «puestos». Falta un celular real.
- **30/12 · Cinco detalles de los correos** (sin migraciones ni permisos): el recordatorio a quien no respondió ya dice de qué reunión es, y todos hablan de «puesto» y de «Admin». Las tres plantillas de cuenta que cambiaron ya están cargadas en Supabase. Falta verlos en Gmail.
- **31/12 · La presentación se ve entera y distingue iPhone y Android** (sin migraciones ni permisos): ninguna pantalla se corta arriba y, en el celular, termina con los pasos para instalar la app. Falta un celular real.
- **31/12 · «Ayuda» corta, presentación en `/conoce` e invitación nueva por WhatsApp** (sin migraciones ni permisos): tres filas para todos los roles; la presentación se abre sin cuenta y se comparte. La plantilla del correo ya está cargada en Supabase. Falta verlo en un celular real y un correo real.
- **30/12 · Bloqueo de contraseñas filtradas en Supabase** (sin cambios en la app): con el plan Pro, Supabase también rechaza las contraseñas que aparecieron en filtraciones, además del control que ya hacía la app.
- **30/12 · El correo «Falta alguien» dice quién está libre** (migración `20270218141900`, aplicada al Supabase real el 31/12; no cambia permisos): hasta tres personas del equipo y un botón que abre la elección de ese puesto. Falta un envío real.
- **30/12 · Queda anotado por qué falla el ingreso con Google** (sin migraciones ni permisos): cada falla deja un renglón en los registros de Vercel, sin datos personales. Cómo leerlo, en [GOOGLE-AUTH](GOOGLE-AUTH.md).
- **30/12 · Bienvenida por rol en Inicio** (sin migraciones ni permisos nuevos): la primera vez, la app ofrece mostrar lo principal en tres pasos sobre el menú de cada persona. Reemplaza «Tu cuenta está lista» y queda en Más › Ayuda. Falta un celular real.
- **30/12 · Contenidos abre más rápido** (sin migraciones ni permisos): en Recursos › Contenidos, la respuesta del servidor baja de unos 760 a 520 ms en la medida local, con la misma pantalla. Números en [PERFORMANCE](PERFORMANCE.md).
- **30/12 · Siete ajustes de roles** (PR 694; migración `20270218141700`, aplicada; cambia permisos): el Responsable lee los borradores generales, Coordinación ve el setlist en preparación, el Pastor el compartido, y Recursos abre en lo que cada uno puede usar. Falta con una cuenta real y un celular.
- **30/12 · Última revisión de textos** (sin migraciones ni permisos): 27 cambios. Invitaciones, enlaces y En vivo, sin palabras técnicas, y una sola frase cuando la sesión vence. Falta celular real y Gmail.
- **30/12 · Recorridos «Cargar equipos» y «Preparar mi equipo»** (sin migraciones ni permisos nuevos): la primera vez, Admin en Equipos y el Responsable en Equipo pueden pedir que se les muestre cómo se hace. Quedan en Más › Ayuda. Probado en la copia local; falta un celular real.
- **30/12 · Recorrido «Crear una reunión»** (publicado el 30/12/2026; sin migraciones ni permisos nuevos; suma la biblioteca driver.js): la primera vez, «Nueva reunión» ofrece mostrar cómo se crea, señalando cada cosa en la pantalla. Queda en «Cómo funciona» y en Más › Ayuda. Probado por rol en la copia local; falta un celular real.
- **30/12 · Todos los textos, más claros** (sin migraciones ni permisos): se corrigieron los que no coincidían con la app, una falla ya no se cuenta como falta de permiso, y soltar el control del vivo o cancelar una invitación preguntan antes. Falta un celular real.
- **30/12 · Google vuelve a la app y atajo `crono.unidos.digital`** (PR 691; sin migraciones): la pantalla de Google dice «Ir a unidos.digital» en vez de la dirección técnica de la base. El propietario entró con su cuenta real. Falta una cuenta nueva.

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
