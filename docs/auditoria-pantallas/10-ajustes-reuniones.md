# Ajustes de reuniones (`/cronograma/catalogos`): prueba de funcionamiento por rol (04/12/2026)

Probada en local, con datos ficticios, a 360 px. **Las dos fallas graves se corrigieron el 04/12/2026**; el texto de abajo describe lo que se encontró. **Las medias y menores (3 a 8) se corrigieron el 05/12/2026** y se probaron en pantalla como Admin. Quedan «Textos» (salvo decir qué dato falta) y «Sin probar».

## Quién entra

| Rol | Qué ve y qué puede |
|---|---|
| Admin | Todo. Entra por Cronograma › «⋯». Puede editar todas las habituales |
| Coordinación | Todo; las habituales de otros equipos, solo lectura. Crea generales o de «Programa» |
| Responsable de Música, Integrante, Pastor | Sin enlace; con la dirección, «No encontramos esta página» |

Como Admin funcionan: crear, renombrar y eliminar tipos de reunión; crear, editar, archivar y reactivar habituales; renombrar, actualizar, aplicar y eliminar plantillas; crear, renombrar y eliminar tipos de actividad; eliminar plantillas de bloque. Como Coordinación se probó crear y eliminar tipos, crear una habitual general y renombrar, actualizar y eliminar plantillas.

## Fallas (vistas en pantalla)

### Graves
1. **«Actualizar plantilla» pisa la plantilla sin preguntar.** Se elige una reunión, se toca el botón y el contenido anterior se reemplaza. No hay forma de volver.
2. **Un campo escrito y no agregado se pierde.** En un tipo de actividad, si se completan «Identificador» y «Etiqueta» y se toca «Crear tipo» sin «Agregar campo al tipo», el tipo se crea sin el campo y dice «Cambio guardado».

### Medias
3. **Los errores de «Tipos de actividad» aparecen en la pestaña «Reuniones»** (nombre repetido y «otro cambio modificó este registro»). Eliminar una plantilla de bloque también deja en «Reuniones».
4. **Ante un error la hoja se cierra y se pierde lo escrito.** El aviso queda arriba de la pantalla.
5. **«Los datos enviados no son válidos»** no dice qué falta: habitual sin días, nombre en blanco, «Crear borradores» sin elegir reuniones.
6. **Se aceptan dos habituales con el mismo nombre, días y hora** (los tipos sí se rechazan).

### Menores
7. «Cambio guardado» sigue después de recargar.
8. Entrando desde «Nueva reunión» («Crear una en Ajustes de reuniones»), la vuelta dice «‹ Cronograma». (Visto en el código.)

## Sin probar, visto en el código
- Aplicar una plantilla «Sin actividades» deja la reunión elegida sin actividades (la función arma el contenido solo con el de la plantilla). Solo pide marcar «Voy a revisar los borradores».
- Eliminar un tipo de actividad en uso.

## Lo que funcionó
- Eliminar siempre pide confirmación y «Cancelar» no borra.
- Un tipo de reunión en uso no se elimina y lo dice.
- Dos personas editando el mismo tipo: la segunda recibe el aviso de conflicto.
- El identificador de campo inválido se explica en el lugar.
- «Atrás» del navegador con la hoja abierta la cierra.

## Pantalla
- Contraste claro y oscuro y `auditar-diseno`: sin fallas. Aire: 16 bajo título y pestañas, 8 entre tarjetas.

## Flujo
- Se entra solo desde Cronograma › «⋯» y desde «Nueva reunión» sin habituales.
- Las habituales de un equipo también se gestionan en Equipo (repetido a propósito).
- Las plantillas se crean en el editor, no acá; lo dice «Cómo funciona».

## Textos (propuesta)

| Hoy | Propuesta |
|---|---|
| «Plantillas de bloque» (acá y en el botón del editor) | «Plantillas de actividad»: la app ya dice «actividad» |
| «Los datos enviados no son válidos.» | Decir cuál: «Elegí al menos un día», «Escribí un nombre», «Elegí una reunión» |
| «Guardar nueva versión del tipo» | «Guardar cambios» |
| «Se reemplaza su contenido. Hasta 20.» | «Se reemplazan las actividades de las reuniones elegidas. Hasta 20.» |
