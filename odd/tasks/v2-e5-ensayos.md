# V2 etapa 5 — Ensayos de equipo (riesgo alto)
Rama `feat/v2-e5-ensayos` (sale de `origin/main`+e7). Runner: vitest (`npm test`, `npm run test:rls`). Entrega: sin push/PR; los decide el propietario.

## Specs
- S1 «Los crea el Responsable de equipo.» El Responsable crea y publica una reunión propia de su equipo, sin revisión de Programa; no puede crear reuniones generales.
- S2 «Privado: lo ven Música y los equipos que acepten» — nunca aparece para `anon` (`public_agenda`, `public_now`) ni para otros equipos; la ve todo el equipo dueño.
- S3 «Equipos invitados» / «Invitar otro equipo» — el Responsable del dueño invita a otro equipo (estados: pendiente, aceptada, rechazada, cancelada).
- S4 «Música invita a Sonido» · «Si aceptás, Sonido verá este ensayo y podrás asignar personas.» / «Aceptar» «Rechazar» — solo el Responsable del equipo invitado responde; al aceptar ve el ensayo; de ese equipo, el resto solo lo ve si queda asignado.
- S5 Programa/Administración: decisión (aceptada) — Administración ve todo; Programa (`plan`) NO ve ensayos de otros equipos salvo que sea miembro/asignado.
- S6 Toda ruta de lectura (RLS, vistas, RPC definer, notificaciones) excluye el ensayo a quien no corresponda; mapa en Log L2.
- Para después: retirar un equipo invitado con el ensayo en vivo.

## Tasks
- T1 pruebas de privacidad (RED) + migración columna `owner_team_id`, invitaciones, helper de visibilidad, RLS y proyección pública — S2,S5,S6 — inline
- T2 crear ensayo / invitar / responder / cancelar (RPC) — S1,S3,S4 — inline
- T3 lecturas definer (calendar_overview, coverage, people_matrix, live, notificaciones…) — S6 — inline
- T4 UI: crear ensayo, panel «Equipos invitados», invitación en Inicio — S1,S3,S4 — inline
- T5 revisión rls-reviewer + verificación independiente + STATUS/DECISIONS — todas

## Log
- L1 (11/11/2026) Usuario: «Ok» a «¿Sigo con la 5?». Plan V2 etapa 5.
- L2 Mapa de lectura de `meetings` (explorador): RLS `meetings` foundation:328, `revision_visible` foundation:120, `meeting_required_positions`, `assignments`, `meeting_live_state`; definer: `public_agenda` (section_headers:214), `public_now`, `calendar_overview`, `coverage_matrix`, `participant_coverage`, `people_matrix`, `get_agenda_relevance`, `get_live_snapshot/relay`, `meeting_tasks_for_me`, `meeting_audience`, `notice_visible_assignments`. Editor (`editor_allowed(org)`) exige `plan`.
- L3 Verificación independiente: S1–S6 OK, sin bloqueantes. Advertencia (duplicar un ensayo como Administración creaba una copia pública) corregida en `20261117130000`: los ensayos no se duplican. Sin probar: Programa con todos los permisos del editor sobre `apply_template_selected`/`duplicate`.
