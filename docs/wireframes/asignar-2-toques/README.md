# Asignar personas con menos toques (etapa 3)

**Aprobada por el propietario el 12/12/2026** (segunda versión). No hay código de la app cambiado y `DESIGN.md` se actualiza en el mismo cambio que lo construya.

- Maqueta: [index.html](index.html) · imagen: [asignar-2-toques.png](asignar-2-toques.png) (la carpeta conserva el nombre de la primera versión).
- Origen: `docs/PLAN-ARMAR-REUNION.md`, etapa 3 y hallazgo 4.
- «Hoy» está **dibujado desde el código**, no es una captura. Nombres ficticios.

## Acordado con el propietario (12/12/2026)

1. **Cada responsable carga su equipo.** Coordinación mira qué falta y lo pide; no carga personas en principio.
2. **Confirmar antes de asignar** (3 toques): no hay aviso por un roce. Reemplaza la idea de 2 toques del plan.
3. Si nadie preguntó quién puede, no se muestran grupos: se dice y se ofrece «Preguntar quién puede».
4. Coordinación tiene un botón aparte: «Pedirle que pregunte» o «Pedirle que complete».
5. En un caso excepcional Coordinación asigna en un equipo con responsable, **avisando al responsable**.
6. No suma gente a un equipo con responsable. Sin responsable, lo maneja Coordinación.
7. Invitados o ayudantes del día, sin cuenta, se anotan en la actividad y los confirma Coordinación.

## Toques

Contados como en el plan: 1 por botón o campo, 2 por elegir en una lista. No están medidos en pantalla.

| Caso | Hoy | Propuesta |
| --- | --- | --- |
| Asignar o reemplazar | 5 | 3 |
| Con una ausencia (más escribir el motivo) | 6 | 4 |
| 10 personas | 50 | 30 |
| Asignar con nota | 6 | 6 (la nota pasa al puesto ya asignado) |

## Qué existe y qué hay que construir

Leído en el código, sin probar en la app.

| Cosa | Estado |
| --- | --- |
| Pedirle al responsable | **Se puede reusar «Pedidos»** (`create_request` a un equipo, ligado a la reunión; avisa a responsables e integrantes del equipo). Faltan los dos botones con el texto ya puesto |
| Quién puede usar ese pedido | Administración, Producción, Pastor y responsables de equipo (incluye Programa). Un integrante de Programa sin ese nivel, no |
| Saber si el equipo preguntó | Sí (`team_availability` del día); la fecha en que preguntó hay que sumarla a la lectura |
| Aviso al responsable al asignar como excepción | **No existe.** Hay que construirlo |
| Invitado sin cuenta con confirmación | **Existe:** «Participantes» (persona sin cuenta; confirma el Coordinador de reunión). El «Invitado» del editor es otra cosa: solo un nombre, sin confirmación |
| «Sumar al equipo» en un equipo sin responsable | El permiso existe (`can_edit_team_roster`); falta la fila en la hoja. No está dibujada |

Permisos: la base hoy deja a Coordinación asignar en cualquier equipo. La propuesta **no lo bloquea**: cambia lo que la pantalla ofrece primero y suma el aviso. Pastor no asigna.

## Revisión de flujo

**Parcial:** hecha leyendo código, sin probar ningún rol.

- **Entradas** a Personas sin cambios; el ancla `#puesto-{id}` se conserva.
- **Repetido:** «Sin asignar» + «Vacante», la nota en dos lugares y la casilla junto a «Guardar».
- **Otras pantallas** con la misma elección (Reemplazos, Responsables de actividad, editor) quedan fuera de esta etapa.
- **A resolver al construir:** la vista de Coordinación tiene que convivir con la de quien además es responsable de un equipo (su equipo se ve como responsable).

## Datos de cada fila

| Dato | ¿Existe hoy? |
| --- | --- |
| Dijo «puedo» / ofreció el día / ausencia | Sí, ya llega a la pantalla |
| Contestó que no | Sí en la base (`team_availability`); la pantalla hoy solo usa los «puedo» |
| Ya tiene otro puesto en esta reunión | Sí, sale de los puestos que la pantalla ya lee (solo de equipos que la persona que asigna ve) |
| **Ocupada en otro equipo a esa hora** (propuesto) | **No antes de asignar.** Los cruces se calculan después. Hace falta una lectura nueva en la base |
| **Última vez** (propuesto) | **No.** Hace falta una lectura nueva en la base (migración y revisión de permisos) |

«Quien hace más que no sirve primero», del plan, depende de «última vez». Sin ese dato, cada grupo queda en orden alfabético.

## Qué queda protegido y qué no

- **Ausencias:** la base rechaza sin motivo, igual que hoy.
- **Cambios de otra persona:** igual que hoy (versión de la reunión y respuesta esperada).
- **Solapamientos:** la base no impide asignar; se listan después. No cambia.
- **Dejar un puesto otra vez vacante:** sigue sin poder hacerse; por eso se confirma antes.

## Si se aprueba, al construir

- La casilla obligatoria se reemplaza por el botón de confirmar; actualizar las pruebas que la tildan.
- El aviso al responsable toca avisos y base: migración y revisión de permisos.
- Falta dibujar: tema oscuro, equipo sin personas, lista larga (más de 12 pide buscador) y errores en la hoja.
