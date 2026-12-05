# Equipo (`/mi-area/equipo`): prueba de funcionamiento por rol (05/12/2026)

Probada en local, con datos ficticios, a 360 px. La prueba no corrigió nada; lo corregido después está marcado en cada falla. Los datos de prueba se restauraron al terminar.

**Las medias y menores (3 a 10) se corrigieron el 05/12/2026** y se probaron en pantalla como Admin, Coordinación y Responsable de Música (el envío de invitaciones falla en local: se vio con el aviso de error). «Pantalla» y «Textos» siguen.

## Quién entra

| Rol | Qué ve | Cómo llega |
|---|---|---|
| Admin | Los 10 equipos, tres pestañas | **Sin ningún enlace** (ni menú, ni «Más», ni «Mi equipo») |
| Coordinación | Su equipo; en Disponibilidad, todos | «Mi equipo» › «Gestionar equipo» |
| Responsable de Música | Su equipo, tres pestañas | Menú «Equipo» y «Gestionar equipo» |
| Integrante, Pastor | «No encontramos esta página» | Sin enlace |

## Fallas

### Graves
1. **«Quitar como Responsable» no pregunta y saca a la persona del equipo.** Se probó como Admin: quedó sin ningún acceso a Música (no como Integrante) y el aviso dice «Listo. Si nombraste a alguien, la persona tiene que aceptar…». **Confirmado en la base.** *Corregido el 05/12/2026: pregunta antes de quitar, la persona queda como Integrante y el aviso dice eso.*
*(Corregida el 05/12/2026: las dos cosas van juntas.)*
2. **«Sumar al equipo» y «Quitar del equipo» solo cambian el acceso, no quién integra el equipo.** Al sumar, la persona aparece en «Personas del equipo» pero no queda como integrante (la lista que se usa para consultar y para formaciones). Al quitar, quien ya era integrante desaparece de «Personas» y **se le siguen mandando consultas** de disponibilidad. Alta y baja confirmadas en la base; el envío a una persona quitada, visto en Disponibilidad. Que el recién sumado no recibe consultas se vio en el código, no en pantalla.

### Medias
3. **Invitar a la última persona sin cuenta no confirma nada:** la hoja pasa a «Nadie del equipo queda sin cuenta o invitación».
4. **Disponibilidad, enviar sin fechas:** salen dos avisos, «No se pudo completar el cambio.» y «Elegí al menos una fecha…».
5. **Formación con nombre repetido:** avisa, pero se pierde lo cargado.
6. **Se guarda una formación sin personas** y dice «Formación guardada».
7. **Crear equipo con nombre repetido o en blanco:** solo «No se pudo completar el cambio.», sin decir por qué, y la hoja se cierra.
8. **Coordinación mirando la disponibilidad de otro equipo:** el título no dice cuál, y las pestañas «Personas» y «Formaciones» llevan a Coordinación sin avisar.

### Menores
9. Una invitación «Sin invitar todavía» solo ofrece «Reintentar envío»; no se puede cancelar. (El envío falla en local; en producción no se probó.)
10. «Facultades guardadas» también cuando no cambió nada.

## Lo que funcionó
- Dar y quitar facultades. Crear, editar y archivar reuniones habituales; sin días, lo explica.
- Crear enlace de invitación; queda en la lista.
- Crear y quitar formaciones (quitar pide confirmación).
- Consultar fechas, marcar «Equipo listo», pedir a otro equipo.
- Crear equipo, nombrar Responsable (queda como propuesta) y retirarla, gestión de Coordinación.

## Sin probar
Reactivar habitual, renovar y cancelar invitaciones o enlaces, «Mostrar QR», aceptar una propuesta de Responsable, consultar a una formación, «Agregar a alguien nuevo», escritorio y celular real.

## Pantalla
- Contraste claro y oscuro: sin fallas. Aire: 16 bajo título y pestañas, 8 entre tarjetas.
- Disponibilidad usa dos colores de estado (amarillo y rojo) y el estándar admite uno.
- Formaciones abre con un texto de 315 caracteres fuera de un pliegue (el estándar pide hasta 100).
- Dudas del medidor en Personas: botón principal repetido dentro de las filas de «Equipo listo».

## Flujo
- Quién integra un equipo se maneja en dos lugares (acá y en la ficha de la persona) y no hacen lo mismo (falla 2).
- Las habituales de equipo se gestionan acá o en Ajustes de reuniones según el rol.

## Textos (propuesta)

| Hoy | Propuesta |
|---|---|
| «Una formación es un nombre y las personas…» (315 caracteres) | A la vista: «Un grupo con su función, para consultarlo junto.» El resto en «Cómo funciona» |
| «Listo. Si nombraste a alguien, la persona tiene que aceptar…» | Según lo hecho: «Propuesta enviada.» / «Ya no es Responsable.» |
| «No se pudo completar el cambio.» al crear equipo | «Ya hay un equipo con ese nombre.» |
