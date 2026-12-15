# Plan: fluidez en toda la app, pantalla por pantalla (15/12/2026)

**Estado:** la tanda 1 (A y B) está construida, sin publicar; las tandas 2 y 3 siguen sin construir. Se armó leyendo el CSS y las rutas (55 pantallas); nada se midió en pantalla todavía. Marcar cada fila con ✔ (sí), ✘ (no sirve aquí) o una nota.

## Lo que ya existe (no hay que inventarlo)

- **Esqueleto:** ya es token (`--skeleton`, `--skeleton-shine`) y regla (aparece a los 150 ms, `SkeletonTapList` copia la forma real de la fila). 21 de 55 pantallas tienen `loading.tsx`. **Falta en las pantallas de detalle**, no el sistema.
- **Respuesta al tocar:** tokens `--scale-press` (0,96) y `--duration-press` (140 ms) y unas 20 reglas `:active`.
- **Hoja:** `--duration-sheet` y `--ease-sheet`, ya en las hojas.

## A. Selección: de la caja gris al borde de acento de 1 px

El problema es una familia concreta: el conmutador con fondo gris donde lo elegido es otra caja (la de «Calendario | Lista»). Hay tres familias; solo esa cambia.

| Familia | Dónde está | Propuesta | Marca |
|---|---|---|---|
| Caja gris que confunde | `.coverage-tabs` (Reuniones: Calendario/Lista; Cobertura), `.reunion-tabs` (secciones de la reunión), `.enlaces-tabs` en la ficha de canción (`ficha-tabs.tsx`) | **Borde de acento de 1 px** en lo elegido, sin caja. Recursos ya lo tiene. | |
| Subrayado de 2 px | `.admin-tabs`, `.directory-tabs`, `.editor-tabs`, `.meeting-tabs`, `.schedule-periods`, `.detail-section-nav` | **Dejar.** Son pestañas de contenido y se leen bien. | |
| Relleno de acento | `.pill`, `.filter-chips`, `.enlaces-filter` | **Dejar.** Son filtros; el relleno es claro. | |
| Barra de abajo y menú lateral | `.bottom-nav`, `.sidebar` | **Dejar.** | |
| Día del calendario y estado de disponibilidad | `.calendar-day-select`, `.area-state-choice` | **Revisar** al medirlos; hoy no se sabe si confunden. | |

## B. Respuesta al tocar: una regla, dos tamaños

**Regla propuesta:** lo chico (íconos, pestañas, botones de ancho propio) se achica al apretar; **lo ancho** (que ocupa todo el ancho) **solo cambia de color**, porque al achicarse el borde se corre del dedo y el toque se pierde.

| Elemento ancho | Hoy | Propuesta | Marca |
|---|---|---|---|
| Fila de canción | Ya corregido (PR #465) | — | ✔ |
| Botones a todo el ancho («Guardar» de hojas y formularios) | `.button:active` achica | Solo color | |
| Filas de «Más» (`.more-links a`) | Achica | Solo color | |
| Pliegues (`.fold-form > summary`, `.catalog-panel .fold-row`) | Achica | Solo color | |
| Filas de listas (`.tap-row`) | A medir | Solo color si ocupan todo el ancho | |

## C. Esqueleto: dónde falta

Sin `loading.tsx` hoy. Prioridad según uso:

| Pantalla | Prioridad | Marca |
|---|---|---|
| `cronograma/[id]` (armar la reunión) y sus subpantallas: personas, equipos, resumen, ver, cierre | Alta | |
| `personas/[id]`, `notas/[id]`, `mi-area/equipo`, `repertorio/[id]`, `material/[id]` | Media | |
| `disponibilidad`, `disponibilidad/equipo`, `cobertura/personas` | Media | |
| `cronograma/catalogos`, `cronograma/contenidos`, `cronograma/nueva`, `practica` | Baja | |
| Ingreso, registro, recuperar, salida | **No.** Son formularios rápidos; un esqueleto sobra. | |

## D. Animaciones: dónde sirven y dónde no

**Sirven** (cambian de estado y la persona necesita verlo): abrir y cerrar pliegues, cambio de pestaña o vista, aparición de la lista tras el esqueleto (entrada suave), confirmación de «Guardado», avisos que entran y salen.

**No sirven:** la consola En vivo (no debe distraer en pleno servicio), las matrices y tablas, listas largas al desplazarse, el ingreso. Todo respeta «reducir movimiento».

**Reglas propuestas para DESIGN.md:** una sola animación por acción; hasta 360 ms; nada que mueva el contenido bajo el dedo; token nuevo `--duration-fade` (150 ms) para entradas.

| Dónde | Propuesta | Marca |
|---|---|---|
| Pliegues y cambio de pestaña | Entrada suave | |
| Lista tras esqueleto | Aparece con fundido | |
| «Guardado» y avisos | Entra y sale | |
| En vivo, matrices, tablas | **Nada** | |

## Orden y costo

1. **Tanda 1 (chica, solo CSS):** A y B. Se mide a 360 px claro y oscuro.
2. **Tanda 2 (mediana):** C, un `loading.tsx` por pantalla de la lista, con la forma real.
3. **Tanda 3 (mediana):** D y la regla en `DESIGN.md`, solo lo marcado.

Cada tanda se muestra antes de publicar. Falta probar todo en un celular real.
