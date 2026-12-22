# Correos: el proveedor rechaza por clave o crédito

Objetivo: que un rechazo del proveedor de correo por clave vencida o falta de crédito no descarte correos ni pase en silencio. Rama `fix/correos-rechazo-proveedor` (desde `origin/main` 2f3f98f). Entrega: un PR. Pruebas: vitest (`npm test`, unitarias con `fetch` falso y SQL sobre PGlite en `tests/integration/`).

## Specs

Origen: `docs/PENDIENTES.md`, «Alta · Un rechazo del proveedor por clave vencida o falta de crédito (401, 402, 403) deja el correo descartado para siempre (`src/lib/feedback/email.ts`): tratarlo como reintentable o frenar la cola. (auditoría general, 22/12/2026)». Diseño propuesto por el asistente y aprobado por el propietario el 22/12/2026 («Avanzá»).

- **S1. Frenar en vez de descartar.** Ante una respuesta 401, 402 o 403 del proveedor, el correo vuelve a la cola intacto, sin gastar un intento, y el proceso corta la tanda en las tres colas (feedback, asignaciones y la general). No queda en `failed` ni en `review`.
- **S2. Pausa con prueba cada 15 minutos.** Mientras el proveedor esté bloqueado se prueba con un solo correo cada 15 minutos. Cuando uno sale aceptado, el bloqueo se levanta y la cola sigue sola.
- **S3. Aviso dentro de la app.** Admin ve en Inicio y en Administración › Diagnóstico «El correo está frenado desde las 14:20: revisá la clave o el crédito del proveedor» (con la hora real del bloqueo). Nadie más lo ve. Diagnóstico muestra además cuántos correos hay fallidos y en revisión, sin lista detallada ni direcciones.
- **S4. Los correos viejos no salen tarde.** Asignaciones y la cola general ya cancelan lo que lleva 24 horas sin salir y vuelven a revisar si la reunión sigue en pie; eso tiene que seguir valiendo para los correos frenados (no gastar el intento los deja con `attempts=0`). La cola de feedback no tiene ese límite: lleva el mismo de 24 horas.
- **S5. Lo que no cambia.** 429 y 5xx siguen siendo `retry`; un error de red, `uncertain`; cualquier otro rechazo (por ejemplo 400 que no sea duplicado, 404, 422), `rejected`. Los topes de 5 intentos y 10 minutos, el silencio nocturno, el tope diario y el silenciado por la persona siguen igual.
- **S6. Migración aditiva.** Una migración nueva; no se edita ninguna ya versionada. No se aplica al Supabase real: eso lo autoriza el propietario al publicar.

Supuesto (no confirmado): no se sabe qué código devuelve el proveedor cuando se acaba el crédito; se tratan igual 401, 402 y 403.

## Tasks

- [ ] T1 · S1, S2, S4, S5, S6 · delegada (subsesión Sonnet medio) · migración, envío y proceso de las tres colas, con sus pruebas.
- [ ] T2 · S3 · delegada (misma subsesión, después de T1) · aviso en Inicio y Diagnóstico, con sus pruebas.
- [ ] T3 · S1–S6 · principal · verificador independiente (riesgo alto: datos y entrega de correo), documentos (`docs/EMAIL.md`, STATUS, PENDIENTES), `npm run verify` una vez, PR.

## Log

- L1 (22/12/2026, propietario): «Arrancá con correos». Tras ver la propuesta: «Avanzá».
- L2 (22/12/2026): mapa de un explorador. Tres colas (`private.feedback_email_outbox`, `private.assignment_email_outbox`, `private.mail_outbox`) vaciadas por `POST src/app/api/internal/feedback-email/route.ts`, que pg_cron llama cada minuto, 5 correos por corrida. En las tres, `rejected` pasa a `failed` al primer intento. Definiciones vigentes de `finish`: `20261016211855` (feedback), `20270205100000:205` (asignaciones), `20270218122200:152` (general). Nada lista ni avisa de `failed` o `review`; Diagnóstico solo lee `diagnostic_events`. `tests/feedback-email.test.ts:102-110` hoy afirma que 401 da `rejected`.
- L3 (22/12/2026): ruta. Una sola unidad con migración y código que dependen entre sí; la escribe una subsesión Sonnet medio por la preferencia del propietario (el código lo escribe Sonnet medio) y porque la sesión principal ya es larga. Riesgo: ítem 1 (funciones que cambian el estado de datos guardados) y ítem 5 (entrega de correo en producción).
