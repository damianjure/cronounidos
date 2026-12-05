# Inicio y Avisos — revisión con las tres reglas (04/12/2026)

Propuesta. No se cambió código. Datos ficticios en local; 360, 768 y 1280 px; contraste claro y oscuro a 360 px.

## 1. Lo que está roto

1. **Contestar disponibilidad desde Avisos te saca a Mi servicio.** La acción siempre redirige a `/disponibilidad?ok=respuesta`. Con dos fechas hay que volver a mano para la segunda. → Quedarse donde se contestó.
2. **«Publicado» no se lee** en la tarjeta azul de «Próxima reunión» (2,04:1 en claro, 1,08:1 en oscuro). «Agregar a mi calendario», azul sobre azul, tampoco (visto en captura, sin medir).
3. **A quien mandó un pedido le aparece «Te piden una respuesta»** (Admin, con su propio pedido a Música).
4. **El pedido le gana a tu asignación sin confirmar.** El 25/11 se decidió «lo mío primero».
5. **La bienvenida («Primeros pasos», «Ocultar») ocupa «Ahora»** y empuja lo urgente (Coordinación; Pastor apenas confirma).
6. **«10 equipos pendientes» abre uno solo** (Alabanza y Adoración).

## 2. Flujo

**De dónde viene cada cosa**

| Bloque | Sale de | Lleva a | Vuelta |
|---|---|---|---|
| Pedido | Entre equipos | `/pedidos` | no hay |
| Asuntos de la próxima reunión | resumen de la reunión | `/cronograma/…/resumen` | dice «Crono», no «Inicio» |
| Asignación | confirmaciones | Avisos › Confirmar | no hay |
| Disponibilidad | consultas del equipo | Avisos › Disponibilidad | no hay |
| Tarea | Mi área | `/mi-area` | no hay |
| Feedback | reuniones terminadas | Avisos › Feedback | no hay |
| Próximas reuniones | cronograma | `/…/ver` | «‹ Inicio» ✔ |

**Repetido**

- Una asignación se contesta en tres lugares con opciones distintas: Inicio (Confirmar / No puedo), Avisos (suma «Aún no lo sé»), Notificaciones (suma «Proponer reemplazo»).
- Coordinación ve el estado de equipos tres veces en Inicio: «Equipos listos 0 de 10», «10 equipos pendientes» y el pliegue «Equipos».
- La asignación propia aparece en «Para vos» y en «Tus próximas fechas».
- En el feedback, quién lo lee se explica tres veces.
- El menú «Avisos» es `/respuestas`; la campana abre `/avisos`, titulada «Notificaciones», que remite a «Confirmaciones».

**Callejones y vacíos**

- Pastor: el pliegue «Próximas reuniones», sin número, abre «No hay más reuniones próximas».
- `/pedidos`, `/mi-area`, `/confirmaciones`, `/mi-servicio` y `/feedback/admin` no tienen «‹ destino».
- Ningún enlace llevó a «no encontrado» ni «sin permiso».

## 3. Estándar de pantalla (medido)

- Enlaces subrayados sueltos: reuniones en «Próximas», «Ver la tarea», «Ver los N pendientes ›», «‹ Inicio» en Pendientes.
- Pendientes: 24 px bajo el título (van 16).
- Avisos: 0 px entre «Estás al día», «Responder por otras personas» y «Ya respondidas»; igual bajo «Marcar mi disponibilidad» y «Enviar feedback».
- La caja de comentario del feedback casi no se ve (1,32:1; mínimo 3:1).
- Título de la tarjeta destacada con un nivel que mide 20 px donde la regla pide 28.
- «Coordinación», fila «Invitar a tu equipo» de 32 px a 768 y 1280 (mínimo 44).
- A 360 px el contador de «Feedback» queda cortado.
- «No puedo» se ve como un desplegable, no como un botón.

## 4. Boceto de Inicio

```
Hola, Ines
Inicio                         [Crear reunión]

AHORA   (una sola; orden: en vivo › lo mío › pedidos e invitaciones › equipo)
┌ DOM 13  Culto · 10:00 · Guitarra ┐
│ [Confirmar]  [No puedo]          │
└──────────────────────────────────┘
PARA VOS (3)
  pedido · disponibilidad · tarea
  Ver los 5 pendientes            ›   ← fila, no enlace
TUS PRÓXIMAS FECHAS
DESPUÉS
  ▸ Próximas reuniones · 2            ← oculto si está vacío
  ▸ Primeros pasos                    ← la bienvenida baja acá
  ▸ Equipos · 0 de 10 listos          ← único lugar, además de «Ahora»
```

Avisos no cambia de disposición: se arreglan el redirect, el aire y las filas.

## 5. Textos

| Dónde | Antes | Después |
|---|---|---|
| Avisos, vacío | «Estás al día» + «Nada para responder.» + «Cuando te asignen o te pregunten algo, lo ves acá.» | «Estás al día» |
| Confirmar | «Si no podés, tu puesto queda libre y Coordinación busca a otra persona.» | Solo al abrir «No puedo» |
| «Aún no lo sé» | «Te vamos a recordar 7 y 2 días antes de la reunión. Podés confirmar o avisar que no podés cuando quieras.» | «Te recordamos 7 y 2 días antes.» |
| Feedback | «Los campos marcados con * son obligatorios.» | Se borra |
| Feedback | «Comentario opcional (máximo 500 caracteres)» | «Comentario (opcional)» |
| Feedback, menciones | «Quien menciones podrá leer todo tu envío. Si no mencionás a nadie, solo lo leen administración y vos.» | «Lo leen administración, vos y a quien menciones.» |
| Feedback, pie | «Lo leen administración y vos; si mencionás con @…, pero la podés volver a leer acá.» | «No se puede editar después de enviar.» |
| Feedback, aviso | «No incluyas contraseñas… El borrador permanece solo mientras esta página siga abierta.» | A «Cómo funciona» |
| Inicio, equipos | «10 equipos pendientes» | Se borra (queda «Equipos listos 0 de 10») |
| Notificaciones | «Cambiar en Confirmaciones» | «Cambiar en Avisos» |
| Inicio | «Invitación a ensayo» y «ver este ensayo» | Igual por ahora: «ensayo» es otro tema |

## 6. Prueba por rol

| Rol | Probado | Resultado |
|---|---|---|
| Admin | Carga, pliegues, todos los enlaces | Ve su propio pedido como pendiente |
| Coordinación | Enlaces, «Ocultar», «No puedo», historial | Funcionan; bienvenida tapa lo urgente; «Publicado» ilegible |
| Responsable de equipo (Música) | Carga, pliegues, enlaces, «Ya respondidas» | Pedido primero; aire en 0 |
| Integrante | «Aún no lo sé», «Confirmar», disponibilidad, feedback vacío y enviado | Guarda bien; disponibilidad redirige mal; Inicio sigue diciendo «Pendiente» tras «Aún no lo sé» |
| Pastor | «No puedo» y «Volver», «Confirmar» desde Inicio, enlaces | Guarda; después aparece la bienvenida |

La cuenta «Integrante» de prueba es en realidad colaboradora de Música: falta probar con un integrante sin ningún cargo.

## 7. No verificado

Reunión en vivo; invitación de equipo, a ensayo y propuesta de Responsable; «Deshacer»; «No disponible»; menciones en el feedback; reuniones canceladas o en borrador dentro de Avisos; errores de lectura; las acciones dentro de las pantallas de destino. La revisión es **parcial** en esos puntos.

## 8. Segunda pasada: lo que faltaba probar (04/12/2026)

En local, con datos ficticios y 360 px. No se cambió código.

**Fallas encontradas**

1. Aceptar «Te propusieron como Responsable» puede decir «Listo: ahora sos Responsable» sin haber hecho nada: si quien propuso ya no puede nombrar, la base cancela la propuesta sin error y la app muestra éxito.
2. Con una propuesta o invitación pendiente, Inicio pide responder y Avisos dice «Nada para responder».
3. Si falla la lectura de asignaciones, Avisos › Confirmar muestra el error y, a la vez, «Estás al día».
4. Si falla la lectura de tareas o de feedback, Inicio las omite sin avisar; en Avisos › Feedback se cae la página entera.
5. Reunión en vivo: quien no edita llega desde Inicio a la preparación, no a la vista en vivo (solo el título se toca).
6. Al marcar una tarea lista, el mensaje dice «Cierre actualizado».
7. Después de actuar en Mi área, volver a Inicio pide dos «Atrás».

**Funcionó**

Integrante sin cargo (Inicio, Avisos, Notificaciones); aceptar y rechazar invitación a equipo, a ensayo y propuesta de Responsable (con quien propone vigente); «No disponible»; menciones en el feedback; reunión cancelada (aviso, sin pendientes); responder un pedido; marcar una tarea; proponer reemplazo; marcar leídos; marcar días; bajar el calendario; error de lectura en asignaciones, pedidos, disponibilidad y estado de equipos.

**A confirmar con el propietario**

- Un integrante sin cargo ve en «Próximas reuniones» una reunión en borrador de su equipo.
- Aceptar y rechazar invitaciones no pregunta en un modal, a diferencia de responder un turno.

**Sigue sin probar:** asignaciones sobre una reunión en borrador, la invitación de ingreso por correo y el recorrido como Responsable de un reemplazo en vivo. Una reunión en vivo con otra de fecha anterior pendiente no toma «Ahora» (solo se da con datos de prueba o dos reuniones el mismo día; no confirmado).

### Arreglos de las fallas 1 a 7 (04/12/2026)

Todas corregidas. En pantalla (360 px, local) se probaron la propuesta cancelada desde Avisos, la barra «Ver en vivo», marcar una tarea y volver con un «Atrás»; los errores de lectura, con pruebas automáticas. Los pedidos siguen contestándose en Pedidos: Avisos no los muestra.

Decidido después: el borrador queda visible para el integrante sin cargo, y las invitaciones preguntan en el modal (probado en Inicio y Avisos con la propuesta de Responsable).
