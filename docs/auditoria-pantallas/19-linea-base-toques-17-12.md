# Auditoría de pantallas · 19 · Línea de base de toques (Fase 0) y después

Fecha: 17/12/2026 · plan UI/UX (`docs/PENDIENTES.md › Diseño, textos y pantallas`). Solo datos ficticios: Supabase **local** (semilla de la pasada, `@pasada.invalid`), nunca el real.

## Cómo se midió

- 390 × 844 px, táctil, claro; Playwright con `channel: "chrome"` contra `next dev` de esta rama (antes: el mismo recorrido sobre el código de `main`, commit `6a9b26d`).
- **Toques**: cada botón, fila o pastilla tocada. **Campos**: lo que se completa o se elige en un selector (cuenta aparte, como en el registro de Codex). La acción final se cuenta pero no se toca.
- **Desplazamiento**: suma de píxeles que hubo que scrollear para dejar cada elemento tocado a la vista (entre la cabecera y la barra de abajo; dentro de una hoja, el scroll de la hoja). **Hasta la acción final**: lo que falta scrollear, en esa pantalla, para ver el botón principal.
- **Idas y vueltas**: toques en «Atrás» / volver a una pantalla ya vista.
- Roles: `admin` para Nueva reunión, `rmus` (Responsable de Música) para el Setlist.

## Tareas

1. **Copiar «Domingo completo» a la semana siguiente.** La fecha propuesta (27/12) ya tiene «Domingo con cambios»: la tarea se cierra de las dos formas posibles.
2. **Crear desde cero**: fecha, hora, 6 equipos, título.
3. **Setlist con 5 canciones**: cambiar el tono de 3 y compartir.

## Resultados

| Tarea | Toques | Campos | Scroll total | Scroll hasta la acción final | Idas y vueltas |
|---|---|---|---|---|---|
| 1a · Copiar y «Crear otra» (antes) | 3 | 0 | 577 px | 539 px | 0 |
| 1a · Copiar y «Crear copia igual» (después) | 3 | 0 | 4 px | 4 px | 0 |
| 1b · Copiar y cambiar la fecha a mano (antes) | 3 | 1 (fecha) | 419 px | 381 px | 0 |
| 1b · Copiar y «Pasar al 03/01» (después) | 4 | 0 | 4 px | 4 px | 0 |
| 2 · Desde cero (antes) | 9 | 3 | 0 px | 0 px | 0 |
| 2 · Desde cero (después) | 9 | 3 | 0 px | 0 px | 0 |
| 3 · Setlist: 3 tonos y compartir (antes) | 4 (3 «Guardar» + compartir) | 3 (tono) | 5 523 px | 4 959 px | 0 |
| 3 · Setlist: 3 tonos y compartir (después) | 7 (3 filas + 3 «Guardar» + compartir) | 3 (tono) | 4 px | 4 px | 0 |

Largo de la pantalla del Setlist con 5 canciones: **5 716 px → 2 155 px**.

### Lectura honesta

- **Copiar**: los toques no bajan (la tarea 1b sube uno, pero se acaba de escribir la fecha); lo que cambia es que ya no se scrollea (el botón queda fijo sobre la barra) y que no hay que escribir la fecha.
- **Desde cero**: sin cambios medibles a 390 px; la fecha y la hora en una fila ahorran alto, no toques. «Paso 1 de 3» deja de aparecer antes de elegir camino.
- **Setlist**: suma 3 toques (abrir la fila de cada canción) y restó casi todo el scroll: de 5 523 px a 4 px. El orden se sigue cambiando con «Subir» y «Bajar» dentro de la hoja; el asa para arrastrar quedó pendiente (ver `PENDIENTES`).

## Lo que no se pudo comprobar

- Aire (`medir-aire.mjs`) del código anterior: el servidor de `main` en paralelo no arrancó (`node_modules` enlazado fuera del proyecto), así que solo está el «después» (sin desvíos, ver el PR).
- Celular real y lector de pantalla.
- Esta medición dejó dos reuniones de prueba (borradores) y un «Compartido · versión 1» en el Setlist de «Domingo completo» de la base **local** de auditoría; los borradores se cancelaron.

## Tanda 4 · En vivo (17/12/2026)

Mismo método: 360 × 780 px, táctil, oscuro (En vivo es siempre oscuro), build de producción de `main` (antes) y de la rama (después), Supabase **local de auditoría** (`@pasada.invalid`), reunión «Domingo completo» ya iniciada en la primera actividad. Roles: `rprog` (Coordinación, opera) e `imus` (sin edición, solo mira).

| Medida | Antes | Después |
|---|---|---|
| Coordinación · alto de la pantalla | 1 428 px | 1 021 px |
| Sin edición · alto de la pantalla | 1 344 px | 989 px |
| «Después» (alto) | 399 px | 44 px (plegado) |
| Toques para pasar a la siguiente actividad | 1 | 1 |
| Scroll para llegar a «Siguiente» | 0 px (fijo, arriba del borde a 13 px del pie de la ventana) | 0 px |
| «Vista escenario» (Coordinación) | botón de 44 px en el encabezado | entrada de «Más acciones» (+1 toque; abre y devuelve el foco a «Más») |

**Revisión de flujo.** Entradas: la consola se abre desde «En vivo» de la barra de abajo y desde Reunión; sin cambios. Repetidos: la lista de «Después» repite las actividades del panel «Planificado vs. real» (que sigue abierto en escritorio): por eso se pliega. «Vista escenario» no se repetía. Permisos: «Más acciones» solo existe si la persona opera y tiene el control; una persona que opera sin el control, o que solo mira, no tendría la entrada, así que conserva el botón del encabezado (hallazgo: mover el botón sin más les quitaba la vista escenario). «Planificado vs. real» a Cierre queda fuera de esta tanda.

**Hallazgo.** «Pasar a…» (hoy «Siguiente: » + nombre) **ya estaba abajo** en una barra fija; no se movió. Un test lo fija.

**Lo que no se pudo comprobar:** celular real, lector de pantalla, claro (la pantalla es siempre oscura). `medir-aire.mjs` marca 16 px bajo la cabecera en vez de 12: ya era así (En vivo conserva sus tamaños, DESIGN.md) y no cambió. No se midió el aire «antes» con la herramienta. Esta medición dejó la reunión «Domingo completo» (20/12) de la base **local de auditoría** iniciada, y puse una clave local de prueba a `rprog` e `imus` de esa base.
