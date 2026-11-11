# V2 etapa 6 — Vistas del cronograma e Inicio
Objetivo: cada persona ve primero lo suyo. Rama `feat/v2-e6-vistas` (cortada de `feat/v2-e4-disponibilidad`, que ya trae los wireframes y está rebasada sobre main). Sin push ni PR. Runner: vitest. Riesgo del plan: bajo en datos; sin migraciones.

## Specs
- S1 «General, Mi equipo y Mi programa como tres vistas de la misma reunión, sobre los filtros que ya existen.» Wireframe: «General Mi equipo Mi programa».
- S2 «Mi programa juntá las participaciones propias, las tareas relacionadas debajo de cada actividad y el acceso a responder.» Wireframe 2C: «Tus participaciones», «Tareas de la reunión». Hecho: filtro propio + «Tareas de la reunión» con las tareas asignadas a la persona; las tareas no cuelgan de una actividad en los datos (son por equipo y reunión), así que van en una sección propia. «Me encargo» es de la etapa 7.
- S3 «Mi equipo muestra tareas y responsables del equipo.» Wireframe 2B: «Mi equipo». Hecho: filtro con tareas de los equipos de la persona. Los bloques ajenos se pliegan en una línea («<actividad> · fuera de tu equipo» / «no participás») sin perder el orden (L3).
- S4 «Inicio según el acceso: hasta cuatro reuniones, contando la destacada y las que estén en vivo, y hasta tres asuntos por atender con acceso al resto. Un error de lectura se muestra como error, nunca como cero.» Wireframe 1A: «Para atender», «Responder disponibilidad»; 1B: «No se pudieron cargar los puestos…».
- S5 Una lectura fallida de tareas o de consultas de disponibilidad se dice; nunca parece «sin tareas» ni «sin consultas».
- Restricción: sin migraciones; se leen tablas con sus políticas de lectura actuales (`area_tasks`, `area_task_assignees`) y `list_my_availability_requests`.

## Tasks
- T1 S1,S2,S3,S5 vistas y tareas (inline)
- T2 S4,S5 Inicio: hasta cuatro reuniones, asunto de disponibilidad, tope de tres asuntos (inline)
- T3 docs

## Log
- L1 (2026-11-11) Pedido: «Dale» a seguir con la etapa 6 tras cerrar la 4. Criterio del propietario ante conflicto wireframe/código: manda lo implementado.
- L2 Fuera de esta entrega: plegado de bloques ajenos en una línea, «Participás» como etiqueta de fila, tarjeta oscura de énfasis (`--emphasis-*` sin aplicar en `tokens.css`), asuntos por prioridad crítico/requerido/tarea del Inicio de Programa.
- L3 (2026-11-11) El propietario pidió hacer lo útil del wireframe: hecho el plegado de bloques ajenos y la etiqueta «Participás». Quedan pendientes, a leer al llegar a su etapa:
  - **Etapa 7 (Resumen de Programa):** asuntos del Inicio de Programa por prioridad «Crítico / Requerido / Tarea» (necesita puestos sin asignar o por confirmar por reunión; wireframe 1B «3 asuntos por atender»).
  - **Cuando se cierre la paleta:** tarjeta oscura de énfasis (`--emphasis-bg/--emphasis-fg`, medir contraste AA; paleta «A · Tinta y papel» con ajuste de azul).
  - **Opcional, al final:** chips de fecha con contador en Disponibilidad (hoy texto); orden «puedo primero» en el selector del editor de bloques.
  - **Descartado:** tareas colgadas de cada actividad (los datos son por equipo y reunión).

