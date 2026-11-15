# Pasada en Android · E4 — Armar el programa (14/11/2026)

Admin en el teléfono (411 px). Capturas `E4-*.png` en `docs/informes/pasada-android/`. Reuniones de prueba creadas: «E4 Domingo nuevo» (3 borradores semanales, el primero publicado), su copia (cancelada), «Niños E4» (paralelo) y «E4 Desde plantilla».

## Qué se hizo
Lista del cronograma, nueva reunión con serie y repetición semanal, editor (agregar actividad por tipo, responsables, canciones, encabezado, tiempo libre), guardar, publicar, menú ⋯, duplicar, plantilla, cancelar, programa paralelo, 200 bloques, puestos, vista de lectura y compartir.

## Resultados
| Prueba | Estado |
| --- | --- |
| Nueva reunión: campos, validación, serie, repetición (3 borradores + aviso) | Funciona |
| Agregar actividad por tipo (Alabanza), duración, responsable con sugerencias, canciones en orden | Funciona |
| Encabezado («Nueva sección») y tiempo libre | Funciona |
| Publicar: desactivado sin actividades; confirmación «Se avisará a 1 persona…» | Funciona |
| Cancelar reunión (confirmación y aviso) | Funciona |
| Duplicar como borrador | A medias (misma fecha) |
| Guardar como plantilla y crear desde plantilla | A medias (copia personas) |
| Programa paralelo | A medias (sin aviso) |
| Editor con 200 bloques (1,5 s), puestos (1,1 s) | Funciona |
| Sin desbordes horizontales; consola limpia | Funciona |

## Hallazgos y fricciones
1. **Programa paralelo** crea una reunión aparte y navega a ella sin avisar; la reunión nueva no muestra el vínculo ni vuelta a la principal (ítem 51).
2. **Desde plantilla** copia las personas asignadas sin preguntar (ítem 52). El formulario ofrece «Indicaciones de la plantilla» pero no las personas.
3. **Duplicar** deja la misma fecha y agrega «(copia)»; además la copia entra en la serie con número propio (N.º 4). No pide fecha nueva (ítem 14).
4. **Guardar actividad** deja el diálogo abierto en vista de lectura, sin aviso; hay que cerrarlo (ítems 6 y 8).
5. **Publicar** sigue activo en una reunión «Publicada · sin cambios pendientes» (ítem 17).
6. «Opciones para duplicar» en el menú ⋯ solo salta al final de la página; en la lista no hay duplicar (ítem 13).
7. El botón de confirmar «Cancelar reunión» es verde primario y «Volver» queda enfocado; para una acción irreversible convendría estilo de peligro.
8. En «Personas» de la actividad, la persona no se filtra por el equipo elegido; solo el rol (ítem 7).
9. Sugerencias de personas incluyen «Ricardo Sosa» para «Car» (coincide por subcadena, sin priorizar el inicio).
10. El aviso «Se crearon 3 reuniones…» se queda en la lista hasta recargar sin `?serie=`.
11. Con la serie, «Repetir hasta» crea reuniones borrador con el mismo tipo y hora: bien, pero no hay vista previa de las fechas.

## Arreglos sugeridos (sin aplicar)
1. Avisar al crear un paralelo y enlazar principal ↔ paralelo.
2. Preguntar al crear desde plantilla si copiar personas.
3. Pedir fecha al duplicar y no unir la copia a la serie por defecto.
4. Cerrar el diálogo y mostrar aviso al guardar una actividad.
5. Deshabilitar «Publicar» sin cambios pendientes.
6. Duplicar en el menú de la lista; confirmación en estilo de peligro.
7. Filtrar personas por equipo; ordenar sugerencias por prefijo.

## No se probó
Mover/arrastrar (error conocido en pendientes), subbloques, borrar bloque, notas y predicador oculto, «Qué cambia», PDF y WhatsApp, límite de 200 bloques al agregar, tema/tablet (ítem 9, E12), participantes vs responsables (54), equipo por defecto al asignar (58).

## Datos a limpiar
Reuniones «E4 …», «Niños E4», plantilla «E4 Domingo nuevo», tipo de actividad «Testimonio act (prueba)»: los borra `--limpiar`.
