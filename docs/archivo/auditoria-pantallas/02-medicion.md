# Auditoría de pantallas · Fase 2 · Medición automática

Fecha: 3/12/2026 · rama `feat/jerarquia-piloto` · solo lectura (no se tocó código de la app, migraciones ni datos).

Evidencia cruda: `docs/auditoria-pantallas/evidencia/f2/` (`<bloque>-<rol>-<tema>-<herramienta>.txt|jsonl`; el log del barrido es `_driver.log`). Esta tabla se generó **leyendo** esos archivos, sin editarlos.

## 1. Cómo se midió

- App local en `127.0.0.1:3000` (`next dev`), Supabase local. Anchos 360, 768 y 1280 px; claro y oscuro (`THEME=dark`).
- `scripts/medir-estandar.mjs` (3 anchos): desborde horizontal, botones <44 px, textos <12 px, huecos del `<main>` (16/8) a 768 y 1280. `scripts/medir-aire.mjs` (360 px): huecos fuera de regla (16 bajo la cabecera, 8 entre tarjetas, 16 alrededor de pestañas). `scripts/medir-contraste.mjs` (360 y 1280): fallas AA.
- **Sonda complementaria** (`extra`, escrita para esta fase, no modifica `scripts/`): URL final tras redirigir, nº de `.button-primary` visibles en `<main>` y nº de textos <14 px (y <12 px) a 360/768/1280. Su código y el de los drivers quedaron en la carpeta de notas de la sesión (`f2-scripts/`), fuera del repo.
- Roles y estados: **Admin** y **Coord-I** con la org «Pasada» (con reuniones, ids reales); **Resp, Integ, Pastor, Solo ve** con los usuarios `rol-*` de la org «Demostración» (**sin reuniones**: solo se miden rutas sin id); **Anónimo** = sin estado, solo públicas. **Coord-R no tiene estado guardado: no cubierto.**
- Rutas dinámicas con un id por patrón (reunión «Domingo completo» `f8ff3c35…`; `1d9fff92…` para repertorio; nota `279e21d6…`; persona `294a69b0…`; equipo Multimedia `543cdee1…`).
- **Una fila = ruta · rol · tema.** Las columnas con tres números van **360 / 768 / 1280 px** (o 360 / 1280 en contraste); `n/c` = no cubierto. Un «404» es la página «No encontramos esta página», que responde HTTP 200 (la detecto por el título).
- Columnas: **Desborde** = anchos con scroll horizontal (`no` = ninguno); **Contraste** = fallas AA; **Huecos ✗** = huecos fuera de regla (a 360 por `medir-aire`; a 768 y 1280 por `medir-estandar`); **<14 px** = textos menores a 14 px; **Prim.** = botones primarios visibles en `<main>`.

## 2. Resumen

- Filas medidas (ruta·rol·tema): **454**.
- Desborde horizontal: **0** filas.
- Fallas de contraste (360 y 1280): **0** filas. `medir-contraste` solo imprime fallas; **no corrí un control negativo** (una falla inyectada a propósito) para probar que detecta, así que «0» se apoya solo en que la herramienta corrió sin error sobre cada ruta.
- Huecos fuera de regla a 360 px: **70** filas.
- Textos <14 px: **0** filas (la sonda cuenta hojas de texto visibles de `<main>`).
- Pantallas con más de un botón primario (en algún ancho): **54** filas; con ninguno: **218**.
- Filas que redirigen: **78**; filas en 404: **96**.

## 3. Conteo por bloque contra el inventario

| Bloque | Inventario | Rutas distintas medidas | Roles medidos | Filas |
| --- | --- | --- | --- | --- |
| A · Inicio, En vivo, Cronograma y reunión | 17 | **17** | Admin, Coord-I, Integ, Pastor, Resp, Solo ve | 100 |
| B · Personas, Equipos, Mi área, Disponibilidad, Cobertura | 9 | **9** | Admin, Coord-I, Integ, Pastor, Resp, Solo ve | 100 |
| C · Música: Recursos, Repertorio, Material | 6 | **6** | Admin, Coord-I, Integ, Pastor, Resp, Solo ve | 56 |
| D · Administración, Feedback, Notas, Pedidos | 8 | **8** | Admin, Coord-I, Integ, Pastor, Resp, Solo ve | 88 |
| E · Cuenta, Mi servicio, Avisos, Más, auth y públicas | 20 | **20** | Admin, Anónimo, Coord-I, Integ, Pastor, Resp, Solo ve | 110 |
| **Total** | **60** | **60** | | 454 |

Patrones medidos coinciden con el inventario (`/disponibilidad` se midió además con `?persona=` y cuenta una vez). Medir una ruta no es lo mismo que verla con datos: ver «No cubierto».

## 4. No cubierto

- **Coord-R** (`rprog@pasada.invalid`): no hay estado guardado; ningún Coordinador de reunión fue medido.
- **Resp, Integ, Pastor, Solo ve** solo en la org «Demostración» (0 reuniones): **no se midieron** las rutas con id (`/cronograma/[id]/…`, `/en-vivo/[id]`, `/repertorio/[id]`, `/material/[id]`, `/notas/[id]`, `/personas/[id]`, `/reuniones/[id]`) ni con datos reales; solo estados vacíos.
- **Variantes de estado** (borrador vacío, finalizada, cancelada, 200 bloques, hija, error de carga, offline, «sin configurar», Google, enlaces de correo): no se midieron; una reunión por patrón.
- `/actualizar-clave` y `/confirmar-enlace` sin enlace válido: redirigen a `/ingresar?error=enlace`; solo se midió esa pantalla de destino.
- `B-soloVe-dark-contraste360`: la corrida original cayó en `/disponibilidad/equipo` (redirige; la herramienta midió en plena navegación). Se reintentó ruta por ruta (`…-contraste360-reintento.jsonl`); **`/disponibilidad/equipo` queda sin contraste a 360 en oscuro para Solo ve**.
- `/unirse` (sin parámetros) y `/cronograma/[id]/participacion`: medidas solo en el estado que dibujan hoy; no se verificó su guarda.

### Redirecciones observadas (ruta → destino · roles)

- `/actualizar-clave → /ingresar?error=enlace` · Anónimo
- `/canciones → /recursos?tab=canciones` · Admin, Coord-I, Integ, Pastor, Resp, Solo ve
- `/completar-perfil → /cuenta` · Admin, Coord-I
- `/confirmaciones → /respuestas?tab=confirmar` · Coord-I, Integ, Pastor, Resp, Solo ve
- `/confirmar-enlace → /ingresar?error=enlace` · Anónimo
- `/cronograma/contenidos → /recursos?tab=contenidos` · Admin, Coord-I, Integ, Pastor, Resp, Solo ve
- `/disponibilidad → /mi-servicio?tab=disponibilidad` · Integ, Pastor, Resp, Solo ve
- `/disponibilidad/equipo → /mi-area/equipo?tab=disponibilidad` · Admin, Coord-I, Integ, Pastor, Resp, Solo ve
- `/pendiente → /inicio` · Admin, Coord-I
- `/repertorio → /recursos?tab=materiales` · Admin, Coord-I, Integ, Pastor, Resp, Solo ve

## 5. Incidentes de la corrida (todos diagnosticados una vez, sin bucles)

1. `E-pastor-light-estandar`: `medir-estandar` cayó en `/confirmaciones` (redirige a `/respuestas?tab=confirmar`; «Execution context was destroyed»). Se midieron aparte `/respuestas?tab=confirmar` y `/mas` a 1280 (`…-estandar-reintento.jsonl`); desde ahí Pastor y Solo ve miden el destino en vez de `/confirmaciones` en `estandar` (la sonda `extra` sí registra la redirección). En esas filas, `/confirmaciones` aparece con los datos del destino.
2. `B-soloVe-dark-contraste360`: ver «No cubierto».
3. `E-soloVe-dark-extra`: cayó mi sonda en `/confirmaciones` (misma causa); se corrigió la sonda (espera + un reintento interno) y se repitió completa: `E-soloVe-dark-extra-reintento.jsonl` (18/18).
4. Un proceso de largo (`medir-largo`) arrancó antes de tiempo por una cola mal armada y se mató a los pocos segundos; no dejó archivos. Se relanzó solo al terminar el barrido.

## 6. Tabla

### Bloque A · Inicio, En vivo, Cronograma y reunión

| Ruta | Rol | Tema | Desborde | Contraste 360/1280 | Huecos ✗ 360/768/1280 | <14 px 360/768/1280 | Prim. 360/768/1280 | Observaciones |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/cronograma` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 2/2/2 |  |
| `/cronograma` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 2/2/2 |  |
| `/cronograma` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 2/2/2 |  |
| `/cronograma` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 2/2/2 |  |
| `/cronograma` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 2/2/2 |  |
| `/cronograma` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 2/2/2 |  |
| `/cronograma` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/cronograma` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/cronograma` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/cronograma` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/cronograma` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/cronograma` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/cronograma/catalogos` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cronograma/catalogos` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cronograma/catalogos` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cronograma/catalogos` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cronograma/catalogos` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cronograma/catalogos` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cronograma/catalogos` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cronograma/catalogos` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cronograma/catalogos` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cronograma/catalogos` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cronograma/catalogos` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cronograma/catalogos` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cronograma/f8ff3c35…` | Admin | oscuro | no | 0/0 | 2/2/2 | 0/0/0 | 0/0/1 | sin clase estandar · aire: panel → panel: 24 ✗ debería ser 8 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/f8ff3c35…` | Admin | claro | no | 0/0 | 2/2/2 | 0/0/0 | 0/0/1 | sin clase estandar · aire: panel → panel: 24 ✗ debería ser 8 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/f8ff3c35…` | Coord-I | oscuro | no | 0/0 | 2/2/2 | 0/0/0 | 0/0/1 | sin clase estandar · aire: panel → panel: 24 ✗ debería ser 8 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/f8ff3c35…` | Coord-I | claro | no | 0/0 | 2/2/2 | 0/0/0 | 0/0/1 | sin clase estandar · aire: panel → panel: 24 ✗ debería ser 8 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/f8ff3c35…/cierre` | Admin | oscuro | no | 0/0 | 2/2/2 | 0/0/0 | 0/0/0 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/f8ff3c35…/cierre` | Admin | claro | no | 0/0 | 2/2/2 | 0/0/0 | 0/0/0 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/f8ff3c35…/cierre` | Coord-I | oscuro | no | 0/0 | 3/3/3 | 0/0/0 | 0/0/0 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/f8ff3c35…/cierre` | Coord-I | claro | no | 0/0 | 3/3/3 | 0/0/0 | 0/0/0 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/f8ff3c35…/compartir` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | sin clase estandar |
| `/cronograma/f8ff3c35…/compartir` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | sin clase estandar |
| `/cronograma/f8ff3c35…/compartir` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | sin clase estandar |
| `/cronograma/f8ff3c35…/compartir` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | sin clase estandar |
| `/cronograma/f8ff3c35…/en-vivo` | Admin | oscuro | no | 0/0 | 1/1/1 | 0/0/0 | 1/1/1 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 |
| `/cronograma/f8ff3c35…/en-vivo` | Admin | claro | no | 0/0 | 1/1/1 | 0/0/0 | 1/1/1 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 |
| `/cronograma/f8ff3c35…/en-vivo` | Coord-I | oscuro | no | 0/0 | 1/1/1 | 0/0/0 | 1/1/1 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 |
| `/cronograma/f8ff3c35…/en-vivo` | Coord-I | claro | no | 0/0 | 1/1/1 | 0/0/0 | 1/1/1 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 |
| `/cronograma/f8ff3c35…/equipos/543cdee1…` | Admin | oscuro | no | 0/0 | 1/1/1 | 0/0/0 | 0/0/0 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 |
| `/cronograma/f8ff3c35…/equipos/543cdee1…` | Admin | claro | no | 0/0 | 1/1/1 | 0/0/0 | 0/0/0 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 |
| `/cronograma/f8ff3c35…/equipos/543cdee1…` | Coord-I | oscuro | no | 0/0 | 1/1/1 | 0/0/0 | 0/0/0 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 |
| `/cronograma/f8ff3c35…/equipos/543cdee1…` | Coord-I | claro | no | 0/0 | 1/1/1 | 0/0/0 | 0/0/0 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 |
| `/cronograma/f8ff3c35…/observacion` | Admin | oscuro | no | 0/0 | 1/1/1 | 0/0/0 | 1/1/1 | sin clase estandar · aire: panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/f8ff3c35…/observacion` | Admin | claro | no | 0/0 | 1/1/1 | 0/0/0 | 1/1/1 | sin clase estandar · aire: panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/f8ff3c35…/observacion` | Coord-I | oscuro | no | 0/0 | 1/1/1 | 0/0/0 | 1/1/1 | sin clase estandar · aire: panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/f8ff3c35…/observacion` | Coord-I | claro | no | 0/0 | 1/1/1 | 0/0/0 | 1/1/1 | sin clase estandar · aire: panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/f8ff3c35…/participacion` | Admin | oscuro | no | 0/0 | 3/3/3 | 0/0/0 | 0/0/0 | sin clase estandar · aire: panel → panel: 24 ✗ debería ser 8 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/f8ff3c35…/participacion` | Admin | claro | no | 0/0 | 3/3/3 | 0/0/0 | 0/0/0 | sin clase estandar · aire: panel → panel: 24 ✗ debería ser 8 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/f8ff3c35…/participacion` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | sin clase estandar |
| `/cronograma/f8ff3c35…/participacion` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | sin clase estandar |
| `/cronograma/f8ff3c35…/participantes` | Admin | oscuro | no | 0/0 | 2/2/2 | 0/0/0 | 2/2/2 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/f8ff3c35…/participantes` | Admin | claro | no | 0/0 | 2/2/2 | 0/0/0 | 2/2/2 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/f8ff3c35…/participantes` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | sin clase estandar |
| `/cronograma/f8ff3c35…/participantes` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | sin clase estandar |
| `/cronograma/f8ff3c35…/personas` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 42/42/42 | sin clase estandar |
| `/cronograma/f8ff3c35…/personas` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 42/42/42 | sin clase estandar |
| `/cronograma/f8ff3c35…/personas` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | sin clase estandar |
| `/cronograma/f8ff3c35…/personas` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | sin clase estandar |
| `/cronograma/f8ff3c35…/puestos` | Admin | oscuro | no | 0/0 | 9/9/9 | 0/0/0 | 21/21/21 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/f8ff3c35…/puestos` | Admin | claro | no | 0/0 | 9/9/9 | 0/0/0 | 21/21/21 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/f8ff3c35…/puestos` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | sin clase estandar |
| `/cronograma/f8ff3c35…/puestos` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | sin clase estandar |
| `/cronograma/f8ff3c35…/resumen` | Admin | oscuro | no | 0/0 | 1/1/1 | 0/0/0 | 0/0/0 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 |
| `/cronograma/f8ff3c35…/resumen` | Admin | claro | no | 0/0 | 1/1/1 | 0/0/0 | 0/0/0 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 |
| `/cronograma/f8ff3c35…/resumen` | Coord-I | oscuro | no | 0/0 | 1/1/1 | 0/0/0 | 0/0/0 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 |
| `/cronograma/f8ff3c35…/resumen` | Coord-I | claro | no | 0/0 | 1/1/1 | 0/0/0 | 0/0/0 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 |
| `/cronograma/f8ff3c35…/ver` | Admin | oscuro | no | 0/0 | 3/3/3 | 0/0/0 | 1/1/1 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/f8ff3c35…/ver` | Admin | claro | no | 0/0 | 3/3/3 | 0/0/0 | 1/1/1 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/f8ff3c35…/ver` | Coord-I | oscuro | no | 0/0 | 2/2/2 | 0/0/0 | 1/1/1 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/f8ff3c35…/ver` | Coord-I | claro | no | 0/0 | 2/2/2 | 0/0/0 | 1/1/1 | sin clase estandar · aire: page-heading → reunion-moments: 24 ✗ debería ser 16 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/cronograma/nueva` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/cronograma/nueva` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/cronograma/nueva` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/cronograma/nueva` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/cronograma/nueva` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/cronograma/nueva` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/cronograma/nueva` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cronograma/nueva` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cronograma/nueva` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cronograma/nueva` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cronograma/nueva` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cronograma/nueva` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/en-vivo/f8ff3c35…` | Admin | oscuro | no | 0/0 | 0/0/1 | 0/0/0 | 1/1/1 | sin clase estandar |
| `/en-vivo/f8ff3c35…` | Admin | claro | no | 0/0 | 0/0/1 | 0/0/0 | 1/1/1 | sin clase estandar |
| `/en-vivo/f8ff3c35…` | Coord-I | oscuro | no | 0/0 | 0/0/1 | 0/0/0 | 1/1/1 | sin clase estandar |
| `/en-vivo/f8ff3c35…` | Coord-I | claro | no | 0/0 | 0/0/1 | 0/0/0 | 1/1/1 | sin clase estandar |
| `/inicio` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | sin clase estandar |
| `/inicio` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | sin clase estandar |
| `/inicio` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | sin clase estandar |
| `/inicio` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | sin clase estandar |
| `/inicio` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | sin clase estandar |
| `/inicio` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | sin clase estandar |
| `/inicio` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | sin clase estandar |
| `/inicio` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | sin clase estandar |
| `/inicio` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | sin clase estandar |
| `/inicio` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | sin clase estandar |
| `/inicio` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | sin clase estandar |
| `/inicio` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | sin clase estandar |

### Bloque B · Personas, Equipos, Mi área, Disponibilidad, Cobertura

| Ruta | Rol | Tema | Desborde | Contraste 360/1280 | Huecos ✗ 360/768/1280 | <14 px 360/768/1280 | Prim. 360/768/1280 | Observaciones |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/calendario` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/calendario` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/calendario` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/calendario` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/calendario` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/calendario` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/calendario` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/calendario` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/calendario` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/calendario` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/calendario` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/calendario` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/cobertura` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cobertura` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cobertura` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cobertura` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cobertura` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cobertura` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cobertura` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cobertura` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cobertura` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cobertura` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cobertura` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cobertura` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cobertura/personas` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cobertura/personas` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cobertura/personas` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/cobertura/personas` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/cobertura/personas` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cobertura/personas` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cobertura/personas` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cobertura/personas` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cobertura/personas` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cobertura/personas` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cobertura/personas` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/cobertura/personas` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/disponibilidad` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 3/3/3 | redirige a /mi-servicio?tab=disponibilidad |
| `/disponibilidad` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 3/3/3 | redirige a /mi-servicio?tab=disponibilidad |
| `/disponibilidad` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 3/3/3 | redirige a /mi-servicio?tab=disponibilidad |
| `/disponibilidad` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 3/3/3 | redirige a /mi-servicio?tab=disponibilidad |
| `/disponibilidad` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 3/3/3 | redirige a /mi-servicio?tab=disponibilidad |
| `/disponibilidad` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 3/3/3 | redirige a /mi-servicio?tab=disponibilidad |
| `/disponibilidad` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 3/3/3 | redirige a /mi-servicio?tab=disponibilidad |
| `/disponibilidad` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 3/3/3 | redirige a /mi-servicio?tab=disponibilidad |
| `/disponibilidad?persona=98952bbb…` | Admin | oscuro | no | 0/0 | 1/1/1 | 0/0/0 | 3/3/3 | sin clase estandar · aire: page-heading → SECTION: 24 ✗ debería ser 16 |
| `/disponibilidad?persona=98952bbb…` | Admin | claro | no | 0/0 | 1/1/1 | 0/0/0 | 3/3/3 | sin clase estandar · aire: page-heading → SECTION: 24 ✗ debería ser 16 |
| `/disponibilidad?persona=98952bbb…` | Coord-I | oscuro | no | 0/0 | 1/1/1 | 0/0/0 | 3/3/3 | sin clase estandar · aire: page-heading → SECTION: 24 ✗ debería ser 16 |
| `/disponibilidad?persona=98952bbb…` | Coord-I | claro | no | 0/0 | 1/1/1 | 0/0/0 | 3/3/3 | sin clase estandar · aire: page-heading → SECTION: 24 ✗ debería ser 16 |
| `/disponibilidad/equipo` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/2/2 | redirige a /mi-area/equipo?tab=disponibilidad |
| `/disponibilidad/equipo` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 2/2/2 | redirige a /mi-area/equipo?tab=disponibilidad |
| `/disponibilidad/equipo` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 2/2/2 | redirige a /mi-area/equipo?tab=disponibilidad |
| `/disponibilidad/equipo` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 2/2/2 | redirige a /mi-area/equipo?tab=disponibilidad |
| `/disponibilidad/equipo` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | redirige a /mi-area/equipo?tab=disponibilidad |
| `/disponibilidad/equipo` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | redirige a /mi-area/equipo?tab=disponibilidad |
| `/disponibilidad/equipo` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | redirige a /mi-area/equipo?tab=disponibilidad · 404 (página «No encontramos…», status HTTP 200) |
| `/disponibilidad/equipo` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | redirige a /mi-area/equipo?tab=disponibilidad · 404 (página «No encontramos…», status HTTP 200) |
| `/disponibilidad/equipo` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | redirige a /mi-area/equipo?tab=disponibilidad · 404 (página «No encontramos…», status HTTP 200) |
| `/disponibilidad/equipo` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | redirige a /mi-area/equipo?tab=disponibilidad · 404 (página «No encontramos…», status HTTP 200) |
| `/disponibilidad/equipo` | Solo ve | oscuro | no | n/c/0 | 0/0/0 | 0/0/0 | 1/1/1 | redirige a /mi-area/equipo?tab=disponibilidad · 404 (página «No encontramos…», status HTTP 200) · contraste no cubierto |
| `/disponibilidad/equipo` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | redirige a /mi-area/equipo?tab=disponibilidad · 404 (página «No encontramos…», status HTTP 200) |
| `/mi-area` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 2/2/2 |  |
| `/mi-area` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 2/2/2 |  |
| `/mi-area` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-area` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-area` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-area` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-area` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-area` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-area` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-area` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-area` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-area` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-area/equipo` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 6/6/6 |  |
| `/mi-area/equipo` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 6/6/6 |  |
| `/mi-area/equipo` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/mi-area/equipo` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/mi-area/equipo` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 4/4/4 |  |
| `/mi-area/equipo` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 4/4/4 |  |
| `/mi-area/equipo` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/mi-area/equipo` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/mi-area/equipo` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/mi-area/equipo` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/mi-area/equipo` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/mi-area/equipo` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/personas` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/personas` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/personas` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/personas` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/personas` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/personas` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/personas` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/personas` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/personas` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/personas` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/personas` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/personas` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/personas/294a69b0…` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 2/2/2 |  |
| `/personas/294a69b0…` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 2/2/2 |  |
| `/personas/294a69b0…` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/personas/294a69b0…` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |

### Bloque C · Música: Recursos, Repertorio, Material

| Ruta | Rol | Tema | Desborde | Contraste 360/1280 | Huecos ✗ 360/768/1280 | <14 px 360/768/1280 | Prim. 360/768/1280 | Observaciones |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/canciones` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 101/101/101 | redirige a /recursos?tab=canciones |
| `/canciones` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 101/101/101 | redirige a /recursos?tab=canciones |
| `/canciones` | Coord-I | oscuro | no | 0/0 | 1/1/1 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=canciones · aire: folder-pills → song-list: 0 ✗ debería ser 16 |
| `/canciones` | Coord-I | claro | no | 0/0 | 1/1/1 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=canciones · aire: folder-pills → song-list: 0 ✗ debería ser 16 |
| `/canciones` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=canciones |
| `/canciones` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=canciones |
| `/canciones` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=canciones |
| `/canciones` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=canciones |
| `/canciones` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=canciones |
| `/canciones` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=canciones |
| `/canciones` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=canciones |
| `/canciones` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=canciones |
| `/cronograma/contenidos` | Admin | oscuro | no | 0/0 | 0/1/1 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=contenidos |
| `/cronograma/contenidos` | Admin | claro | no | 0/0 | 0/1/1 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=contenidos |
| `/cronograma/contenidos` | Coord-I | oscuro | no | 0/0 | 0/1/1 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=contenidos |
| `/cronograma/contenidos` | Coord-I | claro | no | 0/0 | 0/1/1 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=contenidos |
| `/cronograma/contenidos` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=contenidos |
| `/cronograma/contenidos` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=contenidos |
| `/cronograma/contenidos` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=contenidos |
| `/cronograma/contenidos` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=contenidos |
| `/cronograma/contenidos` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=contenidos |
| `/cronograma/contenidos` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=contenidos |
| `/cronograma/contenidos` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=contenidos |
| `/cronograma/contenidos` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=contenidos |
| `/material/f8ff3c35…` | Admin | oscuro | no | 0/0 | 2/2/2 | 0/0/0 | 2/2/2 | sin clase estandar · aire: page-heading → panel: 24 ✗ debería ser 16 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/material/f8ff3c35…` | Admin | claro | no | 0/0 | 2/2/2 | 0/0/0 | 2/2/2 | sin clase estandar · aire: page-heading → panel: 24 ✗ debería ser 16 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/material/f8ff3c35…` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | sin clase estandar |
| `/material/f8ff3c35…` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | sin clase estandar |
| `/recursos` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 101/101/101 |  |
| `/recursos` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 101/101/101 |  |
| `/recursos` | Coord-I | oscuro | no | 0/0 | 1/1/1 | 0/0/0 | 0/0/0 | aire: folder-pills → song-list: 0 ✗ debería ser 16 |
| `/recursos` | Coord-I | claro | no | 0/0 | 1/1/1 | 0/0/0 | 0/0/0 | aire: folder-pills → song-list: 0 ✗ debería ser 16 |
| `/recursos` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/recursos` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/recursos` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/recursos` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/recursos` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/recursos` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/recursos` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/recursos` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/repertorio` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=materiales |
| `/repertorio` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=materiales |
| `/repertorio` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=materiales |
| `/repertorio` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=materiales |
| `/repertorio` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=materiales |
| `/repertorio` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=materiales |
| `/repertorio` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=materiales |
| `/repertorio` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=materiales |
| `/repertorio` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=materiales |
| `/repertorio` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=materiales |
| `/repertorio` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=materiales |
| `/repertorio` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /recursos?tab=materiales |
| `/repertorio/1d9fff92…` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 4/4/4 |  |
| `/repertorio/1d9fff92…` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 4/4/4 |  |
| `/repertorio/1d9fff92…` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/repertorio/1d9fff92…` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |

### Bloque D · Administración, Feedback, Notas, Pedidos

| Ruta | Rol | Tema | Desborde | Contraste 360/1280 | Huecos ✗ 360/768/1280 | <14 px 360/768/1280 | Prim. 360/768/1280 | Observaciones |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/administracion/diagnostico` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/administracion/diagnostico` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/administracion/diagnostico` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/diagnostico` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/diagnostico` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/diagnostico` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/diagnostico` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/diagnostico` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/diagnostico` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/diagnostico` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/diagnostico` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/diagnostico` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/historial` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/administracion/historial` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/administracion/historial` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/historial` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/historial` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/administracion/historial` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/administracion/historial` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/historial` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/historial` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/historial` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/historial` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/historial` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/iglesia` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/administracion/iglesia` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/administracion/iglesia` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/iglesia` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/iglesia` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/iglesia` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/iglesia` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/iglesia` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/iglesia` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/iglesia` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/iglesia` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/iglesia` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/reportes` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/administracion/reportes` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/administracion/reportes` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/reportes` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/reportes` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/reportes` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/reportes` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/reportes` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/reportes` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/reportes` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/reportes` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/administracion/reportes` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/feedback/admin` | Admin | oscuro | no | 0/0 | 5/5/5 | 0/0/0 | 0/0/0 | aire: page-heading → auth-links: 24 ✗ debería ser 16 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/feedback/admin` | Admin | claro | no | 0/0 | 5/5/5 | 0/0/0 | 0/0/0 | aire: page-heading → auth-links: 24 ✗ debería ser 16 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/feedback/admin` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/feedback/admin` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/feedback/admin` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/feedback/admin` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/feedback/admin` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/feedback/admin` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/feedback/admin` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/feedback/admin` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/feedback/admin` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/feedback/admin` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) |
| `/notas` | Admin | oscuro | no | 0/0 | 1/1/1 | 0/0/0 | 0/0/0 | aire: folder-pills → note-cards: 0 ✗ debería ser 16 |
| `/notas` | Admin | claro | no | 0/0 | 1/1/1 | 0/0/0 | 0/0/0 | aire: folder-pills → note-cards: 0 ✗ debería ser 16 |
| `/notas` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/notas` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/notas` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/notas` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/notas` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/notas` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/notas` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/notas` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/notas` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/notas` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/notas/279e21d6…` | Admin | oscuro | no | 0/0 | 2/2/2 | 0/0/0 | 1/1/1 | sin clase estandar · aire: page-heading → panel: 24 ✗ debería ser 16 ¦ panel → panel: 0 ✗ debería ser 8 |
| `/notas/279e21d6…` | Admin | claro | no | 0/0 | 2/2/2 | 0/0/0 | 1/1/1 | sin clase estandar · aire: page-heading → panel: 24 ✗ debería ser 16 ¦ panel → panel: 0 ✗ debería ser 8 |
| `/notas/279e21d6…` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) · sin clase estandar |
| `/notas/279e21d6…` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | 404 (página «No encontramos…», status HTTP 200) · sin clase estandar |
| `/pedidos` | Admin | oscuro | no | 0/0 | 1/1/1 | 0/0/0 | 2/2/2 | aire: folder-pills → request-cards: 0 ✗ debería ser 16 |
| `/pedidos` | Admin | claro | no | 0/0 | 1/1/1 | 0/0/0 | 2/2/2 | aire: folder-pills → request-cards: 0 ✗ debería ser 16 |
| `/pedidos` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/pedidos` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/pedidos` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/pedidos` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/pedidos` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/pedidos` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/pedidos` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/pedidos` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/pedidos` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/pedidos` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |

### Bloque E · Cuenta, Mi servicio, Avisos, Más, auth y públicas

| Ruta | Rol | Tema | Desborde | Contraste 360/1280 | Huecos ✗ 360/768/1280 | <14 px 360/768/1280 | Prim. 360/768/1280 | Observaciones |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | Anónimo | oscuro | no | 0/0 | 1/1/1 | 0/0/0 | 1/1/1 | sin clase estandar · aire: page-heading → upcoming: 24 ✗ debería ser 16 |
| `/` | Anónimo | claro | no | 0/0 | 1/1/1 | 0/0/0 | 1/1/1 | sin clase estandar · aire: page-heading → upcoming: 24 ✗ debería ser 16 |
| `/actualizar-clave` | Anónimo | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | redirige a /ingresar?error=enlace · sin clase estandar |
| `/actualizar-clave` | Anónimo | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | redirige a /ingresar?error=enlace · sin clase estandar |
| `/avisos` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/avisos` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 |  |
| `/avisos` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/avisos` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/avisos` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/avisos` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/avisos` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/avisos` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/avisos` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/avisos` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/avisos` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/avisos` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/completar-perfil` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /cuenta |
| `/completar-perfil` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /cuenta |
| `/completar-perfil` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /cuenta |
| `/completar-perfil` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /cuenta |
| `/confirmaciones` | Admin | oscuro | no | 0/0 | 1/1/1 | 0/0/0 | 1/1/1 | sin clase estandar · aire: page-heading → meeting-tabs: 24 ✗ debería ser 16 |
| `/confirmaciones` | Admin | claro | no | 0/0 | 1/1/1 | 0/0/0 | 1/1/1 | sin clase estandar · aire: page-heading → meeting-tabs: 24 ✗ debería ser 16 |
| `/confirmaciones` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /respuestas?tab=confirmar |
| `/confirmaciones` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /respuestas?tab=confirmar |
| `/confirmaciones` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /respuestas?tab=confirmar |
| `/confirmaciones` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /respuestas?tab=confirmar |
| `/confirmaciones` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /respuestas?tab=confirmar |
| `/confirmaciones` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /respuestas?tab=confirmar |
| `/confirmaciones` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /respuestas?tab=confirmar |
| `/confirmaciones` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /respuestas?tab=confirmar |
| `/confirmaciones` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /respuestas?tab=confirmar |
| `/confirmaciones` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /respuestas?tab=confirmar |
| `/confirmar-enlace` | Anónimo | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | redirige a /ingresar?error=enlace · sin clase estandar |
| `/confirmar-enlace` | Anónimo | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | redirige a /ingresar?error=enlace · sin clase estandar |
| `/cuenta` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cuenta` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cuenta` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cuenta` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cuenta` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cuenta` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cuenta` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cuenta` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cuenta` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cuenta` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cuenta` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/cuenta` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/demo/cronograma` | Admin | oscuro | no | 0/0 | 1/1/1 | 0/0/0 | 0/0/0 | sin clase estandar · aire: page-heading → notice: 24 ✗ debería ser 16 |
| `/demo/cronograma` | Admin | claro | no | 0/0 | 1/1/1 | 0/0/0 | 0/0/0 | sin clase estandar · aire: page-heading → notice: 24 ✗ debería ser 16 |
| `/demo/cronograma` | Coord-I | oscuro | no | 0/0 | 1/1/1 | 0/0/0 | 0/0/0 | sin clase estandar · aire: page-heading → notice: 24 ✗ debería ser 16 |
| `/demo/cronograma` | Coord-I | claro | no | 0/0 | 1/1/1 | 0/0/0 | 0/0/0 | sin clase estandar · aire: page-heading → notice: 24 ✗ debería ser 16 |
| `/demo/editor` | Admin | oscuro | no | 0/0 | 1/1/1 | 0/0/0 | 1/1/2 | sin clase estandar · aire: panel → panel: 24 ✗ debería ser 8 |
| `/demo/editor` | Admin | claro | no | 0/0 | 1/1/1 | 0/0/0 | 1/1/2 | sin clase estandar · aire: panel → panel: 24 ✗ debería ser 8 |
| `/demo/editor` | Coord-I | oscuro | no | 0/0 | 1/1/1 | 0/0/0 | 1/1/2 | sin clase estandar · aire: panel → panel: 24 ✗ debería ser 8 |
| `/demo/editor` | Coord-I | claro | no | 0/0 | 1/1/1 | 0/0/0 | 1/1/2 | sin clase estandar · aire: panel → panel: 24 ✗ debería ser 8 |
| `/demo/sistema` | Admin | oscuro | no | 0/0 | 28/28/28 | 0/0/0 | 2/2/2 | sin clase estandar · aire: page-heading → panel: 24 ✗ debería ser 16 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/demo/sistema` | Admin | claro | no | 0/0 | 28/28/28 | 0/0/0 | 2/2/2 | sin clase estandar · aire: page-heading → panel: 24 ✗ debería ser 16 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/demo/sistema` | Coord-I | oscuro | no | 0/0 | 28/28/28 | 0/0/0 | 2/2/2 | sin clase estandar · aire: page-heading → panel: 24 ✗ debería ser 16 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/demo/sistema` | Coord-I | claro | no | 0/0 | 28/28/28 | 0/0/0 | 2/2/2 | sin clase estandar · aire: page-heading → panel: 24 ✗ debería ser 16 ¦ panel → panel: 24 ✗ debería ser 8 |
| `/ingresar` | Anónimo | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | sin clase estandar |
| `/ingresar` | Anónimo | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | sin clase estandar |
| `/mas` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mas` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mas` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mas` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mas` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mas` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mas` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mas` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mas` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mas` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mas` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mas` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-servicio` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-servicio` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-servicio` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-servicio` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-servicio` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-servicio` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-servicio` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-servicio` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-servicio` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-servicio` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-servicio` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/mi-servicio` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/pendiente` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /inicio · sin clase estandar |
| `/pendiente` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /inicio · sin clase estandar |
| `/pendiente` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /inicio · sin clase estandar |
| `/pendiente` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | redirige a /inicio · sin clase estandar |
| `/recuperar` | Anónimo | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | sin clase estandar |
| `/recuperar` | Anónimo | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | sin clase estandar |
| `/registro` | Anónimo | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | sin clase estandar |
| `/registro` | Anónimo | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | sin clase estandar |
| `/respuestas` | Admin | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/respuestas` | Admin | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/respuestas` | Coord-I | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/respuestas` | Coord-I | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/respuestas` | Resp | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/respuestas` | Resp | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/respuestas` | Integ | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/respuestas` | Integ | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/respuestas` | Pastor | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/respuestas` | Pastor | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/respuestas` | Solo ve | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/respuestas` | Solo ve | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 |  |
| `/reuniones/f8ff3c35…` | Anónimo | oscuro | no | 0/0 | 1/1/1 | 0/0/0 | 0/0/0 | sin clase estandar · aire: page-heading → panel: 24 ✗ debería ser 16 |
| `/reuniones/f8ff3c35…` | Anónimo | claro | no | 0/0 | 1/1/1 | 0/0/0 | 0/0/0 | sin clase estandar · aire: page-heading → panel: 24 ✗ debería ser 16 |
| `/salida` | Anónimo | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | sin clase estandar |
| `/salida` | Anónimo | claro | no | 0/0 | 0/0/0 | 0/0/0 | 1/1/1 | sin clase estandar |
| `/unirse` | Anónimo | oscuro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | sin clase estandar |
| `/unirse` | Anónimo | claro | no | 0/0 | 0/0/0 | 0/0/0 | 0/0/0 | sin clase estandar |
