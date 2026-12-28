# Lectura para una pantalla externa (ProDeck)

Objetivo: una ruta GET de solo lectura, con una clave por iglesia, que devuelve el orden de la reunión publicada y el bloque en vivo.
Rama `feat/lectura-pantalla-externa` (desde `main` de67aec). Entrega `single-pr`, tanda propia (permisos y migración). Pruebas: Vitest + PGlite.

## Specs

- **S1 · Ruta.** «Una ruta GET de solo lectura, por ejemplo /api/pantalla/reunion». «La clave va en el encabezado "Authorization: Bearer <clave>", nunca en la dirección.» «Clave ausente, inválida o anulada: 401, sin explicar cuál de las tres.» «Cache-Control: no-store. La clave no aparece en respuestas ni registros.» «La ruta no escribe nada, y los otros métodos se rechazan.»
- **S2 · Qué reunión.** «la que está en vivo; si no hay, la próxima publicada desde hoy, con la zona horaria de la iglesia. Si no hay ninguna, 200 con "meeting": null.»
- **S3 · Clave.** «Una clave por iglesia, que un Admin crea, regenera y anula desde la app, al lado de la suscripción al calendario si ahí encaja. Se muestra una sola vez, con un botón para copiarla y la dirección que hay que pegar en ProDeck.» **Lugar (L3):** en configuración, Administración › Iglesia. Solo hash en la base, modelo de `calendar_feeds`.
- **S4 · Formato.** `version`, `serverTime`, `meeting{id,title,startsAt,timezone,blocks[{id,name,startsAt,durationSeconds,songs[{title,artist}]}]}`, `live{status,activeBlockId,blockStartedAt,startedAt}`. «"live" es null si la reunión no empezó. "status" es "running", "interrupted" o "finished".» «Los que son solo encabezado no se incluyen.» «activeBlockId siempre es el id de un bloque de la lista, o null.» «Durante el vivo, los bloques son los de la revisión que se está usando, no los de una edición posterior.»
- **S5 · Nunca sale.** «Borradores, notas, indicaciones, nombres de personas o invitados, mensajes, anuncios, archivos, enlaces internos ni datos de otra iglesia. Usá una lista cerrada de campos permitidos».
- **S6 · Carga.** «ProDeck va a consultar cada 5 segundos durante la reunión. Resolvelo con pocas consultas a la base, medí cuánto tarda y decime el número.»
- **S7 · Límites.** «Es solo lectura». «No cambies cómo funciona hoy el calendario, el vivo ni el modo sin conexión.» «No hagas merge, no publiques y no apliques la migración en producción sin mi OK. Probá con datos inventados, nunca con los reales.»

## Tasks

- [x] T1 · S1–S7 (base) · Migración y pruebas de integración · en línea
- [x] T2 · S1, S4, S5 · Ruta, recorte y pruebas · en línea
- [x] T3 · S3 · Tarjeta de Admin en Administración › Iglesia · en línea
- [ ] T4 · S1–S7 · Revisión de permisos (`rls-reviewer`), recorrido local, medición y verificación completa

## Log

- **L1 (28/12/2026) · Pedido del propietario:** las citas de Specs son textuales. Además: «Quiero que otra app mía, ProDeck, pueda leer desde Crono US el orden de la reunión publicada y qué bloque está en vivo.» «Crono no tiene que enviar nada: solo responder.» «Si queda una decisión de producto abierta, preguntame una sola cosa por vez.» Pruebas pedidas: «Clave ausente, inválida, anulada y regenerada», «Una clave de una iglesia nunca devuelve datos de otra», «Un borrador o una edición sin publicar no cambian la respuesta», «La respuesta no contiene ningún campo fuera de la lista», «Sin reunión, próxima publicada, en vivo, interrumpida y terminada», «Cambiar de bloque en el vivo cambia activeBlockId y blockStartedAt», «Solo un Admin puede crear, regenerar o anular la clave», «La ruta no escribe nada, y los otros métodos se rechazan». Al terminar: «Mostrame la ruta funcionando con una reunión inventada, antes y después de cambiar de bloque. Dame la rama y el commit, qué no pudiste comprobar y un ejemplo real de la respuesta, sin la clave».
- **L2 · Supuestos, a confirmar por el propietario:** (a) los bloques internos se incluyen: la clave la da un Admin y solo se pidió excluir los encabezados; (b) solo salen las canciones que Música compartió (DECISIONS, «Canciones en la vista de lectura»); (c) una reunión terminada hoy se sigue devolviendo si no queda otra para hoy; (d) un vivo olvidado sin cerrar deja de contar a las 24 h; (e) quedan afuera las reuniones de equipo y las paralelas, como en el calendario de la iglesia.
- **L3 (28/12/2026) · Corrección del propietario:** «No hay otro lugar para ponerla como en configuración y hacerlo desde ahí en vez de ensuciar la parte esta de diaria que usaríamos, porque no todos van a usar Prodex, entonces me gustaría más ponerla ahí en configuración.» Cambia S3 y T3.
- **L4 · Evidencia:** RED 19 de 19 pruebas sin la migración; GREEN después. Cuatro roturas a propósito (cualquier miembro maneja la clave, sin filtro de iglesia, leer el borrador, encabezado activo): cada una hace fallar solo su prueba. `rls-reviewer`: sin filtraciones; encontró que `activeBlockId` podía apuntar a un encabezado, corregido y con prueba. Recorrido por HTTP y por rol en la app local con una iglesia inventada.
- **L5 · Medición y recorrido final:** contra la compilación de producción local, 152 reuniones inventadas: 48 ms de mediana consultando cada 5 s, 6,3 ms con pedidos seguidos (tabla en `docs/PERFORMANCE.md`). Recorrido por HTTP: 401 sin clave, inventada, anterior y anulada; 405 en los demás métodos; publicada, en vivo, avanzar, interrumpida, reanudada y terminada. Al reanudar, `blockStartedAt` se corre para no contar la pausa. Tarjeta recorrida a 360 px, 1280 px y en oscuro. Falta: ProDeck real, producción y verificación completa (T4).
