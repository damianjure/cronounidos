# Fase 3a · Chequeo automático de diseño · 360 px, claro y oscuro

Filas ruta·rol·tema medidas: **454** (esperadas 454). Hallazgos: **1322 fallas**, **402 dudas** (cuentan también las repetidas entre rutas, roles y temas). Máximo 12 por regla y pantalla; el resto aparece como «+N más».

Evidencia cruda: `evidencia/f3a/<bloque>-<rol>-<tema>-auditar.jsonl`; detalle completo (una fila por hallazgo): `evidencia/f3a/detalle.md`. Con `--abrir-pliegues`. Control negativo de `medir-contraste`: detectó un gris claro inyectado (1,61:1 < 4,5:1).

## Por regla

| Tipo | Regla | Hallazgos |
|---|---|---|
| duda | espacio-pastilla | 198 |
| duda | texto-peso-titulo | 76 |
| duda | explicativo-largo | 60 |
| duda | elegir-select | 44 |
| duda | boton-primario-fila | 20 |
| duda | elegir-casillas | 4 |
| falla | boton-primario-fila | 480 |
| falla | boton-primario-unico | 202 |
| falla | vacio-suelto | 166 |
| falla | texto-titulo | 152 |
| falla | espacio-44 | 86 |
| falla | acento-familias | 74 |
| falla | estructura-enlace-subrayado | 50 |
| falla | campo-sin-caja | 50 |
| falla | texto-peso | 16 |
| falla | estructura-tarjeta-en-tarjeta | 16 |
| falla | elegir-select | 14 |
| falla | desborde | 10 |
| falla | repetido-con-form | 6 |

## Por ruta (fallas / dudas, sumando roles y temas)

| Ruta | Fallas | Dudas |
|---|---|---|
| `/recursos` | 314 | 0 |
| `/canciones` | 314 | 0 |
| `/calendario` | 140 | 0 |
| `/cronograma/f8ff3c35-bd1b-4ea8-aa53-134dfe536898/personas` | 64 | 40 |
| `/cronograma/contenidos` | 56 | 0 |
| `/cronograma/f8ff3c35-bd1b-4ea8-aa53-134dfe536898/puestos` | 34 | 64 |
| `/inicio` | 32 | 20 |
| `/cronograma/f8ff3c35-bd1b-4ea8-aa53-134dfe536898` | 32 | 28 |
| `/mi-area/equipo` | 30 | 12 |
| `/cronograma/catalogos` | 28 | 16 |
| `/pendiente` | 26 | 12 |
| `/en-vivo/f8ff3c35-bd1b-4ea8-aa53-134dfe536898` | 20 | 0 |
| `/personas/294a69b0-b3ad-4dc8-ab92-472428c83e07` | 16 | 2 |
| `/feedback/admin` | 14 | 0 |
| `/confirmaciones` | 14 | 30 |
| `/cronograma` | 12 | 0 |
| `/disponibilidad` | 12 | 0 |
| `/administracion/reportes` | 12 | 2 |
| `/administracion/diagnostico` | 12 | 0 |
| `/administracion/iglesia` | 12 | 0 |
| `/cobertura/personas` | 10 | 2 |
| `/repertorio/1d9fff92-3089-4ccd-a59c-b05c1a6f97d4` | 10 | 12 |
| `/material/f8ff3c35-bd1b-4ea8-aa53-134dfe536898` | 10 | 6 |
| `/administracion/historial` | 10 | 4 |
| `/avisos` | 10 | 10 |
| `/mi-area` | 8 | 0 |
| `/demo/editor` | 8 | 0 |
| `/cronograma/f8ff3c35-bd1b-4ea8-aa53-134dfe536898/participantes` | 6 | 2 |
| `/cronograma/f8ff3c35-bd1b-4ea8-aa53-134dfe536898/participacion` | 6 | 4 |
| `/cronograma/nueva` | 6 | 2 |
| `/disponibilidad/equipo` | 6 | 10 |
| `/cobertura` | 6 | 4 |
| `/cronograma/f8ff3c35-bd1b-4ea8-aa53-134dfe536898/resumen` | 4 | 36 |
| `/cronograma/f8ff3c35-bd1b-4ea8-aa53-134dfe536898/cierre` | 4 | 36 |
| `/cronograma/f8ff3c35-bd1b-4ea8-aa53-134dfe536898/observacion` | 4 | 4 |
| `/personas` | 4 | 0 |
| `/demo/sistema` | 4 | 12 |
| `/notas/279e21d6-7d9f-4438-9dfc-338e9666b03f` | 2 | 0 |
| `/ingresar` | 2 | 0 |
| `/actualizar-clave` | 2 | 0 |
| `/confirmar-enlace` | 2 | 0 |
| `/` | 2 | 4 |
| `/reuniones/f8ff3c35-bd1b-4ea8-aa53-134dfe536898` | 2 | 0 |
| `/cronograma/f8ff3c35-bd1b-4ea8-aa53-134dfe536898/equipos/543cdee1-afb4` | 0 | 4 |
| `/cronograma/f8ff3c35-bd1b-4ea8-aa53-134dfe536898/ver` | 0 | 14 |
| `/pedidos` | 0 | 8 |
| `/notas` | 0 | 2 |

## Redirecciones y 404 (tema claro)

- Filas que terminan en otra URL: 37
- Filas con título de 404: 0
