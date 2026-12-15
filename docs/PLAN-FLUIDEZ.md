# Plan: fluidez en toda la app, pantalla por pantalla (15/12/2026)

## Dónde quedamos (leer esto primero al retomar)

| Tanda | Estado | Cómo quedó |
|---|---|---|
| 1. Selección y respuesta al tocar (A y B) | ✔ **Publicada** (PR #470, 15/12/2026) | Los conmutadores grises (`.coverage-tabs`, `.reunion-tabs`) marcan lo elegido con borde de acento de 1 px. Token nuevo `--press-dim` (0,92): los botones a todo el ancho se oscurecen, las filas de listas y los pliegues se tiñen, y lo chico sigue achicándose. Las filas de `.tap-row` no tenían respuesta al tocar (la regla apuntaba a `.more-links`, clase que ya no se usa): ahora se tiñen. Prueba: `tests/fluidez-tanda1.test.ts`. Regla en `DESIGN.md › Al apretar`. |
| 2. Esqueletos (C) | ✔ **Publicada** (PR #471, 15/12/2026) | 17 pantallas de detalle con su `loading.tsx` (ver C). «Armar la reunión» ya tenía esqueleto con `Suspense` en `[id]/page.tsx` y una prueba que impide poner `loading.tsx` ahí; no se tocó. Prueba: `tests/loading-skeletons.test.ts` (existe, usa `PageSkeleton` y se dibuja). **No se vio en un navegador:** el esqueleto solo aparece si el servidor tarda, y la prueba con la petición retrasada no sirve en desarrollo. Mirar en el celular con red lenta. |
| 3. Animaciones (D) | ✔ **Construida, pendiente de publicar** (rama `feat/animaciones`) | Token `--duration-fade` (150 ms) y un solo fundido de opacidad: el contenido de los pliegues al abrirse. La pantalla ya entraba con `RouteArrival` (160 ms, en `shell.tsx`); no se duplicó. «Guardado» cambia de color con el mismo tiempo. Sin animación: En vivo, matrices y tablas (`.coverage-table-scroll`), ingreso. Con «reducir movimiento» no hay ninguna. Visto en un navegador a 360 px. Prueba: `tests/fluidez-tanda3.test.ts`. Regla en `DESIGN.md › Animaciones`. |

**Lo siguiente:** publicar la tanda 3. Después de eso, este plan está terminado; solo queda mirar en un celular real los esqueletos (red lenta) y los fundidos. Lo que sigue en la app es `docs/PLAN-COBERTURA.md` (sin aprobar).

## Lo que ya existe (no hay que inventarlo)

- **Esqueleto:** ya es token (`--skeleton`, `--skeleton-shine`) y regla (aparece a los 150 ms, `SkeletonTapList` copia la forma real de la fila). 21 de 55 pantallas tienen `loading.tsx`. **Falta en las pantallas de detalle**, no el sistema.
- **Respuesta al tocar:** tokens `--scale-press` (0,96) y `--duration-press` (140 ms) y unas 20 reglas `:active`.
- **Hoja:** `--duration-sheet` y `--ease-sheet`, ya en las hojas.

## A. Selección: de la caja gris al borde de acento de 1 px (✔ tanda 1)

El problema es una familia concreta: el conmutador con fondo gris donde lo elegido es otra caja (la de «Calendario | Lista»). Hay tres familias; solo esa cambia.

| Familia | Dónde está | Propuesta | Marca |
|---|---|---|---|
| Caja gris que confunde | `.coverage-tabs` (Reuniones: Calendario/Lista; Cobertura), `.reunion-tabs` (secciones de la reunión), `.enlaces-tabs` en la ficha de canción (`ficha-tabs.tsx`) | **Borde de acento de 1 px** en lo elegido, sin caja. Recursos ya lo tiene. | ✔ |
| Subrayado de 2 px | `.admin-tabs`, `.directory-tabs`, `.editor-tabs`, `.meeting-tabs`, `.schedule-periods`, `.detail-section-nav` | **Dejar.** Son pestañas de contenido y se leen bien. | ✔ |
| Relleno de acento | `.pill`, `.filter-chips`, `.enlaces-filter` | **Dejar.** Son filtros; el relleno es claro. | ✔ |
| Barra de abajo y menú lateral | `.bottom-nav`, `.sidebar` | **Dejar.** | ✔ |
| Día del calendario y estado de disponibilidad | `.calendar-day-select`, `.area-state-choice` | **Revisar** al medirlos; hoy no se sabe si confunden. | ✔ |

## B. Respuesta al tocar: una regla, dos tamaños (✔ tanda 1)

**Regla propuesta:** lo chico (íconos, pestañas, botones de ancho propio) se achica al apretar; **lo ancho** (que ocupa todo el ancho) **solo cambia de color**, porque al achicarse el borde se corre del dedo y el toque se pierde.

| Elemento ancho | Hoy | Propuesta | Marca |
|---|---|---|---|
| Fila de canción | Ya corregido (PR #465) | — | ✔ |
| Botones a todo el ancho («Guardar» de hojas y formularios) | `.button:active` achica | Solo color | ✔ |
| Filas de «Más» (`.more-links a`) | Achica | Solo color | ✔ |
| Pliegues (`.fold-form > summary`, `.catalog-panel .fold-row`) | Achica | Solo color | ✔ |
| Filas de listas (`.tap-row`) | A medir | Solo color si ocupan todo el ancho | ✔ |

## C. Esqueleto: dónde falta (✔ hecho el 15/12/2026)

La pantalla de armar la reunión (`cronograma/[id]`) ya tenía esqueleto propio con `Suspense`; el plan original la daba por faltante y estaba mal.

| Pantalla | Prioridad | Marca |
|---|---|---|
| `cronograma/[id]/personas`, `equipos/[teamId]`, `resumen`, `ver`, `cierre` | Alta | ✔ |
| `personas/[id]`, `notas/[id]`, `mi-area/equipo`, `repertorio/[id]`, `material/[id]` | Media | ✔ |
| `disponibilidad`, `disponibilidad/equipo`, `cobertura/personas` | Media | ✔ |
| `cronograma/catalogos`, `cronograma/contenidos`, `cronograma/nueva`, `practica` | Baja | ✔ |
| Ingreso, registro, recuperar, salida | **No.** Son formularios rápidos; un esqueleto sobra. | ✔ (se dejaron sin) |
| `cronograma/[id]/compartir`, `observacion`, `en-vivo` | Sin decidir | ☐ no se tocaron: compartir y observación son cortas, y En vivo no debe distraer |

**Cómo quedó:** cada pantalla usa `PageSkeleton` con su etiqueta «Cargando…»; algunas con filtros o dos paneles según su forma. No tienen la forma exacta del contenido real (solo paneles de filas); si alguna se ve distinta al cargar, afinarla con `SkeletonTapList` o `children`.

## D. Animaciones: dónde sirven y dónde no (✔ tanda 3)

**Sirven** (cambian de estado y la persona necesita verlo): abrir y cerrar pliegues, cambio de pestaña o vista, aparición de la lista tras el esqueleto (entrada suave), confirmación de «Guardado», avisos que entran y salen.

**No sirven:** la consola En vivo (no debe distraer en pleno servicio), las matrices y tablas, listas largas al desplazarse, el ingreso. Todo respeta «reducir movimiento».

**Reglas propuestas para DESIGN.md:** una sola animación por acción; hasta 360 ms; nada que mueva el contenido bajo el dedo; token nuevo `--duration-fade` (150 ms) para entradas.

| Dónde | Propuesta | Marca |
|---|---|---|
| Pliegues y cambio de pestaña | Entrada suave | ✔ pliegues; el cambio de pestaña y de pantalla ya lo hacía `RouteArrival` |
| Lista tras esqueleto | Aparece con fundido | ✔ ya cubierto por `RouteArrival` |
| «Guardado» y avisos | Entra y sale | ✔ «Guardado» cambia de color; los avisos no se tocaron |
| En vivo, matrices, tablas | **Nada** | ✔ |

## Orden y costo

1. **Tanda 1 (chica, solo CSS):** A y B. Se mide a 360 px claro y oscuro.
2. **Tanda 2 (mediana):** C, un `loading.tsx` por pantalla de la lista, con la forma real.
3. **Tanda 3 (mediana):** D y la regla en `DESIGN.md`, solo lo marcado.

Cada tanda se muestra antes de publicar. Falta probar todo en un celular real.
