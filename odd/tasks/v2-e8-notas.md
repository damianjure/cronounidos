# V2 etapa 8 — Notas dirigidas entre equipos (riesgo alto)
Rama `claude/v2-e8-notas-b3cf84` (sale de `main` con etapas 1–7 y 10). Runner: vitest (`npm test`, `npm run test:rls`, `npm run verify`). Entrega: sin push/PR; los decide el propietario.

## Specs
- S1 «cualquier integrante de Música, Sonido, Sonido Stream, Multimedia y Programa envía una nota a uno o varios equipos. Puede estar vinculada a una reunión o no.» Quien no integra ninguno de esos equipos no envía; los destinatarios son solo esos equipos.
- S2 «Nota general: la lee todo el equipo destinatario; si está vinculada a una reunión, quienes estén confirmados. Administración puede leerla.»
- S3 «Nota con menciones: la leen solo la autora y las personas mencionadas. Administración no la lee por su rol.»
- S4 «Respuestas: varias, de hasta 500 caracteres, sin edición. La autora puede eliminar la nota con sus respuestas.» Solo la autora elimina.
- S5 «Bandeja: leída o no leída y archivar, por persona. Los avisos no muestran el contenido.» El aviso no lleva el texto de la nota ni de la respuesta.
- S6 «el acceso se calcula al abrir la nota, según pertenencia y confirmación en ese momento.» Perder y recuperar la confirmación o el equipo quita y devuelve el acceso; sin mecanismo aparte.
- S7 Datos: «tablas nuevas de notas, destinatarios y respuestas, tomando el esqueleto de `meeting_requests` (destino por equipo, lectura por función, avisos).» Tablas deny-all; lectura por funciones.
- S8 Pruebas del plan: persona no mencionada, Administración frente a una nota con menciones, pérdida y recuperación de la confirmación, eliminación con respuestas.
- Wireframe: solo la lectura de notas en L1 2B; redactar, destinatarios, respuestas y bandeja se resuelven con el sistema de diseño (anotado en DECISIONS).

## Tasks
- T1 migración: tipos de aviso `note_received`/`note_reply` y `assignment_notifications.meeting_id` nulo — S5 — inline
- T2 pruebas RED + migración de tablas y funciones (crear, listar, abrir, responder, eliminar, estado) — S1–S8 — inline
- T3 UI: `/notas` (bandeja, nota nueva, nota con respuestas), avisos, navegación — S1–S5 — inline
- T4 revisión rls-reviewer + verificación independiente + STATUS/DECISIONS — todas

## Log
- L1 (11/11/2026) Pedido: implementar etapas 8, 9 y 11 de la V2 en orden; etapa 8 «Notas dirigidas entre equipos». La nota con menciones NO la lee Administración por su rol; los avisos nunca muestran contenido. Reutilizar el esqueleto de `meeting_requests`. Vale la simplificación del plan (acceso calculado al abrir la nota).
