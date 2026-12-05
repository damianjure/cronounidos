# Nueva reunión (`/cronograma/nueva`): prueba de funcionamiento por rol (04/12/2026)

Probada en local, con datos ficticios, a 360 px. **Las tres fallas graves se corrigieron el 04/12/2026 y las menores 4 a 7 el 05/12/2026**; el texto de abajo describe lo que se encontró. Lo marcado **confirmado** se verificó en la base o en lo que el navegador envió.

## Quién entra

| Rol | Qué ve |
|---|---|
| Admin | «Nueva reunión», formulario general |
| Coordinación | «Nueva reunión» con «General» y «De mi equipo» |
| Responsable de Música | «Nueva reunión de equipo» |
| Integrante, Pastor | «No encontramos esta página» |

El botón «‹» respeta el origen (probado desde Calendario) y la fecha recibida.

## Fallas

### Graves

1. **Un error borra lo elegido en las listas y la reunión se crea sin eso. Confirmado.** Tras cualquier error, «Reunión habitual», «Tipo» y «Plantilla» vuelven a «Sin…» sin avisar. Al tocar «Crear otra reunión» o «Crear igual», se envían vacíos y la reunión nace sin habitual, sin tipo y sin plantilla. La fecha, la hora, el título y los equipos sí se conservan.
2. **Elegir la reunión habitual no trae su horario. Confirmado.** Con «Ensayo de Música · 20:00» el formulario queda en 10:00 y se guarda a las 10:00. «Cómo funciona» promete «Trae su horario y sus respuestas».
3. **«Reunión habitual» más «Repetir cada semana» ignora la habitual. Confirmado.** Las tres reuniones creadas quedaron sin reunión habitual y sin aviso.

### Menores

4. Una reunión de equipo repetida el mismo día y hora se crea sin avisar (la general sí avisa).
5. Se acepta una fecha pasada (probado 05/01/2020) sin avisar.
6. El aviso de mismo inicio dice «abrila desde Cronograma» y no ofrece enlace; el de duplicado sí.
7. El aviso rojo queda debajo de «Repetir», lejos del bloque con las opciones.

## Lo que funcionó

- Campos obligatorios: no deja enviar vacío.
- Duplicado desde una habitual: ofrece ver, crear otra o cancelar.
- Mismo inicio: pide «Crear igual».
- Repetir con equipos: lo rechaza y explica. Más de 12 fechas: lo rechaza.
- Equipos y nombre de serie se guardan.
- Reunión de equipo: título propuesto, 20:00, invitación enviada.

## Pantalla

- Aire, contraste (claro y oscuro) y `auditar-diseno`: sin fallas. Sin desborde.
- Mide unas dos pantallas de alto (1639 px a 360 px de ancho).
- A la vista: los 10 equipos ocupan casi media pantalla, y «Título», que es obligatorio, queda después de las tres preguntas.
- Las preguntas «1 ·» y «2 ·» quedan pegadas a su campo.

## Textos

| Hoy | Propuesta |
|---|---|
| «Trae su horario y sus respuestas.» | Dejarlo y cumplirlo (falla 2) |
| «… Elegí una: abrila desde Cronograma o marcá «Crear igual».» | «Ya hay una reunión a esa hora.» con enlace «Ver» |

## Sin probar

Aviso del día de Alabanza, plazos vencidos de una plantilla, radios «Copiarlas / Empezar vacías» tras un error, selector de equipo con más de un equipo propio, «Reintentar» de las respuestas, escritorio y celular real.
