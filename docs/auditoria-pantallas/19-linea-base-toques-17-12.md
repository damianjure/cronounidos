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

## Tanda 5 · Editor de actividad (17/12/2026)

Mismo método: 360 × 780 px, táctil; Supabase **local de auditoría** (`@pasada.invalid`), `rprog` (Coordinación), reunión «Domingo completo» 20/12, actividad «Alabanza y adoración» con 5 canciones, hoja «Editar actividad». Antes: código de `main` (9af00ca). Claro y oscuro dieron lo mismo. El desplazamiento es el mínimo para dejar cada elemento tocado sobre el pie fijo (y=707).

| Medida | Antes | Después |
|---|---|---|
| Datos · alto del contenido | 914 px (323 px de desplazamiento) | 751 px |
| Canciones · alto del contenido | 1 416 px | 424 px (cabe sin desplazar) |
| Datos · «Subir / Bajar» | fila de 51 px sobre las pestañas | en «···» (0 px) |
| Datos · «Nota privada» (con texto) | arranca en y=649, tapada por el pie | y=486, a la vista |
| Tarea D · minutos y nota (la nota ya tenía texto) | 3 toques con Guardar (2 campos), 105 px de desplazamiento | 3 con Guardar (1 campo: «+5»), 0 px |
| Tarea C · sumar 2 canciones y poner tono a una | 5 toques con Guardar (1 campo de texto), 431 px | 7 con Guardar (pestaña, «+ Agregar canciones», 2 canciones, «Listo», 1 elección de tono), 54 px |
| Tono de una canción ya cargada | campo de texto en y≈1026 (hay que desplazar) | selector en la fila, a la vista |

**Lectura honesta.** El catálogo a pedido suma dos toques a sumar canciones («+ Agregar canciones» y «Listo»; «Listo» es opcional) y la primera nota en una actividad sin nota suma uno («+ Nota privada»). Lo que se gana es alto de pantalla y que el tono se cambia sin buscarlo. La fila de canción mide 52 px con el título en dos líneas. Un nombre largo se corta en su campo (160 px; se lee entero en el título de la hoja).

**Chequeos.** `auditar-diseno.mjs` a 360 px, claro y oscuro, sobre la reunión: sin fallas; las dudas son de la página de atrás (ya estaban). `medir-aire.mjs` marca lo de siempre en el editor (barra de acciones fija, `panel → panel: 24`) y el Setlist da 8 / 12; no cambiaron. Dentro de la hoja (script propio, ambos temas, Datos y Canciones): 0 textos bajo 14 px, 0 controles bajo 44 px, 0 desbordes.

**Lo que no se pudo comprobar:** celular real y lector de pantalla; los E2E con cuenta (`flows.spec.ts`, `prefix.spec.ts`) porque piden el Supabase local estándar (54321). El chequeo dejó un borrador autoguardado en «Domingo completo» 20/12 de la base local de auditoría: «Bienvenida» con 15 min, una posición más abajo, y otro tono en una canción (datos ficticios; lo publicado no cambió).

## Tanda 6 · Material de Multimedia y Biblioteca (18/12/2026)

Mismo método: 360 × 780 px, táctil, claro y oscuro (dan lo mismo); Supabase **local de auditoría** (`@pasada.invalid`, puerto 55321), servidor `next dev` de la rama. Material: «Domingo con cambios» 27/12, con dos actividades: «Alabanza y adoración» (5 canciones, 3 con letra, una nota) y «Mensaje» (un enlace); rol Multimedia (`rmulti`), que es quien ve «Marcar como preparado». Biblioteca: Recursos › Canciones con las 60 canciones de la semilla (35 sin letra, 10 sin enlaces). «Antes» es el código de `main` (9e8750b), medido antes de tocar código.

### Medidas

| Medida | Antes | Después |
|---|---|---|
| Material · «‹ Materiales» | debajo del título y de la ayuda (y = 328) | primera cosa de la página (y = 85) |
| Material · alto de la pantalla | 2 456 px | 2 281 px |
| Material · desplazamiento hasta «Marcar como preparado» de la 2.ª actividad | 2 182 px | 1 960 px |
| Material · «Marcar como preparado» | botón principal, 1 por actividad | de contorno (45 px de alto, sin cambio) |
| Material · letra de la lista y de las notas | monoespaciada (`<pre>`) | tipo normal, color de texto |
| Biblioteca · alto de una fila | 90–139 px (casi todas 117–118) | 64 px (81–85 si el detalle da dos líneas) |
| Biblioteca · canciones visibles sin desplazar | 3 | 5 |
| Biblioteca · alto de la lista de 10 | 1 575 px | 1 241 px |
| Biblioteca · toques para ver solo las canciones sin letra | 2 (Filtros → Sin letra) | 1 (chip «Sin letra 35») |
| Biblioteca · ▶ | 44 × 44 | 44 × 44 |
| Biblioteca · «Sin letra» | chip amarillo en 6 de 10 filas | «· sin letra» en gris en la línea de detalle |

**Empeora o no cambia:** el chip «Sin letra 35» ocupa una fila nueva (44 px + 16) encima de «N canciones»; sin letra sigue siendo el estado de 35 de 60 canciones, así que el aviso ya no destaca pero tampoco se pierde (queda en gris y en el chip). Una fila con artista largo parte el detalle en dos líneas (81–85 px). Quien solo mira la biblioteca ve los dos chips pero no puede cargar la letra desde la lista (ya era así). «usada el…» ya no se ve sin abrir la ficha (un toque más para quien la usaba para elegir).

**Aire (`medir-aire.mjs`, 360 px, ambos temas):** Material, 8 (volver → título) · 16 (título → pestañas) · 16 (pestañas → tarjeta) · 8 entre tarjetas · 8 antes de «Cómo funciona»; Biblioteca, 16 (buscador → chips) · 16 (chips → contador) · 8 (contador → lista). Sin desvíos. `auditar-diseno.mjs`: Material tenía 2 fallas de «tarjeta dentro de tarjeta» (los plegados «Agregar enlace» y «Cargar canción y letra» eran `.panel` dentro de la tarjeta de la actividad) y quedaron en 0 al pasarlos a `.fold-row`; Biblioteca 0 fallas y una duda que ya estaba. No se midió el aire «antes» con la herramienta.

### Revisión de flujo (tres-reglas)

- **Entradas.** Material: «Más › Recursos › Materiales › reunión», la pestaña «Material» de la reunión (Multimedia, y Programa y Admin aunque no haya nada) y las notificaciones de letras. Biblioteca: «Recursos › Canciones» (Coordinación, Admin, Responsable de Música/Sonido/Multimedia y responsables de equipo; el resto ve el aviso de que no es para su rol). No hay otra entrada a la lista de canciones: la hoja de canción del Setlist y el editor usan su propio catálogo.
- **Repetidos.** «Sin letra» salía tres veces: pastilla amarilla en cada fila, opción en «Filtros» y, en Material, «Sin letra todavía» por canción. Quedan la opción de «Filtros» (se conserva) y el chip, que son el mismo filtro; en la fila queda una vez, en gris. «Marcar como preparado» se repite por actividad (por eso de contorno). La ayuda de Material se decía arriba y en «Cómo funciona» de otras pantallas; queda una sola vez, plegada. «usada el…» se repetía en cada fila y en el historial de la ficha: queda en el subtítulo de la ficha (junto al historial).
- **Permisos (probado con 6 roles):** Multimedia y Admin ven Material con «Marcar como preparado», «Agregar enlace» y «Cargar canción…»; Coordinación (`rprog`) ve Material sin «Marcar»; Música (`rmus`), Sonido (`rsonido`) e Integrante de Música (`imus`) reciben el aviso «El material de Multimedia lo ven…» con «‹ Materiales» arriba. Biblioteca: los seis ven los dos chips con los mismos números, filas de 64 px y el filtro por el chip (`?letra=sin` → 35 canciones, chip marcado y «Sin letra» en el resumen de filtros). Sin desborde horizontal ni errores de página en ningún rol, claro y oscuro.
- **Hallazgo que cambió la solución:** «Sin enlaces» **no existía como filtro**: el boceto lo daba por hecho. Hace falta una migración (aditiva): `search_song_library` suma `p_links` y `library_song_gaps(p_org)` devuelve los dos números sin traer filas (ver el PR y `supabase/migrations/20270218120600_biblioteca_sin_enlaces.sql`). Sin la migración la pantalla sigue andando: sin chips y, si alguien abre `?enlaces=sin`, cae al aviso de filtros no disponibles. «Sin enlaces» cuenta canciones sin Spotify ni YouTube (lo que dibuja el ▶).
- **Sin cambiar a propósito:** el nombre de la reunión no aparece en el título de Material (el boceto lo mostraba bajo el título; la fecha de la reunión se oculta en las subpantallas y hoy no hay nombre). Pedirlo implica leer la reunión en la página y tocar cuatro pruebas: queda en `PENDIENTES`. La fila de enlace («Presentación del mensaje · Enlace externo» + «Quitar») sigue partida a 360 px: no estaba en el boceto.

### Skills (salida resumida; si una choca con DESIGN.md gana DESIGN.md)

- **diagnostico-ui-generica.** G06 (alto): «Marcar como preparado» principal repetido por actividad → de contorno. G04 (medio): ayuda de párrafo antes del contenido → «Cómo funciona» al pie. G08 (medio): pastilla amarilla en el 60 % de las filas deja de avisar → gris en la línea de detalle y la excepción vive en el chip con número. G07 (bajo): letra en monoespaciada que compite con los títulos → tipo normal. G11: sin cambios (los espacios siguen la escala del Estándar).
- **copy-de-interfaz.**

| Dónde | Antes | Después | Regla |
|---|---|---|---|
| Material · volver | «← Materiales» bajo el título | «‹ Materiales» arriba a la izquierda | C2 + DESIGN (volver) |
| Material · ayuda | párrafo bajo el título | «Cómo funciona» al pie, mismo texto | C6 |
| Biblioteca · fila | «Sin letra» (pastilla) + «usada 16 dic» | «Artista · 115 BPM · sin letra» | C1, C6 |
| Biblioteca · chips | — | «Sin letra 35», «Sin enlaces 10» | C1 (sustantivo + número) |
| Ficha · subtítulo | «Artista · BPM · Música» | «… · usada 16 dic» o «… · nunca usada» | C6 |
| Material · plegados | «Cargar canción y letra de un grupo o especial», «Agregar enlace (Canva, Drive…)» | igual, ahora filas de la tarjeta | — |

- **sistema-visual-con-intencion.** S1: el punto focal de Material es el nombre de la actividad y su estado (a la derecha); ninguna acción principal en la lista (solo «Marcar» de contorno). En Biblioteca el acento queda para el chip activo, el ▶ y el título. S2: mínimo 14 px (la skill dice 13): gana DESIGN.md; ninguna letra baja de 14. S3: sin colores nuevos (todo con tokens).
- **navegacion-y-datos-en-movil.** N1: los chips son atajos de filtro, no navegación nueva; el chip activo se apaga tocándolo (`aria-current`). N2: ▶ de 44 × 44 con 8 px a su lado; chips de 44 px; filas de 64 px. N3: «Marcar como preparado» y «Quitar» siguen lejos del borde fijo de la barra de abajo. N6: se evita la lista larga con la ficha: la lista queda más corta (1 575 → 1 241 px).

### Lo que no se pudo comprobar

- Celular real, lector de pantalla y la entrega de un diseño de Canva por enlace con una cuenta de Multimedia (el boceto la pedía): se probó con el enlace de ejemplo, sin un Canva real.
- El «antes» de `medir-aire.mjs` y de `auditar-diseno.mjs` (el código de `main` no se sirvió en paralelo).
- Esta tanda dejó en la base **local de auditoría**: clave local de prueba para `rmulti`, `rmus`, `admin` y `rsonido`; en «Domingo con cambios» 27/12, cinco canciones en «Alabanza y adoración» y un enlace de ejemplo en «Mensaje» (datos ficticios, sin tocar lo publicado); y la migración de esta tanda ya aplicada a esa base.

## Tanda 7 · Reuniones, Inicio y Cierre (18/12/2026)

360 × 780 px, táctil, claro y oscuro; Playwright con `channel: "chrome"` contra `next dev` de esta rama y la base **local** de auditoría (datos ficticios); cinco roles: Admin, Coordinación (`rprog`), Responsable de Música (`rmus`), Integrante (`imus`) y Pastor. «Antes» = el diagnóstico de la fase 1 sobre `main`; «después» = esta rama, medido.

| Pantalla | Antes | Después |
|---|---|---|
| Reuniones · Lista (Admin/Coordinación) | 2 581 px; 5 bandas de controles antes de la primera fila; primera reunión en y=481 | 2 173 px; 3 bandas (Calendario·Lista, selector, buscar·Filtros); primera reunión en y=337 |
| Reuniones · Lista (Integrante/Pastor) | 1 175 px | 1 175 px (la fila ya era corta) |
| Inicio · Coordinación | 1 930 px; misma reunión 3 veces | 1 412 px; una vez |
| Inicio · Responsable de Música | 1 681 px | 1 285 px |
| Inicio · Integrante | 1 704 px | 1 348 px |
| Inicio · Pastor / Admin | 1 130 / 920 px | 1 122 / 860 px |
| Cierre de una reunión de hoy, sin empezar (Coordinación) | 820 px con «Necesitan atención», «Por equipo» y «En vivo» | 780 px: «Todavía no hay nada para cerrar» + «Ir a Personas» |
| Cierre terminada | 1 596 / 1 331 / 913 px | igual |

- **Toques:** cobertura del mes desde la Lista: 1 → 2 (Lista › Calendario › Puestos). Cierre de hoy antes de empezar: la pestaña ya no está; se llega por la dirección o desde En vivo cuando empieza. El resto no cambia.
- **Aire (`medir-aire.mjs`):** todo en regla en claro y oscuro (12 bajo la cabecera, 16 alrededor de pestañas, 20 entre grupos de Inicio). **`auditar-diseno.mjs`:** 0 fallas en las tres pantallas; una duda ya conocida de Inicio («Equipos · 0 de 6 listos», título de pliegue de 16/600).
- **Controles de menos de 44 px:** 0 en las 60 capturas. **Desbordes horizontales:** 0.

### Lo que no se pudo comprobar

- Celular real y lector de pantalla.
- Acciones que escriben (crear, cancelar, responder) y los roles Sonido, Multimedia y Transmisión.
- Que la persona sin «Cobertura» en la Lista la encuentre en Calendario: es el cambio decidido, no se probó con alguien.
