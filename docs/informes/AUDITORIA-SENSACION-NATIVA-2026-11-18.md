# Auditoría de sensación nativa — Crono US (18/11/2026)

Auditoría de solo lectura sobre `main`. No se tocó código. Método: lectura directa de CSS/TSX con `grep` y lectura de los archivos clave; las guías oficiales se consultaron por web.

**Alcance honesto.** Se lanzaron dos subagentes haiku. El de inventario de eventos y gestos devolvió resultado y lo usé para confirmar y completar (marcado «[haiku]»); luego una segunda pasada con siete subagentes haiku partió `globals.css` en cuatro tramos y los TSX en tres frentes (sección 8); las contradicciones entre ellos las resolví yo contra el código. Donde dice «por confirmar» no lo verifiqué línea a línea. Las páginas de Apple HIG y Material 3 cargan con JavaScript y mi herramienta recibió solo el título: las citas de Apple/M3 son por URL y por conocimiento general, **no contrastadas con el texto de la página**. Las de developer.android.com sí se leyeron.

## 1. Resumen ejecutivo

1. La base es sólida: el atrás del sistema funciona con las hojas (`pushState` por nivel, `popstate`), los botones tienen 44 px por regla de CSS (no hay token de tamaño táctil), hay `touch-action: manipulation` global (sin retardo de 300 ms), `dvh`, `prefers-reduced-motion`, modo oscuro y foco visible.
2. No hay vibración en ningún lado (cero `navigator.vibrate`): cumple «solo cuando pasa algo» por omisión. En iPhone la API no existe de todos modos.
3. **Lo más raro para un dedo de Instagram:** el editor con cambios sin guardar usa `beforeunload` + `window.confirm` por clic; **el gesto atrás no se intercepta** (no hay `popstate` en el editor) y `beforeunload` es poco fiable en PWA standalone. Riesgo de perder cambios o de un diálogo del navegador feo.
4. Falta `viewport-fit=cover` en `layout.tsx`, mientras el CSS usa `env(safe-area-inset-*)` en 10+ sitios: en iPhone esos insets valen 0 y la barra inferior/hojas pueden quedar mal contra la barra de inicio (a confirmar en el aparato).
5. La respuesta al toque es pareja solo en `.button`, `.icon-button`, `.more-links a` y el agarre del editor (`:active` en 7 reglas de 6.099 líneas). Tarjetas, filas, pestañas y `<summary>` no dan estado «apretado». Además no se define `-webkit-tap-highlight-color`: sale el destello gris por defecto del navegador.
6. Objetivos táctiles: bien resueltos (la segunda pasada verificó que pestañas, checkboxes y enlaces sueltos llegan a 44 px en celular). Quedan separaciones de 4 px, algunos enlaces de texto de ~25 px por confirmar y 4 `:hover` sin guarda.
7. Arrastre: dnd-kit 6.3.1, activación por distancia 4 px (touch) y 7 (mouse), eje vertical fijado, `touch-action: none` en el agarre. Pendiente real del «salta» sin verificar en el Samsung (PENDIENTES.md:342).
8. Casi todo es nativo o librería estándar; lo hecho a mano es poco y está bien razonado (pila de hojas). Los candidatos a revisar son el calendario propio (react-day-picker) y los `<details>` como menú.
9. Fuente propia (Nunito Sans por `next/font`) en vez de la del sistema: decisión de marca, no error, pero se ve «distinto» al resto del teléfono.
10. Casi todo lo que decide la sensación (arrastre, atrás, safe-area, hidratación) **solo se prueba en el teléfono**: ver sección 7.

## 2. Evaluación por criterio

### 2.1 Navegación

**Está bien**
- Atrás integrado con el historial: `useDetailStack` hace `history.pushState` por nivel (`src/components/ui/detail-sheet.tsx:64`), escucha `popstate` (`:57`) y vuelve un nivel por vez; el estado no va en la URL (`:5`). Android, iOS y escritorio comparten el mismo mecanismo.
- Hoja modal con `<dialog>` + `showModal()` (`detail-sheet.tsx:149,234`): foco atrapado, Escape y `onCancel` nativos; devuelve foco al origen (`:156`) y recuerda scroll por marco (`:162`).
- Enlaces y navegación entre rutas con el router de Next (historial real, restauración de scroll del navegador). No hay View Transitions ni pull-to-refresh propio (`grep` vacío): se usa el nativo del navegador.

**Está mal / riesgo**
- **Alta.** Editor con cambios sin guardar: `src/components/editor/use-unsaved-changes.ts:6-9` (`beforeunload`) y `:38` (`window.confirm` en captura de clics sobre `<a>`). No hay `popstate` ahí: el atrás del sistema sale de la reunión sin preguntar o dispara `beforeunload`, que en PWA standalone de Android es inconsistente y en iOS no muestra nada. El `window.confirm` es el diálogo del navegador, no el de la app (los demás confirmar usan `AlertDialog` propio, `ui/confirm-dialog.tsx`). Inconsistencia visible.
- **Media.** Hoja «desktop» (`side`) como `<aside>` sin `<dialog>` (`detail-sheet.tsx:217`) y hoja móvil como `dialog` a pantalla casi completa (`94dvh`, `globals.css:2068`). Falta el agarre/gesto de deslizar para cerrar de las bottom sheets (HIG: «swipe to dismiss»; M3: bottom sheet arrastrable). Se cierra solo con ✕ o atrás.
- **Media.** [haiku, confirmado por mi grep] Los diálogos que no pasan por `useDetailStack` no tienen entrada de historial: Radix `AlertDialog` (`ui/confirm-dialog.tsx`, `reason-dialog.tsx`) y los `<dialog>.showModal()` de `live/live-console.tsx:496`, `editor/block-picker.tsx:31` y `team-request-form.tsx:55`. El atrás **no los cierra: sale de la pantalla o retrocede a la hoja anterior**. Es el criterio 1 del propietario («usar la navegación del sistema») incumplido en esos modales; falta probar en aparato.
- **Media.** [haiku] `<details>` como menú (`overflow-menu.tsx:14-19`, `menu-dismiss.tsx`): cierra con Escape y toque afuera, pero el atrás no lo cierra.
- **Baja.** [haiku] Fechas/horas nativas en 25 lugares y `<select>` nativo en 84; listbox propio solo en `editor/responsible-picker.tsx:80,110`. `history.replaceState` a mano para filtros/avisos en `directory-view.tsx:66`, `directory-form.tsx:55`, `catalog-form.tsx:89`, `saved-notice.tsx:11`.
- **Baja.** Hojas anidadas (pila): HIG desaconseja sheets sobre sheets; aquí hay flecha «volver» (`:179`), que es el patrón de push dentro de la hoja. Aceptable.

**¿Hecho a mano o nativo?**

| Componente | Origen |
|---|---|
| Atrás / historial | Navegador + `pushState` a mano (`useDetailStack`) |
| Hoja modal móvil | `<dialog>` nativo |
| Hoja lateral desktop | `<aside>` a mano |
| Confirmar | Radix AlertDialog (`radix-ui` 1.8.1) |
| Confirmar al salir del editor | `window.confirm` nativo + `beforeunload` |
| Pestañas (`coverage-tabs`, `entre-equipos-tabs`, nav del shell) | A mano (enlaces/botones); por confirmar si son `role=tab` |
| Menú overflow, «No puedo», filtros | `<details>` nativo + `menu-dismiss.tsx` (cierra con `pointerdown`) |
| Toasts | Sonner 2.0.8 (tercero; trae swipe-to-dismiss) |
| Calendario | `calendar-month.tsx` a mano (enlaces `?month=`, sin swipe); `ui/calendar.tsx` (react-day-picker 10.0.2) **no lo importa nadie: código muerto** |
| `<select>`, `<input type=date/time>` | Mayormente nativo (109 coincidencias de `<select`/`type=date|time`; reparto por confirmar) |
| Transiciones / pull-to-refresh | Ninguno propio |

### 2.2 Respuesta al toque

**Está bien**
- `button, a, input, select { touch-action: manipulation }` (`globals.css:34-38`): sin retardo de 300 ms ni zoom por doble toque en esos elementos.
- Casi todo reacciona en `click`, que en móvil con `manipulation` dispara al levantar el dedo pero sin demora; el único `onPointerDown` de producto es el swipe del bloque (`sortable-block.tsx:81`) y el cierre de menús (`menu-dismiss.tsx:27`). `:active` en `.button` (`globals.css:175`), `.icon-button` (`:183`), `.more-links a` (`:184`) y agarre (`:1154`, comentario: «responde en el momento en que el dedo aterriza»).
- `.button[aria-busy="true"]::before` (`:68`): spinner en guardado.
- Hover con guardas: 9 `@media (hover: hover)` frente a 8 `:hover` sueltos (la segunda pasada confirmó que solo 4 selectores quedan sin guarda: ver 2.4).

**Está mal / riesgo**
- **Media.** Solo 7 `:active` en todo el CSS (6.099 líneas): tarjetas/filas clicables (`.editor-block`, listas de reuniones, `<summary>`, pestañas) no muestran estado apretado. Es la queja típica de «se siente muerto».
- **Media.** Sin `-webkit-tap-highlight-color` (`grep` vacío): destello gris por defecto en Android/iOS, que se ve a la vez que tus estados propios.
- **Media.** `ConfirmForm` sale **deshabilitado desde el servidor** hasta hidratar (`src/components/confirm-form.tsx:36-43`, `useSyncExternalStore`). Seguro (evita enviar sin diálogo) pero el dedo toca algo que no responde ni explica. Con red lenta se nota. Sin spinner ni texto.
- **Baja.** 142 `onClick`, cero `onTouchStart`: coherente con el estándar web, solo se nota si el JS está ocupado.

### 2.3 Todo lo que se arrastra sigue al dedo

**Está bien**
- dnd-kit (`@dnd-kit/core` 6.3.1, `sortable` 10.0.0): `MouseSensor` distancia 7 y `TouchSensor` distancia 4 (`meeting-editor.tsx:179-185`) sin delay; el agarre tiene `touch-action: none` (`globals.css:3295`, `:1151`), así que no compite con el scroll. Eje vertical fijado con `lockVerticalAxis` (`:97`, `:1058`). Estrategia `verticalListSortingStrategy`; avisos accesibles en español (`:1042-1054`).
- Arrastre por teclado y anuncios para lectores de pantalla.
- Swipe-para-borrar de bloque con umbral (`sortable-block.tsx:81-98`, `swipeReveal`), solo para touch/pen.

**Está mal / riesgo**
- **Media (conocido, sin verificar).** «Arrastrar actividades salta» (PENDIENTES.md:342): la causa era `touch-action: manipulation` pisando `none` en `.shell .editor-timeline .editor-block .drag-handle`. Hoy `globals.css:3313-3316` ya dice `touch-action: none`. Marcado como arreglado el 15/11, **«falta verlo en el Samsung»**.
- **Media.** `transition` de dnd-kit sobre el bloque (`sortable-block.tsx:76-78`) más el `ol` re-renderizado en `onDragOver` (`meeting-editor.tsx:1060`); el propio código ya tuvo que memoizar el `JSON.stringify` (EDIT-12). Es el sospechoso de «se retrasa»; solo se ve en el aparato.
- **Media.** Sin `DragOverlay` ni `autoScroll` configurado (se usa el automático por defecto de dnd-kit): en listas largas, arrastrar cerca del borde puede desplazar con lentitud o con saltos. No verificado.
- **Baja.** Sin `overscroll-behavior` en `body`: con el arrastre en el borde superior en Android Chrome puede disparar el pull-to-refresh nativo. `overscroll-behavior: contain` solo está en paneles (`:844`, `:2104`, `:2722`). Por confirmar en el aparato.

### 2.4 Objetivos táctiles (44 pt iOS / 48 dp Android)

Cumplen por regla: `.button` `min-height: 44px` (`globals.css:168`), `.icon-button` 44×44 (`:1142-1143`), `.agenda-scope label` 44 (`:693`), resumen del calendario 44 (`:1379`), barra del editor 48 (`:2581`), barra de vivo 52 (`:1491`), agarre 44 (`:3313`).

**Resultado final (segunda pasada, verificado contra el CSS).** La primera lectura sobrestimaba y varios subagentes se contradijeron; resolví cada duda mirando la cascada:

- **Pestañas de subrayado** (`.detail-section-nav`, `.directory-tabs`, `.schedule-periods`, `.editor-tabs`, `.meeting-tabs`, `.admin-tabs`): **44 px**. El bloque `globals.css:4169-4190` da `min-height: 44px` y el de `:5763-5776` solo cambia padding horizontal, borde y margen. Un subagente las dio por 22–26 px por no ver el primer bloque: descartado.
- **`.agenda-scope label`**: 44 px (`:693`); `:5525` no pisa el alto.
- **Checkboxes y radios**: el input mide 24 px pero `label:has(> input[type=checkbox|radio])` da `min-height: 44px` (`:3624-3630`). Cumple. Mi hallazgo previo sobre `.check` (~22-25 px) **queda retirado** (solo vale el ancho: la zona es la fila entera).
- **Enlaces sueltos** (`main li > a:first-child`, `main p > a:only-child`, `.page-links a`): 32/40 px solo en pantallas anchas; en ≤700 px suben a 44 (`:5103-5111`, con `display: inline-flex` en `:3636`). Cumple en celular.
- **`.fold-form > summary`** (40 px en `:446`): empata en especificidad con `.main summary` (44, `:4812`), que viene después; probablemente gana 44. Por confirmar en el aparato.
- **Botones `.button` / `.icon-button`**, campos (46 px), barra inferior (48), barra del editor (48), barra de vivo (52), menú overflow (44), calendario (44): cumplen.

Quedan como riesgo real de tamaño (todos **Baja**, estimados por CSS, sin medir en navegador):
- `.intro a`, `.resource-link`, `a.pill` y enlaces de texto en `.notice a`, `.auth-links`: ≈25–30 px de alto si no llevan `.button` (`globals.css:376-380, 1313-1318, 697-710`). Por confirmar en el TSX.
- `.coverage-badge` (~40) y `.avatar-sm` (36) solo si son controles (el avatar va dentro de un `summary` de 44).
- `.editor-insert-row button`: visible 24 px con `::after inset -10px` = 44 (`:5603-5622`). En ≤700 px, `display: inline-flex` (`:5694`) podría pisar el `grid`/`place-items` de `:5607` y dejar el «+» pegado a la izquierda: mirar en el aparato.
- Separaciones de 4 px: `.bottom-nav` (`:484`), `.detail-section-nav` (`:1536`), `.segmented`; ítems de `.overflow-menu-panel` y `.responsible-options` sin gap.
- Barra inferior con 5 pestañas (rol admin) a 375 px: por ancho mínimo estimado (~432 px) podría desbordar. Por confirmar.
- Flechas de mover bloque (`sortable-block.tsx:232,240`): en <1024 px quedan en 1×1 px hasta tener foco (`globals.css:2176-2195`). **Es a propósito** (comentario «flechas accesibles al enfocar»): el toque usa el agarre y el lector de pantalla las alcanza. Riesgo: el reordenamiento táctil depende solo del arrastre (ver 2.3).
- No hay token de tamaño táctil: el 44/48 está como literal en decenas de selectores (`tokens.css` no lo define).

**Hovers sin guarda `@media (hover: hover)`** (se quedan «pegados» tras tocar): `globals.css:440` (`.page-links a:hover`), `:1554` (`.detail-section-nav button:hover`), `:5310-5311` (`.overflow-menu-panel`), `:5626` (`.editor-insert-row button:hover`). El resto de los `:hover` sí está guardado. Severidad **Baja**.

**Severidad global de objetivos táctiles:** Baja. Es de lo mejor resuelto del proyecto.

### 2.5 Vibración

**Está bien.** `grep -rniE "vibrate|haptic" src public` → vacío. No hay ni vibración por toque ni háptica. Coincide con la regla: solo eventos significativos (hoy ninguno). iPhone/Safari **no implementa** la Vibration API, por lo que cualquier haptic web quedaría solo en Android.
**Oportunidad (Baja):** un `navigator.vibrate(10)` al soltar un arrastre, confirmar una acción o mostrar un error, con `prefers-reduced-motion`/feature-check. No hacerlo en cada toque.

### 2.6 Guías por plataforma

Referencias (URL oficiales):
- Apple HIG — Layout (zonas táctiles 44×44 pt): https://developer.apple.com/design/human-interface-guidelines/layout
- Apple HIG — Sheets: https://developer.apple.com/design/human-interface-guidelines/sheets
- Apple HIG — Haptics: https://developer.apple.com/design/human-interface-guidelines/playing-haptics
- Material 3 — Accesibilidad/targets 48dp: https://m3.material.io/foundations/designing/structure y https://m3.material.io/foundations/accessible-design/accessibility-basics
- Android — barras del sistema y navegación por gestos (leída): https://developer.android.com/design/ui/mobile/guides/foundations/system-bars («Avoid adding interactions or touch targets under gesture navigation insets»)
- Android — atrás predictivo (leída): https://developer.android.com/design/ui/mobile/guides/patterns/predictive-back

**Android**
- Bien: atrás del sistema recorre las hojas (historial real); `display: standalone`, sin `orientation` fija (rota libre); `theme_color` claro/oscuro (`layout.tsx:36-47`); `maskable-512` en el manifest.
- Riesgo (Media): el atrás con `AlertDialog` abierto y en el editor con cambios (ver 2.1). El atrás predictivo para PWA lo resuelve el navegador, no la app.
- Riesgo (Baja): tocables bajo la franja de gestos inferior; la barra de pestañas inferior y `.editor-actionbar` usan `env(safe-area-inset-bottom)` (`globals.css:485,2556,2572`), correcto si Chrome entrega el inset.
- Targets: ver 2.4 (M3 pide 48 dp ≈ 48 px CSS; hoy el estándar del repo es 44).

**iPhone / iPad (Safari y PWA)**
- **Media.** Falta `viewportFit: "cover"` en `export const viewport` (`layout.tsx:37-48`; `grep viewportFit|visualViewport|interactive-widget` en `src/` → vacío). Sin eso los `env(safe-area-inset-*)` devuelven 0 en iOS y las barras fijas quedan contra el borde sin respetar la barra de inicio. A confirmar en iPhone con notch.
- Bien: `appleWebApp.capable` y `apple-touch-icon` (`layout.tsx:24-32`); `font: inherit` en inputs de 16 px (`globals.css:28-31`, `--text-md: 16px`) → **no hay zoom por foco** en iOS; no hay `maximum-scale` bloqueando el zoom del usuario (accesible).
- Por confirmar (Media): en PWA standalone de iOS no hay botón atrás y no estoy seguro de que el swipe del borde funcione igual que en Safari (el haiku asumió que sí; no lo pude comprobar leyendo código). Si no funciona, el único modo de cerrar una hoja es ✕. Probar en iPhone real.
- Riesgo (Media): `beforeunload` no actúa en iOS PWA → el aviso de cambios sin guardar no aparece.
- iPad: layout «desktop» a partir de cierto ancho (`sidebar`), por confirmar el punto de corte y que `pointer: coarse` conserve objetivos de 44 px.
- Sin Vibration API (ver 2.5).

**Escritorio**
- Bien: foco visible (`:focus-visible` con `outline: 2px solid var(--accent)` en el editor, p. ej. `globals.css:3316-3318`), hover con guardas, arrastre con ratón (distancia 7) y con teclado, Escape cierra hojas (`detail-sheet.tsx:224`), historial del navegador funcional.
- Riesgo (Baja): sin atajos de teclado documentados; `window.confirm` bloquea; `<details>` como menú no cierra con Escape por defecto (por confirmar).

**PWA / sistema**
- `manifest.ts`: `display: standalone`, `lang: es-AR`, `scope` y `id` bajo `/crono`, íconos any+maskable. Sin `display_override`, sin `shortcuts`, sin `orientation` (bien). `background_color` toma el claro (flash blanco al abrir en oscuro): Baja.
- `public/sw.js`: solo shell offline (`offline.html`, íconos); navegaciones `fetch` y, si falla, `offline.html`; no cachea documentos autenticados ni datos (`sw.js:35-43`). Decisión de seguridad correcta; el costo es que **cada arranque en frío depende de la red** (sin app-shell instantáneo). Sin push.
- `100dvh` en 8 sitios (bien) pero quedan `100vh` en `globals.css:4028` y `70vh` en `:1410`: en Safari móvil, `vh` ignora la barra de URL (Baja).
- `prefers-reduced-motion` presente en varios bloques (`:83,187,940,1745,3601,5830`). `color-scheme` y modo oscuro por tokens (`tokens.css:158,193`) con `next-themes` y selector propio.
- Tipografía: Nunito Sans autoalojada por `next/font` con `display: swap` (`layout.tsx:8-12`), no la fuente del sistema; en `globals.css:17` el respaldo es «Avenir Next/Segoe UI». Decisión de marca; costo: se siente un poco «web» y hay un cambio de fuente en la primera carga (Baja).
- `text-size-adjust`: no encontrado (Baja; iOS Safari ya ajusta de forma segura).
- Teclado virtual: no hay `interactive-widget` ni `visualViewport`; sin tratamiento explícito (la barra del editor, `sticky/fixed`, puede quedar tapada o saltar). Por probar.

### 2.7 Rendimiento percibido

- **Bien:** 9 `loading.tsx` (`find src -name loading.tsx`), skeletons (`globals.css:3539`, `ui/skeleton.tsx`, `page-skeleton.tsx`), barra de progreso de ruta (`globals.css:1745-1762`), `loading-watchdog.tsx`, `link-progress.tsx`, spinner en botones.
- **Media:** `ConfirmForm` deshabilitado hasta hidratar (`confirm-form.tsx:36-43`). Mejorarlo con estado visible («cargando») o renderizar habilitado y abrir el diálogo por JS.
- **Media:** arranque en frío sin app-shell cacheado (sw.js) → pantallas en blanco/esqueleto en conexión lenta.
- **Baja:** layout shift: no medido (el repo tiene `docs/PERFORMANCE.md`, no lo contrasté). Fuente `swap` puede mover texto.
- **Baja:** zoom por inputs <16 px en iOS: no hay (16 px).
- **Por probar:** scroll jank en listas largas (agenda, cobertura `contain: paint`, `:1410`).

## 3. Cuadro de hallazgos por plataforma

| # | Hallazgo | Android | iPhone/iPad | Escritorio | Sev. |
|---|---|---|---|---|---|
| H1 | Editor: atrás y `beforeunload` no protegen cambios | ✗ | ✗ (no hay aviso) | ok | Alta |
| H2 | `window.confirm` nativo mezclado con AlertDialog propio | feo | feo | bloquea | Media |
| H3 | Falta `viewport-fit=cover` vs `env(safe-area-*)` | ok | **riesgo** | n/a | Media |
| H4 | `:active` solo en 4 clases; tap highlight por defecto | ✗ | ✗ | n/a | Media |
| H5 | `ConfirmForm` deshabilitado hasta hidratar, sin aviso | ✗ | ✗ | ✗ | Media |
| H6 | Objetivos táctiles: casi todo ≥44 px; quedan enlaces de texto, separaciones de 4 px y 4 `:hover` sin guarda | leve | leve | ok | Baja |
| H7 | Arrastre: «salta» sin verificar; sin `DragOverlay`/`autoScroll` propio | ? | ? | ok | Media |
| H8 | Hojas sin gesto de deslizar para cerrar | ✗ | ✗ | n/a | Media |
| H9 | Atrás con AlertDialog abierto (no verificado) | ? | n/a | n/a | Media |
| H10 | Cada arranque en frío necesita red | ✗ | ✗ | ✗ | Media |
| H11 | `100vh`/`70vh` residuales | Baja | Baja | n/a | Baja |
| H12 | Fuente propia vs. sistema | Baja | Baja | Baja | Baja |
| H13 | Sin teclado virtual explícito | ? | ? | n/a | Baja |

## 4. Qué corregir (priorizado) y qué dejar

**Corregir primero**
1. H1 + H2: unificar «salir con cambios» con el diálogo propio y proteger el atrás del sistema (patrón `pushState` ya existente en `useDetailStack`), o al menos un guardado automático de borrador.
2. H3: agregar `viewportFit: "cover"` en `viewport` y probar barras fijas en iPhone con notch.
3. H4: un `:active` común para tarjetas/filas/pestañas/summary, y `-webkit-tap-highlight-color: transparent` si hay estado propio. Todo con tokens, sin colores nuevos.
4. H5: estado visible mientras hidrata (o desbloquear el botón y confirmar por JS al hidratar).
5. H6 (Baja): envolver los 4 `:hover` en `@media (hover: hover)`, subir el `gap` de 4 px de la barra inferior y pasar el 44 a un token `--touch-min`.

**Corregir después**
6. H8: gesto de arrastre hacia abajo para cerrar la hoja móvil (y/o agarre visible).
7. H7: verificar en el Samsung; evaluar `DragOverlay` y `autoScroll` con aceleración.
8. H9: confirmar si el atrás cierra los AlertDialog; si no, sumarlos al historial.
9. H10: evaluar app-shell cacheado **sin** datos autenticados (hoy el SW evita cachear a propósito: decisión de seguridad, no cambiar a la ligera; pasar por `rls-reviewer`/seguridad).

**Dejar como está**
- `useDetailStack` y `<dialog>`: bien resueltos.
- Cero haptics: dejarlo; si se agrega, solo en Android y en eventos significativos.
- `touch-action: manipulation` global, 16 px en inputs, `dvh`, tokens de modo oscuro, `prefers-reduced-motion`.
- Fuente Nunito Sans: decisión de marca, no tocarla sin pedido.

## 5. Hecho a mano vs. nativo (resumen)

| Capa | Nativo del navegador/OS | Tercero | A mano |
|---|---|---|---|
| Historial/atrás | ✓ | — | `pushState` en hojas |
| Hojas modales | `<dialog>` | — | `<aside>` desktop |
| Confirmar | `window.confirm` (editor) | Radix AlertDialog | — |
| Toasts | — | Sonner | — |
| Arrastre | — | dnd-kit | swipe de borrar |
| Calendario | — | react-day-picker | `calendar-month.tsx` |
| Selects/fecha/hora | ✓ (mayoría) | — | por confirmar |
| Menús | `<details>` | — | `menu-dismiss.tsx` |
| Scroll/pull-to-refresh/transiciones | ✓ | — | — |
| Fuente | — | `next/font` Nunito Sans | — |

## 6. Hallazgos principales

1. Editor: el atrás del sistema no protege cambios sin guardar (H1).
2. Safe-area inerte en iPhone por falta de `viewport-fit=cover` (H3).
3. Sin estado «apretado» ni control del tap highlight en casi toda la UI (H4).
4. Los objetivos táctiles están bien (44 px verificado); lo que sí falla son los 9 formularios sin estado pendiente (doble envío) y los toasts que quedan debajo de las hojas modales (secciones 8.2 y 8.3).
5. Arrastre del editor: el «salta» sigue sin verificarse en el aparato (H7).

## 7. Qué no se pudo verificar solo con leer código

- Si el arrastre sigue saltando en Android; si `touch-action: none` gana la cascada real (inspeccionar el estilo calculado).
- Qué pasa al apretar atrás con `AlertDialog` abierto y con cambios sin guardar en el editor (Android gesto, botón y iPhone PWA).
- `viewport-fit`/safe-area: barra inferior contra el indicador de inicio en iPhone y Android con gestos.
- Teclado virtual sobre `.editor-actionbar` y campos del final de formulario.
- Tamaño táctil real (las cifras de 2.4 son lectura de CSS, no medidas en navegador) y estados `:hover` pegados.
- Destello de tap highlight, retardo percibido, estado `:active`.
- Scroll jank y layout shift reales; tiempo hasta botón habilitado de `ConfirmForm` en 3G.
- Autoscroll del arrastre en listas largas; pull-to-refresh accidental.
- Comportamiento en iPad (punto de corte desktop) y en PWA instalada vs. Safari.

### Filas sugeridas para `docs/informes/pasada-android-2/CHECKLIST.md`

| ID | Superficie | Cómo se prueba | Esperado |
|---|---|---|---|
| S1 | Atrás con cambios sin guardar (editor) | editar un campo y usar el gesto atrás del sistema | pregunta antes de salir; no pierde cambios |
| S2 | Atrás con AlertDialog abierto | abrir un confirmar y usar atrás | cierra el diálogo, no la pantalla |
| S3 | Atrás con hoja de 2 niveles | abrir hoja → detalle → atrás ×2 | vuelve un nivel por vez |
| S4 | Arrastre de bloque, lista larga | arrastrar cerca del borde superior/inferior | sigue al dedo, sin saltos ni pull-to-refresh |
| S5 | Arrastre con teclado virtual abierto | enfocar campo y arrastrar | no rompe el layout |
| S6 | Objetivos táctiles | tocar con el pulgar: barra inferior (separación 4 px; con rol admin a 375 px), pestañas, «Agregar aquí», enlaces de texto | acierta a la primera, sin tocar el vecino |
| S7 | Estado apretado | mantener el dedo sobre tarjeta, fila y pestaña | hay feedback inmediato, sin destello gris |
| S8 | ConfirmForm en red lenta (G4) | tocar «Quitar» antes de hidratar | el botón explica que está cargando |
| S9 | Barra inferior y gestos | gesto Inicio y botones de 3 teclas | la barra no queda bajo el indicador |
| S10 | Teclado virtual | enfocar campo del final | la barra del editor y el campo quedan visibles |
| S11 | Rotación y modo oscuro del sistema | rotar y cambiar tema | sin saltos de layout |
| S12 | Arranque en frío sin red / 3G | abrir PWA con red lenta | skeleton coherente, sin pantalla en blanco |
| S13 | Deslizar para cerrar hoja | arrastrar hacia abajo la hoja móvil | (hoy no existe) anotar expectativa |
| S14 | iPhone PWA standalone | abrir desde pantalla de inicio | safe-area correcta, cierre de hoja con ✕ visible |


---

## 8. Segunda pasada (siete subagentes haiku por partes + verificación propia)

### 8.1 Cobertura y método
- `globals.css` (6.099 líneas) leído completo en cuatro tramos (1–1600, 1600–3200, 3200–4800, 4800–6099) más `tokens.css`; tres frentes de TSX: atrás/modales/pestañas, controles y estados pendientes, y rendimiento/PWA/tema/toasts (219 archivos TSX revisados por búsqueda, los críticos leídos completos).
- Todos fueron de solo lectura. Lo que dos subagentes se contradijeron lo resolví yo mirando la cascada (ver 2.4).
- Los tamaños siguen siendo lectura de CSS, no medición en navegador.

### 8.2 Doble envío: 9 formularios con server action sin estado pendiente (Media)
`responsible-proposals.tsx:37-48`, `invitation-offers.tsx:43-54`, `app/(interno)/mi-area/page.tsx:472-484`, `respuestas/confirm-tab.tsx:200-214`, `confirmaciones/page.tsx:156-170`, `editor/parallel-programs.tsx:46-58`, `editor/block-type-form.tsx:113`, `editor/team-custom-fields.tsx:41` y `editor/team-responsibles.tsx:87`. Botones planos o `<Button>` sin `useFormStatus`/`SubmitButton`: el dedo toca, no pasa nada visible y vuelve a tocar. Los demás formularios sí usan `SubmitButton`, `ActionForm` o `useActionState` con `pending`. *Hecho a mano; el patrón correcto ya existe en el repo.*

### 8.3 Toasts (Media)
- Posición `top-center`, `duration={8000}`, `closeButton`, offset `var(--toast-top)` = 72 px (`providers.tsx:51`, `ui/sonner.tsx:20-21`, `tokens.css:41`). Se descarta deslizando hacia arriba (Sonner 2.0.8, `top-center`). Es decisión consciente: tapa el header para que un toque tardío no caiga en la campana (`providers.tsx:49-50`).
- **Los toasts quedan debajo de cualquier `<dialog>` abierto con `showModal()`** (top layer): `detail-sheet.tsx:149`, `block-picker.tsx:31`, `live-console.tsx:496`, `team-request-form.tsx:55`. En celular el detalle de actividad es una hoja modal, y desde ahí se disparan toasts (`detail-panel.tsx:161,350,510`) que el usuario no ve y expiran. Es el caso «T9: toast encima de un diálogo» del plan; **a confirmar en el aparato**.
- Offset sin `env(safe-area-inset-top)`: hoy inocuo (no hay `viewport-fit=cover`), pero si se agrega para H3 hay que sumarlo.

### 8.4 Atrás del sistema por modal (Media; amplía 2.1)
| Modal | Historial | Atrás con el modal abierto |
|---|---|---|
| `DetailSheet` con `useDetailStack` (editor de actividad, agenda, alta de persona, add-members) | sí, una entrada por nivel | cierra un nivel; en nivel 0 sale de la pantalla |
| `DetailSheet` en `position-actions.tsx:55` | **no** (estado local, sin pila) | sale de la pantalla |
| Radix `AlertDialog` (`ConfirmDialog`, `ReasonDialog`) | no | sale de la pantalla; la promesa del diálogo queda sin resolver |
| `<dialog>` `BlockPicker`, `TeamRequestForm`, escenario en vivo | no | sale de la pantalla (el cleanup cierra el diálogo) |
| Menús `<details data-menu>` | no | no cierran; cierran con Escape y toque afuera (`menu-dismiss.tsx`); **no verificado** si quedan abiertos tras navegar de ruta |

Otros detalles: Radix AlertDialog no cierra con toque afuera (esperable). No hay gesto de deslizar para cerrar en ninguna hoja. `TeamRequestForm` cierra con Escape aunque haya un envío en curso (`:112-115`). Al volver a un marco del `DetailSheet` el foco puede caer en un campo y abrir el teclado en iPhone (`detail-sheet.tsx:159-170`). Pestañas: casi todas son `Link` con `aria-current` que cambian la ruta (el atrás vuelve a la pestaña anterior); la excepción es `TeamPanels`, con estado local y `role=tablist` completo (`directory/team-panels.tsx`).

### 8.5 Formularios sin aviso de cambios (Media)
Solo el editor de reunión, la hoja «Editar actividad» y el alta de persona avisan. Sin aviso: `new-meeting-form`, `feedback-form`, `profile-form`, `change-password-form`, `block-type-form`, `custom-fields` (estos dos con `useFieldDraft`), formularios de directorio y contacto, `task-form`, `add-days-form`, `catalog-form` y la nota de `team-request-form`. (Lectura por búsqueda, no por archivo completo.)

### 8.6 PWA, tema y carga
- **Manifest sin variante oscura:** `background_color` y `theme_color` claros (`manifest.ts:13-14`): la app instalada abre con splash crema aunque el sistema esté en oscuro. El comentario de `lib/design-tokens.ts:2-5` dice lo contrario. Baja/Media.
- «Seguir sistema» sí sigue al SO (`next-themes`, `providers.tsx:44`); no se detectó flash de tema en lectura (script síncrono + `suppressHydrationWarning`); `theme-color` `meta` coincide en oscuro y se reescribe tras hidratar. Sin medir.
- **18 carpetas de `(interno)` sin `loading.tsx` propio** (administración, avisos, calendario, canciones, cobertura, confirmaciones, disponibilidad, en-vivo, ensayos, feedback, material, mi-área, notas, pedidos, personas, recursos, repertorio, respuestas) heredan el esqueleto genérico; `cronograma/[id]` (el editor) hereda el de la lista de reuniones: salto de layout probable (Media). Un `force-dynamic` generalizado y `requireAccess()` antes de renderizar significan que no hay shell estático: cada navegación espera servidor.
- **Service worker:** `skipWaiting` + `clients.claim` sin banner ni recarga: no interrumpe una edición, pero una pestaña abierta mantiene JS viejo hasta navegar y las server actions pueden fallar tras un deploy (no manejado, no reproducido). No hay cola de escrituras sin conexión; el modo offline es solo lectura (7 días) y sin sesión validada se oculta.
- **`docs/PERFORMANCE.md`** (Lighthouse 13.5.0, 16/10/2026): rendimiento 99, LCP ≈2 s, CLS 0; **medido sin Supabase y con agenda vacía**, y `/` es `force-dynamic`: el LCP real con datos no está medido. Decisión explícita de mantener `no-store` (sin bfcache).
- `<img>` crudas sin `width`/`height` en `avatar.tsx:23` y `share-program/program-preview.tsx:16`; no se usa `next/image`. Fuente Nunito Sans por `next/font` con `swap`. Sin `preconnect` (poco útil: las consultas salen del servidor). Sin `visualViewport` ni `interactive-widget`.

### 8.7 Inputs y teclado
Cero `enterKeyHint` y cero `autoCapitalize`; solo 4 `inputMode` (`profile-form.tsx:186`, `catalog-form.tsx:157`, `live-console.tsx:1581`, `paste-link.tsx:66`); `type="tel"` solo en teléfono; los 8 campos de búsqueda sin `enterKeyHint="search"`. Menor: con `type="number"` iOS ya muestra el teclado numérico. Teclado de escritorio: sin atajos globales; Escape, flechas y Enter donde corresponde; sin `outline: none`; anillo de foco recortado por `overflow` en `.sidebar nav`, `.more-links`, `.calendar-scroll` y `.coverage-table-scroll` (Baja).

### 8.8 Otros riesgos de CSS/layout (por confirmar en el aparato)
- `.live-message-banner` sticky `top: 8px` (`:1476`) y `.live-stage` (`:2719`) sin `env(safe-area-inset-top)`: tapados por el notch si se activa `viewport-fit=cover`.
- `.main` con `padding-bottom` de 115 px (`:274`) frente a la barra de acciones de En vivo + barra inferior + inset (~169 px): el último contenido puede quedar tapado.
- `.detail-sheet[aria-label="Editar actividad"]` `position: fixed` sin inset en `:4299-4301` (depende de una regla base).
- `.consult-share-menu` con `right: 0` y 240 px mínimo puede cortarse a la izquierda; `.agenda-workspace.with-detail` sigue a dos columnas hasta 1100 px sin override en ≤700 (verificar a 375 px).
- `100vh` residual en `:4028` (solo ≥1024) y `70vh` en `:1410` (tabla de cobertura); `100dvh` en el resto.
- `.catalog-results > label` sin `min-height` (≈24 px), solo por confirmar si es el control.

### 8.9 Descartado o corregido en esta pasada
Pestañas de subrayado, `.agenda-scope`, checkboxes, `.page-links` y enlaces sueltos: **cumplen 44 px** (ver 2.4). `ui/calendar.tsx`: código muerto (borrarlo es limpieza, no UX). Los hovers del tramo 1600–4800 sí están guardados.

### 8.10 Lo que sigue sin poder decirse leyendo código
Es lo de la sección 7, más las filas adicionales de abajo.

### Filas adicionales sugeridas para `CHECKLIST.md` (S15–S32)

| ID | Superficie | Cómo se prueba | Esperado |
|---|---|---|---|
| S15 | Doble envío en los 9 formularios sin pending | tocar dos veces rápido «Aceptar/Rechazar» en responsible-proposals, invitation-offers, mi-área, confirmaciones | un solo envío y estado visible (hoy: sin feedback) |
| S16 | Toast encima de hoja modal | guardar plantilla / pasar al directorio desde el detalle de actividad (celular) | el toast se ve; si no, anotar |
| S17 | Toast vs. notch/barra | abrir PWA en iPhone y disparar un toast | no queda tapado por el estado ni por el header |
| S18 | Atrás con ConfirmDialog/ReasonDialog | abrir «Borrar»/«Publicar» y usar atrás | cierra el diálogo, no la pantalla |
| S19 | Atrás con BlockPicker, «Solicitar equipo» y escenario en vivo | abrir y usar atrás | idem |
| S20 | Atrás en `position-actions` | abrir la hoja de puesto y usar atrás | cierra la hoja |
| S21 | Menú de cuenta tras navegar | abrir menú, tocar un enlace del panel | el menú se cierra al llegar |
| S22 | Foco al volver en hojas anidadas (iPhone) | detalle → subnivel → atrás | no se abre el teclado solo |
| S23 | Perfil/nueva reunión/feedback con datos escritos | escribir y usar atrás | decide si se aceptan avisos o no (hoy: se pierde) |
| S24 | Splash oscuro | instalar la PWA con el sistema en oscuro y abrirla | sin destello crema (hoy: crema) |
| S25 | Esqueleto del editor | abrir `cronograma/[id]` con red lenta | el esqueleto se parece al editor (hoy: lista) |
| S26 | Pestaña vieja tras un deploy | dejar una pestaña abierta, desplegar y accionar | mensaje claro, no un error mudo |
| S27 | Barra inferior con 5 ítems | rol admin a 375 px | no desborda ni queda ilegible |
| S28 | Padding inferior en En vivo | scroll al final en iPhone | el último contenido no queda tapado por barra de acción + nav |
| S29 | «+» «Agregar aquí» en ≤700 px | mirar su alineación y tocar | centrado y de 44 px |
| S30 | Teclado en campos de búsqueda | enfocar búsqueda | tecla «Buscar» (hoy: Enter genérico) |
| S31 | Reordenar sin arrastre | TalkBack: llegar a las flechas de mover | alcanzables por accesibilidad |
| S32 | `.fold-form > summary` y enlaces de texto sueltos | medir con inspector de toque | ≥44 px |

## 9. Propuesta para repetir/profundizar la auditoría
Dudas que una tercera pasada **de lectura** todavía puede cerrar: leer los 12 TSX de los selectores marcados ❓ (`.intro a`, `.resource-link`, `.coverage-badge`, `.drag-handle` con `.icon-button`, `.live-file`, etc.), confirmar con `grep` qué rutas disparan toasts dentro de hojas modales, y abrir los 9 formularios de 8.2 para proponer el cambio mínimo. Lo demás (arrastre, atrás, safe-area, teclado, hidratación) solo se cierra con el celular: ver S1–S32 y la etapa F9 agregada al plan.
