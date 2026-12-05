# Auditoría de pantallas · Fase 2 · Largo de las pantallas (LÍNEA BASE ANTES DE CORREGIR)

- **Fecha de la línea base:** 03/12/2026 · **Commit:** `1a56152` (rama `feat/jerarquia-piloto`; HEAD pasó después a `4a3b454`, que solo toca `docs/PENDIENTES.md`). El servidor sirvió el árbol de trabajo, que además tenía `CLAUDE.md` modificado y scripts sin seguir (`medir-largo.mjs`, `auditar-diseno*`), ninguno dentro de `src/`.
- Herramienta: `scripts/medir-largo.mjs` (ventana de 800 px). `alto` = altura del documento con pliegues cerrados; `pantallas` = alto/800; `altoAbierto` = con todos los `<details>` abiertos; «larga» = alto > 2 400 px (3 pantallas).
- Mediciones: 360 px claro y oscuro, y 1280 px claro; por bloque y rol. 31 corridas × 3 = 93 archivos `largo-<bloque>-<rol>-<ancho>-<tema>.jsonl` en `evidencia/f2/` (681 líneas, 0 errores, 0 redirecciones a login).
- **Roles:** Admin y Coord-I con la org «Pasada» (con datos); Resp, Integ, Pastor y Solo ve en «Demostración» (vacía): para las rutas con datos el peor caso es siempre Admin o Coord-I. Coord-R sin medir.
- **Peor caso por ruta** = el mayor `alto` a 360 px entre roles y temas. Casi todos salen «oscuro» porque el alto claro y el oscuro es igual o casi igual (empate: el orden de lectura elige oscuro); la columna «claro/oscuro» muestra ambos.
- Los datos locales son los de la org «Pasada» (60 canciones, 20 reuniones, 24 membresías): los altos de las listas dependen de esa cantidad, no son un máximo real.

## 1. Ranking a 360 px (61 rutas medidas, de mayor a menor)

| # | Ruta | Rol (peor caso) | Tema | Alto | Pantallas | Alto abierto | Larga | Alto claro/oscuro | Alto a 1280 (máx.) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `/cronograma/f8ff3c35…/personas` | Admin | oscuro | 14261 | 17.8 | 42984 | **sí** | 14261/14261 | 13447 |
| 2 | `/demo/sistema` | Admin | oscuro | 10073 | 12.6 | 10073 | **sí** | 10073/10073 | 8771 |
| 3 | `/cronograma/f8ff3c35…/puestos` | Admin | oscuro | 9732 | 12.2 | 23409 | **sí** | 9732/9732 | 9513 |
| 4 | `/confirmaciones` | Admin | oscuro | 8220 | 10.3 | 19534 | **sí** | 8220/8220 | 7329 |
| 5 | `/recursos` | Admin | oscuro | 5025 | 6.3 | 45622 | **sí** | 5025/5025 | 4183 |
| 6 | `/canciones` (redirige a `/recursos`) | Admin | oscuro | 5025 | 6.3 | 45622 | **sí** | 5025/5025 | 4183 |
| 7 | `/mi-area/equipo` | Admin | oscuro | 4782 | 6 | 5602 | **sí** | 4782/4782 | 4064 |
| 8 | `/repertorio/1d9fff92…` | Admin | oscuro | 4764 | 6 | 9541 | **sí** | 4764/4764 | 4183 |
| 9 | `/cronograma/contenidos` (redirige a `/recursos`) | Admin | oscuro | 4628 | 5.8 | 4628 | **sí** | 4628/4628 | 4243 |
| 10 | `/cronograma` | Admin | oscuro | 3581 | 4.5 | 3667 | **sí** | 3581/3581 | 2363 |
| 11 | `/cronograma/f8ff3c35…/participacion` | Admin | oscuro | 3564 | 4.5 | 3564 | **sí** | 3564/3564 | 1959 |
| 12 | `/personas` | Admin | oscuro | 3553 | 4.4 | 3730 | **sí** | 3553/3553 | 3732 |
| 13 | `/cronograma/f8ff3c35…` | Coord-I | oscuro | 3377 | 4.2 | 4898 | **sí** | 3377/3377 | 3146 |
| 14 | `/cronograma/f8ff3c35…/cierre` | Admin | oscuro | 3369 | 4.2 | 3369 | **sí** | 3369/3369 | 2935 |
| 15 | `/cobertura/personas` | Admin | oscuro | 3332 | 4.2 | 3332 | **sí** | 3332/3332 | 3014 |
| 16 | `/administracion/historial` | Admin | oscuro | 3299 | 4.1 | 3299 | **sí** | 3299/3299 | 2001 |
| 17 | `/disponibilidad/equipo` (redirige a `/mi-area/equipo`) | Admin | oscuro | 2718 | 3.4 | 2718 | **sí** | 2718/2718 | 1508 |
| 18 | `/repertorio` (redirige a `/recursos`) | Coord-I | oscuro | 2672 | 3.3 | 2672 | **sí** | 2672/2672 | 2487 |
| 19 | `/cronograma/f8ff3c35…/ver` | Admin | oscuro | 2486 | 3.1 | 2540 | **sí** | 2486/2486 | 2021 |
| 20 | `/personas/294a69b0…` | Admin | oscuro | 2179 | 2.7 | 3288 | no | 2179/2179 | 1960 |
| 21 | `/disponibilidad` (redirige a `/mi-servicio`) | Resp | oscuro | 2138 | 2.7 | 2628 | no | 2138/2138 | 1814 |
| 22 | `/cronograma/catalogos` | Admin | oscuro | 2085 | 2.6 | 5035 | no | 2085/2085 | 1461 |
| 23 | `/cronograma/f8ff3c35…/resumen` | Admin | oscuro | 2043 | 2.6 | 2043 | no | 2043/2043 | 1748 |
| 24 | `/calendario` | Admin | oscuro | 2043 | 2.6 | 2511 | no | 2043/2043 | 1930 |
| 25 | `/disponibilidad?persona=98952bbb…` | Admin | oscuro | 1881 | 2.4 | 2377 | no | 1881/1881 | 1559 |
| 26 | `/cronograma/nueva` | Admin | oscuro | 1801 | 2.3 | 1801 | no | 1801/1801 | 1648 |
| 27 | `/material/f8ff3c35…` | Admin | oscuro | 1736 | 2.2 | 3077 | no | 1736/1736 | 1618 |
| 28 | `/demo/editor` | Admin | oscuro | 1511 | 1.9 | 2579 | no | 1511/1511 | 1368 |
| 29 | `/cobertura` | Admin | oscuro | 1506 | 1.9 | 1794 | no | 1506/1506 | 1507 |
| 30 | `/en-vivo/f8ff3c35…` | Admin | oscuro | 1444 | 1.8 | 3376 | no | 1444/1444 | 1260 |
| 31 | `/feedback/admin` | Admin | oscuro | 1355 | 1.7 | 1355 | no | 1355/1355 | 1065 |
| 32 | `/cronograma/f8ff3c35…/participantes` | Admin | oscuro | 1348 | 1.7 | 1699 | no | 1348/1348 | 1258 |
| 33 | `/cronograma/f8ff3c35…/compartir` | Admin | oscuro | 1301 | 1.6 | 1301 | no | 1301/1301 | 1183 |
| 34 | `/administracion/reportes` | Admin | oscuro | 1113 | 1.4 | 2039 | no | 1113/1113 | 901 |
| 35 | `/mas` | Resp | oscuro | 1059 | 1.3 | 1059 | no | 1059/1059 | 800 |
| 36 | `/` | Anónimo | oscuro | 1038 | 1.3 | 1038 | no | 1038/1038 | 944 |
| 37 | `/notas` | Admin | oscuro | 1001 | 1.3 | 1001 | no | 1001/1001 | 839 |
| 38 | `/avisos` | Admin | oscuro | 980 | 1.2 | 980 | no | 980/980 | 800 |
| 39 | `/cronograma/f8ff3c35…/observacion` | Admin | oscuro | 936 | 1.2 | 936 | no | 936/936 | 865 |
| 40 | `/reuniones/f8ff3c35…` | Anónimo | oscuro | 933 | 1.2 | 933 | no | 933/933 | 813 |
| 41 | `/demo/cronograma` | Admin | oscuro | 895 | 1.1 | 895 | no | 895/895 | 800 |
| 42 | `/inicio` | Coord-I | oscuro | 833 | 1 | 1071 | no | 833/833 | 800 |
| 43 | `/pendiente` (redirige a `/inicio`) | Coord-I | oscuro | 833 | 1 | 1071 | no | 833/833 | 800 |
| 44 | `/mi-area` | Admin | oscuro | 831 | 1 | 1628 | no | 831/831 | 800 |
| 45 | `/registro` | Anónimo | oscuro | 819 | 1 | 819 | no | 819/819 | 833 |
| 46 | `/administracion/diagnostico` | Admin | oscuro | 809 | 1 | 1983 | no | 809/809 | 800 |
| 47 | `/cronograma/f8ff3c35…/en-vivo` | Admin | oscuro | 800 | 1 | 1127 | no | 800/800 | 800 |
| 48 | `/cronograma/f8ff3c35…/equipos/543cdee1…` | Admin | oscuro | 800 | 1 | 879 | no | 800/800 | 800 |
| 49 | `/administracion/iglesia` | Admin | oscuro | 800 | 1 | 800 | no | 800/800 | 800 |
| 50 | `/notas/279e21d6…` | Admin | oscuro | 800 | 1 | 800 | no | 800/800 | 800 |
| 51 | `/pedidos` | Admin | oscuro | 800 | 1 | 800 | no | 800/800 | 800 |
| 52 | `/cuenta` | Admin | oscuro | 800 | 1 | 800 | no | 800/800 | 800 |
| 53 | `/mi-servicio` | Admin | oscuro | 800 | 1 | 800 | no | 800/800 | 800 |
| 54 | `/respuestas` | Admin | oscuro | 800 | 1 | 800 | no | 800/800 | 800 |
| 55 | `/completar-perfil` (redirige a `/cuenta`) | Admin | oscuro | 800 | 1 | 800 | no | 800/800 | 800 |
| 56 | `/ingresar` | Anónimo | oscuro | 800 | 1 | 800 | no | 800/800 | 800 |
| 57 | `/recuperar` | Anónimo | oscuro | 800 | 1 | 800 | no | 800/800 | 800 |
| 58 | `/actualizar-clave` (redirige a `/ingresar`) | Anónimo | oscuro | 800 | 1 | 800 | no | 800/800 | 800 |
| 59 | `/confirmar-enlace` (redirige a `/ingresar`) | Anónimo | oscuro | 800 | 1 | 800 | no | 800/800 | 800 |
| 60 | `/salida` | Anónimo | oscuro | 800 | 1 | 800 | no | 800/800 | 800 |
| 61 | `/unirse` | Anónimo | oscuro | 800 | 1 | 800 | no | 800/800 | 800 |

Hay 61 filas porque `/disponibilidad` se midió también con `?persona=` (un patrón del inventario, dos variantes).

## 2. Las que superan 3 pantallas (19)

- `/cronograma/f8ff3c35…/personas` · 17.8 pantallas (14261 px) · Admin
- `/demo/sistema` · 12.6 pantallas (10073 px) · Admin
- `/cronograma/f8ff3c35…/puestos` · 12.2 pantallas (9732 px) · Admin
- `/confirmaciones` · 10.3 pantallas (8220 px) · Admin
- `/recursos` · 6.3 pantallas (5025 px) · Admin
- `/canciones` (redirige a `/recursos`) · 6.3 pantallas (5025 px) · Admin
- `/mi-area/equipo` · 6 pantallas (4782 px) · Admin
- `/repertorio/1d9fff92…` · 6 pantallas (4764 px) · Admin
- `/cronograma/contenidos` (redirige a `/recursos`) · 5.8 pantallas (4628 px) · Admin
- `/cronograma` · 4.5 pantallas (3581 px) · Admin
- `/cronograma/f8ff3c35…/participacion` · 4.5 pantallas (3564 px) · Admin
- `/personas` · 4.4 pantallas (3553 px) · Admin
- `/cronograma/f8ff3c35…` · 4.2 pantallas (3377 px) · Coord-I
- `/cronograma/f8ff3c35…/cierre` · 4.2 pantallas (3369 px) · Admin
- `/cobertura/personas` · 4.2 pantallas (3332 px) · Admin
- `/administracion/historial` · 4.1 pantallas (3299 px) · Admin
- `/disponibilidad/equipo` (redirige a `/mi-area/equipo`) · 3.4 pantallas (2718 px) · Admin
- `/repertorio` (redirige a `/recursos`) · 3.3 pantallas (2672 px) · Coord-I
- `/cronograma/f8ff3c35…/ver` · 3.1 pantallas (2486 px) · Admin

Todas son pantallas con datos de «Pasada» (Admin o Coord-I) o la herramienta interna `/demo/sistema`; ninguna pantalla vacía de los roles de «Demostración» pasa de 3.

## 3. Causa probable de las 10 más largas (sin corregir)

Sacado del DOM a 360 px (Admin, claro, org «Pasada»): hijos de `<main>` por altura y conteo de filas, pliegues, campos y botones. Las cifras son aproximadas.

1. **`/cronograma/f8ff3c35…/personas`** (14261 px, 17.8 pantallas): Un solo bloque `.vista-personas-reunion` de ~14 000 px: 15 secciones, 26 paneles, 140 pliegues `<details>` (91 filas de lista), 129 campos y 189 botones. Con todo abierto llega a ~43 000 px. Es una fila por persona/puesto con su propio formulario.
2. **`/demo/sistema`** (10073 px, 12.6 pantallas): Herramienta interna (no es pantalla de usuario): 28 paneles de demostración apilados (116 filas de lista, 28 títulos), de ~500–700 px cada uno.
3. **`/cronograma/f8ff3c35…/puestos`** (9732 px, 12.2 pantallas): 13 bloques, 9 paneles: «Responsables de actividades» (~2 380 px) y «Música» (~1 900 px) más un panel por equipo (~900 px); 66 pliegues, 83 campos y 85 botones. Abierto: ~23 400 px.
4. **`/confirmaciones`** (8220 px, 10.3 pantallas): 21 bloques: una tarjeta `person-card` por persona (430–760 px cada una; 15 paneles), con 73 pliegues, 38 campos y 99 botones. Admin gestiona a otros, por eso dibuja; el resto redirige.
5. **`/recursos`** (5025 px, 6.3 pantallas): Una sola lista `.song-list` de ~4 400 px (60 canciones de la org «Pasada»; 51 pliegues, 126 botones). No hay paginación visible. Con todos los pliegues abiertos llega a ~45 600 px.
6. **`/canciones`** (5025 px, 6.3 pantallas): Misma pantalla que `/recursos?tab=canciones` (redirige): la lista de canciones ocupa ~4 400 de los 5 025 px.
7. **`/mi-area/equipo`** (4782 px, 6 pantallas): 12 bloques: «Personas del equipo» (~1 150), «Invitar al equipo» (~1 110), «Pedir que se sume a otro equipo» (~520), la barra de equipos (~350) y «Nombrar Responsable» (~315); 9 títulos, 20 campos.
8. **`/repertorio/1d9fff92…`** (4764 px, 6 pantallas): La pila `repertoire-cards` ocupa ~3 500 px (4 canciones con 11 pliegues, 26 campos y 52 botones), más «Equipo del día» (~700). Abierto: ~9 500 px.
9. **`/cronograma/contenidos`** (4628 px, 5.8 pantallas): Redirige a `/recursos?tab=contenidos`: una sección «Próximas / Pasadas» de ~4 200 px (13 paneles, 57 filas de lista), una tarjeta por reunión.
10. **`/cronograma`** (3581 px, 4.5 pantallas): Un panel «Filtros» (~3 270 px de 3 580) que contiene la lista de reuniones (30 filas, 15 pliegues, 12 títulos): 20 reuniones apiladas. No hay corte por mes ni «ver más».

**Patrón común:** casi todo el alto sale de **listas sin límite** (una fila o tarjeta por persona, canción o reunión, cada una con su pliegue y su formulario) y de **formularios por fila ya montados** (140 pliegues en Personas de reunión). Ningún caso largo es una cabecera o un hueco de más: son datos.

## 4. Cómo comparar después de corregir

```bash
THEME=dark node scripts/medir-largo.mjs <estado.json> 360 <rutas…>
```
Comparar el campo `alto` ruta por ruta contra los `largo-*.jsonl` de esta carpeta (mismos ids, mismos estados). Para comparar iguales hay que usar los mismos datos de la base local.