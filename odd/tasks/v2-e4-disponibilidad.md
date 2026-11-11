# V2 etapa 4 — Disponibilidad por fecha y asignación
Objetivo: el Responsable sabe quién puede cada fecha antes de armar el equipo. Rama `feat/v2-e4-disponibilidad` (cortada de `claude/v2-wireframes-618f53`). Sin push ni PR. Runner: vitest (PGlite para SQL). Riesgo del plan: medio (datos nuevos; no cambia la fórmula de cobertura).

## Specs
- S1 «Consulta: el Responsable elige varias fechas (por ejemplo, los domingos del mes) y a quiénes consulta. Puede hacerlo aunque la reunión todavía no exista.»
- S2 «Respuesta: cada persona responde por fecha y equipo: puedo, no puedo o sin responder. Un «puedo» es un compromiso.» Wireframe 3A: «¿Podés servir en estas fechas?», botones «Disponible» / «No disponible», «Respuesta guardada · 09:12», «Responder después»; «Se puede cambiar hasta que el Responsable asigne.»
- S3 «Ausencias: una ausencia propia ya cargada responde sola «no puedo» en esas fechas, para todos sus equipos. Se conserva la pantalla actual de ausencias.» La nota de la ausencia nunca se muestra al Responsable.
- S4 «Asignación: al asignar, el Responsable ve primero a quienes dijeron «puedo». La convocatoria sale al publicar, no al agregar a alguien al borrador. Quien ya dijo «puedo» no tiene que confirmar otra vez.» Wireframe 3B: «Disponibilidad de Sonido», «Disponibles», «Sin responder», «No disponibles», «Disponible · sin puesto», «Asignar»; «Disponible» no es una asignación.
- S5 «Cambios: si cambia el día, o el horario más de una hora, se avisa y se vuelve a confirmar.» (Regla ya existente de cambio de horario; no se redefine acá: ver Log.)
- S6 «Sin recordatorios automáticos por falta de respuesta; el Responsable puede reenviar la consulta a mano.»
- S7 Datos: «tabla nueva de consultas y respuestas por persona, equipo y fecha. La fecha se vincula con la reunión cuando esta se crea.»
- S8 Wireframe 3B: «No se pudieron cargar 2 respuestas · Las demás están al día · Reintentar»: un error de lectura no se muestra como cero.
- Restricción: migración nueva y aditiva desde `20261115090000`; no se redefine `available_people_for_position` ni `publish_revision`.

## Tasks
- T1 S1,S2,S3,S6,S7 — migración y pruebas SQL (inline)
- T2 S4 — orden «puedo» primero y confirmación automática (SQL, inline)
- T3 S1,S2 — acciones y pantalla Integrante (3A)
- T4 S1,S4,S8 — pantalla Responsable (3B)
- T5 docs — STATUS y DECISIONS

## Log
- L1 (2026-11-11) Pedido: implementar la etapa 4 del plan V2 siguiendo el Anexo A y los wireframes de `docs/wireframes/v2-etapa-1/` (lámina 1, 3A y 3B).
- L2 Los avisos al publicar ya salen de triggers diferidos sobre `meetings.published_revision_id` (`20261022090000`); agregar a alguien al borrador no avisa. S4 «la convocatoria sale al publicar» ya se cumple y no se toca.
- L3 Revisión RLS (subagente): bloqueante FK `on delete set null` con `org_id not null` (confirmado por prueba roja) y advertencias de datos de reuniones en borrador y de miembros que salieron; corregidos en `20261115110000_availability_fixes.sql`. Tareas T1–T4 hechas en commits `feat(db)`, `feat(disponibilidad)`. Asignar desde el tablero, el cruce con otro equipo y el orden en el editor quedan sin hacer.
- L4 Pedido del propietario: cerrar los tres pendientes. Hecho: «Asignar» en el tablero, aviso de cruce (`team_cross_assignments`, migración `20261115120000`) y orden «puedo» primero en Puestos y matriz. Criterio del propietario ante conflictos wireframe/código: manda lo implementado.
