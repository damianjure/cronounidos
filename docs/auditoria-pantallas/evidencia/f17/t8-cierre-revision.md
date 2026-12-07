# Cierre: revisión con las tres reglas (07/12/2026)

Estado: aprobado («Sí, todo») y aplicado el 07/12/2026; el resultado está al final.

Datos: reunión ficticia local «Domingo completo», con el vivo iniciado y cerrado por RPC y una observación. 360 px.

## Hallazgos

### Fallas de funcionamiento
1. «Ver resumen ›» (pestaña En vivo de una reunión terminada) lleva a «No encontramos esta reunión» a Integrante y Pastor.
2. «Enviar una observación» se ofrece en una reunión terminada y la pantalla responde que ya no se puede (`canSendObservation` solo descarta canceladas).
3. «Servidores» cuenta solo los nombres que el lector puede ver: Admin ve 9, un Integrante de Música ve 1.
4. Cierre de una reunión terminada sin datos de vivo: Integrante y Pastor ven solo el título (callejón sin salida).
5. Guardar una participación recarga arriba de todo; con 20 formularios se pierde el lugar.

### Flujo
- Entradas: solo la pestaña «Cierre». Al terminar el vivo en `/en-vivo/[id]` no hay enlace directo (Reunión › Cierre).
- Repetido en la pantalla: la misma persona en puestos y en participación.
- Repetido en otras pantallas: `/resumen` (atención, puestos, tareas, vivo), `/observacion` (observaciones), `/feedback/admin` (feedback).
- `/resumen` además lo usa Inicio para reuniones próximas: no se puede retirar sin más.
- Sobra después de terminar: «Necesitan atención» (siempre «Nada pendiente»), «Vivo», estados «Pendiente» de puestos.

### Diseño medido (`auditar-diseno.mjs`, claro y oscuro, Admin)
h2 «Para el próximo domingo» en 14 px; tarjeta dentro de tarjeta (Feedback vacío); formularios repetidos abiertos (6, 7 y 4); vacío suelto. Alto: Admin 9854 px, Coordinación 4896, Responsable de Música 3147.

## Por rol

| Rol | Reunión terminada | Antes de terminar | Cancelada | Guardar |
|---|---|---|---|---|
| Admin | Todo, 20 formularios, feedback | Atención, vivo, observaciones | Sin acceso | OK |
| Coordinación | Sin feedback, 5 formularios | Igual que Admin | Sin acceso | OK (invitado) |
| Responsable (Música, Sonido, Multimedia) | Su equipo | Sin acceso / no encontrada en borrador | Sin acceso | OK |
| Integrante de Música | Solo resumen de tiempo | Sin acceso / no encontrada | Sin acceso | No ofrece |
| Integrante de Programa | Atención, vivo, observaciones | Igual | Sin acceso | No ofrece |
| Pastor | Resumen de tiempo y notas propias | Sin acceso / no encontrada | Sin acceso | No ofrece |

## No verificado
Feedback con respuestas cargadas, participantes de grupo, reunión interrumpida, aire (`medir-aire.mjs`, se mide al cerrar los cambios).

## Propuesta

```
‹ Cronograma
Domingo completo
13 de diciembre · Cerró Laura Méndez
[Preparar] [En vivo] [Cierre]
[ recap: duración · actividades · servidores ]
Se pasó de tiempo        (solo si hay)
Para la próxima reunión  (solo si hay)
Participación
  Los confirmados cuentan como presentes. Corregí lo que fue distinto.
  ▸ Música        7 · 1 corregida
  ▸ Multimedia    3
  ▸ Programa      4
  ▸ Invitados     1
Observaciones            (solo si hay)
Feedback del equipo      (solo Admin)
▸ Cómo funciona
```

Cada equipo es un pliegue; adentro, una fila por persona («Hugo Medina · Batería · Trabajó») que abre una hoja con Estado, Nota, Guardar e Historial.

| Antes | Después |
|---|---|
| Cuando termina la reunión. | (se quita) |
| Para el próximo domingo | Para la próxima reunión |
| Necesitan atención · Nada pendiente en esta reunión. | (se quita al terminar) |
| Por equipo | Participación |
| Quien trabajó parte de la reunión también recibe la solicitud de feedback. Si alguien estaba confirmado y no se corrige, cuenta como participante. Podés corregirlo incluso después del cierre. | Los confirmados cuentan como presentes. Corregí lo que fue distinto. (el resto, en «Cómo funciona») |
| No hay participantes registrados. | (se quita el grupo vacío) |
| Vivo · Reunión terminada. Cerró X. Abrir en vivo | Cerró X (bajo el título) |
| Todavía no hay observaciones. | (se quita el bloque) |
| Respuestas identificadas. | (se quita) |
| Todavía no hay solicitudes… Las solicitudes se generan a partir de diez minutos después del cierre de la reunión. | Los pedidos salen 10 minutos después del cierre. |
| Ver resumen › | Ver cierre › (solo a quien tiene algo que ver) |
| Puestos Sin asignar 1 · Pendientes 2 · Confirmados 3 de 6 / Tareas Necesarias hechas 0 de 0 · Sin encargado 0 | 3 de 6 puestos confirmados (tareas solo si hay) |

## Resultado

- Las 5 fallas corregidas y el boceto aplicado.
- Probado con 10 cuentas: reunión terminada, borrador, publicada, cancelada y cerrada sin datos. Guardar desde la hoja como Responsable, Admin y Coordinación: la pantalla no se mueve y reabrir muestra lo guardado.
- Altura a 360 px: Admin 9854 → 1906, Coordinación 4896 → 1631, Responsable de Música 3147 → 1151.
- `auditar-diseno.mjs` con pliegues abiertos, claro y oscuro: 0 fallas, 0 dudas. `medir-aire.mjs`: 8/16/16/16/16/8/8.
- Encontrado y corregido durante la prueba: la hoja reabierta ofrecía el estado anterior; Coordinación podía ver solo el título; la lista de feedback armaba tarjetas dentro de tarjeta; las notas pegaban contra el borde.
- No verificado: feedback con respuestas cargadas en pantalla (sí en prueba automática), participantes de grupo y reunión interrumpida; celular real.
