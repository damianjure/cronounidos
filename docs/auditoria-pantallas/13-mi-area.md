# Mi área (`/mi-area`): prueba de funcionamiento por rol (05/12/2026)

Probada en local, con datos ficticios, a 360 px, sobre «Culto de prueba publicado» y el equipo Música. La prueba no corrigió nada. Los datos de prueba se restauraron al terminar.

**Corregido el 05/12/2026** (sin commit): fallas 1 a 4 y 6 a 11 (la 7, solo para indicaciones). La 5 se corrigió después, por decisión del propietario: «Lista» no se acepta con tareas necesarias sin hacer (migración `20261229110000_ready_needs_required_done.sql`). Migración `20261229090000_task_offers_and_close_match.sql`, no aplicada al Supabase real.

## Quién entra

Solo se llega desde Inicio: no está en «Más» ni en «Mi servicio».

| Rol | Entrada en Inicio | Qué puede |
|---|---|---|
| Admin | Filas de cada equipo | Todos los equipos: estado, tareas, indicaciones, restaurar eliminadas |
| Coordinación | Filas de cada equipo y «Mi equipo» | En su equipo, lo de Responsable. En los demás: mirar y proponer tareas |
| Responsable de Música | «Mi equipo» | Estado, tareas, responsable de tarea, propuestas, indicaciones |
| Integrante | Sus tareas | Marcar y reabrir las suyas, «No puedo hacerla», aceptar un encargo |
| Pastor | Ninguna | Por enlace: «Sin equipo asignado» |

## Fallas

### Graves
1. **«Marcar Listo · Coordinación» da error.** En una tarea sin persona que la cierre, la pantalla ofrece el botón y la base lo rechaza: «No se pudo completar la acción…». La pantalla lo ofrece si nadie con cuenta cierra la tarea; la base además exige que **haya** quien la cierre (y sin cuenta). Por el mismo criterio, el «Reabrir» que Coordinación ve en esas tareas fallaría igual (no se tocó).

### Medias
2. **Se puede proponer el encargo a alguien sin cuenta.** Dice «Propuesta enviada a la persona», pero no puede responder; la tarea queda esperando hasta que alguien cancele. «Proponer a» viene además con la primera persona ya elegida.
3. **«Tu próximo paso» muestra tareas ajenas.** Es la primera tarea necesaria sin hacer del equipo, no la de quien mira: Coordinación y Admin la ven como propia. La tarjeta muestra solo el título (el rótulo está oculto a propósito) y no se puede tocar.
4. **Coordinación en un equipo ajeno lee «vos marcás tus tareas»** y no tiene ninguna.
5. **«Cambiar estado» a «Lista» se acepta con tareas necesarias sin hacer** (quedó «Lista» con «1 de 2 necesarias» y una vencida). Falta decidir si es lo buscado.
6. **Cambiar el estado suma historial:** hace falta más de un «Atrás» para volver a Inicio. Marcar una tarea ya se arregló; el resto de las acciones usa el mismo redireccionamiento que el estado (solo se probó el estado).

### Menores
7. Después de cada acción la pantalla vuelve arriba y los pliegues se cierran; al guardar una indicación hay que reabrir el bloque.
8. Con el título vacío aparece el error, pero sigue arriba el «Tarea guardada.» anterior.
9. «Cancelar tarea» y «Eliminar tarea» no preguntan; solo piden motivo.
10. Admin en un equipo sin personas: «El equipo no tiene personas cargadas en el directorio», sin enlace para cargarlas.
11. En el selector de equipos, «Coordinación» queda fuera del orden alfabético.

## Lo que funcionó
- Tareas: agregar (avisa si la fecha ya pasó), marcar, reabrir, cancelar, reactivar, eliminar; Admin restaura y el Responsable no ve las eliminadas.
- «No puedo hacerla», proponer, cancelar la propuesta, rechazar y aceptar el encargo.
- Propuestas de Coordinación: enviar, aceptar y rechazar. El Integrante no las ve.
- Persona que salió del equipo y vuelve en una tarea restaurada: «Reasignar» sin elegir avisa; «Quitar de la tarea» funciona.
- Indicaciones: guardar y vaciar.
- Enlaces: reunión cancelada, inexistente o borrador ajeno avisan; un equipo ajeno abre el propio; sin tareas muestra el vacío estándar.
- Contraste claro y oscuro sin fallas (Responsable e Integrante). Aire: 16 bajo el título, 32 antes de la reunión, 8 entre tarjetas.
- Chequeo de diseño: sin fallas como Responsable; como Integrante marca «Sin personas asignadas» como vacío fuera de formato.

## Segunda pasada (05/12/2026): lo que faltaba

Local, datos ficticios restaurados al terminar. Borrador creado por un Colaborador de Programa ficticio.

**Funcionó**
- Enviar a revisión, bandeja «Borradores esperando aprobación» (Admin y Coordinación; Música no la ve), devolver con motivo (el autor lo ve en el editor y en Notificaciones), reenviar y publicar desde la bandeja, que queda vacía.
- Falla al guardar la fecha límite: avisa, conserva lo escrito y reintentar no duplica la tarea.
- Recordatorios: uno la víspera desde las 17 h y uno al vencer, sin repetir.
- Escritorio (1280): sin desborde. Aire en celular: 16 / 32 / 8.

**Fallas nuevas (sin corregir)**
1. Media: un Colaborador de Programa no tiene cómo proponer tareas a otros equipos. Mi área solo le muestra su equipo y la base le niega los demás.
2. Menor: quien aprueba no ve en Inicio que hay un borrador esperando; Coordinación recibe una notificación y Admin ninguna, solo la bandeja de Mi área.
3. Menor: una reunión terminada no está en Mi área y su enlace dice «No encontramos esa reunión o no tenés permiso para abrirla.».
4. Menor: la notificación de tarea vencida muestra la fecha límite pegada al nombre de la reunión y parece la fecha de la reunión.

## Sin probar
Celular real.
