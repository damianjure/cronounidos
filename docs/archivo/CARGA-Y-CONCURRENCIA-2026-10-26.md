# Carga y concurrencia — prueba local, 26/10/2026

**Base:** `origin/main` `7569a7f`. **Entorno:** una sola Mac (8 núcleos, 16 GB). Docker tiene 4 CPU y 8 GB. La app corre con `next start` (build de producción) y Supabase local (CLI 2.121). La base local tiene migraciones hasta `20261025090000`: le falta `20261026090000_timing_report_free`, que solo cambia el reporte de Puntualidad y no toca nada de lo medido. **Sin Preview, sin Production y sin el Supabase compartido.** Todos los datos son ficticios (organización `crono-load`).

Arnés reproducible: [`scripts/load/`](https://github.com/damianjure/cronounidos/blob/9af00ca3f71969fddd5256cf14abb2024a133fd4/scripts/load/README.md). Complementa el estrés SQL de [REVIEW-2026-10-17](REVIEW-2026-10-17.md) y la [línea base de latencia en vivo](LATENCIA-EN-VIVO-BASELINE.md).

## Dictamen

- **No se traba de 10 a 100 usuarios simultáneos.** De 10 a 50 hubo 0 errores y p95 de unos 100 ms. Con 100 usuarios: p95 211 ms, máximo 817 ms y 1 error en 2490 pedidos.
- **Realtime entregó todo:** 100/100 suscripciones y 100/100 usuarios recibieron los 8 avances. El p95 se mantuvo en ~0,5 s en todos los escalones.
- **Escrituras concurrentes correctas:** siempre gana exactamente una, nunca se pisan, **0 deadlocks**. Las lecturas nunca quedan bloqueadas por escrituras.
- **Problema de UX real, ya corregido:** quien perdía un guardado en el **editor** veía `Minified React error #441…` en vez de «Otra persona modificó la reunión». Ahora `saveMeeting` devuelve el error y el mensaje correcto llega al navegador (verificado en un build de producción). En confirmaciones y en vivo el mensaje ya era claro.
- **Ingresos en ráfaga:** 100 logins al mismo tiempo agotaron las conexiones de la Postgres local y 43 fallaron con HTTP 500. En la nube depende del plan y de la configuración de Auth. **No verificado.**

## Herramienta

No había una skill de pruebas de carga instalada (se revisó `.atl/skill-registry.md`). Opciones evaluadas:

| Opción | A favor | En contra |
|---|---|---|
| k6 | Estándar de la industria. Modelos de llegada abiertos y cliente liviano en Go. | No está instalado y no hay cliente Supabase/Realtime: el protocolo Phoenix habría que escribirlo a mano. Nueva dependencia externa. |
| Artillery | Escenarios YAML y soporte de WebSocket. | Mismo problema con Realtime. Dependencia npm pesada. |
| Playwright en paralelo | Navegador real: mide lo que ve la persona. | 100 Chromium en una máquina miden más al cliente que al servidor. |
| **Node + `fetch` + `@supabase/supabase-js`/`@supabase/ssr`** (elegido) | Sin dependencias nuevas. Usa el mismo cliente y el mismo formato de cookie que la app. Realtime real. | Modelo cerrado (cada usuario espera su respuesta). Cliente y servidor comparten la máquina. |

Playwright se usó solo para lo que necesita un navegador: el mensaje que ve quien pierde.

**Sesiones.** El arnés emite JWT con el secreto del stack local, sin pasar por el login de GoTrue. Cada pedido siguiente pasa igual por Kong, `getUser` de GoTrue, PostgREST y RLS. Los logins se midieron aparte (ver más abajo).

## Escalera de usuarios simultáneos

Cada escalón dura 45 s. Cada usuario es una cuenta distinta con un puesto asignado en una reunión publicada en vivo de 40 actividades. Repite acciones al azar con pausas de 1 a 3 s:

- 20 % `/inicio`
- 15 % `/en-vivo/[id]`
- 10 % `/confirmaciones`
- 10 % `/calendario`
- 10 % agenda pública anónima
- 20 % `get_live_snapshot`
- 15 % leer su asignación y confirmarla o volverla a pendiente

Todos tienen abierto el canal Realtime de `meeting_live_state`. Un operador avanza cada 5 s.

| Usuarios | Pedidos (por s) | Errores | p50 | p95 | Máx | Realtime suscriptos / con todos los eventos | Realtime p95 | Operador p95 | CPU Postgres | CPU Next |
|---|---|---|---|---|---|---|---|---|---|---|
| 10 | 251 (5,6) | 0 | 30 ms | 106 ms | 144 ms | 10/10 · 10/10 | 510 ms | 26 ms | 24 % | 6 % |
| 20 | 493 (11) | 0 | 31 ms | 113 ms | 164 ms | 20/20 · 20/20 | 477 ms | 12 ms | 24 % | 13 % |
| 30 | 770 (17) | 0 | 17 ms | 96 ms | 195 ms | 30/30 · 30/30 | 513 ms | 24 ms | 48 % | 9 % |
| 50 | 1273 (28) | 0 | 15 ms | 104 ms | 166 ms | 50/50 · 50/50 | 559 ms | 13 ms | 52 % | 19 % |
| 100 | 2490 (55) | 1 | 31 ms | 211 ms | 817 ms | 100/100 · 100/100 | 517 ms | 30 ms | 158 % | 37 % |

La CPU es una sola muestra a mitad del escalón; 100 % equivale a un núcleo.

**Por acción con 100 usuarios (p50 / p95 / máx):**

| Acción | p50 | p95 | Máx |
|---|---|---|---|
| `/confirmaciones` | 187 ms | 378 ms | 817 ms |
| `/inicio` | 73 ms | 189 ms | 520 ms |
| `/calendario` | 83 ms | 198 ms | 502 ms |
| `/en-vivo/[id]` | 64 ms | 163 ms | 456 ms |
| Agenda pública anónima | 12 ms | 32 ms | 78 ms |
| `get_live_snapshot` | 8 ms | 21 ms | 61 ms |
| Confirmar | 13 ms | 35 ms | 145 ms |

`/confirmaciones` es la página más cara y la que más crece: su p95 pasa de 148 ms con 50 usuarios a 378 ms con 100.

**El único error (100 usuarios):** `/inicio` devolvió HTTP 500. Kong registró `recv() failed (104: Connection reset by peer)` al reenviar `rpc/my_assignment_calendar` a PostgREST (502). Es un corte de conexión del gateway local, no un error de SQL. El 500 sale de la página: `inicio/page.tsx` lanza un error si falla **cualquiera** de sus 5 consultas, sin reintento. Un fallo transitorio de una consulta secundaria se convierte en página de error completa.

**Ruido esperado en el log de Postgres:** muchos `ERROR: Forbidden`. Vienen de `get_meeting_staffing`, que `/confirmaciones` llama también para integrantes sin permiso de staffing. Responde 400 y la página lo maneja. No es un fallo, pero ensucia los logs.

**Realtime.** La latencia se mide desde que el operador presiona hasta que llega el evento, sin el jitter de hasta 2,5 s de la consola (ver línea base). Se mantiene en p50 ~250 ms y p95 ~0,5 s con 10 o con 100 suscriptores. Suscribir a los 100 llevó 60 ms en total.

## Escrituras concurrentes sobre una misma reunión

Las cuatro RPC de escritura (`save_editor_snapshot`, `publish_editor_snapshot` a través de él, `respond_assignments` y `transition_live`) toman primero `FOR UPDATE` sobre la fila de `meetings`. Así serializan por reunión y siempre bloquean en el mismo orden: no hay ciclo posible y se observaron 0 deadlocks (`pg_stat_database.deadlocks` sin cambios). Script: `concurrency.mjs`, 20 rondas por caso, todo por PostgREST con roles y RLS reales.

| Caso | Quién gana | Qué recibe el que pierde | Tiempos |
|---|---|---|---|
| C1 · 3 planificadores guardan la **misma versión** del borrador | Exactamente 1 por ronda (20/20). La versión sube 1 y queda el bloque del ganador. Gana el primero en tomar el lock: el que envió primero ganó 18 de 20 veces. | `Version conflict` (40/40) | Ganador p50 91 ms; perdedor p50 92 ms. Perder no hace esperar más. |
| C2 · guardar borrador vs publicar a la vez | Uno solo; el guardado, que se envía primero, ganó 19 de 20. | `Version conflict` | — |
| C3a · 3 personas distintas confirman a la vez | **Todas** (60/60). La versión esperada es por asignación, no por reunión. | — | p50 67 ms, p95 105 ms (se ponen en fila, no fallan) |
| C3b · misma persona, 2 dispositivos | 1 de 2 (20/20 rondas) | `Confirmation conflict` | p50 11 ms |
| C4 · el operador inicia el vivo con un editor abierto | El inicio | El planificador recibe `Version conflict` en su próximo guardado: iniciar incrementa `meetings.version` aunque nadie haya editado. | — |
| C5 · 2 operadores presionan «Siguiente» | 1; la reunión avanza una sola vez | `Live version conflict` | — |
| C6 · mezcla: 3 planificadores + 3 confirmaciones + 2 operadores + 10 lectores en el mismo instante | 1 guardado, 3 confirmaciones y 1 avance por ronda (100 ok de 160 escrituras) | `Version conflict` 40 y `Live version conflict` 20 | Escrituras p95 226 ms; **lectores p95 27 ms, 200/200 ok** |
| C7 · otra transacción retiene la reunión 3 s | Todas las escrituras esperan y terminan bien | — | ~2,9 s; lecturas 8–19 ms |
| C7 · otra transacción retiene la reunión 12 s | Ninguna escritura | `57014 canceling statement due to statement timeout` a los **8,0 s** | Lecturas y agenda pública 9–21 ms |

**Límite de 8 s.** Salta primero `statement_timeout` (8 s, rol `authenticated`); `lock_timeout` (8 s, rol `authenticator`) no llega a dispararse. Ninguna RPC propia sostiene el lock tanto tiempo (los guardados tardan ~100 ms). Ese caso solo aparece con una transacción colgada o con mantenimiento manual de la base.

### Qué ve en pantalla quien pierde (Playwright, Chrome de escritorio)

| Situación | Mensaje visible | Estado final |
|---|---|---|
| Editor: otro planificador guardó antes | `Minified React error #441; visit https://react.dev/errors/441 …` ❌ | Rollback a la versión que tenía en pantalla (A, B, C), que ya está desactualizada: el ganador dejó B, A, C. No se recarga sola. |
| Editor: lock retenido 3 s | «Borrador guardado» a los ~3 s | Guardado |
| Editor: lock retenido 12 s | Mismo `Minified React error #441` a los ~8,6 s ❌ | Rollback |
| Confirmaciones: misma persona, segunda pestaña desactualizada | «La respuesta cambió. Revisá el estado actualizado antes de volver a guardar.» ✅ | Queda la primera respuesta (`confirmed`) |
| En vivo: 2 operadores presionan «Finalizar y avanzar» casi a la vez | Al segundo: «Otro operador cambió la reunión. Se actualizará el estado; revisalo antes de volver a operar.» ✅ | Avanza 1 sola vez |

Causa del ❌: `saveMeeting` (`src/app/(interno)/cronograma/actions.ts`) hacía `throw new Error(readableError(error))`. En producción, React y Next reemplazan el mensaje de los errores lanzados desde una server action, así que el texto de `readableError` nunca llegaba al navegador.

**Corrección (26/10/2026):** `saveMeeting` ahora devuelve `{ ok: true, snapshot }` o `{ ok: false, message }`. El editor convierte el error en excepción del lado del cliente, donde el mensaje sí se conserva, y `optimisticSave` sigue haciendo el rollback igual que antes.

Resultado sobre un build de producción nuevo, en Chrome:
- Conflicto: «Otra persona modificó la reunión. Recargá antes de volver a guardar.» ✅
- Lock retenido 12 s: «No se pudo guardar. Se restauró el estado anterior; revisá los datos o intentá nuevamente.» ✅

Lo cubren `tests/editor-save-action.test.ts` y la aserción del mensaje en `tests/load/conflict-ui.spec.ts`. El rollback sigue dejando la versión desactualizada en pantalla: la persona tiene que recargar.

## Ingresos en ráfaga desde una IP

`login-burst.mjs` hace login con contraseña real en GoTrue, todos a la vez.

| Ingresos simultáneos | Resultado | Tiempo |
|---|---|---|
| 40 | 40 ok | p50 0,91 s (bcrypt) |
| 100 | 57 ok, **43 HTTP 500** | p50 1,8 s |

Los 500 son `FATAL: sorry, too many clients already` y `remaining connection slots are reserved`: GoTrue local abrió una conexión por pedido y agotó `max_connections = 100` de la Postgres local.

El límite configurado `sign_in_sign_ups = 30` cada 5 min **no se aplicó** en local: el contenedor de Auth no recibe esa variable.

En Supabase cloud, el pool de Auth, `max_connections` y los límites de ingreso dependen del plan y del panel. **No se verificó en remoto.** En la práctica las sesiones duran y se renuevan solas, así que 100 ingresos en el mismo segundo es un caso extremo (por ejemplo, todos los teléfonos después de cerrar sesión).

## Hallazgos

1. **P1 · Mensaje del editor al perder un guardado — corregido.** Ver arriba. Queda como mejora opcional ofrecer un botón «Recargar» cuando sea un conflicto. `duplicateMeeting` tenía el mismo problema y quedó corregido con el mismo contrato.

Al verificarlo apareció una segunda vía: cuando `editorContext()` falla porque se perdió la sesión o el permiso, también lanzaba antes de llegar a la RPC. Afectaba a guardar y a duplicar. Ahora ambas devuelven su mensaje.

Comprobado en Chrome sobre un build de producción: duplicar sin permiso muestra «Necesitás un perfil Editor o permisos de planificación completos para editar cronogramas.». Antes mostraba `#441`.
2. **P2 · Iniciar el vivo invalida editores abiertos (C4).** Cualquier planificador con el editor abierto recibe «Otra persona modificó la reunión» apenas el operador inicia, aunque nadie haya editado. Decidir si `transition_live('start')` debe incrementar la misma versión que usa el editor.
3. **P2 · `/inicio` no tolera fallos parciales.** Un 502 transitorio en una de sus 5 consultas tira la página entera. Propuesta: degradar la sección afectada o reintentar una vez.
4. **P3 · Ingresos masivos simultáneos.** Antes del piloto, revisar en el panel de Supabase el límite de ingresos por IP y el pool de Auth del plan, con una sola IP pública en el templo. Requiere acceso remoto: no se hizo.
5. **P3 · Ruido `Forbidden` de `get_meeting_staffing`** para integrantes. Se podría evitar la llamada cuando no hay permiso.

## Qué no se midió

- Wi-Fi real, teléfonos, Supabase cloud, cold starts de Vercel ni más de 100 usuarios.
- El jitter de la consola en vivo: la línea base ya lo cubre.
- Cliente y servidor compartieron CPU: con 100 usuarios Postgres usó ~1,6 núcleos de los 4 de Docker. Es un piso de capacidad, no un techo.
- Las sesiones de la escalera se emitieron localmente; el login real se midió aparte.
- Cada escalón dura 45 s: no detecta fugas de memoria lentas.

## Cómo repetirla

Ver [`scripts/load/README.md`](https://github.com/damianjure/cronounidos/blob/9af00ca3f71969fddd5256cf14abb2024a133fd4/scripts/load/README.md). Resumen: build de producción apuntado a Supabase local, `next start` en el puerto 3103, y después `ladder.mjs`, `concurrency.mjs`, `npx playwright test --config playwright.load.config.ts` y, al final, `login-burst.mjs`.
