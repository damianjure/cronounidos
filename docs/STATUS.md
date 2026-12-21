# Estado actual — Crono US

## Vigente al 21/12/2026

- **En `main` (y en producción desde `main`):** #558 (integración de «Migrar 4 pantallas»: tokens centralizados con `design:sync`, `LinkTabs` compartido, íconos de la PWA nuevos, retiro de componentes sin uso y de `react-day-picker`, ajustes del Estándar en cronograma, editor y en vivo), #557 (las 14 plantillas de correo «Banda ciruela»; las 4 de cuenta rehechas en `supabase/templates/`; el nombre se escribe «Crono US» en toda la app) y #556 («Simplificar por rol»: Bandeja con «Responder», «Leer» y «Enviado»; elegir varios días al preguntar disponibilidad; Disponibilidad por fecha; «Ya no puedo»; mensaje del Pastor; notas; Canciones paginada con ficha en hoja; paleta Grafito y Ciruela ajustada).
- **Supabase real:** comprobado el 21/12/2026 contra la lista de migraciones de la base real: están aplicadas todas las del repositorio, hasta `20270218122100_mail_preferences` (incluidas `20270218100000`, `20270218120400` y de `20270218121700` a `…122000`).
- **#559 (21/12/2026), elegir qué avisos llegan por correo:** en Mi cuenta › Notificaciones cada persona apaga por tipo los correos de aviso (el aviso en la app queda). Su migración `20270218122100_mail_preferences.sql` está aplicada en el Supabase real (comprobado el 21/12/2026 en la lista de migraciones de la base real). Detalle: [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md#movido-desde-statusmd-el-21122026).
- **#564 (21/12/2026), revisión de textos de toda la app** (aprobada por el propietario: «Aprobá todo»; sin migraciones): se aplicó [REVISION-TEXTOS-21-12.md](REVISION-TEXTOS-21-12.md): estados de asignación con un solo nombre («Pendiente», «Confirmado»), «Admin» y «Coordinación» en vez de «administración» y «quien planifica», sin términos técnicos a la vista, unos 50 textos compactados (lo que explicaba pasó a «Cómo funciona») y los errores de guardado y de carga con una sola fórmula. `tests/vocabulario.test.ts` busca esas palabras en todo `src/`. Verificado con `npm run verify` sobre el último commit. Medido con `scripts/medir-aire.mjs` a 360 px, claro y oscuro, en Historial, Reportes, ficha de persona, cierre de reunión y Mi área › Equipo: sin huecos fuera de regla. Sin probar en celular real.
- **D2 (21/12/2026, propietario: «Aplicala»):** el editor y «Armado» dicen lo mismo, «Faltan N responsables» («Falta 1 responsable»; «Todas con responsable»), con un solo helper, `missingResponsiblesLabel` en `src/lib/editor/completion.ts`. Antes decían «Para completar: N sin responsables» y «N de M con responsable». Verificado con tests; sin medir en pantalla.
- **Cobertura en una sola pantalla (21/12/2026):** publicada en #567. «Puestos» y «Personas» pasaron a «Cobertura» (lista primero, tabla del mes plegada); «Quién está libre» está en Personas de la reunión, con «Sin asignar» plegado. Probada a 360 px, claro y oscuro, con Responsable de Programa, Responsable de Música, Integrante y Pastor (cuentas de prueba locales); sin probar con Admin ni en celular real. Sin migraciones.
- **Remitentes en `unidos.digital` (21/12/2026):** la app manda desde «Crono US <avisos@unidos.digital>» (Vercel Production `FEEDBACK_FROM_EMAIL`, redesplegado `dpl_7CQotxxrcGSuQ39tUFuDvPUQvBZ8`) y Supabase Auth desde «Crono US <cuenta@unidos.digital>». Dominio autenticado en Brevo (DKIM y DMARC); las respuestas llegan al Gmail del propietario por Cloudflare Email Routing. Verificado: «Olvidé mi contraseña» llegó a la bandeja de entrada desde `cuenta@`. Sin verificar: un aviso real desde `avisos@`. Detalle: [EMAIL.md](EMAIL.md).
- **Abierto:** armar el envío de los correos que todavía no salen, por tandas: [PLAN-CORREOS.md](PLAN-CORREOS.md). Las 4 plantillas de cuenta ya están pegadas en el panel de Supabase real (21/12/2026).
- **Sin verificar en varias entradas:** celular real y lector de pantalla; el detalle de cada una está en [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md#movido-desde-statusmd-el-21122026).
- **Correo de asignaciones:** encendido desde el 14/12/2026; para apagarlo, `ASSIGNMENT_EMAIL_ENABLED=false` en Vercel y volver a desplegar.
- **Verificación:** `npm run verify` (incluye `knip`) una vez por tanda y por rama; no hay CI. Flujo en `CONTRIBUTING.md`.
- **Lo que falta construir o terminar, y su orden, está en [PENDIENTES.md](PENDIENTES.md).** Este archivo cuenta lo hecho; cuando algo del otro se termina, se tacha allá y se anota acá con su verificación.

## En curso

- **#573 (21/12/2026), tanda 2 de correos, publicada:** Correo 08 «Cuenta aprobada» (cuando otra persona aprueba la cuenta, una sola vez, nombra solo equipos de la organización de quien aprueba) y 14 «Google conectado/desconectado» (disparador en `auth.identities`; no sale al registrarse con Google ni al borrar la cuenta; un error nunca frena el ingreso). Ambos son de cuenta: no se pueden apagar. `npm run verify` pasó (7979 tests). Fusionado y migración `20270218122300_mail_account_and_google` aplicada al Supabase real el 21/12/2026 (versión corregida en el historial; los tres disparadores quedaron puestos). La cola sigue apagada: los correos quedan en espera hasta prenderla.
- **#568 (21/12/2026), plan de correos y tanda 1, publicado:** [PLAN-CORREOS.md](PLAN-CORREOS.md) con las decisiones del propietario, y la cola `private.mail_outbox` para correos sin reunión, con prioridad (cuenta, avisos, masivos), tope diario (masivos 250, el resto 300) y correos de cuenta que no se pueden apagar. No manda ningún correo nuevo: no hay tipos cargados y los interruptores `MAIL_OUTBOX_ENABLED` (Vercel) y `crono_unidos_mail_outbox_enabled` (Vault) están apagados. Fusionado el 21/12/2026 y migración `20270218122200_mail_outbox` aplicada al Supabase real (versión corregida en el historial; el despertador del cron siguió corriendo bien).

## Rendimiento de la ficha de Canciones (14/12/2026)

Publicado en #457 (14/12/2026): la lista monta solo el detalle de la canción abierta y consulta su cifrado e historial al abrirla, sin mover el scroll al cambiar de pestaña. El 21/12/2026 la ficha pasó al diseño de «Simplificar por rol» (páginas de 10 y ficha en hoja, #556): solo la canción abierta arma sus paneles y cambiar de pestaña no pide nada más. Detalle y mediciones: [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md#movido-desde-statusmd-el-21122026).

## Reglas de mantenimiento

- Cada PR agrega su entrada a «En curso» y, al fusionarse, la mueve al inicio de [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md).
- Mantener este archivo como documento vivo de una página; conservar en el historial el detalle fechado y sus anchors.
- Si un dato no está claro, enlazar la sección histórica en vez de resumirlo o marcarlo como hecho.
- Después de fusionar CSS a mano, correr `npm run build`: los tests unitarios no compilan la hoja y una llave perdida en `globals.css` ya rompió el build (hoy lo cubre `tests/css-valid.test.ts`).

## Historial

El registro fechado y el historial completo anterior están en [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md). Lo anterior al 27/11/2026 (sprints, V2, auditoría de pantallas de noviembre, «En main / producción», «Pendiente» y «Primeros pasos») está en [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md#movido-desde-statusmd-el-08122026).
