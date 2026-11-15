# Pasada en Android · E5 — Puestos y personas en la reunión (14/11/2026)

Probado en el teléfono como Admin, Responsable de Música (`rmus`), Integrante de Música (`imus`) y `juan1`. Capturas `E5-*.png`.

## Qué se hizo
Puestos, participantes, participación, cobertura (reunión y personas), disponibilidad propia y del equipo, confirmaciones (confirmar, deshacer, «No puedo» con motivo), aviso al Responsable, aprobar un cambio entre dos personas, Mi área (tareas), calendario `.ics`.

## Resultados
| Prueba | Estado |
| --- | --- |
| Pantallas de puestos, participantes, participación, cobertura, disponibilidad, confirmaciones: cargan en ~2 s, sin desbordes | Funciona |
| Integrante confirma («Respuesta guardada…», «Deshacer») | Funciona |
| «No puedo» con motivo; cobertura pasa a «1 no pueden»; Responsable recibe aviso con «Gestionar puestos» | Funciona |
| «No puedo» exige motivo de 3 caracteres | **Falla** (el botón está activo sin motivo) |
| Responsable aprueba cambio entre dos personas («Ambas personas reciben su aviso») | Funciona |
| Tarea de área desde la UI («Tarea guardada.») | Funciona (el fallo de la carga era del script) |
| Marcar días no disponibles (con nota) | Funciona |
| Calendario `.ics` (`/api/calendario/mis-asignaciones`, 200, `text/calendar`) | Funciona |

## Fricciones de UI/UX
1. Confirmaciones abre por defecto la reunión **pasada** (8 nov); la próxima está en otra pestaña (ítem 28).
2. Quien ya respondió sigue en «Pendientes» con «✓ Confirmado» (ítem 28).
3. «Avisar que no puedo» no se desactiva sin motivo ni con 2 caracteres, aunque la etiqueta dice «mínimo 3» (ítem 29). A comprobar qué responde el servidor.
4. Mi área: un «Guardar» por cada indicación de bloque (ítem 26).
5. `/mi-equipo` da 404; el menú «Mi equipo» lleva a `/mi-area` (ítem 55: no afecta al usuario).
6. En Inicio, la tarjeta «Por confirmar» aparece para quien ya tiene aviso de «Te asignaron…»: hay tres vías para confirmar (Inicio, Avisos, Confirmaciones).
7. El aviso «Te asignaron como…» duplica el aviso por cada edición.

## Arreglos sugeridos (sin aplicar)
1. Abrir Confirmaciones en la próxima reunión y mover lo respondido a «Todos».
2. Deshabilitar «Avisar que no puedo» hasta tener 3 caracteres (o mostrar el error).
3. Un solo «Guardar» en Mi área.

## No se probó
Pedir cambio desde un Integrante, propuesta de reemplazo, equipos de la reunión (`/cronograma/[id]/equipos/[teamId]`), agregar participantes, corregir participación, cobertura por persona con cambios, disponibilidad del equipo (consultar fechas), vincularse a una persona (ítem 30), recordatorios disparados a mano, intercambios con límites.

## Datos a limpiar
Tarea «Preparar equipos E5», días «Viaje E5» de `imus`, respuestas de `imus` y `juan1` en «Domingo completo»: los borra `--limpiar`.
