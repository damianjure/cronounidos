# Vivo en tiempo real: suscripción confiable y verificación real

Cerrar el pendiente Sev. 3 de `docs/PENDIENTES.md`: la consola del vivo cae al sondeo de 10 s de forma intermitente y no reintenta. Este documento es la spec que lee el worker.

## Specs

- **S1.** La consola del vivo no debe quedarse en «Actualización cada 10 s» cuando el canal de tiempo real está sano. Estado observado que lo motiva: en la corrida del 28/11 a la noche el test pasó **sin emitir ningún evento de realtime**, o sea con la suscripción confirmada (`SUBSCRIBED`) pero sin que llegara el evento `system`, y la píldora igual quedó en sondeo. Textual del código: `setRealtime(payload.status === "ok")` sólo corre en el handler de `system` (`src/components/live/live-console.tsx:463-490`).
- **S2.** Un fallo de la suscripción debe reintentarse con espera creciente y re-suscripción, no quedar sin reintento hasta recargar. Hoy `connect()` corre **una sola vez** al montar (`live-console.tsx:436-520`) y `removeChannel` sólo en el desmontaje.
- **S3.** El reintento no puede tapar un rechazo de autorización: si el servidor niega el canal, la consola debe seguir degradando a sondeo y decirlo, sin bucles de reconexión agresivos ni mensajes nuevos inventados.
- **S4.** No se amplían permisos del servicio de Realtime para hacer pasar esto: la migración `20261016191636_sprint4_realtime_metadata_access.sql` concede a propósito **sólo** `select(meeting_id)` sobre `public.meeting_live_state` (verificado en `information_schema.column_privileges`), y `20261028090000_live_broadcast.sql:54-66` crea la política de `realtime.messages` sólo si esa tabla existe.
- **S5.** El E2E del vivo debe dejar de aceptar los dos caminos: hoy sólo exige el frame del WebSocket cuando la píldora dice `live` (`tests/e2e-auth/flows.spec.ts`, caso «en vivo: dos dispositivos sincronizan…»), así que un verde puede ocultar que el WebSocket no se ejerció.

## Tareas

| ID | Qué | Specs | Ruta | Commit |
| --- | --- | --- | --- | --- |
| T1 | Marcar el canal como sano también al confirmarse `SUBSCRIBED`, no sólo con el evento `system` | S1 | padre, hecho | pendiente de commit |
| T2 | Reintento con espera creciente y re-suscripción ante `CHANNEL_ERROR`/`TIMED_OUT`, con techo y sin tapar el rechazo | S2, S3 | delegado | — |
| T3 | Exigir el frame del WebSocket en el E2E del vivo sin condición | S5 | delegado | — |
| T4 | Volver a medir con varias corridas y dejar el número en este documento | S1-S5 | padre | — |

## Pruebas de T1

`tests/live-realtime-status.test.ts` (3): el canal se marca sano en `SUBSCRIBED`, sigue degradando a sondeo cuando no se confirma, y no se quitó la verificación del servidor (`wait: true`). RED observado antes del cambio (1 de 3 fallando), GREEN después (3 de 3).

## Log

- **L1.** Pedido del propietario, textual: «podemo seguir».
- **L2.** El pendiente original atribuía el fallo a un rechazo de suscripción por los contadores `{:channel, :subscription_errors}` y `{:channel, :authorization_errors}`. **Descartado:** esos contadores se inicializan al arrancar el servicio y no hablan del canal de la app.
- **L3.** Sonda propia con un id de reunión inexistente: el servicio devuelve `error_code=Unauthorized … You do not have permissions to read from this Channel topic: meeting-live:<uuid>`. **Es el comportamiento correcto**: `private.live_topic_readable` devuelve `false` si la reunión no existe (`20261028090000_live_broadcast.sql:10-23`).
- **L4.** Kong registra `GET /realtime/v1/websocket?apikey=…&vsn=2.0.0 HTTP/1.1" 101` durante la corrida del E2E, con Chrome de escritorio y con el iPhone de `mobile-auth`. **El WebSocket conecta**; lo que falla es la suscripción sobre un socket abierto.
- **L5.** El contenedor de Realtime no escribe tráfico normal de mensajes, sólo el arranque del tenant y los errores: su silencio no prueba ausencia de conexión.
- **L6.** Corrida con `postgres_changes_options: { wait: true }` quitado: **seis** `realtime_fallback` en vez de dos, y el test pasó igual. **`wait` no es la causa.**
- **L7.** Corrida con la suscripción **sin filtro** `meeting_id=eq.<id>` y `wait: true` restaurado: cuatro `realtime_fallback` y un test **fallido** (`expect(locator).toBeVisible()`). **El filtro tampoco es la causa.**
- **L8.** Archivo restaurado y sólo instrumentado el `area` del beacon con el estado exacto: corrida **sin ningún evento de realtime**, test en verde. Con el código idéntico al de producción el canal confirmó `SUBSCRIBED`. **El fallo es intermitente.**
- **L9.** Tres corridas consecutivas con el mismo código y sólo el `area` instrumentado: **3 de 3 verdes y cero eventos de realtime**, o sea canal confirmado y ningún evento `system`. El fallo no es intermitente: **es determinista** — la consola nunca sale del sondeo porque el handler de `system` es el único que marca el canal como sano.
- **L11.** Con el arreglo de T1 aplicado, una corrida emitió **cuatro** `realtime_fallback` con `area: "live"`, y las dos siguientes **ninguno**. Mismo código, mismo entorno: **el join del canal falla de forma intermitente**, y cuando falla el arreglo de T1 no aplica porque nunca llega a `SUBSCRIBED`.
- **L12.** Consecuencia de método: el E2E del vivo acepta hoy los dos caminos, así que no puede delatar esto. Endurecerlo (T3) **antes** de arreglar el reintento (T2) convertiría un defecto real en un test flaky; el orden es T2 y después T3.
- **L10.** `wait: true` no es decorativo: se agregó en `b11a56b` junto con el acceso al metadato del filtro para **verificar** que la suscripción exista. No se quita sin reemplazo.
