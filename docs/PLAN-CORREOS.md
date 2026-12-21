# Plan: que salgan todos los correos

Objetivo: que los 8 bocetos aprobados de `docs/correos/` que todavía no se mandan salgan por Brevo con el diseño de DESIGN.md › Correos. Armado el 21/12/2026 a partir de un relevamiento del código (rama `main`, 4d5658a). Nada de esto está construido todavía.

## Lo que ya sale

- Cuenta (Supabase Auth, SMTP de Brevo): invitación, confirmar correo, elegir contraseña y contraseña cambiada. Las 4 plantillas están pegadas en el panel desde el 21/12/2026.
- Avisos (cola `private.assignment_email_outbox` → `/api/internal/feedback-email` → Brevo): te asignaron, cambió el horario, se canceló, ya no estás, alguien no puede y ¿podés tal día? (PR #563).
- Feedback (cola propia).

## Lo que falta, correo por correo

| Boceto | Cuándo sale | Qué ya existe | Qué falta | Se puede apagar |
|---|---|---|---|---|
| 02 Recordatorio | La víspera, a la hora elegida en Mi cuenta | Avisos `task_reminder` y la tarea programada cada 15 min; hora por persona (`profiles.task_reminder_hour`, 17 por defecto) | Encolar el correo desde ese mismo aviso; juntar «Con vos» y «Te falta» | Sí |
| 11 Sin respuesta | 3 días después de asignar, si sigue sin contestar | `assignments.status`, aviso `assigned` con su fecha | La tarea diaria que lo encola una sola vez por asignación | Sí |
| 07 Pedido | Al proponerte de responsable, ofrecerte una tarea, pedir revisar una cuenta o cambiar una letra | Avisos de la app de cada uno de esos pedidos | Encolar desde el aviso y no mandar si el pedido ya no está abierto (hecho, tanda 4) | Sí |
| 08 Cuenta aprobada | Una vez, al aprobar la cuenta | `profiles.approved_at`, `approve_member_core` | Todo el envío; no hay aviso en la app | No (cuenta) |
| 14 Google conectado | Al conectar o desconectar Google | Ingreso con Google | Detectar el evento; hoy nada lo registra | No (seguridad) |
| 13 Invitación por vencer | 3 días antes de que venza; otro al que invitó cuando venció | `directory_access_requests.expires_at` (30 días) | Tarea programada y una marca para mandarlo una sola vez | Quien invitó, sí; el invitado, no |
| 04 Resumen semanal | Los lunes, solo si hay algo | Datos de tareas y cobertura sueltos | Todo: tarea semanal y la consulta que junta la semana | Sí |
| 12 Días | El 20 de cada mes, por el mes siguiente; y cuando lo mande el Responsable a su equipo | `person_unavailability` y su pantalla | La tarea mensual y el botón «Pedir días» del Responsable | Sí |

## Lo que hay que construir primero (base)

La cola actual exige una reunión publicada (`meeting_id` obligatorio). Sirve para 02, 07 y 11, pero no para 04, 08, 12, 13 y 14.

1. **Una segunda cola, `private.mail_outbox`, sin reunión.** Misma forma de trabajo (tomar, mandar, cerrar, reintentar), con el texto armado al mandar. Agregarla al mismo trabajador `/api/internal/feedback-email`.
2. **Prioridad.** Primero cuenta y seguridad, después avisos y al final los masivos (resumen y días), así un lote grande no demora un aviso urgente.
3. **Tope diario.** Brevo gratis permite 300 correos por día, sumando los de Supabase Auth. Hoy nada los cuenta. Contar lo mandado en el día y frenar los masivos antes del tope.
4. **Seguridad no se apaga.** Hoy `claim_assignment_emails` revisa el silencio para todo tipo; los de cuenta y seguridad lo saltean y no llevan «Elegir qué avisos recibir».
5. **Agregar cada tipo nuevo** a la lista de Mi cuenta › Notificaciones (`src/lib/mail-preferences.ts` y `set_my_mail_muted`) solo si se puede apagar.

Cada migración nueva se puede aplicar dos veces sin cambiar nada (lo exige `tests/integration/codigos-error-contrato.test.ts`).

## Tandas

| Tanda | Qué | Por qué en este orden |
|---|---|---|
| 1 | Base: cola sin reunión, prioridad, tope diario, seguridad sin silencio | Los demás dependen de esto |
| 2 | 08 Cuenta aprobada y 14 Google | Cortos, una sola persona, sin decisiones abiertas (salvo cómo detectar Google) |
| 3 | 02 Recordatorio y 11 Sin respuesta | Usan la cola actual y avisos que ya existen |
| 4 | 07 Pedido, solo los pedidos que ya existen (sin cambio de fechas) | Encola desde sus avisos; no cambia pantallas ni `swap_requests` |
| 5 | 13 Invitación por vencer | Tarea programada nueva |
| 6 | 04 Resumen y 12 Días | Masivos: van con el tope diario probado y las decisiones tomadas |

Las tandas 1, 4, 5 y 6 tocan migraciones y van solas, como pide AGENTS.md. Cada tanda: pruebas acotadas y su commit; una verificación completa por tanda antes de publicar; migraciones al Supabase real con el OK del propietario.

## Decisiones del propietario

1. ~~Recordatorio: el boceto dice 18:00 y la hora por defecto de la app es 17:00.~~ Decidido el 21/12/2026: queda 17:00, como la app; el correo dice la hora que eligió cada persona.
2. Pedido: el 21/12/2026 se había decidido agregar el cambio de dos fechas («El 3 por el 10») con un plazo de 3 días; ese mismo día el propietario decidió mantener lo del 13/12: sin cambio de fechas y sin botón de pedir. El boceto 07 sale solo para los pedidos que ya existen en la app: te proponen de responsable, te ofrecen una tarea, cuenta por revisar y letras para revisar. No hay plazo nuevo: el correo no se manda si el pedido ya no está abierto.
3. Días: decidido el 21/12/2026: sale el 20 de cada mes y pregunta por el mes siguiente; lista las reuniones publicadas de ese mes. Supuesto a confirmar al construir: si el mes siguiente no tiene reuniones publicadas, no se manda. Además (decidido el 21/12/2026), el Responsable de equipo puede mandar el pedido a su equipo cuando quiera, con un botón en la pantalla del equipo. Supuestos a confirmar al construir: elige el mes; le llega solo a su equipo; cuenta para el tope diario y no se puede repetir el mismo mes en el mismo día. Construido en la tanda 6a (21/12/2026) con el texto en positivo, por decisión del propietario: «¿Qué días de enero podés servir?», nunca «los días que no podés»; «no puedo» es una respuesta, no una pregunta. Ver docs/EMAIL.md.
4. Resumen semanal: decidido el 21/12/2026: le llega solo a quien tiene algo esa semana (tareas propias o, si es Responsable, puestos sin cubrir o personas sin responder en su equipo). Una semana sin nada no manda correo.
5. Plan de Brevo: decidido el 21/12/2026: el gratis, 300 correos por día sumando los de Supabase Auth. Supuesto a confirmar al construir: los masivos (resumen y días) frenan al llegar a 250, así quedan 50 para cuenta, seguridad y avisos urgentes. Revisado en Brevo el 21/12/2026: plan Free, 300 por día para toda la cuenta; remitente «Crono US <crono@damianjure.com>» verificado (DKIM y DMARC), el mismo en Supabase Auth y en la app. Por ahora la cuenta la usa solo Crono; si otro proyecto la usa, el tope se comparte y hay que bajarlo. Actualizado el 21/12/2026: la app manda desde «Crono US <avisos@unidos.digital>» y Supabase Auth desde «Crono US <cuenta@unidos.digital>»; las respuestas llegan al Gmail del propietario por Cloudflare Email Routing (ver `docs/EMAIL.md`).
6. Límite de Auth: hecho el 21/12/2026: el panel de Supabase pasó de 30 a 100 correos por hora, igual que `supabase/config.toml`; verificado al recargar.

## Sin confirmar

- ~~Si el Supabase alojado permite un disparador en `auth.identities` para detectar Google. Si no, se detecta en `src/app/auth/callback/route.ts`.~~ Resuelto el 21/12/2026: el Supabase alojado permite el disparador en `auth.identities`; ahí se detecta.
- ~~Si la cantidad de canciones sin letra del recordatorio sale sin consultas nuevas.~~ Resuelto el 21/12/2026: no sale. El trabajo del recordatorio (`dispatch_task_reminders`) solo lee tareas con fecha; las letras faltantes las cuenta otro trabajo (`dispatch_lyrics_reminders`, vía `private.item_lyrics`). Para no sumar una consulta por correo, «Te falta» nombra cada tarea por su título, sin contar canciones.
