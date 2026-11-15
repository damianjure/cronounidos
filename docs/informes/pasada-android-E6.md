# Pasada en Android · E6 — Comunicación (14/11/2026)

Teléfono, cuentas `rmus`, `rmulti`, `rsonido` y Inicio de 8 roles (admin, pastor, rprog, iprog, rsonido, rmulti, idos, suplente). Capturas `E6-*.png`.

## Qué se hizo
Pedidos (enviar y responder entre equipos), notas entre equipos (crear, recibir, responder, eliminar), avisos, ensayos (crear), Más, Inicio de cada rol.

## Resultados
| Prueba | Estado |
| --- | --- |
| Pedido de Música a Multimedia; Multimedia responde; Música ve «respondió Andrés Molina» | Funciona |
| Nota a Sonido: llega solo al destinatario; respuesta («Vos»/nombre); solo el autor ve «Eliminar» | Funciona |
| Nota sin equipo marcado: error «Revisá el texto e intentá de nuevo.» | A medias (mensaje impreciso) |
| Eliminar nota y respuestas | **Falla (UX Alta)**: borra sin confirmar |
| Crear ensayo | Funciona |
| Inicio por rol, sin desbordes | Funciona |
| Avisos y Más | Funciona |

## Fricciones de UI/UX
1. «Eliminar nota y respuestas» elimina al instante, a un toque de «Archivar» (ítem 35). Perdí mi nota y su respuesta sin aviso previo.
2. Al enviar una nota sin elegir equipo, el error no dice qué falta («Revisá el texto…»).
3. En «Pedidos» el campo «Para» ofrece el propio equipo (Música→Música) y a los dos Pastores.
4. La reunión de una nota no se preselecciona; queda «Sin reunión» aunque se llegue desde una reunión.
5. Éxito de pedido y nota como franja dentro de la página (ítem 34), sin toast.
6. Inicio de Responsables y Admin muestra «Áreas listas 0 de 6 · Sin empezar» y tres asuntos críticos de la misma reunión: bien, pero no hay filtro por equipo para el Responsable de Programa.
7. El menú tiene más de 12 entradas en «Más» para Admin; «Configuración» e «Inicio» aparecen duplicados.

## Arreglos sugeridos (sin aplicar)
1. Confirmar antes de eliminar una nota (o mover «Eliminar» detrás de «Archivar»).
2. Mensaje específico por campo faltante.
3. Quitar el propio equipo de «Para».
4. Preseleccionar la reunión cuando se llega desde una.

## No se probó
Pastor combinado con otros roles, notas con menciones (que Administración no lea menciones ajenas: pendiente de E10/E11), archivar y desarchivar, vencimiento de avisos, ensayos con equipos invitados y publicar.

## Datos a limpiar
«Ensayo E6», pedido «¿Pueden proyectar la letra…?»: los borra `--limpiar`.
