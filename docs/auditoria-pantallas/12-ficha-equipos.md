# Ficha de persona › Equipos (`/personas/[id]`): prueba de funcionamiento por rol (05/12/2026)

Probada en local, con datos ficticios, a 360 px. La prueba no corrigió nada. Los datos de prueba se restauraron al terminar.

**Corregido el 05/12/2026** (sin commit): fallas 1 a 8. Quitar saca de la lista y el acceso; sumar con cuenta da acceso de Integrante; a un Responsable solo lo quita quien puede sacarle el rol (así tampoco se quita a sí mismo). Migración `20261228090000_team_list_and_access_together.sql`, no aplicada al Supabase real.

## Quién entra

| Rol | Qué ve | Qué puede en «Equipos» |
|---|---|---|
| Admin | Todas las fichas | Rol, funciones, quitar, agregar (cualquier equipo) |
| Coordinación | Todas las fichas | Funciones, quitar y agregar en **cualquier** equipo; sin rol |
| Responsable de Música | Solo las de su equipo | Funciones y quitar en Música |
| Integrante | Solo las de su equipo | Nada: filas sin hoja |
| Pastor | «No encontramos esta página» | — |

## Fallas

### Graves
1. **Quitar del equipo a un Responsable (como Coordinación, o el Responsable a sí mismo) lo saca de la lista pero sigue siendo Responsable.** La confirmación dice «Si es Responsable, deja de serlo». La ficha pasa a «Sin equipos». **Confirmado en la base.** Como Admin sí deja de serlo.
2. **Coordinación quita a un Integrante con cuenta y le queda el acceso de Integrante.** La ficha dice «Sin equipos». **Confirmado en la base.** Es el mismo tema que la falla 2 de [11-equipo.md](11-equipo.md): quién integra el equipo y quién tiene acceso van por separado.

### Medias
3. **Cambiar un Responsable a «Solo participa» desde «Guardar rol» no pregunta** (en Equipo ahora sí pregunta).
4. **El Responsable quita a alguien sin cuenta y cae en «No encontramos esta página»**, sin confirmación de que se hizo.
5. **El Responsable puede quitarse a sí mismo** sin que nada le avise que se trata de su propia persona.
6. **Coordinación suma a una persona con cuenta y no le da acceso** al equipo (queda en la lista, sin rol).

### Menores
7. Todo termina en «Operación completada.», también «Guardar rol» sin cambios.
8. La hoja de un equipo muestra dos botones principales («Guardar rol» y «Guardar funciones»).

## Lo que funcionó
- Admin: dar rol de Responsable (admite hasta 4), agregar equipo con rol, quitar del equipo, cancelar la confirmación.
- Responsable: quitar a un Integrante le saca también el acceso.
- Marcar funciones: actualiza la fila y avisa en la hoja.
- Agregar sin elegir equipo no envía.
- «Ver el equipo» lleva a ese equipo.
- Contraste claro y oscuro y chequeo de diseño: sin fallas. Aire: 16 bajo el título, 8 entre tarjetas.

## Sin probar
Cuenta suspendida, quinto Responsable, «Contacto» y «Acceso» de la ficha, ficha de una cuenta sin persona, escritorio y celular real.
