# Plan antes de los testers

Aprobado por el propietario el 29/12/2026, sobre bocetos. Sale de cuatro revisiones hechas ese día en la copia local con cuentas ficticias: el editor, las cargas por rol, quién ve qué y qué pasa cuando algo cambia después de publicar. Dos revisores leyeron el borrador («aprobar con cambios») y sus correcciones ya están acá.

Las decisiones que lo sostienen están en [DECISIONS](DECISIONS.md#plan-antes-de-los-testers--29122026). La reunión de prueba del 3/1/2027 se mueve: la fecha nueva la elige el propietario.

## Cómo se trabaja

- Cada entrega se prueba por rol en la app local y se sube por separado. Las que tocan la base llevan revisión de permisos y el OK del propietario antes de aplicarse en la real.
- Antes de las entregas 2, 3, 4 y 8 hace falta contar datos en la base real, solo para leer y con el OK del propietario.
- Lo que cambie una regla de pantalla se registra en `DESIGN.md` o [DESIGN-PANTALLAS](DESIGN-PANTALLAS.md) en la misma entrega.

## Entregas

### 1. Lo que la app dice y no es cierto (sin cambios en la base)

- La cobertura se relee al publicar: hoy sigue «Todo cubierto» aunque todos volvieron a pendiente.
- «Cambió el día: antes era…» en Bandeja › Responder y en la reunión.
- «Nota privada», «Nota interna» e «Indicaciones de la actividad» son el mismo campo: pasa a «Nota para el equipo» y dice quién la lee.
- Datos falsos: equipos ajenos con «1 integrante · 0 roles», Contenidos vacío que dice «Completo», Cobertura sin puestos que dice «Todo confirmado».
- Actividades en simultáneo en minutos, y la frase «No aparece en En vivo.».
- Setlist: el nombre de la canción en su propio renglón.
- Textos: cancelar dice a quién avisa; la cuenta muestra todos los equipos; Personas y En vivo cuentan igual.
- «Datos de la reunión» debajo del título en el celular; zona horaria escondida mientras haya una sola; más ancho para el nombre de la actividad.
- Un nombre para cada cosa: **rol** (Responsable, Integrante), **función** (lo que alguien sabe hacer) y **puesto** (el lugar a cubrir en una reunión); «en simultáneo» en lugar de «paralela». «Programa paralelo» no cambia: es otra cosa, una reunión hija con su propio vivo.
- «Reuniones habituales» vacía explica para qué sirve, y la página de contenido de un equipo deja de fallarle a un Integrante que asigna.

### 2. Pedidos y respuestas (migración)

- «Pedir {puesto}» le llega solo al Responsable; si el equipo no tiene Responsable con cuenta, a Coordinación.
- Se cierra al cubrirse el puesto por cualquier camino y vuelve si esa persona se baja.
- La respuesta se lee en el aviso. Quien salió del equipo deja de leer los pedidos viejos.

### 3. Notas al equipo (migración)

- El Responsable lee siempre las notas nuevas y los mensajes en vivo a su equipo. Las escritas antes del cambio no se abren.
- Si no la va a leer nadie, se avisa antes de enviar.

### 4. Consultas y formación (migración)

- La consulta «¿Podés el…?» deja de mostrarse si no queda ninguna reunión viva ese día; si la reunión cambió de día, la pantalla ofrece volver a preguntar. Los «Puedo» ya dados no se borran.
- La formación muestra quién ya tiene puesto y no le pregunta.
- Aviso al Responsable cuando responden: un solo renglón por consulta, que se actualiza, sin correo.
- Disponibilidad en un solo formulario: «Días puntuales» o «Un mes entero».

### 5. Bajas (migración y un tipo de correo)

- Al sacar a alguien del equipo, un solo aviso por persona, con la lista de puestos y el enlace a cada uno, y un solo correo al Responsable. Hoy son uno por puesto.
- Orden: primero el código que sabe leer el aviso nuevo, después la migración.

### 6. Ficha de la persona (migración chica)

- «Nota interna» y cumpleaños, visibles y editables. Antes de habilitar la edición, la lectura tiene que distinguir un error de un dato vacío: hoy guardar vacío borra.
- Estado de la invitación, también para el Coordinador.

### 7. Ficha de la actividad y Ejemplo

- Una pestaña según el tipo (Canciones, Mensaje, Anuncios); también aparece si ya hay contenido cargado.
- «No le llega aviso» en partes, simultáneas y predicador, con «Sumar a quienes conducen» cuando se puede.
- Campos personalizados: se definen solo en Ajustes. Los ya cargados se conservan.
- Un solo aviso de faltantes.
- Los minutos de cada tipo arrancan con los de la última reunión.
- «Ejemplo» pide fecha y hora y crea la reunión.

### 8. Canciones (migración, en dos pasos)

- Una sola lista: el Setlist. Primero el editor la muestra en lectura; después se saca la carga vieja. El editor sigue enviando las canciones ya cargadas para no perderlas.
- Si Música no tiene Responsable con cuenta, carga el Coordinador. «En qué parte se toca» pasa al Setlist. Copiar una reunión no copia canciones.
- Grupos y especiales en un solo lugar. Los carga quien canta; si no tiene cuenta, el Responsable de Música o el Coordinador, cualquiera de los dos. «Falta la letra» les aparece a ambos hasta que uno la carga; la canción se puede guardar sin letra.
- Un solo «Guardar» por pestaña en la canción. Recursos: la próxima reunión arriba, las demás en una fila y las pasadas plegadas.

### 9. Sumar gente (migración)

- Una sola hoja «Agregar persona». El Coordinador pide y el Responsable confirma; ahí sale la invitación. Equipo sin Responsable: confirma Admin.
- Se construye sobre «Pedir alta», que ya existe. Las invitaciones ya enviadas siguen valiendo.

## Después de los testers

- Unir la formación con la reunión habitual.
- Mostrar las partes de una actividad en filas cortas.

## Sin comprobar

- Correos y avisos al teléfono reales, un celular real y un lector de pantalla.
- La base real: cuántas reuniones tienen canciones solo en el programa, cuántos pedidos viejos quedan abiertos y si ya hay notas internas guardadas.
