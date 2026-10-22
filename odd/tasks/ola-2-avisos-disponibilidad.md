# Ola 2 — avisos de asignación y disponibilidad

Objetivo: que cada persona se entere de sus asignaciones dentro de la app y que planificación vea la disponibilidad antes de asignar.
Rama: `codex/ui-audit-second-pass`; migraciones solo locales hasta autorización explícita para el Supabase compartido. Runner: Vitest + PGlite (SQL/RLS) + Playwright.
Estado: **T1–T5 hechos; activados en el Supabase compartido y Preview el 22/10/2026 (A1 de la Ola 3).**

## Specs

- **S1 — Canal:** respuesta del propietario: "Solo en la app (Recomendado)". Campana con contador y buzón en la app; sin correos nuevos ni cambios en el pipeline de email de feedback.
- **S2 — Avisos básicos:** del plan aprobado: "Una campana con contador más aviso dentro de la app (…): "Te asignaron como Operador de stream · dom 25/10", con botones Confirmar / No puedo". Eventos: te asignaron, te sacaron del plan publicado, cancelaron una reunión donde tenías una asignación.
- **S3 — Disponibilidad al asignar:** respuesta: "Avisar y pedir motivo (Recomendado)". Se puede asignar igual, con un motivo breve que queda registrado (mismo patrón que los solapamientos).
- **S4 — Quién carga disponibilidad:** respuesta: "La persona y sus responsables (Recomendado)". La persona con cuenta carga sus días; responsables de sus equipos y planificación también, incluso para personas sin cuenta.
- **S5 — Avisos extra:** respuesta: "Recordatorio pendiente,Aviso al planificador,Cambio de horario". Recordatorio si la asignación sigue pendiente 3 días antes; aviso a planificación cuando alguien responde "No disponible" o marca un día en el que ya estaba asignado; aviso a asignados si se republica con otra fecha u hora.

## Modelo propuesto

**`public.assignment_notifications`** (tabla nueva; `personal_notifications` de feedback no se toca)
- `id, org_id, user_id → auth.users, kind, assignment_id?, meeting_id, payload_json, created_at, read_at`.
- `kind`: `assigned`, `removed`, `meeting_cancelled`, `schedule_changed`, `reminder_pending` (para la persona); `planner_unavailable_response`, `planner_unavailability_conflict` (para planificación).
- `payload_json` congelado al crear: título, fecha, hora, equipo, rol; para planificación además el nombre visible de la persona. Nunca notas, comentarios ni el motivo de no disponibilidad.
- Idempotencia: único `(user_id, kind, assignment_id, dedupe_key)`; `dedupe_key` = revisión publicada o fecha del recordatorio. Republicar sin cambios no duplica.
- RLS: `select`/`update(read_at)` solo `user_id = auth.uid()` y miembro aprobado; sin `insert` para clientes (lo crean funciones `security definer`); `anon` sin acceso.

**Generación** (funciones privadas, sin lógica en el cliente)
- Al publicar (`publish_editor_snapshot` y equivalentes): comparar asignaciones vigentes de la revisión anterior vs. la nueva → `assigned` / `removed`; fecha u hora distinta con asignación que sigue → `schedule_changed`.
- Al cancelar reunión → `meeting_cancelled` a asignados vigentes.
- Solo personas con cuenta aprobada (`profiles.person_id`). Personas sin cuenta: sin aviso; la UI de puestos lo indica ("Sin cuenta: avisale por otro medio").
- Recordatorio: `pg_cron` diario (como `crono-unidos-feedback-dispatch`) → asignaciones vigentes `pending` en reuniones publicadas a ≤ 3 días.
- Planificación: destinatarios con `assign` en el equipo de la asignación o `plan` en la organización, excluyendo a quien originó el cambio.

**`public.person_unavailability`**
- `id, org_id, person_id, starts_on date, ends_on date, note text?, created_by, created_at`; `check (ends_on >= starts_on and ends_on - starts_on <= 180)`.
- Escritura: la propia persona (`my_person`) o `assign` sobre alguno de sus equipos u organización.
- Lectura de fechas: la persona y quienes pueden asignarla. `note`: solo la persona y `administer` (vista o RPC sin la columna para el resto).
- Al asignar en un día marcado: la RPC exige `p_reason` y lo guarda en `assignment_events.details_json`; sin motivo → error explícito, nunca asignación silenciosa.
- Marcar un día con asignación vigente ya existente no la cambia: genera `planner_unavailability_conflict`.

**UI**
- Campana en barra superior/lateral con contador de no leídos; buzón con Confirmar / No puedo (reutiliza `respond_assignments` y su control de versión) y "Marcar todo como leído".
- "Mi disponibilidad" en Mi cuenta/Inicio: lista y alta de rangos de días.
- Puestos y selector de personas: insignia "No disponible ese día", ordenadas al final, diálogo de motivo al asignarlas.

## Tasks (pronóstico; se confirma al empezar)

| ID | Specs | Contenido | Riesgo |
|----|-------|-----------|--------|
| T1 | S1, S2 | Tabla + RLS + generación al publicar/cancelar + pruebas SQL/RLS — **hecho** `397d4d4` + endurecimiento; RED 8/8 → GREEN 8/8; unit+SQL 432/48; auth 51/1 omitido; `/crono` 8/8 | ítem 1 y 2 (persistencia, permisos) |
| T2 | S1, S2 | Campana, buzón y confirmar desde el aviso — **hecho**; RED 11/11 (`notifications`, `notice-action`) → GREEN; E2E auth `notices.spec.ts`; base 85, auth 53/1 omitido, `/crono` 8/8 | — |
| T3 | S3, S4 | Tabla de disponibilidad + RLS + motivo obligatorio al asignar — **hecho** `3e3bf08`; SQL RED 7/7 → GREEN | ítem 1 y 2 |
| T4 | S3, S4 | UI "Mi disponibilidad" e insignias en puestos/selector — **hecho** `ee0237f`; unit RED 11 → GREEN; E2E auth `availability.spec.ts` | — |
| T5 | S5 | Recordatorio cron, avisos a planificación y cambio de horario — **hecho** `f24d6cc`/`ee0237f`; SQL RED 4/5 → GREEN 5/5; cron registrado en local | ítem 4 (cron/orden) |

## Log

- **L1 (22/10/2026, propietario):** "Arranquemos la Ola 2: primero definamos juntos el modelo de avisos de asignación y disponibilidad antes de tocar migraciones."
- **L2:** Decisiones del propietario registradas en S1, S3, S4 y S5. Supuestos: días completos como granularidad; destinatarios de planificación = `assign` del equipo o `plan` de la organización.
- **L3 (22/10/2026, propietario):** "Dale, arrancá T1: tabla de avisos, RLS y generación al publicar o cancelar, solo en el Supabase local y con pruebas SQL/RLS."
- **L4 (T1):** Diseño final: estado privado `assignment_notice_state` (lo último que se le informó a cada usuario por asignación) en lugar de una clave de deduplicación; los avisos salen de la diferencia con el plan publicado, así reconciliar dos veces no duplica. Triggers de restricción diferidos al commit en `meetings` (status, revisión publicada), `assignments` y `block_assignment_links`: una publicación o reemplazo con estados intermedios produce solo avisos finales. Fecha/hora/título salen de la revisión publicada, nunca del borrador. Sin aviso: reuniones finalizadas, personas sin cuenta aprobada, y "te sacaron" a quien ya respondió No disponible. Límite conocido: si una cuenta se vincula a una persona después de publicar, no recibe avisos de asignaciones previas hasta el próximo cambio.
- **L5 (T1):** migración `20261022090000` aplicada **solo al Supabase local** (`migration up --local`); verificado RLS activo, 3 triggers, sin SELECT anon, sin INSERT ni EXECUTE de funciones internas para `authenticated`. Limpieza E2E ampliada a las tablas nuevas. Supabase compartido sin tocar.
- **L6 (verificación independiente de T1):** sin bloqueantes; privacidad, RLS, idempotencia, invariantes vs. `af79b21`, higiene `security definer` y pipeline de feedback en PASS. Advertencias corregidas en `20261022100000_assignment_notifications_hardening.sql`: (A1) suspender y reaprobar ya no genera "te sacaron"/"te asignaron" falsos; (A2) una conciliación por reunión y transacción (en PGlite, 80 asignaciones: de ~2,6 s a < 1,5 s exigido por test); (A3) lock por reunión verificado en Postgres local (misma reunión espera, otra reunión no). A4 (borrar reuniones) no aplica: ninguna ruta las borra. Pendiente aceptado: `read_at` admite cualquier valor (inocuo). Tests SQL 10/10, unit+SQL 434/48, auth 51/1 omitido, `/crono` 8/8.
- **L7 (22/10/2026, propietario):** "Dale, seguí con T2: campana con contador, buzón de avisos y confirmar desde el aviso, con tests."
- **L8 (T2):** Campana en la barra superior (lectura directa a Supabase bajo RLS, oculta sin sesión) con contador; `/avisos` lista los últimos 50; solo el aviso más reciente de una asignación pendiente ofrece Confirmar / No puedo, vía `respond_assignments` con la versión leída en el servidor (conflicto o asignación no vigente se informan, no se adivinan). "Marcar todo como leído"; la página sincroniza el contador de la campana por evento porque la ruta no cambia al responder. Más incluye Avisos. Fallo intermedio del E2E: el helper `psql` devolvía la etiqueta `INSERT 0 1`; corregido en el test.
- **L9 (22/10/2026):** T3: la guarda exige motivo solo cuando la persona entra por primera vez a la reunión en un día marcado; re-guardados del editor no se bloquean. T4: el editor pide el motivo en un diálogo antes de agregar (los mensajes de error de server actions se ocultan en producción); Puestos y equipo usan un campo de motivo. T5: recordatorio diario 09:00 ART por `pg_cron`, avisos a planificación por "No disponible" y por días marcados con asignación vigente; el cambio de horario ya lo cubría T1. Corrección propia: había afirmado que `aria-describedby` estaba en 4 archivos; el hook `useFormFeedback` ya lo aplica en 7 formularios cliente.
