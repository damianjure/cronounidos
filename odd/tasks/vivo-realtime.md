# Vivo en tiempo real: suscripción confiable y verificación real

Cerrar el pendiente Sev. 3 de `docs/PENDIENTES.md`: la consola del vivo cae al sondeo de 10 s de forma intermitente y no reintenta. Este documento es la spec que lee el worker.

## Specs

- **S1.** La consola del vivo no debe quedarse en «Actualización cada 10 s» cuando el canal de tiempo real está sano. Estado observado que lo motiva: en la corrida del 28/11 a la noche el test pasó **sin emitir ningún evento de realtime**, o sea con la suscripción confirmada (`SUBSCRIBED`) pero sin que llegara el evento `system`, y la píldora igual quedó en sondeo. Textual del código: `setRealtime(payload.status === "ok")` sólo corre en el handler de `system` (`src/components/live/live-console.tsx:463-490`).
- **S2.** Un fallo de la suscripción debe reintentarse con espera creciente y re-suscripción, no quedar sin reintento hasta recargar. Techo explícito: **6 intentos consecutivos, 30 s de espera máxima** (~61 s en total), porque más que eso es preferible quedarse en sondeo durante una reunión. El `CLOSED` que produce nuestro **propio** `removeChannel` (desmontaje o re-suscripción) no cuenta como fallo: sin esa distinción el reintento se armaría solo y podría duplicarse. Un módulo puro de espera no puede expresar eso —la decisión vive en el efecto, con un contador de generación por canal— así que la regla es del componente, no del módulo.
- **S3.** El reintento no puede tapar un rechazo de autorización: si el servidor niega el canal, la consola debe seguir degradando a sondeo y decirlo, sin bucles de reconexión agresivos ni mensajes nuevos inventados.
- **S4.** No se amplían permisos del servicio de Realtime para hacer pasar esto: la migración `20261016191636_sprint4_realtime_metadata_access.sql` concede a propósito **sólo** `select(meeting_id)` sobre `public.meeting_live_state` (verificado en `information_schema.column_privileges`), y `20261028090000_live_broadcast.sql:54-66` crea la política de `realtime.messages` sólo si esa tabla existe.
- **S5.** El E2E del vivo debe dejar de aceptar los dos caminos: hoy sólo exige el frame del WebSocket cuando la píldora dice `live` (`tests/e2e-auth/flows.spec.ts`, caso «en vivo: dos dispositivos sincronizan…»), así que un verde puede ocultar que el WebSocket no se ejerció.

## Tareas

| ID | Qué | Specs | Ruta | Commit |
| --- | --- | --- | --- | --- |
| T1 | Marcar el canal como sano también al confirmarse `SUBSCRIBED`, no sólo con el evento `system` | S1 | padre, hecho | pendiente de commit |
| T2 | Reintento con espera creciente y re-suscripción ante `CHANNEL_ERROR`/`TIMED_OUT`, con techo y sin tapar el rechazo | S2, S3 | **revertido** | `d22b03a`, ver L17 |
| T3 | Exigir el frame del WebSocket en el E2E del vivo sin condición | S5 | delegado | — |
| T4 | Volver a medir con varias corridas y dejar el número en este documento | S1-S5 | padre, hecho | L13-L14 |
| T5 | Llevar el estado del join al diagnóstico | S1, S3 | hecho | `name: join.<estado>` en el beacon |

## Pruebas de T2

`src/components/live/realtime-retry.ts` (puro, sin DOM) con `realtimeRetryDelayMs(attempt): number | null` — 0 es el primer reintento, `null` significa darse por vencido; constantes `1000`/`30000`/`6`, o sea 1 s, 2 s, 4 s, 8 s, 16 s, 30 s y después sondeo. `tests/live-realtime-retry.test.ts` (3): la espera crece y respeta el techo, el máximo de intentos devuelve «darse por vencido», y el intento 0 es el primero. En el componente: contador `attempts` que se reinicia al confirmarse `SUBSCRIBED`, `retryTimer` que se limpia en el desmontaje, y un contador de generación que vuelve inertes los estados de un canal que removimos nosotros.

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
- **L13.** La intermitencia de L11 **era un artefacto de mi propia medición**: el beacon está throttleado a 60 s por evento+área (`src/lib/client-beacon.ts:6-24`), así que los conteos de 2, 4 y 6 comparaban claves distintas. Con el arreglo de T2, tres corridas seguidas dan **exactamente 4** `realtime_fallback`: dos dispositivos × dos canales. **Los dos canales fallan siempre.**
- **L14.** El servicio de Realtime **no registra ni un rechazo** en esas corridas: sólo el warning `DatabaseIpVersionIsIpv4` y la reinicialización del tenant. No hay `Unauthorized` ni error de canal del lado del servidor, así que el `CHANNEL_ERROR` se origina en el cliente. **Siguiente paso obligatorio: capturar la consola del navegador** (`page.on("console")` en el spec del vivo, o un evento de diagnóstico que lleve el `payload` completo del `system`), no seguir mirando el servidor.
- **L16.** El motivo estaba en el segundo argumento de `subscribe`, que el código ignoraba: `RealtimeDisabledForConfiguration: Unable to subscribe to changes with given parameters. An exception …`. Lo rechaza el **servicio**, con una excepción propia, y sin escribirlo en su log. Ni `wait: true` (L6), ni el filtro (L7), ni el permiso de tabla concedido a mano en local (probado y revertido), ni los slots de replicación (3 de 5, todos activos) cambian el resultado.
- **L17.** **El reintento de T2 era una regresión y se revirtió.** Medición: con `d22b03a`, **3 de 3** corridas fallan con dos tests caídos (`Reunión cerrada` en escritorio y `Segunda en vivo` en móvil no aparecen en 5 s); volviendo a `049bc62` —el arreglo de S1 solo— **pasa**. Hipótesis a verificar antes de reintentarlo: remover y recrear el canal de Broadcast en cada reconexión rompe el aviso rápido entre dispositivos del que dependen esos 5 s, porque el sondeo es de 10 s. El módulo puro y sus tres pruebas quedan recuperables en `d22b03a`; el diseño tiene que resolverse **sin** tocar el canal de Broadcast.
- **L18.** Consecuencia para T3: endurecer el E2E para exigir el frame WebSocket **no** es posible hoy en local, porque el servicio rechaza la suscripción por configuración (L16). Primero hay que hacer que el Realtime funcione en el entorno; si no, el endurecimiento sólo produce rojos.
- **L15.** Revisión del diff de T2: el reintento creaba un canal de Broadcast nuevo en cada `connect()` sin remover el anterior, que quedaba suscripto y sin referencia. **Corregido** en la misma tanda removiendo los dos canales antes de reconectar.
- **L12.** Consecuencia de método: el E2E del vivo acepta hoy los dos caminos, así que no puede delatar esto. Endurecerlo (T3) **antes** de arreglar el reintento (T2) convertiría un defecto real en un test flaky; el orden es T2 y después T3.
- **L10.** `wait: true` no es decorativo: se agregó en `b11a56b` junto con el acceso al metadato del filtro para **verificar** que la suscripción exista. No se quita sin reemplazo.
