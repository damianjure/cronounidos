# Pasada en Android · E7 — En vivo (14/11/2026)

Teléfono como Admin (control) y Mac (Chrome headless con emulación móvil) como Responsable de Programa (`rprog`) y Responsable de Música (`rmus`). Parte con dedos hecha por el dueño. Capturas `E7-*.png`.

## Qué se hizo
Iniciar, avanzar, mensajes al escenario, ceder el control entre dispositivos, segundo plano, bloqueo de pantalla, corte total (cable) y cierre de «Domingo completo».

## Resultados
| Prueba | Estado |
| --- | --- |
| Iniciar con aviso «Antes de empezar: 2 no disponibles · 13 sin responder» y «Programada para otro día» | Funciona |
| Avanzar actividades; «Quiénes intervienen»; indicación para en vivo | Funciona |
| Mensaje en escenario (chip «Ir cerrando», «Quitar del escenario») | Funciona |
| Responsable de Música sin `operate_live`: «Solo ver…» | Funciona |
| Ceder control: oferta con vencimiento (120 s), la Mac acepta, el teléfono queda «Solo ver» y puede «Tomar el control» | Funciona |
| Detección de conexión perdida de otra persona («perdió la conexión hace 63 s») | Funciona |
| Segundo plano 45 s (HOME): el cronómetro vuelve en hora | Funciona |
| Bloqueo de pantalla (dueño): cronómetro en hora y control conservado | Funciona |
| Corte total (dueño): «Sin conexión: lectura estimada. Operaciones deshabilitadas», cronómetro estimado sigue; no se puede avanzar | A medias |
| Recuperación tras volver la conexión | A medias (ver abajo) |
| Cerrar reunión: casilla de confirmación y resumen | Funciona |

## Hallazgos
1. **Corte total:** la app avisa bien y sigue estimando, pero no encola operaciones y el dueño percibió que perdía el control. Al reenchufar el cable no volvió sola a «En línea»: en esta prueba los túneles `adb reverse` se pierden al desenchufar, así que el servidor de la Mac dejó de ser alcanzable hasta que los recreé; **8 s después de restaurarlos** la app volvió a «En línea» con el control intacto, sin recargar. Conclusión: la recuperación automática funciona; en la prueba real, un corte de red prolongado deja el vivo sin operar y sin aviso de cuándo se reintenta. A confirmar con corte de wifi (no de cable).
2. **«Ceder a…»**: la lista de personas se carga recién al enfocar el selector y solo con el desplegable abierto; en un selector nativo de Android el primer toque puede mostrar solo «Elegir quién recibe». Además incluye a la persona que cede.
3. **Mensajes:** «Cortar ya» está junto a «Estirar 2 min» e «Ir cerrando» (ítem 45); «Mostrar en escenario» se desactiva sin avisar por qué; el mensaje sigue en el panel de la reunión cerrada.
4. **Cierre:** el panel «Cerrar reunión» tapa el contenido (ítem 47) y el resumen dice «23 h 19 min adelantado» por haber iniciado un día antes (ítem 46).
5. Contraste bajo del texto «Quiénes intervienen» y la hora sobre la tarjeta verde oscura de «Lista para iniciar» (ver `E7-iniciar-click.png`).
6. Un Responsable sin permiso de operación ve «Persona asignada · Oración» en lugar del nombre: es coherente con la privacidad, pero no explica por qué.

## Arreglos sugeridos (sin aplicar)
1. Cola mínima o mensaje «reintentando…» en corte; mostrar qué se perdió.
2. Cargar candidatos al abrir «Ceder a…» y excluir a quien cede.
3. Mover «Cortar ya» a una acción separada con confirmación; explicar el botón desactivado.
4. Limpiar el mensaje al cerrar; no sumar «adelantado» de días.
5. Subir el contraste en la tarjeta de inicio.

## No se probó
Suplente del control, interrupción y reanudación, vista escenario como pantalla aparte (ítem 48), «Salir» sin confirmar (ítem 47), cambios durante el vivo, `/reuniones/[id]` («ahora» público), corte de wifi real.

## Datos a limpiar
«Domingo completo» quedó **cerrada** (no se puede reabrir): recargar con `--limpiar --cargar` antes de repetir pruebas que dependan de ella.
