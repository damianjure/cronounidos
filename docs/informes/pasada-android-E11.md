# Pasada en Android — E11 «UX» (14/11/2026)

## Parte (a) — Recorrido experto (heurísticas de Nielsen, móvil)

Hecho por mí con lo visto en E0–E10 (Samsung SM-S911B, Chrome). Cada punto remite a la etapa donde se vio.

| Heurística | Lo que funciona | Dónde falla |
| --- | --- | --- |
| 1. Visibilidad del estado | Aviso de «Sin conexión»; «Programada para otro día» al iniciar el vivo; estado «sin cambios pendientes» (E4, E7, E9) | Offline: cabecera «Ingresar» con sesión iniciada; sin hora de última copia (E9). «Publicar» activo sin cambios (E4). Campana «3» sin nombre claro (E10) |
| 2. Lenguaje del usuario | Textos en español rioplatense, mensajes claros de acceso denegado | Jerga en Diagnóstico («p95», «ms»), códigos en historial («control_handover»), invitación en inglés (E1/E8) |
| 3. Control y libertad | Escape cierra las hojas; «Cancelar» en diálogos | «Eliminar nota y respuestas» sin confirmar (E6); guardar actividad deja el diálogo abierto (E4) |
| 4. Consistencia | Mismo patrón de menú ⋯ y hojas | Vocabulario distinto de permisos (rol/nivel/integrante); «Dia/Día» (E2); confirmar «Cancelar reunión» en verde (E4) |
| 5. Prevención de errores | Publicar pide confirmar; cierre del vivo pide casilla | «No puedo» sin motivo no se bloquea (E5); duplicar conserva fecha (E4); plantilla copia personas (E4); programa paralelo crea reunión sin avisar (E4) |
| 6. Reconocer antes que recordar | Estados vacíos con llamada a la acción (repertorio) | Búsqueda de repertorio da 404 (falta `/crono`); «Ceder a…» carga la lista solo al enfocar (E7) |
| 7. Flexibilidad y eficiencia | Atajos en el vivo (mensajes rápidos), instalable como app | Editor: arrastre en táctil pendiente; duplicar solo en el pie |
| 8. Diseño minimalista | Pantallas sin desborde horizontal; carga ~2 s | «Cortar ya» junto a mensajes rápidos (E7); panel de cierre tapa contenido |
| 9. Ayuda ante errores | Mensajes de acceso, «Enlace no válido» con salida | «El registro está en uso…» sin decir dónde (E3); corte de red sin explicar qué se perdió (E7) |
| 10. Ayuda y documentación | Pasos guiados de «Instalar app» | Pasos de instalación visibles para quien no puede instalar (E8) |

**Lo más importante de la UX hoy (para quien opere el domingo):**
1. El vivo con corte de conexión: pierde el control sin poder recuperarlo solo (E7, lo confirmó el dueño con el cable).
2. Acciones destructivas sin confirmación o sin deshacer (nota, «No puedo» sin motivo).
3. Editor: arrastre táctil y diálogos que no cierran tras guardar.

## Parte (b) — Las cinco tareas con personas

Las hace el dueño (y, si se consigue, personas de la iglesia). **Todavía no hechas.** La hoja para registrar cada tarea está en `docs/informes/pasada-android-E11-tareas.md`. Datos listos en la organización de prueba: personas sin equipo («Gustavo Ledesma», «Nora Castro», «Ricardo Sosa») para T4; canciones existentes («Mar sereno», «Luz de la mañana») para comprobar el duplicado de T3.

## No probado
- Las cinco tareas T1–T5 con personas reales.
