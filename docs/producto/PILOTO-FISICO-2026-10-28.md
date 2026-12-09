# Kit del piloto físico — 28/10/2026

Prueba con personas y dispositivos reales sobre lo que **ya está en Production** (`unidos.digital/crono`, desplegado con el PR #7 y las migraciones del 27/10). No requiere código nuevo. Guion original: [plan del 26/10, sección 7](PLAN-PROXIMOS-PASOS-2026-10-26.md#7-guion-del-piloto-físico). Objetivo: saber si la base (vivo, confirmaciones, offline) aguanta un domingo antes de construir U1–U15 encima.

## 1. Qué decide este piloto

| Pregunta | Criterio de éxito | Decisión que habilita |
|---|---|---|
| ¿El avance del vivo llega rápido a todas las pantallas? | p95 botón → pantalla ≤ 1 s | Decisión 4 del plan (objetivo de latencia) y si Broadcast pasa de aviso a fuente principal |
| ¿Se recupera sola una pantalla tras cortar el Wi-Fi? | Ninguna desincronizada 10 s después de reconectar | Si hace falta trabajo extra de reconexión |
| ¿El cronómetro deriva? | ≤ 1 s de deriva en 30 min contra el cronómetro de referencia | Ninguna, salvo que falle |
| ¿«Lo mío» se ve sin conexión? | Se abre en modo avión en Android y iPhone con la PWA instalada | Si el offline actual alcanza para el piloto |
| ¿Dos operadores se entienden? | Tomar/ceder control sin errores ni avances duplicados | Si el control actual alcanza antes de U11 |
| ¿Los voluntarios lo usan solos? | Cada persona completa sus tareas sin ayuda; ningún error bloqueante | Prioridad real entre U1–U15 |

## 2. Antes del día (Admin)

- [ ] **Reunión de prueba:** duplicar `DEMO 01 · Celebración general` (12 bloques, datos ficticios, ver [DATOS-DEMO](../DATOS-DEMO.md)) a la fecha del piloto y publicarla. Duplicar reinicia confirmaciones. No usar una reunión real.
- [ ] **Cuentas:** cada voluntario con su propia cuenta aprobada (no compartir una sola: la línea base local usó una cuenta para todas las pantallas y eso no se midió).
- [ ] **Asignaciones:** asignar a cada voluntario al menos un bloque, para que «Lo mío» y las confirmaciones tengan contenido.
- [ ] **Dos operadores** con permiso de conducir el vivo.
- [ ] **PWA instalada** y abierta una vez con conexión en: un Android de gama baja, otro Android y un iPhone. Abrir «Lo mío» con conexión para que se guarde la copia.
- [ ] **Material:** cronómetro de referencia, un teléfono que grabe en cámara lenta, una tablet vieja para la vista escenario, planilla de resultados (sección 5).

## 3. Recorrido (≈ 60 min)

| # | Paso | Quién | Qué anotar |
|---|---|---|---|
| 1 | Verificar la PWA instalada en los tres teléfonos | Admin | Sistema, modelo, si se instaló |
| 2 | Modo avión → abrir «Lo mío» y el repertorio | Voluntarios | Si se ve; qué falta; si aparece la hora de la copia |
| 3 | Salir de modo avión, iniciar sesión, abrir `/inicio` en el Wi-Fi de la iglesia | Voluntarios | Tiempo de carga aproximado, errores |
| 4 | Con un editor abierto en otra pantalla, iniciar el vivo | Operador 1 | Que el borrador siga editable (decisión 1) |
| 5 | Hacer **10 avances** grabando en cámara lenta el botón del operador y 2–3 pantallas a la vez | Operador 1 + Admin | Video para medir (ver sección 4) |
| 6 | Cortar el Wi-Fi 30 s y reconectar | Admin | Segundos hasta que cada pantalla muestra el bloque correcto |
| 7 | Bloquear y desbloquear los teléfonos | Voluntarios | Si vuelve al bloque correcto sin tocar nada |
| 8 | Operador 2 toma el control; operador 1 lo cede | Ambos | Mensajes, si alguno pudo avanzar sin control |
| 9 | Vista escenario a 3 m, con luz de día y con poca luz | Pastor o voluntario | Si se lee el bloque actual y el tiempo |
| 10 | Dejar correr 30 min y comparar con el cronómetro de referencia | Admin | Deriva en segundos |
| 11 | Cerrar la reunión; esperar 10 min y revisar el pedido de feedback | Operador + voluntarios | Si llegó el aviso y se pudo responder |
| 12 | Confirmación masiva desde el celular | Un voluntario | Pasos, errores |
| 13 | Pregunta abierta: «¿Te enteraste del cambio sin que te avisen por WhatsApp?» | Todos | Respuesta textual |

## 3 bis. Qué se registra solo

Con la rama `feat/diagnostics-backlog` desplegada y su migración aplicada, **Administración → Ver diagnóstico** muestra sin anotar nada: p50/p95/máximo de «Pantalla muestra el bloque nuevo» (paso 5), «Operador: botón → respuesta», reconexión tras cortar el Wi-Fi (paso 6), volver a la app tras bloquear (paso 7), desfase del cronómetro (paso 10), antigüedad de la copia sin conexión (paso 2, se envía al volver la red) y las fallas agrupadas (errores de pantalla, Tiempo real caído, control del vivo rechazado). Siguen a mano: legibilidad a 3 m, quién necesitó ayuda, confirmación masiva y la pregunta abierta. El video de la sección 4 queda como control cruzado.

## 4. Cómo medir la latencia con dispositivos reales

La E2E de latencia (`tests/latency/live-latency.spec.ts`) solo corre contra el Supabase local. En el templo se mide con video:

1. Grabar en cámara lenta (120–240 fps) un plano donde se vean el botón del operador y las pantallas.
2. Por cada avance, contar los cuadros entre el toque del botón y el cambio de cada pantalla. Latencia = cuadros ÷ fps.
3. Con 10 avances y 3 pantallas salen 30 muestras; ordenarlas y tomar la 29.ª como p95.

**Límite conocido:** la consola escucha a la vez Broadcast (espera aleatoria de hasta 0,4 s) y `postgres_changes` (hasta 2,5 s), y no hay forma de apagar Broadcast desde la interfaz. El piloto mide **con Broadcast**, que es el criterio de éxito. Para comparar «sin Broadcast» se usa la [línea base local del 23/10](../archivo/LATENCIA-EN-VIVO-BASELINE.md) (p95 3,0 s), que es anterior a Broadcast. Si se quiere medir sin Broadcast en el templo, hace falta un interruptor de diagnóstico: es código nuevo y requiere autorización y despliegue.

## 5. Planilla de resultados

Copiar a [STATUS.md](../STATUS.md) al terminar.

```text
Fecha / lugar / red:
Dispositivos (modelo, sistema, navegador/PWA):
Voluntarios (rol, sin nombres reales en el repo):

Latencia con Broadcast (n, p50, p95, máx):
Reconexión tras 30 s sin Wi-Fi (segundos por pantalla):
Bloqueo/desbloqueo (ok / falla y detalle):
Deriva en 30 min (s):
«Lo mío» en modo avión (Android gama baja / Android / iPhone):
Tomar/ceder control (ok / falla y detalle):
Vista escenario a 3 m (día / poca luz):
Feedback tras cierre (llegó / respondido):
Confirmación masiva (ok / falla):
Errores bloqueantes:
Tareas que necesitaron ayuda:
Respuestas a la pregunta abierta:
Decisión sobre latencia (decisión 4):
```

## 6. Riesgos y límites

- Production comparte Supabase con los datos DEMO: usar solo la reunión duplicada y no tocar reuniones reales.
- Avisos conocidos del offline (no bloqueantes, ver [Pendientes 27/10](../archivo/PENDIENTES-2026-10-27.md#5-avisos-de-la-copia-sin-conexión-no-bloqueantes)): el lector no compara el usuario de la copia; cerrar sesión borra la caché del shell hasta reinstalar el service worker. Si un voluntario cierra sesión durante el piloto, reinstalar la PWA antes del paso 2.
- La copia sin conexión no guarda letras, cifrados, enlaces ni notas privadas: no anotarlo como falla.
- Con 100 usuarios simultáneos hubo un HTTP 500 en `/inicio` en la prueba de carga. Con 20–30 personas no debería aparecer; si aparece, anotar la hora.
- Este piloto no prueba nada de U1–U15, tareas por área, PDF ni la paleta azul: no existen todavía.
