# V2 etapa 11 — Programas paralelos (riesgo alto)
Rama `feat/v2-e11-paralelos` (sale de la etapa 9). Runner: vitest (`npm test`, `npm run test:rls`, `npm run verify`). Sin push/PR.

## Decisión de modelo (confirmada por el propietario el 11/11/2026)
Un programa paralelo es una **reunión hija**: una fila de `meetings` con `parent_meeting_id` apuntando a la principal. Apartado del plan, que pedía una entidad «programa» y migrar cada reunión: con la reunión hija, revisiones, vivo, control (etapa 10), ejecuciones y feedback ya están ligados por `meeting_id`, así que cada programa tiene los suyos sin migrar nada (las reuniones existentes quedan como están: conteos antes = después). El cruce de personas se detecta como en la etapa 4 (`staffing_slots` ya compara por tiempo entre reuniones). Puede incluir equipos y personas que no estén en la principal.

## Specs
- S1 «Creación: «Agregar programa paralelo» desde la reunión, con nombre y hora de comienzo. Usa el mismo editor.»
- S2 «Independencia: horarios, borrador, publicación, control en vivo, cierre y feedback propios. Un cambio de horario en uno no mueve al otro.» Cerrar una no cierra la otra.
- S3 «Visibilidad: quien participa lo ve en Mi programa y Mi equipo. Quien no participa ve solo «Otra actividad en curso», sin detalles.» La hija no aparece como reunión aparte en agenda pública (`anon`), listados, calendario, Inicio, disponibilidad ni resumen; quien participa la ve ligada a la principal.
- S4 «Control: cada programa tiene su controlador, elegido por el Responsable de Programa; vale el mismo relevo de la etapa 10.»
- S5 «Diferencia con las partes: un bloque con partes sigue siendo secuencial y dentro del programa principal.»
- S6 Borrar o cancelar la principal no deja hijas huérfanas visibles.
- S7 Una persona asignada en ambos: el cruce se detecta como en la etapa 4 (aviso, no bloqueo).
- S8 Pruebas del plan: dos programas en vivo con controladores distintos, cierre de uno con el otro en curso, feedback por programa sin duplicar, cruce de una persona asignada en ambos.
- Wireframe: solo chips «Niños · paralelo» (L1 2A) y «Otra actividad en curso» (L1 2C); «Agregar programa paralelo» y el editor sin wireframe (se sigue lo implementado).

## Tasks
- T1 inventario de lecturas de `meetings` (listados vs por id) — Log L2
- T2 pruebas + migración: columna, visibilidad, creación, cancelación en cascada — S1–S3, S6, S7 — ee9fd74
- T3 listados limpios (agenda pública, calendario, cronograma, Inicio, disponibilidad, resumen) — S3
- T3 listados incluidos en la migración y `.is("parent_meeting_id", null)` en pedidos, notas, repertorio y catálogos — 3d94a02
- T4 vivo/control/cierre/feedback por programa — S2, S4, S8 — b91e8d1
- T5 UI: agregar programa, chips, «Otra actividad en curso» — S1, S3 — 3d94a02
- T6 revisión rls-reviewer + verificación independiente + STATUS/DECISIONS

## Log
- L1 Pedido: etapa 11; antes de código el diseño y que la migración no pierda nada. Respuesta del propietario (11/11/2026): «La reunión paralela es como una reunión principal pero que sucede en el mismo lapso de tiempo. Pueden cruzarse integrantes o responsables, solo avisos. Puede haber equipos o integrantes que no estén en la reunión principal.» Reglas añadidas por la sesión que me asignó la tarea: la hija no aparece como reunión aparte (anon, listados, calendario, Inicio, disponibilidad, resumen); quien participa la ve en Mi programa y Mi equipo; horarios, publicación, vivo, control, cierre y feedback propios; borrar/cancelar la principal no deja hijas huérfanas visibles; cruce como en la etapa 4.
