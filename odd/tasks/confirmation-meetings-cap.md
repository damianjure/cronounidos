# Límite de 100 reuniones en Confirmaciones

Scope: Crono Unidos, `public.confirmation_meetings` y `/respuestas`. Solo cambia el orden de la respuesta; no cambia quién la puede leer ni qué reuniones califican.

## Specs

- **S1** — «Lo único que nos quedaría es resolver la confirmación de los mitins.» Pendiente de la auditoría: la función corta en 100 reuniones y, ordenando de la más antigua a la más nueva, una organización con 100 reuniones pasadas aún por confirmar nunca veía las próximas.

## Tasks

- **T1** · S1 · RED en PGlite con 101 reuniones (100 pasadas y 1 próxima, todas con una asignación confirmable). Migración aditiva `20270106180000_confirmation_meetings_upcoming_first.sql`: misma firma y mismas reglas de lectura, primero las próximas (de la más cercana) y después las pasadas (de la más reciente). Inline. Riesgo: función `security definer` de lectura; sin cambio de permisos.

## Log

**L1** — Hechos verificados en `ebed00e`: el tope viene de `20270102100100_cancelled_meeting_notices.sql` (`order by m.date, m.id limit 100`; antes, `20261119100000` y `20261016034630`). Único llamador: `src/lib/respuestas.ts:84`, que ya descarta lo pasado salvo la reunión pedida por enlace y avisa «No pudimos cargar todas tus asignaciones» cuando recibe 100 filas.

**L2** — `npx vitest run tests/integration/confirmation-meetings-cap.test.ts`: RED, 2 fallan (la próxima no figura; la primera fila es la pasada más antigua). Con la migración, 4 archivos relacionados pasan (13 pruebas): este, `confirmation-meetings-ambiguous-id`, `cancelled-meeting-notices` y `activity-confirmation`.

**L3** — Límite conocido que queda: el aviso de lectura incompleta sigue apareciendo al recibir exactamente 100 filas aunque las omitidas sean solo pasadas. Es conservador y no esconde pendientes; afinarlo es un cambio de aplicación aparte. No aplicado en producción.
