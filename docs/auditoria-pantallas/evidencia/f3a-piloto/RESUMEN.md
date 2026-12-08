# Piloto del chequeo automático (Fase 3a) — 360 px

Salidas crudas: `*.jsonl` (una por pantalla/tema) y capturas `A-claro.png`, `B-claro.png`, `D-claro.png`.
Estados: `estado-pasada-admin` (A, B, C) y `estado-pasada-iprogvivo` (D). A también en oscuro.

| Pantalla | Regla | Selector | Valor | ¿Real? | Acción |
|---|---|---|---|---|---|
| A (1.ª corrida) | repetido-con-form | `section.area-blocks > ul > li.block-fold` | 10 bloques con formulario abierto | FALSO: eran `details` cerrados (Chrome da medidas a su contenido) | recolector: descarta todo lo que está dentro de un `details` cerrado (salvo `summary`) |
| A (con `--abrir-pliegues`) | repetido-con-form | ídem | 10 bloques | FALSO: abrir todo a la fuerza vuelve «abierto» cualquier acordeón | la regla ya no se mide en la pasada con pliegues abiertos |
| B | repetido-con-form | `fieldset.field > ul > li` (6 casillas) y `label.field` (5) | 6 y 5 bloques | FALSO: filas de un formulario ajeno, no bloques con su propio form | conForm exige un `<form>` propio dentro de cada bloque |
| C1 | estructura-tarjeta-en-tarjeta ×4 | `section.panel.stack > details.panel` | tarjeta dentro de tarjeta | REAL | — |
| C1 | estructura-enlace-subrayado | `div.page-heading > a` «← Materiales» | subrayado fuera de `<p>` | REAL según la regla literal (decisión de diseño: ¿el «←» de volver queda exento?) | — |
| C1 | boton-primario-unico | `button-primary` «Marcar como preparado» | 2 primarios fuera de form abierto | REAL (uno por sección) | — |
| C1 | espacio-pastilla (duda) | `div.editor-toolbar > span.pill` «Nuevo» | 30 px de alto | REAL medida (la pastilla mide 30, no 24) | — |
| C1 | explicativo-largo (duda) | `div.page-heading p.muted` | 125 caracteres | REAL (bajada larga) | — |
| C2 | vacio-suelto | `p.position-holder` «Sin asignar» + pastilla | texto «Sin…» suelto | FALSO: rótulo de estado, no estado vacío | se ignoran elementos que contienen pastilla/chip |
| C2 | vacio-suelto ×2 | `section.panel > p` «Sin pedidos de reemplazo abiertos.»; `details.team-accordion > p.muted` «Sin puestos definidos.» | fuera de EmptyState | REAL | — |
| C2 | boton-primario-fila (con pliegues) | «Proponer reemplazo» ×11, «Registrar excepción» ×3 | primario repetido por fila | REAL (acción por puesto en primario) | — |
| C2 | espacio-pastilla (duda, 32) | `article.position-card span.pill` | 30–34 px de alto | REAL medida | — |
| D | (ninguna) | — | `section.panel.empty` «Sin tareas en esta reunión» con botón de contorno | — | pasa la regla 10 (ejercitada con un EmptyState real) |
| A | (ninguna) | — | claro y oscuro, con pliegues | — | limpia tras corregir el recolector |
