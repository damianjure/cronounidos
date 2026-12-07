# Pantallas largas: Catálogo y Contenido de un equipo

Rama `feat/pantallas-largas`. Entrega: un PR. Tests: `npm test`, E2E autenticados sobre una base descartable (`E2E_SUPABASE_WORKDIR`). Wireframes aprobados: `docs/auditoria-pantallas/wireframes-pantallas-largas/`.

## Specs

- S1 Contenido de un equipo: un pliegue cerrado por momento (nombre + «Nota cargada · 1 responsable · 1 enlace» o «Sin cargar»), de a uno abierto; el momento recién guardado queda abierto; si hay uno solo, abierto.
- S2 Dentro: Nota interna, campos, «Responsables» con «+ Persona» plegado, «Enlaces» con «+ Enlace» plegado. Las explicaciones van una sola vez en «Cómo funciona».
- S3 Volver «‹ reunión» (no a la lista). Las pestañas Preparar / En vivo / Cierre se conservan (supuesto: el dibujo las omitió; regla vigente en tests).
- S4 Catálogo: chips Series · Anuncios · Mensajes · Recursos (un tipo por vez, abre Anuncios), contador y «+ <tipo>», filas cerradas con su uso, 20 y «Ver más». Guardar, borrar o subir vuelve al mismo tipo.
- S5 Canciones se edita solo en Recursos › Canciones: «Datos de la canción» (nombre, artista, BPM, enlaces, activa) y eliminar, para quien antes podía (`can_edit_meetings`). Quien podía agregar desde el catálogo sigue pudiendo. Se quita «Gestionar».

## Tasks

- T1 (S1–S3) inline — hecho; RED/GREEN en `team-notes-page`, suite 5585 ok; E2E pendiente
- T2 (S4–S5) inline — pendiente
- T3 Roles, medición a 360 claro/oscuro, E2E, DESIGN/PENDIENTES/STATUS — pendiente

## Log

- L1 (07/12/2026) Pedido: «Después seguí con las pantallas largas» → «Dame wireframes de alta fidelidad para verlo.» → «Aprobados».
- L2 Wireframes mostrados con la pregunta «¿Los apruebo así y los programo, o querés cambios?»; incluyen mover la edición de canciones a «Canciones».
