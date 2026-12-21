# Correo de feedback — diseño y evidencia histórica

> **Estado histórico 17/10/2026:** recepción del aviso técnico verificada por metadata de Gmail (bandeja de entrada, categoría Promociones), con coincidencia exacta entre Message-ID recibido y provider_message_id del outbox accepted. SPF, DKIM y DMARC pasaron. No se envió otro correo ni se marcó como leído. Esto verifica ese envío de Preview; no configura SMTP de Auth ni variables de Production, y tampoco demuestra que el remitente tenga una bandeja/alias para recibir respuestas.

## Production — 19/10/2026

Remitentes desde el 21/12/2026: **Crono US <avisos@unidos.digital>** para los avisos que manda la app por la API de Brevo (`FEEDBACK_FROM_EMAIL` en Vercel Production) y **Crono US <cuenta@unidos.digital>** para los correos de Supabase Auth (SMTP). Dominio `unidos.digital` autenticado en Brevo (DKIM `brevo1`/`brevo2`, DMARC); las respuestas a las dos direcciones llegan por Cloudflare Email Routing al Gmail del propietario. El remitente anterior `crono@damianjure.com` sigue verificado en Brevo pero ya no se usa; no se usa hola en Production. Feedback activo en Vercel Production; `APP_URL=https://unidos.digital/crono`, Vault worker canónico con `/crono` y secreto exclusivo, distinto del bypass. Migración 35 corrige el allowlist del scheduler para aceptar ese prefijo sin ampliar otros destinos.

Una prueba controlada: solicitud/aviso generados por scheduler real a cierre +10 min (más resolución del cron); correo retenido mientras flag apagado durante interrupción, aceptado al activar Production a **13:08:03 ART**. **Un intento**, recepción Gmail INBOX/CATEGORY_UPDATES con Message-ID exacto, sin marcar leído, enlace canónico `/crono/feedback`; segunda llamada worker procesó 0, sin duplicado. No afirmar recepción a +10 durante la pausa. [Evidencia y límites](archivo/PRODUCTION-RELEASE.md).

Fuente del worker/server key: Infisical → Desarrollo IA → Production → `/crono-unidos/production`; `BREVO_API_KEY` permanece custodiada como Sensitive en Vercel Production, trasladada sin recuperar su valor (no afirmar centralización de esa API key en Infisical). Preview conserva el canal apagado. Bandeja/alias de respuestas no confirmada; el correo indica responder desde la app. No crear un valor aleatorio para sustituir una credencial emitida por Brevo.

## Checkpoint histórico al 16/10/2026

Código preparado y migraciones 30–33 aplicadas en local y en el proyecto independiente `ivmhgizuofxdvvvzdxnl` (33 en total). **Prueba real ejecutada: in-app correcto, Brevo rechazó la IP; canal nuevamente desactivado**: `BREVO_API_KEY` ya está en Vercel Preview y el secreto de worker se generó en Infisical con copias iniciales en Vercel/Vault. El remitente exclusivo `crono@damianjure.com` ya está verificado en Brevo y configurado en Vercel Preview, con `FEEDBACK_EMAIL_ENABLED=false` tras un único intento rechazado. Callback y acceso protegido verificados después de corregir el bypass de Vault: la segunda prueba llegó al worker y obtuvo el 503 esperado con canal desactivado. El scheduler creó una solicitud y un aviso luego de +10 min; el envío fue rechazado y no hubo aceptación ni recepción confirmadas. Ver la actualización de Infisical al final antes de crear o rotar claves. La notificación in-app funciona sin este canal. Supabase Auth usa su configuración SMTP separada.

## Diseño

1. Cada aviso personal crea una fila única en `private.feedback_email_outbox`. Los avisos ya existentes y aún sin respuesta se incluyen una vez. No hay comentario, categoría ni título de reunión en la cola ni en el correo.
2. `claim_feedback_emails` y `finish_feedback_email` solo admiten el rol de máquina `service_role`; administradores de la app, integrantes y anon no pueden invocarlos. El worker usa la clave segura existente de servidor, nunca una sesión del navegador.
3. El destinatario proviene de `auth.users.email` confirmado, con perfil y membresía aprobados; no de metadata editable ni parámetros del cliente. Un usuario suspendido o sin email confirmado no se reclama. Una solicitud ya respondida deja de generar envíos.
4. El primer reclamo congela destinatario, remitente y origen. Lease de dos minutos, hasta cinco trabajos por lote y cinco intentos por trabajo; otra ejecución no reclama un lease vigente. Un ack antiguo no modifica un lease más nuevo. Los intentos se conservan en `private.feedback_email_attempts`.
5. POST al endpoint fijo de Brevo con timeout de ocho segundos, redirects prohibidos y `headers.idempotencyKey` igual al UUID de la solicitud. Texto genérico con `/feedback`, que exige login. No se mandan feedback, personas ni claves en ese texto.
6. Timeout/respuesta incierta, 429 y 5xx conservan el mismo payload y clave, con backoff. Tras diez minutos desde el primer intento o agotamiento de intentos, estado `review`, sin reenvío automático. Un 201 válido registra aceptación por Brevo; un `duplicate_parameter` registra procesamiento previo sin asumir recepción en la bandeja. `accepted` **no significa delivered**. Errores permanentes quedan `failed`; no se ocultan como éxito.
7. Cambiar remitente/origen o pasar de Preview a Production NO autoriza enviar el payload anterior: se conserva sin modificar y se retiene en `review / configuration_changed`. Production rechaza además el remitente temporal `hola@damianjure.com`. Revisar explícitamente estos casos antes de un cambio de entorno; nunca resetear masivamente trabajos aceptados.
8. `crono-unidos-feedback-email` ejecuta cada minuto una función privada. Solo si hay destinatarios elegibles y configuración válida en Vault llama al worker Next.js. La creación de solicitudes espera al cierre +10 min y al siguiente sondeo; el correo puede requerir otro ciclo y tiempo adicional por cola/límites del proveedor. No se promete entrega exactamente al segundo diez minutos. No requiere Vercel Cron de frecuencia por minuto ni un navegador abierto. Sin configuración retorna NULL y no hace HTTP.

El TTL documentado por Brevo es limitado; la ventana automática conservadora de diez minutos evita tratar una clave como protección eterna después de una caída prolongada. Referencias: [idempotencia de Brevo](https://developers.brevo.com/docs/heterogenous-versions-batch-emails), [API de envío](https://developers.brevo.com/reference/send-transac-email), [pg_net](https://supabase.com/docs/guides/database/extensions/pg_net), [Cron + Vault](https://supabase.com/docs/guides/functions/schedule-functions).

## Activación segura — guía del checkpoint histórico del 16/10

### 1. Preparar Brevo

Crear una **clave API** dedicada a Crono Unidos (no la contraseña SMTP), con el menor alcance disponible. No enviarla por chat ni Git. Crear/verificar el remitente exclusivo; candidato aún pendiente de validar: `crono@damianjure.com`, con dominio/DKIM y bandeja o alias de verificación si Brevo lo requiere. El remitente temporal continúa autorizado solamente para Preview.

### 2. Configurar Vercel Preview

Limitar primero estas variables al proyecto `crono-unidos`, entorno Preview y rama `codex/sprint-2-editor`:

| Variable | Valor/función |
| --- | --- |
| `BREVO_API_KEY` | Secret, ingresado directamente en Vercel. |
| `FEEDBACK_WORKER_SECRET` | Otro Secret independiente, aleatorio, 32–256 caracteres ASCII; recomendado 64 hex. Nunca reutilizar la API key ni una clave de Supabase. |
| `FEEDBACK_FROM_EMAIL` | Remitente verificado de Brevo, explícitamente seleccionado. |
| `FEEDBACK_EMAIL_ENABLED` | Mantener `false` hasta revisar cola, remitente, límites del proveedor y plan de prueba controlado. |
| `APP_URL` | URL canónica de ese entorno; raíz con `NEXT_PUBLIC_BASE_PATH` vacío o sufijo `/crono` cuando se compila con ese prefijo. Sin query/fragmento/credenciales; HTTPS salvo desarrollo local. El nombre técnico `origin` del outbox conserva esta URL completa. |
| `SUPABASE_SECRET_KEY` | Clave segura de servidor ya usada en Preview; ahora también requerida por el worker. No cambiarla por una clave pública. |

Redeploy para aplicar cambios. La ruta es `POST /api/internal/feedback-email`. Solo acepta `Authorization: Bearer <FEEDBACK_WORKER_SECRET>`, no cookies de administrador ni tokens en URL. Sin autenticación da 401; sin proveedor habilitado/configurado da 503. No devuelve emails ni secretos. Un resultado 200 contiene contadores, no prueba de recepción de correo. `deferred` puede incluir revisión manual, no promete reintento infinito.

### 3. Configurar Supabase Vault

Solo en `ivmhgizuofxdvvvzdxnl`, ingresando los valores directamente en Vault, sin publicarlos ni mostrarlos en logs:

| Nombre | Valor |
| --- | --- |
| `crono_unidos_feedback_worker_url` | URL estable de la aplicación + `/api/internal/feedback-email`, HTTPS, sin query. |
| `crono_unidos_feedback_worker_secret` | El mismo secreto independiente del worker configurado en Vercel. |
| `crono_unidos_feedback_vercel_bypass` | Solo si la Preview tiene Deployment Protection: token dedicado de automatización de Vercel, enviado por header, nunca en URL. Omitir cuando no haga falta. |

Mantener `net`, `vault` y `private` fuera de los esquemas expuestos por las APIs. Vault cifra almacenamiento, pero pg_net necesita materializar headers temporalmente; **roles con conexión SQL y grants sobre su cola pueden leer esos headers**. No distribuir credenciales SQL ni exponer `net` para diagnosticar. La comprobación remota después de habilitar pg_net devolvió 406/PGRST106 para `Accept-Profile: net`; anon/authenticated no leen Vault. GraphQL remoto no está habilitado; en local la introspección no expuso tipos de red. Si se habilita GraphQL o cambia la exposición de esquemas, repetir estas pruebas. [Permisos de pg_net](https://supabase.com/docs/guides/database/extensions/pg_net#permissions).

### 4. Prueba real antes de Production

Revisar cuántos trabajos pendientes se habilitarían, confirmar remitente/cuota y un destinatario controlado. Habilitar explícitamente el canal, esperar el job real y comprobar aceptación, recepción y ausencia de duplicados. No adelantar el reloj de reuniones remotas ni sembrar personas ficticias en Production. Todavía falta esta prueba, además del recorrido remoto integral de Auth/RLS y los dispositivos físicos/PWA.

## Diagnóstico sin revelar secretos

Desde SQL Editor del proyecto correcto, solo como propietario confiable:

```sql
select status, count(*) from private.feedback_email_outbox group by status;
select request_id, attempts, last_error, accepted_at
from private.feedback_email_outbox where status in ('review','failed');
select jobname, active, schedule from cron.job
where jobname in ('crono-unidos-feedback-dispatch','crono-unidos-feedback-email');
select d.network_request_id, r.status_code, r.timed_out
from private.feedback_email_dispatches d
left join net._http_response r on r.id=d.network_request_id
order by d.created_at desc limit 10;
```

No seleccionar `vault.decrypted_secrets`, headers ni cuerpos de colas HTTP para pegarlos en el chat. El historial de dispatch conserva solo IDs/fechas por siete días; los intentos de correo conservan su auditoría. La respuesta de pg_net es temporal: consultar metadata a tiempo. Un cron `succeeded` con `1 row` no prueba que el canal esté configurado: sin secretos el resultado puede ser NULL.

Estados `review`/`failed` requieren diagnóstico y decisión explícita del operador, no un reset indiscriminado. No hay todavía panel de reenvío manual ni webhook de entrega/bounce; no confundir aceptación de Brevo con entrega física.

## Actualización: Infisical como gestor del secreto de worker — 16/10/2026

Por pedido explícito del propietario se generó `FEEDBACK_WORKER_SECRET` con `crypto.randomBytes(32)` (64 caracteres hex, sin reutilizar claves existentes). Fuente: **Infisical → Desarrollo IA → Development (`dev`) → `/crono-unidos/preview`**, versión inicial 1. No se modificó ni eliminó `CODEX_TEST`.

La misma credencial se aprovisionó inicialmente en **Vercel `crono-unidos`, Preview, rama `codex/sprint-2-editor`, Sensitive/Secret**, por stdin sin pasar el valor en argumentos de CLI, y en el **Vault de `ivmhgizuofxdvvvzdxnl`** como `crono_unidos_feedback_worker_secret`. Se verificaron existencia, scope y metadata sin recuperar claves guardadas. El archivo temporal de transferencia tuvo permisos 0600/directorio 0700 y fue eliminado tras confirmar las escrituras. Ningún valor se guardó en Git/documentación ni se mostró en la respuesta.

**Esto es aprovisionamiento inicial, no una integración de sincronización automática de Infisical.** El MCP actual devuelve valores enmascarados al leerlos; no afirmar que puede recuperar/repropagar una clave almacenada. Una futura rotación deberá coordinar Infisical, Vercel/redeploy y Vault, pausando el job si ya está activo, o configurar una integración nativa autorizada. No cambiar solo una copia.

`BREVO_API_KEY` fue creada previamente por el propietario y está presente en Vercel Preview con el nombre exacto. Se dejó intacta; no se leyó ni se copió a Infisical. Centralizar también esa API key requiere ingreso directo del propietario en Infisical o una integración autorizada; nunca inventar un valor aleatorio como reemplazo de una credencial emitida por Brevo.

La URL `crono_unidos_feedback_worker_url` sigue ausente; `private.kick_feedback_email_worker()` retorna NULL sin HTTP. No se activó `FEEDBACK_EMAIL_ENABLED`, no se eligió un remitente no verificado y no se enviaron correos. Restan remitente, callback/protección de Preview, activación controlada y prueba de recepción real. Las variables nuevas entran en vigor en el siguiente despliegue de Preview; no se modificó Production.


## Remitente exclusivo verificado y canal explícitamente desactivado — 16/10/2026

Se creó en Brevo **Crono Unidos <crono@damianjure.com>**, usando el dominio ya autenticado. La lista de remitentes confirmó **Verificado**, firma DKIM `damianjure.com` y DMARC configurado. El remitente anterior se dejó intacto. Esto verifica identidad de envío en Brevo, **no demuestra que exista una bandeja o alias que reciba respuestas en `crono@damianjure.com`**; confirmar ese destino antes del lanzamiento. No se modificaron DNS ni SMTP de Supabase Auth: este último todavía usa la identidad temporal de Preview.

En Vercel se agregaron `FEEDBACK_FROM_EMAIL=crono@damianjure.com` y `FEEDBACK_EMAIL_ENABLED=false`, solo Preview / rama `codex/sprint-2-editor`; existencia/scope comprobados por CLI, sin leer credenciales. Requieren un despliegue posterior para entrar en vigor. Production permanece intacta.

La consulta remota mostró outbox vacío, ambos jobs registrados/activos y ausencia de callback/bypass en Vault. La Preview mantiene Vercel Authentication. Se abrió el formulario **Add Bypass** y se pidió al propietario crear una credencial dedicada con nota `crono-unidos-feedback-preview`, guardándola directamente en Vault como `crono_unidos_feedback_vercel_bypass`, sin compartirla por chat ni revelar/modificar el bypass existente. No se creó esa credencial ni se amplió acceso automáticamente. El callback seguirá sin configurarse hasta verificar la protección; no activar el canal por el solo hecho de tener remitente.

Verificación remota de interfaz con sesión administrativa existente: `/feedback` mostró el estado vacío de solicitudes y `/feedback/admin` abrió el panel sin reuniones cerradas. Fue lectura, sin fixtures ni respuestas inventadas; no sustituye el recorrido con solicitudes reales ni la QA de roles distintos.

## Conexión Vault y diagnóstico del bypass — 16/10/2026

El propietario guardó `crono_unidos_feedback_vercel_bypass` en Vault. Se verificó existencia sin leer su valor. Se creó `crono_unidos_feedback_worker_url` apuntando a la URL estable de rama Preview + `/api/internal/feedback-email`; no se modificaron secretos existentes.

Con outbox remoto vacío y canal todavía desactivado se hizo **una prueba HTTP explícita** desde pg_net usando ambos headers de Vault, sin imprimirlos; quedó registrada en dispatches con request ID **1**. Respuesta **401**, JSON de Deployment Protection (no el `unauthorized` de la app), sin timeout/error de transporte. No se declara conexión exitosa por el simple hecho de haber creado la URL. No hubo envío ni reclamo de correo.

Comprobaciones internas booleanas: valor sin CR/LF ni espacios de borde y longitud válida; **bypass igual al secreto de worker**. Se pidió al propietario corregir solo `crono_unidos_feedback_vercel_bypass` con la credencial dedicada de Vercel, distinta de `crono_unidos_feedback_worker_secret`. No se mostraron hashes/valores, no se rotó el worker y no se revocó el bypass anterior de Vercel. Repetir la prueba tras la corrección: el resultado esperado con canal desactivado es **503 / email_not_configured** de la app, no un 401 de Vercel.

La URL ya existe; los jobs automáticos no hacen HTTP mientras la cola siga vacía. No habilitar el canal hasta resolver el acceso, revisar destinatario y realizar prueba controlada. Si se agregan reuniones entretanto, no confundir el error de protección con un fallo de Brevo.


## Bypass corregido y acceso al worker verificado — 16/10/2026

El propietario corrigió el bypass de Vault. La comparación interna confirmó que **ya es distinto del secreto de worker**, sin recuperar ni mostrar valores. Se repitió una única prueba explícita de pg_net con outbox vacío (request ID **2**, metadata en dispatches). Resultado: **HTTP 503**, sin timeout, cuerpo exacto `{"error":"email_not_configured"}`. Esto prueba que se superó Deployment Protection y la autenticación independiente del worker, y que el guard de canal desactivado está funcionando. No es un fallo de Brevo ni evidencia de envío; no se llamó al proveedor.

Callback, secreto de worker y bypass están configurados en Vault del proyecto independiente. El remitente exclusivo está configurado/verificado; `FEEDBACK_EMAIL_ENABLED=false` sigue vigente en Preview. No se cambiaron Production, SMTP de Auth ni las credenciales del worker. Se consultó al propietario para una prueba controlada con reunión técnica claramente identificada, un solo destinatario y espera real de +10 min; todavía no se creó esa reunión ni se activó el canal.

### Prueba real autorizada: borrador preparado

El propietario autorizó la reunión técnica identificada, un único aviso a su cuenta y espera de diez minutos reales, conservando historial. Se creó por UI **un solo borrador** «Prueba técnica de correo», con una actividad de un minuto «Prueba técnica de correo — sin convocatoria», sin personas, equipos, notas ni recursos. Se comprobó existencia en DB para no repetir el alta ante una navegación demorada. El cambio de duración se guardó automáticamente como borrador.

La confirmación `window.confirm` de publicación bloqueó las llamadas CDP del navegador; una pestaña nueva recuperó el mismo borrador, sin crear otro. La comprobación posterior sigue mostrando `draft / published=false`: **no está publicada, iniciada ni cerrada**. Se pidió al propietario pulsar Publicar cambios y aceptar desde la UI. No se eludió el guard mediante SQL privilegiado. Canal de correo todavía desactivado, sin entrega ni solicitudes nuevas de esta reunión. Tras publicación: iniciar/cerrar por operador, verificar exactamente un participante/destinatario autorizado, habilitar Preview y esperar el scheduler real sin modificar timestamps.


## Prueba controlada en curso con reloj real — 16/10/2026

El propietario publicó el borrador preparado. Después se inició y cerró desde la consola autenticada de Preview, sin SQL de transición ni timestamps manipulados. Cierre efectivo **2026-10-17 02:44:57.968343 UTC** (16/10 23:44:57 Buenos Aires), vencimiento **02:54:57.968343 UTC**. Captura: **un participante**, cuenta exactamente igual al destinatario autorizado (comprobación booleana, sin volcar Auth). Antes del vencimiento: cero solicitudes y cero avisos; outbox global vacío. No se agregaron personas/equipos ni seeds remotos.

Se actualizó `FEEDBACK_EMAIL_ENABLED=true` solo en Preview / rama `codex/sprint-2-editor` y se redeplegó explícitamente a Preview (`dpl_AM5bzz6SHPxxWDep6NJxsQS6pfpW`, `crono-unidos-fem99y70b-damianjure-5692s-projects.vercel.app`), conservando alias estable. La CLI `env update` no acepta `--no-sensitive` en esta versión; el primer intento no cambió nada y se repitió por stdin con los argumentos admitidos. No se tocaron valores de credenciales ni Production.

Prueba de configuración con cola vacía: pg_net request **3**, HTTP **200**, contadores `processed=0 / accepted=0 / failed=0 / deferred=0`. Esto valida acceso y configuración del worker, **no API key aceptada por Brevo ni correo entregado**. La entrega real se deja al cron al cumplirse +10 min; no invocar el dispatcher manualmente. Desactivar nuevamente el canal tras el único aviso de prueba para no ampliar el alcance autorizado a envíos futuros.


## Resultado de la primera prueba real y bloqueo de IP — 16/10/2026

- El scheduler creó la solicitud a **02:55:00.104152 UTC**, después del vencimiento **02:54:57.968343 UTC**, sin adelantar reloj ni ejecutar el dispatcher manualmente. En la comprobación previa **02:53:24 UTC** seguían en cero solicitud/aviso/outbox. Una solicitud, un aviso y un destinatario; Chrome mostró el formulario real de la reunión técnica en `/feedback`, sin responderlo aún.
- El cron de correo ejecutó un intento: outbox **failed**, `attempts=1`, `last_error=provider_rejected`, sin `accepted_at`. **No es correo enviado ni entregado**. Se preservó la fila y auditoría; no se reencoló ni se resetearon tiempos/intentos. Tras nuevos ciclos, solicitud y aviso siguen únicos.
- Diagnóstico de solo lectura en Brevo: bloqueo de IP para API activo (SMTP desactivado); la lista de IP no autorizadas mostró **un bloqueo nuevo de salida Amazon a las 23:56**, coincidente con el intento. Los logs de correo no muestran un envío aceptado nuevo. No se expusieron ni leyeron valores de claves.
- Se actualizó `FEEDBACK_EMAIL_ENABLED=false` en la rama Preview y se redeplegó a Preview `crono-unidos-7vlzo11qc-damianjure-5692s-projects.vercel.app` (`dpl_KE2HYugVtwehXX3J41zLnaxLQpvF`), sin tocar Production. Prueba pg_net **5** devolvió **503 / email_not_configured**, confirmando desactivación efectiva, no solo edición de la variable.
- Se pidió autorización explícita para agregar **solo la IP bloqueada observada**, sin rangos ni desactivar el bloqueo general. No se autorizó ninguna IP automáticamente: esa lista afecta API/SMTP de toda la cuenta Brevo, no solo a Crono Unidos. Autorizar una IP dinámica puede servir para la prueba, **no resuelve estabilidad de egress para Production**.

Referencias: [bloqueo y lista compartida de Brevo](https://help.brevo.com/hc/en-us/articles/5740111683858-Authorize-and-block-IP-addresses-for-API-and-SMTP-security), [egress dinámico y allowlist en Vercel](https://vercel.com/kb/guide/how-to-allowlist-deployment-ip-address). No se cambió facturación, plan de Vercel ni seguridad global de Brevo. Antes de reintentar, resolver permiso/IP y revisar la ventana de idempotencia; no resetear masivamente trabajos fallidos ni volver a enviar aceptados.

## Decisión: desactivar el bloqueo de IP de Brevo para API — 17/10/2026

Decisión del propietario: **desactivar el bloqueo de IP para API en Brevo** (Seguridad → IPs autorizadas) en lugar de autorizar IPs puntuales o contratar IPs estáticas en Vercel.

- Motivo: Vercel Functions no tienen IP de salida fija; autorizar la IP observada solo sirve hasta el próximo cambio de egress y no resuelve Production.
- Alcance: el ajuste es de **toda la cuenta Brevo** (afecta a otros proyectos que usen la misma cuenta), no solo a Crono Unidos.
- Riesgo aceptado: una API key filtrada podría usarse desde cualquier IP.
- Mitigaciones obligatorias: `BREVO_API_KEY` solo como Secret/Sensitive en Vercel (nunca `NEXT_PUBLIC_*`, logs ni Git); key exclusiva para Crono Unidos con permisos mínimos; rotarla ante cualquier sospecha; revisar periódicamente los logs de envío de Brevo; mantener `FEEDBACK_EMAIL_ENABLED=false` hasta la prueba acordada.
- Pendiente de ejecución (propietario): desactivar el bloqueo en Brevo. Después, reintentar una prueba real controlada en Preview. La fila `failed` del primer intento no se reencola automáticamente.

## Remitente personal bloqueado en el código — 17/10/2026

`mailConfig` (`src/lib/feedback/email.ts`) rechaza `hola@damianjure.com` como remitente cuando `VERCEL_ENV=production`. Decisión del propietario: mantenerlo escrito en el código (no moverlo a variable de entorno). Si cambia el remitente personal temporal de Preview, actualizar esa constante y su test.

## Prueba real exitosa tras desactivar el bloqueo de IP — 17/10/2026

- El propietario desactivó el bloqueo de IP para API en Brevo.
- La única fila del outbox (`failed`, 2 intentos, `provider_rejected`) se reencoló manualmente: `status='retry'`, `first_attempt_at=null` (nueva ventana de 10 min), `next_attempt_at=now()`. Se conservaron los intentos previos, la auditoría y el remitente congelado `crono@damianjure.com`. No hubo riesgo de duplicado porque Brevo nunca había aceptado esa idempotency key.
- `FEEDBACK_EMAIL_ENABLED=true` se configuró solo en Preview (rama `codex/sprint-2-editor`), con redeploy `dpl_37jfCp79RBCtidHrw1CoY8kRYFz5` del commit `08a1c8f`. Production no se tocó.
- Resultado: outbox **accepted** en el intento 3, `accepted_at=2026-10-17 04:05:03 UTC`, con `provider_message_id` guardado. Esto confirma la **aceptación por Brevo**; la recepción en la bandeja la confirma el propietario.

## Recepción comprobada sin reenvío — 17/10/2026

Consulta acotada en Gmail por remitente/asunto/fecha, lectura de headers sin cuerpo ni adjuntos. El correo de la prueba técnica está en **INBOX / CATEGORY_PROMOTIONS**, recibido el **17/10/2026 04:05:03 UTC**. Comprobación de solo lectura en el Supabase independiente: outbox accepted, tres intentos y **Message-ID recibido igual al provider_message_id**, sin publicar IDs de correo, enlaces de seguimiento ni headers completos. Autenticación SPF/DKIM/DMARC pass. Se cierra el pendiente de recepción técnica de ese aviso; no implica que el propietario ya lo haya abierto ni que todos los destinatarios futuros reciban en Principal. No se cambió la bandera de envío, remitente, SMTP, seguridad de Brevo ni Production.

## Remitentes en unidos.digital (21/12/2026)

- Brevo › Dominios: `unidos.digital` autenticado. Registros en Cloudflare, todos sin proxy: TXT `@` con el código de Brevo, CNAME `brevo1._domainkey` y `brevo2._domainkey`. El DMARC que ya existía sirvió sin cambios.
- Brevo › Remitentes: «Crono US <avisos@unidos.digital>» y «Crono US <cuenta@unidos.digital>», verificados.
- Cloudflare › Email Routing en `unidos.digital`: activado (MX y SPF de Cloudflare agregados por el panel), reglas `avisos@` y `cuenta@` reenvían al Gmail del propietario. La regla «catch-all» sigue apagada.
- Supabase › Authentication › SMTP: remitente `cuenta@unidos.digital`, nombre Crono US; host, usuario y clave sin cambios.
- Vercel Production: `FEEDBACK_FROM_EMAIL=avisos@unidos.digital` y nuevo despliegue. La cola de avisos estaba vacía al cambiar, así que ningún trabajo quedó retenido por `configuration_changed`.
- Responder desde Gmail como esas direcciones requiere configurar «Enviar como» con el SMTP de Brevo; lo hace el propietario con su propia clave SMTP.


## Cola de correos sin reunión (`private.mail_outbox`) — tanda 1 de PLAN-CORREOS

Segunda cola para los correos que no cuelgan de una reunión (cuenta, seguridad, resúmenes). Misma forma que la de asignaciones: `claim_mail_emails` / `finish_mail_email` (solo `service_role`), remitente y origen congelados en el primer reclamo, lease de dos minutos, cinco intentos, ventana de diez minutos, una fila por persona, tipo y hecho (`enqueue_mail` es idempotente). El texto se arma al mandar, en `src/lib/mail/outbox.ts`, desde el `payload` congelado. Migración `20270218122200_mail_outbox.sql`, no aplicada todavía al Supabase real.

- **Tipos.** `private.mail_kinds` (tipo → clase) y `src/lib/mail/kinds.ts` (cómo se redacta). Clases: `account` (cuenta y seguridad: no se apaga y no lleva «Elegir qué avisos recibir»), `notice` y `bulk`. Esta tanda no trae ningún tipo; agregar uno es una fila en la migración que lo encola más su entrada en `kinds.ts`. Si se puede apagar, además va a `src/lib/mail-preferences.ts`; `set_my_mail_muted` ya acepta todo tipo registrado que no sea `account`.
- **Prioridad.** Por invocación (5 envíos): cuenta primero, después feedback y asignaciones, después los avisos de esta cola y, al final, los masivos.
- **Tope diario.** `private.mail_sent_today()` cuenta lo aceptado desde medianoche de Buenos Aires en las tres colas; `private.mail_daily_limit` es el único lugar con los números: masivos frenan en 250, el resto en 300 (Brevo gratis, sumando Supabase Auth, que la base no puede contar). Solo `claim_mail_emails` lo aplica: un trabajo que no entra queda tal cual y sale al día siguiente. Los reclamos de feedback y asignaciones no lo consultan; si el proveedor rechaza por tope, siguen su reintento normal.
- **Encendido.** Variable `MAIL_OUTBOX_ENABLED=true` (mismos remitente, clave y origen que los otros canales) y, para que el cron despierte al worker, el secreto de Vault `crono_unidos_mail_outbox_enabled` = `true`. Apagado por defecto.
- **Tipos de la tanda 2 (clase `account`, no se apagan, sin «Elegir qué avisos recibir»).** `account_approved` (mail 08): sale una vez cuando otra persona aprueba la cuenta; dice quién aprobó, el equipo y el rol. `google_identity` (mail 14): sale al conectar o desconectar Google de una cuenta que ya existía (lo detecta un disparador en `auth.identities`); lleva la hora de Buenos Aires, «Hoy, 16:47» o con día y mes. Migración `20270218122300_mail_account_and_google.sql`; textos en `src/lib/mail/kinds.ts`.
- **Tipos de la tanda 3 (clase `notice`, se pueden apagar desde Mi cuenta › Notificaciones).** Los dos usan `private.mail_outbox` y no tocan la cola de reuniones ni los avisos existentes. `meeting_reminder` (mail 02): el trabajo `crono-unidos-meeting-reminder-mails` (cada 15 minutos, `private.dispatch_meeting_reminders`) lo encola la víspera de la reunión, a la hora que eligió cada persona (17:00 por defecto, hora de la reunión), para quien tiene un puesto pendiente o confirmado en una reunión publicada de mañana (no para quien dijo «no puedo»); una vez por persona y reunión, y dos reuniones el mismo día dan dos correos. Lo que dice del plan sale solo de la versión publicada (`private.meeting_people_places`), así que un bloque en borrador no nombra a nadie. «Con vos» nombra a las personas confirmadas y activas de su mismo equipo; «Te falta» lista sus tareas abiertas de esa reunión por título, con cualquier fecha y sin contar canciones sin letra (sin tareas, no aparece). `assignment_no_answer` (mail 11): el trabajo diario `crono-unidos-no-answer-mails` (13:00 UTC, 10:00 en Buenos Aires) encola, una vez por asignación y solo para personas activas, las que siguen sin responder entre 3 y 6 días después del aviso `assigned`; no sale si la reunión ya pasó o empieza dentro de 24 horas. «Laura» es quien creó el plan publicado (primera palabra de su nombre); sin nombre, el correo dice «Esperan tu respuesta». «Sí, puedo» y «No puedo» llevan a `/bandeja?tab=responder&meeting=<reunión>`, porque no hay un enlace que conteste directo. Migración `20270218122400_mail_reminder_and_no_answer.sql`; textos en `src/lib/mail/kinds.ts`. La reunión no guarda hora de llegada (decidido el 07/12/2026), así que los dos correos no tienen «Llegás».

- **Tipos de la tanda 5 (mail 13, «Invitación por vencer»).** El trabajo diario `crono-unidos-invitation-mails` (13:00 UTC, `private.dispatch_invitation_mails`) encola dos correos por invitación, una sola vez (la marca es la invitación y su fecha de vencimiento: una invitación renovada que vuelve a vencer recibe un recordatorio y un aviso nuevos). `invitation_expiring` (clase `account`, no se puede apagar): al invitado cuando `directory_access_requests.expires_at` cae dentro de los próximos 3 días y la invitación sigue `pending` (ventana de 0 a 3 días, así que un día sin correr se recupera). `invitation_expired` (clase `notice`, se puede apagar desde Mi cuenta › Notificaciones › Invitaciones): a quien invitó (`created_by`), hasta 5 días después de que venció sin respuesta. Aceptada, cancelada o en borrador: no sale nada, y una renovada solo cuando se acerca su nuevo vencimiento. El aviso a quien invitó solo sale si esa persona sigue pudiendo gestionar la invitación (membresía aprobada y Administración, o la misma regla de `private.user_may_invite` de las pantallas de invitaciones), y las invitaciones que no tienen un usuario con el mismo correo no se envían. Tope: 20 correos de invitación por organización cada 24 horas, entre los dos tipos. Los datos solo llevan nombres, equipos y fechas, nunca una dirección: el correo del invitado sale de su propia cuenta al enviar y el de quien invitó no aparece. «Aceptar invitación» abre `/registro` (contraseña nueva o Google), porque el enlace del primer correo ya venció; el correo del que invitó lleva a `/mi-area/equipo` (o `/personas` si la invitación no tiene equipo). Los invitados suelen tener la cuenta con el correo sin confirmar y `claim_mail_emails` solo atendía correos confirmados: la migración lo amplía solo para `invitation_expiring` y solo mientras la dirección de la cuenta sea la de la invitación que nombra el propio correo (la marca), que debe seguir pendiente y sin vencer; con la dirección confirmada rige la misma condición, así que una invitación aceptada, cancelada o vencida después de encolar no se envía. Migración `20270218122500_mail_invitation_expiring.sql`; textos en `src/lib/mail/kinds.ts`.
- **Tipo de la tanda 4 (mail 07, «Pedido»).** Un solo tipo, `request` (clase `notice`: una sola opción en Mi cuenta › Notificaciones › Preguntas, «Un pedido que espera tu respuesta»), con un `type` en los datos. Se encola desde el aviso de la app que cada pedido ya deja (disparador `queue_request_mail` sobre `assignment_notifications`), una sola vez por pedido y persona (la marca es `<tipo>:<id del pedido>`; para los dos pedidos sin fila propia, el id del aviso). Los cuatro pedidos: `responsible` («Te proponen de responsable», aviso `responsible_proposed`, `team_responsible_proposals`; se responde en la Bandeja), `task` («Te ofrecen una tarea», aviso `task_responsible_offer`, `area_task_handoffs`; se responde en Mi área), `account` («Pidieron revisar una cuenta», aviso `account_review_requested`, la cuenta suspendida que pide que la revisen; solo a quien puede aprobar cuentas; se atiende en Personas) y `lyrics` («Letras para revisar», aviso `lyrics_review_pending`; se atiende en la página de material de la reunión). Sin cambio de dos fechas ni botón de pedir: decisión del propietario del 21/12/2026. Los datos llevan nombres, títulos y fechas con mes; nunca una dirección ni una nota. **No se manda si el pedido ya no está abierto:** `claim_mail_emails` (parchado con el mismo patrón de la tanda 5) pregunta a `private.request_mail_open` al reclamar y cancela el correo como `no_longer_valid` si la propuesta fue respondida o retirada, la oferta cancelada o respondida, la cuenta reactivada o la letra revisada. Migración `20270218122600_mail_requests.sql`; textos en `src/lib/mail/kinds.ts`.
- **Tipo de la tanda 6a (mail 12, «Días»).** Un solo tipo, `days` (clase `bulk`: cuenta para el tope diario, frena primero cuando el tope se acerca y se puede apagar en Mi cuenta › Notificaciones › Preguntas, «¿Qué días podés servir?»). Pregunta en positivo, «¿Qué días de enero podés servir?», con «Marcalos antes del <último día del mes actual>», la lista «REUNIONES DE ENERO» (fichas «Dom 3», «Mié 6»…), el botón «Marcar mis días» (abre `/mi-servicio?tab=disponibilidad`, «Días que puedo servir») y «Si ya los marcaste, no hace falta hacer nada.». Nunca pregunta qué días no puede. Dos caminos, ambos por `private.enqueue_mail`. **Mensual:** el trabajo `crono-unidos-days-mails` (día 20 a las 13:00 UTC, 10:00 en Buenos Aires, `private.dispatch_days_mails`) pregunta por el mes siguiente a toda persona activa y aprobada de un equipo con una reunión publicada ese mes; una vez por persona y mes (marca `month:YYYY-MM`), no se manda a quien su Responsable ya le pidió ese mes, y si el mes siguiente no tiene reuniones publicadas no sale nada. **Botón «Pedir días»** (Equipo › Disponibilidad, `public.request_team_days(equipo, mes)`): lo ve y lo puede usar quien ya puede consultar a ese equipo (`private.can_ask_availability`: Administración, Coordinación o su Responsable; la base lo exige igual); elige el mes actual o uno de los 5 siguientes (la base acepta lo mismo, siempre el día 1); le llega solo a las personas activas y aprobadas de ese equipo, con las reuniones de ese equipo (sin reunión, el correo sale igual sin lista), y cuenta para el tope. Un equipo se puede pedir una sola vez por mes (marca `team:<equipo>:YYYY-MM`): repetirlo, otro día o a la vez desde dos pantallas (cerrojo `pg_advisory_xact_lock`), se rechaza con «Request already exists» (CU005, «Ya les pediste los días de ese mes a este equipo.»). No se manda a quien ya tiene un correo `days` de ese mes creado en los últimos 7 días (de cualquier equipo o el mensual). Un mes pasado, lejano o que no sea el día 1, con «Invalid dates» (CU107). Quien figura en dos equipos recibe un solo correo con las fechas de ambos. Cuenta como reunión la publicada que no es un programa paralelo (`parent_meeting_id`) ni un ensayo de equipo (`owner_team_id`); las fechas salen de la revisión publicada. Los datos llevan solo el mes, las fechas y el plazo; nunca nombres ni direcciones. Migración `20270218122700_mail_days.sql`; textos en `src/lib/mail/kinds.ts`; acción en `src/components/team/request-days-action.ts`.
- **Tipo de la tanda 6 (mail 04, «Tu semana»).** Un solo tipo, `week` (clase `bulk`: cuenta para el tope diario y frena en 250; una opción en Mi cuenta › Notificaciones › Mis tareas, «Resumen de los lunes»). El trabajo `crono-unidos-week-mails` (lunes 12:00 UTC, 09:00 en Buenos Aires, `private.dispatch_week_mails`) encola un correo por persona y semana (la marca es la fecha del lunes) solo si esa persona tiene algo entre el lunes y el domingo (desde hoy, si corre tarde): un puesto pendiente o confirmado en una reunión publicada («Te toca», de `private.meeting_people_places`, así que un bloque en borrador no cuenta), una tarea propia abierta que vence esa semana («Tus tareas», hasta 5) y, si es Responsable de un equipo, los puestos obligatorios o críticos de ese equipo sin nadie (quien dijo «no puedo» deja el puesto libre) y las personas con cuenta que todavía no respondieron, por nombre de pila (hasta 3 y «y N más») («En tu equipo»). «No sé» cuenta como sin responder (sale en «Te toca» con «Confirmar»), pero el puesto no es «sin cubrir», igual que en la app. Un equipo que se retiró de un ensayo de equipo no ve nada de él. Los totales («3 reuniones», «Faltan 9 lugares», «y 2 más») son los reales aunque las listas se corten (5 puestos, 5 tareas, 10 reuniones, 3 nombres). Una semana sin nada no manda correo. Solo personas activas y aprobadas; cuentan las reuniones de todos los programas, la hija incluida. Los datos llevan nombres, títulos y fechas; nunca una dirección ni una nota. «Cubrir <puesto>» abre `/cronograma/<reunión>/personas` (donde la Bandeja ya manda a reemplazar); «Ver mi semana», `/mi-servicio`; «Confirmar», la Bandeja de la reunión; «Dejar de recibir el resumen» abre `/cuenta?abrir=notificaciones`, el mismo panel de Mi cuenta (no hay un enlace que apague de un toque). Un resumen que no sale ese día por el tope se cancela a las 24 horas (`claim_mail_emails`): se pierde, no se reenvía. Migración `20270218122800_mail_week.sql`; textos en `src/lib/mail/kinds.ts`.
