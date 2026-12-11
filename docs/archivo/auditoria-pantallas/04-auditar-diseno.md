# Fase 3a · Chequeo automático de diseño · corrida 2 (desduplicada)

Filas ruta·rol·tema medidas: **454** de 454 (360 px, claro y oscuro, `--abrir-pliegues`). Pantallas distintas con hallazgos: **42** de 52 medidas. Hallazgos únicos (misma pantalla, regla, selector y valor contados una vez, sin importar rol ni tema): **117 fallas** y **105 dudas**.

Cómo se desduplicó: cada pantalla se cuenta una vez, resolviendo redirecciones (`/canciones` → `/recursos`); los ids se agrupan como `:id`; rol y tema quedan solo como detalle. Las páginas «No encontramos esta página» no se cuentan como pantalla. Las marcas de primario repetido que solo aparecen al abrir todos los pliegues van como duda. Máximo 12 hallazgos por regla y pantalla en la salida cruda (no se suman los «+N más»).

Corrida 1 (con falsos positivos, conservada): [corrida-1.md](../../auditoria-pantallas/evidencia/f3a/corrida-1.md). Detalle: [detalle.md](../../auditoria-pantallas/evidencia/f3a/detalle.md).

## Falsos positivos corregidos entre corridas

- `espacio-44` marcaba botones `.sr-only` y enlaces de 1 px con opacidad 0 (`.calendar-add`): ahora se ignora lo oculto a propósito (menos de 3 px u opacidad 0).
- `repetido-con-form` marcaba filas de casillas dentro de un formulario ajeno y acordeones cerrados: exige un `<form>` propio por bloque y descarta lo que está en un `details` cerrado.
- `vacio-suelto` marcaba rótulos de fila («Sin asignar» con pastilla, «Sin enlace»): se ignora el «Sin …» que comparte contenedor con otros bloques de texto.
- `boton-primario-unico` contaba primarios deshabilitados (demo) y los de fila (ya cubiertos por `boton-primario-fila`).
- `boton-primario-fila/unico` con todos los pliegues abiertos a la fuerza pasan a duda (en uso real están en acordeones cerrados).
- `vacio-suelto` marcaba líneas de datos «autor · estado» (p. ej. «Sin cuenta vinculada · Pendiente» en `/feedback/admin`): se ignora un texto con « · » fuera de un EmptyState (comprobado a mano; repetida solo esa pantalla).
- `texto-titulo` marcaba los rótulos de grupo de Inicio (14 px por diseño).

## Por regla (hallazgos únicos)

| Tipo | Regla | Hallazgos | Pantallas |
|---|---|---|---|
| duda | espacio-pastilla | 42 | 10 |
| duda | explicativo-largo | 22 | 11 |
| duda | boton-primario-fila | 14 | 9 |
| duda | texto-peso-titulo | 13 | 4 |
| duda | elegir-select | 12 | 6 |
| duda | elegir-casillas | 2 | 1 |
| falla | texto-titulo | 31 | 22 |
| falla | acento-familias | 26 | 7 |
| falla | vacio-suelto | 12 | 9 |
| falla | campo-sin-caja | 12 | 5 |
| falla | estructura-enlace-subrayado | 9 | 5 |
| falla | estructura-tarjeta-en-tarjeta | 8 | 2 |
| falla | elegir-select | 7 | 5 |
| falla | desborde | 4 | 3 |
| falla | texto-peso | 4 | 4 |
| falla | repetido-con-form | 3 | 2 |
| falla | boton-primario-unico | 1 | 1 |

## Por pantalla

| Pantalla | Fallas | Dudas | Roles que la vieron |
|---|---|---|---|
| `/inicio` | 12 | 3 | admin, coordi, integ, pastor, resp, soloVe |
| `/cronograma/:id/personas` | 11 | 12 | admin, coordi |
| `/mi-area/equipo` | 11 | 9 | admin, coordi, integ, pastor, resp, soloVe |
| `/cronograma/catalogos` | 7 | 5 | admin, coordi, integ, pastor, resp, soloVe |
| `/cronograma/:id` | 7 | 6 | admin, coordi |
| `/recursos` | 7 | 3 | admin, coordi, integ, pastor, resp, soloVe |
| `/cronograma` | 5 | 0 | admin, coordi, integ, pastor, resp, soloVe |
| `/en-vivo/:id` | 5 | 0 | admin, coordi |
| `/material/:id` | 5 | 3 | admin, coordi |
| `/personas/:id` | 4 | 1 | admin, coordi |
| `/calendario` | 4 | 0 | admin, coordi, integ, pastor, resp, soloVe |
| `/cronograma/:id/participantes` | 3 | 1 | admin, coordi |
| `/repertorio/:id` | 3 | 4 | admin, coordi |
| `/feedback/admin` | 2 | 0 | admin, coordi, integ, pastor, resp, soloVe |
| `/avisos` | 3 | 3 | admin, coordi, integ, pastor, resp, soloVe |
| `/cronograma/:id/participacion` | 2 | 1 | admin, coordi |
| `/cronograma/:id/cierre` | 2 | 9 | admin, coordi |
| `/cobertura/personas` | 2 | 1 | admin, coordi, integ, pastor, resp, soloVe |
| `/mi-servicio` | 2 | 0 | admin, coordi, integ, pastor, resp, soloVe |
| `/administracion/iglesia` | 2 | 0 | admin, coordi, integ, pastor, resp, soloVe |
| `/confirmaciones` | 2 | 13 | admin |
| `/demo/editor` | 2 | 0 | admin, coordi |
| `/cronograma/:id/puestos` | 1 | 6 | admin, coordi |
| `/cronograma/:id/observacion` | 1 | 1 | admin, coordi |
| `/cronograma/nueva` | 1 | 1 | admin, coordi, integ, pastor, resp, soloVe |
| `/disponibilidad` | 1 | 0 | admin, coordi |
| `/cobertura` | 1 | 2 | admin, coordi, integ, pastor, resp, soloVe |
| `/personas` | 1 | 0 | admin, coordi, integ, pastor, resp, soloVe |
| `/mi-area` | 1 | 0 | admin, coordi, integ, pastor, resp, soloVe |
| `/administracion/reportes` | 1 | 1 | admin, coordi, integ, pastor, resp, soloVe |
| `/administracion/historial` | 1 | 2 | admin, coordi, integ, pastor, resp, soloVe |
| `/administracion/diagnostico` | 1 | 0 | admin, coordi, integ, pastor, resp, soloVe |
| `/notas/:id` | 1 | 0 | admin, coordi |
| `/ingresar` | 1 | 0 | anon |
| `/` | 1 | 2 | anon |
| `/reuniones/:id` | 1 | 0 | anon |
| `/cronograma/:id/resumen` | 0 | 9 | admin, coordi |
| `/cronograma/:id/equipos/:id` | 0 | 1 | admin, coordi |
| `/cronograma/:id/ver` | 0 | 1 | admin, coordi |
| `/pedidos` | 0 | 2 | admin, coordi, integ, pastor, resp, soloVe |
| `/notas` | 0 | 1 | admin, coordi, integ, pastor, resp, soloVe |
| `/demo/sistema` | 0 | 2 | admin, coordi |

## Pantallas sin hallazgos (10)

`/cronograma/:id/compartir`, `/cronograma/:id/en-vivo`, `/cuenta`, `/demo/cronograma`, `/mas`, `/recuperar`, `/registro`, `/respuestas`, `/salida`, `/unirse`

## Redirecciones y 404

Redirecciones (ruta pedida → pantalla final): `/actualizar-clave` → `/ingresar`, `/canciones` → `/recursos`, `/completar-perfil` → `/cuenta`, `/confirmaciones` → `/respuestas`, `/confirmar-enlace` → `/ingresar`, `/cronograma/contenidos` → `/recursos`, `/disponibilidad` → `/mi-servicio`, `/disponibilidad/equipo` → `/mi-area/equipo`, `/pendiente` → `/inicio`, `/repertorio` → `/recursos`

Rutas que respondieron 404 (según el rol): ninguna
