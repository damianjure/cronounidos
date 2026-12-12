# Informe de hallazgos · `/cronograma/[id]` (editor de la reunión)

Origen: PENDIENTES F5.3 (faltafinal 11/12/2026) y el pedido del propietario del 09/12/2026. Solo lectura: no se tocó código, no se corrió build, tests ni verify, y **no se abrió la pantalla en la app**. Todo sale de leer el código en `main` (`882ddca`). Lo que dice «sin verificar en pantalla» hay que medirlo antes de arreglar (`scripts/medir-aire.mjs`, 360 / 768 / 1280 px, claro y oscuro).

Archivos: `src/app/(interno)/cronograma/[id]/` (`page.tsx`, `editor-content.tsx`, `actions.ts`), `src/components/editor/` (`meeting-editor.tsx`, `sortable-block.tsx`, `block-move-menu.tsx`, `detail-panel.tsx`, `parallel-programs.tsx`), `src/components/agenda/agenda-view.tsx` y `src/app/globals.css`.

## 1. Cómo funciona hoy

### Qué muestra
`page.tsx` valida el UUID y envuelve `EditorContent` en un `Suspense` con `EditorSkeleton`. `EditorContent` ([editor-content.tsx:44](../../src/app/(interno)/cronograma/[id]/editor-content.tsx)) arma, de arriba abajo:

1. «‹ volver» (`MeetingBack`, según `?volver=`) y, si hay serie, «Serie: … · N.º n».
2. Avisos por query: `creada=1` (toast «Borrador creado»), `guardada=plantilla|error`, `ensayo=invitaciones`, `plantilla=tareas`.
3. `MeetingEditor` con pestañas de la reunión (`MeetingNav`, momento «preparar», sub «programa»), enlace de compartir, la línea «Qué falta» (`StatusLine`, solo si la lectura de puestos responde), lista de **Actividades** y detalle.
4. `LiveChangesPanel` solo si la reunión está en vivo (`running`/`interrupted`) y la lectura del historial responde.
5. `ProgramaTeamContent` («Contenido por equipo»).
6. `ParallelPrograms` solo en un programa principal (los hijos responden Forbidden).

### Quién puede qué
| Rol | Qué pasa | Dónde se decide |
|---|---|---|
| Quien edita reuniones (`can_edit_meetings`: Admin, Coordinación, Responsable de programa) | Editor completo: crear, mover, quitar, publicar (si además tiene `publish`), programas paralelos (si tiene `plan`), crear persona (si tiene `assign`), enviar cambios al vivo | `canEditMeetings` ([editor-content.tsx:55](../../src/app/(interno)/cronograma/[id]/editor-content.tsx)); la base manda |
| Responsable del equipo dueño de un **ensayo** | Mismo editor en **modo simple** (solo actividades y minutos), con etiqueta del equipo, sin catálogo (`emptyCatalog`), `canPublish` fijo en `true` | [editor-content.tsx:56-106](../../src/app/(interno)/cronograma/[id]/editor-content.tsx); modo simple en `meeting-editor.tsx:957` |
| Cualquier otro (Integrante, Pastor, Responsable de equipo sin ensayo) | `notFound()` | [editor-content.tsx:59](../../src/app/(interno)/cronograma/[id]/editor-content.tsx) |

Los de solo lectura usan `/cronograma/[id]/ver` (`AgendaView`), no esta ruta.

### Bloques y subbloques
- **Bloque** = actividad de la lista (`snapshot.blocks`): tipo de catálogo, «LIBRE» (tiempo sin actividad) o «SECCIÓN» (encabezado sin tiempo). Se agregan con `AddActions` (actividad, libre, sección) al pie de la lista, o con el «+» entre dos filas (`insertAt`, [meeting-editor.tsx:1383](../../src/components/editor/meeting-editor.tsx)).
- Cada fila ([sortable-block.tsx:150-330](../../src/components/editor/sortable-block.tsx)): manija de arrastre, hora planificada, ícono del tipo + nombre, línea de personas/recursos/paralelas, duración (solo texto), menú «Mover» y, con alabanza, la lista de canciones. Tocar la fila abre el detalle (hoja en celular, panel lateral en escritorio).
- **Subbloque** = «actividad paralela» (`subactivities`). Se edita **dentro del detalle** del bloque, en un `<details>` «Actividades paralelas (N)» ([detail-panel.tsx:743-884](../../src/components/editor/detail-panel.tsx)): nombre, equipo, responsable, notas, «Quitar» y «Agregar actividad paralela». El aviso dice «Las paralelas no desplazan el cronograma principal». En la fila aparece solo como «N paralelas» en la línea chica.
- No confundir con **programas paralelos** (`ParallelPrograms`, otra reunión hija con su propio horario, `create_parallel_program`). Hoy el vocabulario «paralela» sirve para dos cosas distintas.
- Borrar: un bloque vacío se quita al instante con «Deshacer»; uno con contenido pide confirmación listando lo que se pierde (`requestDelete`, [meeting-editor.tsx:443](../../src/components/editor/meeting-editor.tsx)). En celular también hay deslizar para «Eliminar».

### Mover arriba/abajo
Tres caminos, todos terminan en `requestMove(key, destino)`:
1. **Arrastrar** con la manija (dnd-kit, `lockVerticalAxis`, `dragEnd`).
2. **Teclado**: Espacio/Enter sobre la manija arma el movimiento, flechas eligen destino, Espacio confirma, Escape cancela (`keyboardToggle`/`keyboardMove`, con anuncio para lector de pantalla).
3. **Menú «Mover»** (`BlockMoveMenu`, [block-move-menu.tsx](../../src/components/editor/block-move-menu.tsx)): `<details>` con «Subir» y «Bajar» (deshabilitados en los extremos), anuncia «posición N de M» y devuelve el foco al resumen. **En menos de 1024 px el menú está recortado a 1 px salvo que tenga foco** (`globals.css:2308-2328`): en celular, un usuario táctil no tiene otro camino que arrastrar con la manija o con teclado externo.

Guardado: autosave y botón «Guardar»; hay respaldo local (`use-editor-backup`) y aviso de cambios sin guardar.

## 2. Circulitos de la línea que se superponen

El propietario habla de «circulitos con dibujo de la línea del cronograma». En el código hay **tres** familias de círculos y no hay una sola causa; **ninguna se vio en pantalla**, lo que sigue es lo que se deduce del CSS. Pedirle al propietario una captura (ancho, rol, reunión) reduce la búsqueda.

### 2.1 Candidato principal en `/cronograma/[id]`: el «+» entre actividades
`.editor-insert-row` (`globals.css:5922-5961`). El `<li>` tiene márgenes negativos (`-8px - 10px` arriba, `4px - 10px` abajo) y el botón es de 44 px para cumplir el área táctil; el círculo punteado de 24 px sale de `::before`.
- Cuentas a 12 px de `margin-bottom` del bloque (≥1450 px son 8): la fila ocupa 44 px, sube 18 px y baja 6 px; el área del botón **pisa 6 px del borde inferior de la fila de arriba y 6 px del superior de la de abajo**. El círculo (24 px) queda centrado en el hueco y no choca con el contenido, pero el área táctil sí cae sobre el final del campo de duración y sobre el menú «Mover» (ambos de 44 px de alto), y como el `li` del «+» va después en el DOM, **gana el toque**. Resultado: un toque en el borde inferior de una fila abre «Agregar actividad» en vez de lo que se quería.
- A 1450 px o más el hueco es de 8 px (no de 12): el círculo de 24 px **sí se monta sobre el borde** de las filas vecinas (hueco útil = 8 + 20 = 28 px, círculo de 24 px, borde de 1 px de cada fila) y se ve el punteado cortando el borde de la tarjeta. Sin verificar en pantalla.
- Se oculta mientras se arrastra (`[data-dragging]`), así que el solape es de estado en reposo.

### 2.2 En `/cronograma/[id]/ver` (y el resto de usos de `AgendaView`): nodo de la línea
`.agenda-node` (`globals.css:5850`, tonos en `6468-6471`) es un círculo de 20 px **absoluto** (`left:-2px; top:16px`) dentro de un `li` con `padding-left: var(--space-5)`; la línea vertical es el `li::before` (`5726`) y el alto del `li` lo dicta el botón `.agenda-row`, que crece con los minutos (`min-height: clamp(56px, minutos×3px, 180px)`, `6455`).
- **Capas viejas apiladas.** Hay tres generaciones del mismo adorno: la barra de tono `.agenda-row[data-tone]::before` (1196, anulada recién en 6467), el punto `li::after` de 14 px en `left:1px; top:22px` (5735, anulado recién en 5849 con `content: none`) y el nodo con ícono (5850). Hoy las dos primeras quedan apagadas por reglas posteriores; es una cascada frágil: si se reordena el CSS, el punto de 14 px queda **exactamente debajo** del nodo de 20 px (se ve un círculo doble).
- **El nodo no depende del alto de la fila.** `top: 16px` fijo: en filas de 56 px el nodo cae casi a la mitad, en filas de 180 px queda arriba (correcto), pero con la fila plegada (`.agenda-folded`, sin nodo, margen izquierdo de 7 px y borde de 2 px) la línea se quiebra y el siguiente nodo parece colgado.
- **Dentro de sección** (`data-in-section`): el `li` tiene `margin-left` de 12 px y, fuera de `.agenda-workspace`, además `border-left: 2px` (`1175`) que se suma a la línea vertical del `li::before`: dos trazos paralelos.
- **Tarjeta y detalle lateral.** Con `.with-detail` (≥1100 px) la columna se estrecha a `minmax(0,1fr) + 280-360 px`; el nodo no se mueve pero la fila sí, así que en ese ancho el texto largo («Alabanza y adoración») puede pasar bajo el nodo si el `padding-left` del `li` no alcanza (el nodo cuelga a `-2px`, 22 px a la derecha del borde del `li`; el padding es `--space-5`). Sin verificar.

### 2.3 Íconos de tipo dentro de la fila (`BlockIcon`)
19 px (`--icon-size-block`) en el acento, junto al nombre con `gap` de 4 px y `align-items: flex-start`. Con títulos de dos líneas (`-webkit-line-clamp: 2`) el ícono queda arriba y no se ve doble. No hay superposición por código; se lista porque es el «dibujo» de cada fila.

### En qué anchos y estados pasa (por código)
| Ancho | Estado | Qué se superpone |
|---|---|---|
| 360–1023 px | reposo, lista con 2+ filas | área del «+» sobre duración y menú «Mover» (2.1); el menú «Mover» está recortado, así que el toque erróneo cae sobre el «+» |
| ≥ 1024 px | filas de dos líneas con padding vertical 8 px | igual que arriba; hueco de 8 px entre filas a ≥1450 px: el círculo roza los bordes |
| `ver`, cualquier ancho | fila plegada, sección o etiqueta «Participás / Mi equipo» | línea vertical quebrada y borde doble; nodo y punto viejo apilados si cambia el orden del CSS |
| arrastrando | `[data-dragging]` | el «+» desaparece; la fila arrastrada lleva `z-index: 2` y sombra, no hay solape |

## 3. Cotejo con DESIGN.md

### 3.1 Estándar de pantalla
`/cronograma/[id]` **no** está en `src/lib/pantalla-estandar.ts` (sí lo están `/nueva`, `/catalogos`, `observacion`, `resumen`, `ver`, `compartir`, `cierre`, `equipos/[teamId]`). El Estándar dice: «Cumplen solo color, campos y enlaces: editor de la reunión» y «Tamaños del editor y En vivo: conservan los propios». Por eso el cotejo solo exige color, campos y enlaces, y marca lo demás como duda.

| Punto | Resultado |
|---|---|
| Color solo desde `tokens.css` | Cumple en lo leído: todo `var(--…)`. `--status-yellow` para «sin responsable» (`globals.css:3535`) |
| Campos con caja visible | Sin verificar en pantalla. Las duraciones son texto (`.duration-field`), editables en el detalle |
| Enlaces sueltos subrayados | No encontré uno; los enlaces son botones/filas. «Abrir recurso» usa `button-ghost` |
| Texto: mínimo 14 px | `.agenda-chips`, `.follow-tag` y `.live-bar small` usan `--text-xs` (revisar el valor del token: el test de tokens exige ≥ 14). Sin verificar en pantalla |
| Espacio 8/8/12/20, relleno 12, filas ≥ 44 px | **Duda**: filas de 72 px (ok), pero `.editor-insert-row` mezcla márgenes negativos con `10px` fijo (no son tokens); la excepción del editor lo tolera, pero es la fuente del solape |
| Texto explicativo: una frase, el resto en «Cómo funciona» | **Falla (duda)**: `editor-hint` visible en la lista (`editorHintText`), «Modo simple: actividades y minutos del ensayo.», «Las paralelas no desplazan el cronograma principal» y la nota de publicación; no hay `details.page-help`. Tabla antes/después pendiente (`Cómo compactar`) |
| Botón primario único | **Duda**: «Guardar» y «Publicar» van en la misma barra; se alternan por estado (`saveState.publishPrimary`), parecería cumplir |
| «‹ volver» con `.back-link` arriba a la izquierda | `MeetingBack` (no leído); confirmar clase y que vuelva al origen |
| Estados vacíos con `EmptyState` | **Falla**: «Agregá la primera actividad de la reunión.» es un `<p className="empty muted">` suelto ([meeting-editor.tsx:1417](../../src/components/editor/meeting-editor.tsx)) |
| Contenido repetido en acordeón | Cumple: «Contenido por equipo» y paralelas van en `details` |
| Sin scroll horizontal a 360/768/1280 | Sin verificar |

### 3.2 Revisión de flujo (7 puntos)
1. **Para qué se entra y quién.** Armar el programa: Admin, Coordinación y Responsable de programa (frecuente: ajustar minutos, cambiar responsables, mover). El Responsable de equipo solo entra para su ensayo. Lo frecuente (mover y tocar para editar) está a un toque; «Crear persona», «Plantilla» y «Cancelar» van detrás de menús. **Hecho.**
2. **Cómo se llega y se vuelve.** Entradas: Cronograma (lista), Inicio, Calendario, Canciones y Mi servicio (origen `?volver=`, #388 ya arregló el retorno), alta «Nueva reunión» (`creada=1`), duplicado y ensayos. Sin verificar que todas las entradas preserven `volver` (revisar las que no usan `meetingOrigin`). **Parcial.**
3. **Qué se repite en la pantalla.** (a) El estado de guardado aparece como chip en la cabecera y como `editor-save-line`; (b) «Qué falta» y «Contenido por equipo» cuentan lo mismo que Personas por otra vía; (c) la hora/duración se muestra en la fila **y** en el resumen de cabecera («termina a las…»), y el «termina» se repite en celular como `editor-end-forecast`; (d) «Equipo» de la actividad paralela y «Responsables» del bloque pueden nombrar a la misma persona dos veces.
4. **Qué se repite en otras pantallas.** (a) `/cronograma/[id]/ver` y el editor dibujan el mismo programa con dos componentes distintos (`AgendaView` vs `SortableBlock`) y dos líneas de tiempo con CSS distinto: **el solape vive en uno y no en el otro**. (b) «Contenido por equipo» está también en `equipos/[teamId]` y en Personas (se movió el 02/12). (c) Alabanza/canciones se editan aquí y en la ficha de la canción. (d) Responsables de actividades se ven aquí y en Personas › «Responsables de actividades».
5. **Qué sobra o se puede unir.** (a) Dos «paralelas» con significados distintos (actividad paralela vs programa paralelo). (b) El «+» entre filas, el «+ Agregar» al pie y el «Mover» hacen tres cosas con tres formas distintas de manija. (c) `ParallelPrograms` es un bloque secundario siempre presente para el principal aunque casi nunca se use.
6. **Permisos.** Coinciden en lo leído: entrada, vista y acción dependen de `can_edit_meetings`, `publish`, `plan`, `assign`; fallan cerrado y la base manda. **Dudas:** (a) el modo simple fija `canPublish` en `true` aunque no se compruebe `publish` ([editor-content.tsx:101](../../src/app/(interno)/cronograma/[id]/editor-content.tsx)): la base lo debería rechazar y entonces el Responsable vería «Publicar» que falla. (b) el modo simple pasa `emptyCatalog`: un ensayo con tipos no listados en el catálogo vacío puede mostrar nombres vacíos (verificar).
7. **Nombres.** «Actividades» (lista y título), «Actividad paralela» y «Programa paralelo», «Mover», «Subir/Bajar», «Agregar aquí» (visually-hidden) vs «Agregar actividad después de …» (aria): correr `scripts/mapa/check.mjs` antes de proponer renombres.

**Prueba con roles: no hecha.** La regla pide Admin, Coordinación, Responsable de equipo, Integrante y Pastor. Este informe **no** probó ninguno; el modo simple del Responsable y el `notFound` de Integrante/Pastor salen de leer el código. La revisión es **parcial** hasta correr los cinco roles.

## 4. Hallazgos por severidad

### Alta
1. **Toques que caen en el «+» en lugar de la duración o el menú «Mover».** [globals.css:5922-5948](../../src/app/globals.css). El botón de 44 px del `.editor-insert-row` pisa 6 px de cada fila vecina y gana el toque. *Arreglo:* achicar el área a la altura real del hueco (≥ 32 px, `min-height: 32px`) o mover el «+» a una `::after` con `pointer-events:none` y un botón ancho a la altura del hueco; subir el hueco entre filas a 16 px (`--space-4`) en lugar de márgenes negativos con `10px` fijos, o aceptar solo el «+» al pie y el menú «Mover» ya existente. Verificar con la tabla de huecos de `medir-aire.mjs` a 360 y a 1450 px.
2. **En celular el menú «Mover» está recortado a 1 px.** [globals.css:2308-2328](../../src/app/globals.css), [block-move-menu.tsx](../../src/components/editor/block-move-menu.tsx). Quien no puede arrastrar (temblor, teclado virtual abierto) no tiene «Subir/Bajar» a la vista; solo con foco. *Arreglo:* mostrar el menú siempre (un ícono de 44 px en la fila o dentro del detalle: «Mover arriba / abajo») o, como mínimo, dentro de la hoja del detalle.

### Media
3. **Tres generaciones de CSS para la misma línea de tiempo.** [globals.css:1196, 5726-5748, 5849-5852, 6455-6471](../../src/app/globals.css). Reglas que se anulan unas a otras (`content: none` en 6467 y 5849) y cuya correcta convivencia depende del orden. Riesgo directo: círculo doble y línea quebrada si se reordena el archivo. *Arreglo:* borrar la barra de tono y el punto `::after` ya anulados y dejar un único bloque «Línea de tiempo» con el nodo, la línea y el tono.
4. **El nodo no sigue a la fila.** [globals.css:5850](../../src/app/globals.css) (`top: 16px`) con fila plegada (`.agenda-folded`, línea con margen de 7 px y borde de 2 px) y filas en sección con `border-left` extra (1175). *Arreglo:* anclar el nodo a la primera línea de texto (`top: calc(var(--space-4) - 2px)`) o dibujarlo con `align-self: flex-start` dentro de una grilla de dos columnas, y dar a `.agenda-folded` un nodo reducido (6 px) en lugar de cortar la línea.
5. **Estado vacío suelto.** [meeting-editor.tsx:1417](../../src/components/editor/meeting-editor.tsx) debe ir en `EmptyState` con acción «Agregar actividad» (regla medible del Estándar).
6. **Texto explicativo visible.** `editorHintText`, la nota de publicación, «Modo simple…» y «Las paralelas no desplazan…» ([detail-panel.tsx:884](../../src/components/editor/detail-panel.tsx)) pasarían la prueba «si lo quitás, ¿se entiende?». *Arreglo:* tabla antes/después y un `details.page-help` «Cómo funciona» con una sola vez cada aclaración.
7. **«Paralela» significa dos cosas.** Actividad paralela (subbloque) y programa paralelo (reunión hija). *Arreglo (propuesta, a decidir con el propietario):* «Actividad en simultáneo» o «Actividad aparte» para el subbloque; «Programa paralelo» queda como está. Correr `scripts/mapa/check.mjs` antes.

### Baja
8. **`canPublish` fijo en `true` en el modo simple** ([editor-content.tsx:101](../../src/app/(interno)/cronograma/[id]/editor-content.tsx)). Si el Responsable no tiene `publish`, verá un «Publicar» que la base rechaza. *Arreglo:* llamar `loadCanPublish()` también en esa rama, o confirmar con la base que el rol siempre lo tiene y dejarlo comentado.
9. **Subbloques fuera de la fila.** La fila solo dice «N paralelas» ([sortable-block.tsx:276](../../src/components/editor/sortable-block.tsx)); armar una paralela exige abrir el detalle y el `<details>` cerrado por defecto. *Arreglo:* abrir el `details` cuando el bloque ya tenga paralelas (`open` condicional) y listar sus nombres en la hoja del bloque.
10. **Entradas con `volver`.** Confirmar que todas las entradas (duplicar, nueva, ensayo, calendario) conserven `?volver=` (punto 2 de la Revisión). No encontré un callejón sin salida, pero no se probó.
11. **Dos tablas de color para el nodo** (`agenda-node[data-tone]` repite los tonos de `agenda-row[data-tone]` con `--coverage-stripe-*`). Unificar en una variable `--tone`.

### Qué no se verificó
- Nada en pantalla: ni los solapes (2.1–2.2), ni anchos, ni modo oscuro.
- Los cinco roles (Revisión de flujo, regla 04/12).
- Textos con `scripts/mapa/check.mjs`.
- `MeetingBack`, `MeetingNav`, `StatusLine`, `LiveChangesPanel` y `ParallelPrograms` solo se leyeron en su uso.

## 5. Siguiente paso sugerido
1. Pedir al propietario una captura o el ancho/estado donde ve los círculos superpuestos para confirmar si es el «+» (2.1) o el nodo de `ver` (2.2).
2. Medir con `scripts/medir-aire.mjs` a 360, 768, 1280 y 1450 px, claro y oscuro, antes de tocar CSS.
3. Mostrar la tabla antes/después de textos y el boceto del «+» y del menú «Mover» (regla «Entregable antes de cambiar código»).
