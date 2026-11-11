# V2 etapa 7 — Resumen de Programa, publicación y tareas
Objetivo: Programa entiende de un vistazo qué falta para cada reunión. Rama `feat/v2-e7-resumen` (de `feat/v2-e6-vistas`). Sin push ni PR. Runner: vitest (PGlite para SQL). Riesgo del plan: medio (el autoguardado convive con el control de versiones del editor).

## Specs
- S1 «Resumen por reunión: cabecera, «Necesitan atención» (hasta tres asuntos), Programa, Puestos, Tareas y Vivo. Separa «sin asignar» de «por confirmar».» Wireframe 1B: «Crítico», «Requerido», «Tarea».
- S2 «Revisión: el Integrante de Programa envía a revisión; si el borrador cambia después, hay que reenviar (el bloqueo en servidor ya queda hecho en la etapa 1).» Ya hecho en la etapa 1; no se toca.
- S3 «Publicación: ventana con pendientes conocidos y destinatarios; un aviso por persona; el resultado de publicar y el de los avisos se informan por separado.» Wireframe 7A: «Se avisará a 9 personas», «Podés publicar igual»; 7B: «Sin confirmar», «Comprobar estado». Ver L2.
- S4 «Autoguardado: guardado silencioso tras una pausa, con estado junto al título y «Guardar ahora».»
- S5 ««Me encargo»: en una tarea general del equipo, cualquier integrante puede tomarla, dejarla y terminarla. Gana la primera persona que la toma.» Wireframe 2C: «Me encargo», «Vos te encargás», «Soltar».
- S6 Pendiente heredado de la etapa 6: asuntos del Inicio de Programa por prioridad crítico/requerido/tarea (wireframe 1B «3 asuntos por atender»).
- S7 Una lectura fallida (resumen, tareas, pendientes de publicación) se dice y pide reintentar; nunca aparece como cero ni como «sin pendientes».

## Tasks
- T1 S5 «Me encargo» (migración `20261116090000`, vista de consulta)
- T2 S1 Resumen por reunión (migración `20261116100000`, página `/cronograma/[id]/resumen`)
- T3 S6 Asuntos por prioridad en Inicio
- T4 S3 Ventana de publicación con destinatarios y pendientes (migración `20261116110000`)
- T5 S4 Autoguardado
- T6 docs y verificación

## Log
- L1 (2026-11-11) Pedido: «Segui» tras cerrar la etapa 6; hacer la etapa 7 del plan, leyendo antes los pendientes de la etapa 6.
- L2 «Un aviso por persona» ya se cumple: los avisos se generan en triggers diferidos dentro de la misma transacción que publica. Por eso «publicado» y «avisado» no pueden divergir y no existe «2 avisos no se enviaron» (wireframe 7B); se informa a cuántas personas se avisa antes de publicar. El resultado incierto de publicar («Comprobar estado») ya existe desde la etapa 1 (S4). Manda lo implementado.
- L3 «Guardar borrador» pasó a «Guardar ahora» y se actualizaron las E2E que lo nombran (no corridas).
- L4 Fuera de esta entrega: autoguardado sin prueba de componente sobre el editor completo (solo la regla `shouldAutosave`); «Me encargo» no avisa al Responsable del equipo; tarjeta oscura de énfasis (paleta), chips de Disponibilidad y «puedo primero» en el editor de bloques (opcionales).
