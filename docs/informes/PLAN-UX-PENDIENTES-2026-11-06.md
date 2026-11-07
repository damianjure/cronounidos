# Plan de los 5 pendientes de UX — 6 de noviembre de 2026

Solo planificación: no se tocó código, no se commiteó ni se hizo push. Rama de trabajo: `feat/ux-revision-independiente` (HEAD `4f35e57`). Todo lo que dice «verificado» se leyó en el código de esa rama o en la rama `claude/ux-movil-e96b31`; nada se probó en navegador. Cualquier texto entre «» marcado como *borrador* es una propuesta de redacción **no aprobada**.

Reglas que atraviesan todo el plan: `tokens.css` es la única fuente de colores (ninguna propuesta escribe un color literal); no se cambian permisos ni la separación borrador/publicado; no se agrega WhatsApp ni ProPresenter; `docs/STATUS.md` se actualiza al cerrar cada punto.

## 0. Hallazgos que cambian el plan

| # | Hallazgo (verificado) | Consecuencia |
|---|---|---|
| H1 | La rama `claude/ux-movil-e96b31` (HEAD `5ab4d56`) **ya incluye** nuestra rama (`merge: trae la revisión independiente de UX`) y suma 16 archivos: `administracion/page.tsx` (574 líneas), `calendar-month.tsx`, `globals.css`, `admin-tabs.tsx`, más Persona/Grupo en Participantes (`9d26852`, duplica nuestro `4f35e57`). | Hay riesgo de conflicto en Administración, calendario y `globals.css`. Antes de los puntos 3 y 5 hay que decidir el orden de integración con esa rama. |
| H2 | El commit `6815d84` **no tiene botón de leyenda**. Solo cambia celdas de 44 px, navegación en una fila, quita el `<select>` «Día seleccionado» en móvil y hace `scrollIntoView` del detalle. De la leyenda toca una línea de CSS (`.calendar-panel .calendar-legend { margin }`). | El punto 5 no se duplica con esa rama; lo que sí hace es dejar la leyenda como está. |
| H3 | En ≤700 px la leyenda **ya oculta** el detalle de umbrales (`.calendar-legend-detail { display: none }`, `globals.css:2403`). En móvil solo queda «Borde = cobertura … Punto = tipo de reunión.» | La leyenda densa es un problema de escritorio/tablet; en móvil el problema es el inverso: los umbrales no se pueden leer en ningún lado salvo en el texto de cada reunión. |
| H4 | `approve_member_core` (`supabase/migrations/20261104100000_invitation_preapproval.sql`) agrega `read_agenda` + el preset; el equipo solo se usa si el rol es `leader` (obligatorio). Con `member`, `editor`, `planner` o `admin` el campo «Equipo» se valida pero **no cambia nada**. | El texto actual no miente del todo, pero el formulario sí sugiere algo que no pasa (ver punto 3). |
| H5 | `.button` sin variante: son 7 usos en 6 archivos, no 5 (ver punto 4). `participantes/page.tsx` ya no está en la línea 287 sino en la 264. `disponibilidad/page.tsx` ya quedó con `button-outline` (línea 152). | Corregir la lista de la tarea. |
| H6 | `inicio/page.tsx` no tiene ningún test que renderice la tarjeta de bienvenida: `tests/home-admin-page.test.ts:64` y `:155` devuelven `my_welcome` = `null`. | Cualquier cambio en Inicio de integrantes parte sin red de seguridad; los tests nuevos son parte del primer paso. |

## 1. Inicio — consolidación completa para integrantes

### Estado actual verificado
Archivo `src/app/(interno)/inicio/page.tsx`. Para un integrante (no puede editar) con una asignación y primera entrada, de arriba hacia abajo:

| Orden | Bloque | Línea | Qué dice sobre la asignación |
|---|---|---|---|
| 1 | «Tu próximo paso» | 232-277 | «Respondé tus asignaciones (N)» + botón «Responder» → `/confirmaciones` |
| 2 | Tarjeta de próxima reunión | 278-335 | Es la próxima reunión de la organización, no necesariamente la asignada; puede coincidir |
| 3 | «Falta resolver» | 341-358 | Ya no repite la asignación (`nextStepAsksToRespond`, línea 172) |
| 4 | «Tus asignaciones · N» | 409-461 | Lista con título, fecha y «Responder» por reunión; plegada si no puede editar (línea 414); «Agregar a mi calendario» solo adentro |
| 5 | «Siguientes» | 462-503 | Otras reuniones |
| 6 | «Tu cuenta está lista» (solo 1ª vez) | 504-548 | Repite rol, áreas y **la misma próxima asignación**, con enlace a `/cronograma/{id}/participantes` y botón «Listo» |

Problemas concretos:
- La misma asignación aparece en 3 lugares (1, 4, 6) y a veces en un 4º (2).
- «Responder» va a `/confirmaciones`; «Confirmar participación» de la bienvenida va a `/cronograma/{id}/participantes`, otra pantalla. Hay que **verificar** si esa pantalla le sirve a un integrante antes de decidir si el enlace se conserva.
- La bienvenida está al final de la página: la persona nueva ve primero las tarjetas operativas y lo que la orienta queda abajo.
- `showWelcome` (`src/lib/welcome.ts:36-39`) solo decide si se muestra; no hay forma de mostrar una versión reducida.

### Qué decisión falta y quién la toma
Decide el dueño del producto (con diseño): **qué reemplaza a qué**. Es una decisión de jerarquía, no de permisos. Preguntas en la sección de preguntas (P1-P3).

### Opciones

| Opción | Qué hace | Pros | Contras |
|---|---|---|---|
| A. Podar la bienvenida | Se queda con rol y áreas + «Listo»; saca el bloque «Tu próxima asignación». Lo demás no cambia. | Cambio chico, un solo archivo, poco riesgo | Siguen «Tu próximo paso» y «Tus asignaciones» diciendo casi lo mismo |
| B. Una tarjeta de próximo paso que absorbe la lista | «Tu próximo paso» muestra la primera asignación (título, fecha, hora) y «Responder»; «Tus asignaciones» aparece solo si hay más de una, como «Otras asignaciones»; la bienvenida pasa arriba, reducida a rol y áreas. | Cada asignación aparece una vez; coincide con el principio «menos saltos» de `PRODUCT.md` | Toca tres bloques; hay que mover «Agregar a mi calendario»; cambia el orden de lectura |
| C. Rediseño completo del Inicio de integrante | Una sola pantalla pensada desde cero | Resultado más limpio | No hay wireframe; excede lo que pidió la revisión |

### Recomendación
**B**, precedida por un wireframe de media fidelidad (ver abajo). A se puede hacer antes como paso independiente si el dueño quiere un primer alivio.

### Pasos pequeños (cada uno ≤ ~400 líneas, con commit propio)
1. **Red de seguridad (RED).** En `tests/home-actions.test.ts`, mockear `my_welcome` con datos y fijar el estado actual: título de la asignación aparece una vez fuera del contador. Falla hoy (aparece 2-3 veces).
2. **Bienvenida reducida.** Extraer la tarjeta de `inicio/page.tsx:504-548` a un componente (`src/components/home/welcome-card.tsx`, sin lógica nueva); quitar el bloque de asignación; conservar `acknowledgeWelcome` y «Listo». Test: sin «Tu próxima asignación» y con rol + áreas.
3. **Mover la bienvenida** según el wireframe (arriba solo la primera vez). Test de orden con `indexOf`, como el de `home-actions.test.ts:237`.
4. **Absorber la lista** (solo opción B): mostrar la primera asignación en «Tu próximo paso»; «Tus asignaciones» solo con más de una. Tests: 1 asignación → el título aparece una vez; 2 → «Otras asignaciones · 1»; falla de lectura sigue mostrando «No pudimos cargar tus asignaciones» (`inicio-degraded.test.ts`).
5. **CSS** solo con tokens en `globals.css`; sin colores literales (lo cubre `tests/design-tokens.test.ts`).
6. **Docs:** `docs/STATUS.md` y, si cambia la jerarquía, `DESIGN.md` (sección «Inicio» de contratos de interacción).

Tests existentes que hay que mantener verdes: `tests/home-actions.test.ts:121-236, 280-296`, `tests/home-admin-page.test.ts`, `tests/inicio-degraded.test.ts`, `tests/welcome.test.ts`. No cambia la ruta de quien puede editar (`canEdit`), que tiene otro Inicio.

### Riesgo
`Risk: none` si no se tocan RPC ni `welcome.ts` (solo presentación). Ojo con el ítem 6 de la lista de alto riesgo («ningún test lo detectaría»): hoy la tarjeta no tiene test, por eso el paso 1 es obligatorio antes de mover nada.

### Wireframe de media fidelidad previo
**Sí, obligatorio.** Tres láminas: (1) integrante, primera vez, con 1 asignación; (2) integrante habitual con 3 asignaciones; (3) integrante sin asignaciones y sin área. Móvil 390 px y escritorio. Debe mostrar dónde queda «Agregar a mi calendario» y qué pasa con la tarjeta de «próxima reunión» cuando coincide con la asignación.

## 2. Tipos y plantillas

### Pantalla identificada
`/cronograma/catalogos` → `src/app/(interno)/cronograma/catalogos/page.tsx` (289 líneas), acciones en `catalogos/actions.ts`. Se llega desde el menú «⋯» de Cronograma. Título de la página: «Tipos y plantillas» (línea 38). Tests que la tocan: `tests/screens-5-6.test.ts:122-146`, `tests/destructive-actions.test.ts:21-26` (fijan por regex `variant="danger">Eliminar tipo` y `…Eliminar plantilla`).

### Problemas de UX verificados en código
| Problema | Dónde |
|---|---|
| Cada plantilla muestra siempre 2 formularios completos (renombrar; reemplazar definición desde una reunión) + un `<details>` con otro formulario + «Eliminar plantilla». Con N plantillas, la página crece en N bloques largos. | `page.tsx` ~163-263 |
| «Eliminar tipo» está escondido en un menú «⋯» (`OverflowMenu`), pero «Eliminar plantilla» es un botón peligro siempre visible. Mismo tipo de acción, tratamiento distinto. | `page.tsx` ~117-124 vs ~262 |
| La lista de hasta 100 reuniones y los dos párrafos explicativos se repiten **dentro de cada plantilla**. | `page.tsx` ~191-258 |
| Crear un tipo está detrás de un `<summary>` («Crear tipo de actividad»); no hay acción primaria visible. Crear plantilla no existe acá: se explica en un párrafo («guardá una reunión y elegí …»). | `page.tsx` ~100, ~148 |
| Se muestra «N campos definidos» pero no cuáles; para ver el tipo hay que abrir el editor completo. | `page.tsx` ~108 |
| Hay estilos en línea (`style={{ marginTop: 24 }}`) en vez de la escala de espaciado. | `page.tsx` ~140 |
| Fortaleza a conservar: la aclaración «Los cambios de definición afectan a nuevas instancias…» (cumple `AGENTS.md`: los cambios en plantillas afectan solo nuevas instancias; actualizar anteriores exige selección explícita). | `page.tsx` ~72-76 |

La única evidencia visual previa es la captura `ux-complemento-cronograma-catalogos.png`, que **no abrí** en esta pasada; los informes anteriores la califican de «observación en captura», no de hallazgo reproducido. El informe independiente ya bajó su prioridad a «cosmética».

### Qué decisión falta y quién la toma
Decide el dueño con diseño: (a) si quiere una vista compacta con edición por elemento (lo que propuso la revisión local), y (b) si «Eliminar plantilla» pasa al menú «⋯» como los tipos. Mientras no haya wireframe, no hay nada que implementar.

### Opciones
| Opción | Pros | Contras |
|---|---|---|
| A. Filas compactas con expansión por elemento (una por vez) | Lista corta; formularios solo del elemento elegido; la lista de reuniones se carga una vez | Cambia la estructura; hay que preservar los avisos atómicos de «Aplicar a reuniones existentes» |
| B. Pestañas «Tipos» / «Plantillas» | Cada una es más corta | Un clic más; la pantalla ya es secundaria |
| C. Solo mover «Eliminar plantilla» al «⋯» y quitar las repeticiones | Chico, bajo riesgo | No resuelve el largo de la página |

### Recomendación
**A**, precedida por wireframe; **C** puede ir antes como arreglo independiente si el dueño lo aprueba. B solo si A resulta muy invasiva.

### Pasos pequeños (cuando haya wireframe aprobado)
1. Test RED de estructura: una sola lista de reuniones en la página aunque haya 3 plantillas; «Eliminar plantilla» dentro del menú del elemento.
2. Extraer `TemplateRow` y `BlockTypeRow` (componentes de servidor en `src/components/editor/`), sin cambiar acciones.
3. Fila compacta con `<details>` por elemento (nombre, versión, resumen); formularios adentro.
4. Actualizar `destructive-actions.test.ts` y `screens-5-6.test.ts` a la nueva estructura **sin debilitar** que ambas acciones sigan siendo `variant="danger"`.
5. Mantener textos de atomicidad y «afectan a nuevas instancias» tal cual (movibles, no reescribibles sin aprobación).
6. `STATUS.md`.

### Riesgo
`Risk: none` para presentación pura. Si el paso 4 reduce lo que cubre `destructive-actions.test.ts`, pasa a ítem 6 (nada detectaría una regresión en un borrado). Las acciones de `actions.ts` (borrado, aplicar plantilla a reuniones existentes) **no se tocan**.

### Wireframe de media fidelidad previo
**Sí, y es lo primero que habría que mostrar.** Cuatro láminas: (1) escritorio con lista compacta de tipos y plantillas; (2) un elemento expandido con sus tres secciones (nombre / reemplazar definición / aplicar a reuniones existentes, con el aviso de atomicidad completo); (3) móvil 390 px; (4) estados vacío, error (`conflicto`, `uso`) y «Cambio guardado». Debe mostrar dónde vive «Eliminar» y cómo se crea una plantilla.

## 3. Administración — «aprobar» vs. «agrega permisos»

### Estado actual verificado
Archivo `src/app/(interno)/administracion/page.tsx`:

| Texto actual | Línea |
|---|---|
| H1 «Accesos al equipo» + «Aprobá cuentas y asigná permisos iniciales.» | 132-133 |
| «Aprobar agrega permisos; no revoca los anteriores. El Editor gestiona cronogramas y contenidos, sin contactos, cuentas ni permisos.» | 161-165 |
| Formulario por solicitud: «Permiso inicial» (Integrante / Responsable de equipo / Editor / Planificador / Administrador), «Equipo» («Sin equipo (integrante, editor, planificador o admin)») y «Aprobar acceso» | 203-229 |
| «La aprobación agrega permisos iniciales. Acá podés vincular una persona y agregar o revocar acciones por equipo.» | 361-364 |

Lo que hace de verdad (`approve_member_core`, ver H4): marca la membresía como aprobada, agrega `read_agenda` y el preset del rol; el equipo solo cuenta con «Responsable de equipo» (y entonces es obligatorio). No quita nada de lo anterior. **Aprobar no crea pertenencia a un equipo/área**; la pertenencia (Responsable / Integrante) es otro concepto (`src/lib/area-roles.ts`), que ya existe en paralelo (la bienvenida lee `areas` y `special`).

La aclaración propuesta («aprobar no suma a ningún equipo») es **parcialmente cierta**: lo es para Integrante, Editor, Planificador y Administrador; para «Responsable de equipo» se agregan permisos **con alcance de ese equipo**, que alguien puede leer como «sumar al equipo». Por eso choca con «Aprobar agrega permisos»: no son contradictorias en el fondo (los permisos se agregan; la pertenencia no), pero juntas se leen como que una dice sí y la otra no.

### Qué decisión falta y quién la toma
**Decide el dueño del producto**, no el equipo de UX: si en el producto «aprobar» y «pertenecer a un equipo» son una sola cosa o dos. `PRODUCT.md` ya dice que son independientes («Equipos/funciones operativas y accesos de aplicación son conceptos independientes»), así que la decisión real es de **redacción y de si el formulario sigue mostrando el campo «Equipo» para roles que lo ignoran**.

### Opciones
| # | Opción | Qué cambia | Pros | Contras |
|---|---|---|---|---|
| A | Solo redacción, un único texto | Reemplazar los dos párrafos (161-165 y 361-364) por una explicación que diga las dos cosas: *agrega permisos, no revoca; no te pone en un equipo* | Cero cambio de comportamiento; elimina la apariencia de contradicción | Sigue el campo «Equipo» que no hace nada con 4 de 5 roles |
| B | Redacción + el campo «Equipo» solo aparece con «Responsable de equipo» | Hay que condicionar el `<select>` (cliente) y quitar la opción «Sin equipo (…)» confusa | Alinea la UI con el comportamiento real; evita el error «Team required» y los falsos esperanzas | Requiere un componente cliente en un formulario de servidor; toca el formulario, no solo texto |
| C | Redacción + mostrar al aprobar un resumen de lo que se concedió («Se agregaron: …») | Mayor claridad post-acción | Alcance mayor: nuevo estado de éxito, probablemente con datos de grants; roza el modelo de permisos |

### Recomendación
**A ahora; B como segundo paso si el dueño lo aprueba; C descartada** para este ciclo (acerca el cambio al modelo de permisos, que está fuera de alcance). Borrador de redacción para A, **no aprobado**: *«Aprobar da acceso a la aplicación y agrega los permisos del perfil elegido; no quita permisos anteriores. No te pone en ningún equipo: eso se asigna aparte.»* — y para «Responsable de equipo», *«Los permisos de este perfil valen solo para el equipo elegido.»* El dueño valida o corrige esas frases.

### Pasos pequeños
1. **Antes de escribir**: confirmar con el dueño la pregunta P5 y revisar el wireframe `docs/redisenio-2026-10/wireframes-crono.html:657,664` (que contiene el texto vigente) y `docs/producto/EDITOR-CONTACTOS-2026-10-21.md:13`.
2. **Integración con la rama móvil (H1):** hacer el cambio sobre `claude/ux-movil-e96b31` o después de integrarla; la página cambió 574 líneas y los textos están en sus líneas 192 y 392.
3. Test RED en `tests/admin-page-access.test.ts` (o uno nuevo de render): el texto nuevo aparece **una sola vez** y no queda la frase vieja.
4. Aplicar la redacción (opción A).
5. Si se aprueba B: componente cliente mínimo que muestra «Equipo» solo con `leader`; test que prueba que con `member` no se envía `teamId`.
6. Registrar la decisión en `docs/DECISIONS.md` y actualizar `STATUS.md`.

### Riesgo
Opción A: `Risk: none` (solo texto; `approveMember` y la RPC no cambian). Opción B: **no es de alto riesgo por sí sola** (no cambia permisos), pero toca la lista de «contratos de otros» si se alterara el nombre de campos del `FormData` (`role`, `teamId`); hay que mantenerlos. La pantalla es de administración, así que se exige que `tests/integration/*approve_member*` sigan en verde.

### Wireframe de media fidelidad previo
Para A: **no hace falta wireframe**, alcanza con aprobar la redacción por escrito. Para B: **sí**, una lámina del formulario con y sin «Responsable de equipo» seleccionado, escritorio y móvil.

## 4. `.button` sin variante

### Estado actual verificado
`.button` (`src/app/globals.css:162-174`) define tamaño, radio, `font-weight` y `border: 1px solid transparent`, **sin fondo**. El aspecto lo dan `.button-primary` (208), `.button-outline` (212), `.button-ghost` (217) y `.button-danger` (222). El componente `Button` (`src/components/ui/button.tsx:5-13`) siempre agrega una variante (por defecto `button-primary`), así que el problema aparece solo donde se escribe `className="button"` a mano.

Usos sin variante (re-verificados con grep sobre `src/**/*.tsx`):

| Archivo:línea | Elemento | Variante sugerida (a validar) |
|---|---|---|
| `src/app/(interno)/cronograma/[id]/participantes/page.tsx:264` | «Confirmar» (junto a otros con `button-outline`) | primaria |
| `src/app/(interno)/cronograma/page.tsx:281` | «Crear reunión» (acción del estado vacío) | primaria |
| `src/app/pendiente/page.tsx:137` | «Ver agenda pública» | contorno |
| `src/components/access-denied.tsx:16` | «Volver a Inicio» | primaria o contorno |
| `src/components/feedback-form.tsx:63` | «Enviar feedback» (`<button type="submit">`) | primaria |
| `src/app/(interno)/cobertura/page.tsx:85` y `cobertura/personas/page.tsx:56` | `<span class="button" aria-current="page">` (pestaña actual) | **no tocar**: la regla `.main span.button[aria-current="page"]` (`globals.css:3993`) ya le da fondo `--wash` y borde de acento |

Ya resueltos: `disponibilidad/page.tsx:152` quedó con `button-outline`. Los CSS contextuales que apuntan a `.button` (`.live-prestart .button`, `.schedule-filter-sheet .button`, `.detail-sheet-body > .button`, `.home-next a.button`, `.home-step .button`, `.page-heading .button:not(.button-outline):not(.button-ghost)…` en `globals.css:4453`) asumen que cada botón ya trae variante. Ojo con este último selector: trata como «acción principal» a **cualquier** `.button` que no sea outline/ghost dentro del `page-heading`; un `.button` pelado ahí se promueve a la barra superior.

### Qué decisión falta y quién la toma
Decisión de diseño abierta (dueño con diseño): ¿`.button` pelado debe tener superficie por defecto, o cada uso nombra su variante?

### Opciones
| Opción | Pros | Contras / riesgo de regresión |
|---|---|---|
| A. Variante explícita en los 5 usos | Cambio local y predecible; no toca CSS; `.button` sigue siendo «forma sin superficie» como lo asume todo el CSS contextual | Otro `className="button"` nuevo repetirá el problema |
| B. Superficie por defecto en `.button` (p. ej. fondo `var(--panel)` y borde `var(--control)`) | Un botón nunca es invisible | `.button-ghost` perdería su aspecto (hereda el borde); `[aria-busy]`, `.live-stage-actions .button`, `.detail-sheet-body > .button`, filtros y `.page-heading .button` cambian en toda la app; riesgo visual amplio sin capturas de referencia |
| C. A + guardia | A, más un test que falla si aparece `className="button"` sin variante en `src/**/*.tsx` (excepto el `span` de `aria-current`) | Un poco de mantenimiento del test |

### Recomendación
**C**: variante explícita en los usos + test de guardia. No cambiar `.button` por defecto en este ciclo: `.button` es la «forma» común a cuatro variantes y la superficie ya vive en `tokens.css` mediante las variantes. Si el dueño igual prefiere B, se hace en un commit aparte con revisión visual de ghost, danger, busy y pestañas.

### Pasos pequeños
1. **Test de guardia (RED):** `tests/button-variants.test.ts` que recorre `src/**/*.tsx` y falla ante `className="button"` solo (con whitelist explícita del `span` con `aria-current`). Hoy falla con 5 coincidencias.
2. Reemplazar cada uso por la variante de la tabla; para `Link` y `button` reutilizar `<Button asChild variant=…>` donde ya se importe `Button`.
3. `feedback-form.tsx`: usar `variant` y mantener `disabled={pending}` y el texto «Enviando…»; el test existente de feedback debe seguir verde.
4. Verificación visual de las 5 pantallas en claro y oscuro (no se hizo; sin esto no se considera cerrado).
5. `STATUS.md`: cerrar el pendiente y registrar la decisión A/C.

### Riesgo
`Risk: none` para A/C (no se toca CSS compartido). Para B: **ítem de la lista de alto riesgo no aplica** (no son datos ni permisos), pero sí el ítem 6 («ningún test detectaría una regresión visual»); por eso B exige capturas antes y después.

### Wireframe de media fidelidad previo
No hace falta. Sí conviene que el dueño confirme la variante de cada una de las 5 (tabla de arriba) porque «primaria» vs «contorno» es jerarquía de acciones.

## 5. Leyenda plegable del calendario

### Estado actual verificado
- `CalendarLegend` (`src/components/calendar/calendar-month.tsx:17-28`) renderiza **un solo** `<p class="muted calendar-legend">` con «Borde = cobertura» + un `<span class="calendar-legend-detail">` con los umbrales («verde 90% o más y críticos confirmados · naranja 60–89% o falta un crítico · rojo menos de 60% · gris sin puestos») + «Punto = tipo de reunión.». Se usa en `src/app/(interno)/calendario/page.tsx:154`, entre el título del mes y la grilla.
- Estilo en `globals.css:2972` (margen y tamaño `--text-sm`). En ≤700 px el `span` de detalle se oculta (`globals.css:2403`).
- Tests que fijan la estructura actual: `tests/calendar-legend.test.ts` (el `<p>` es **uno**, sin `<details>` ni `<ul>`, y contiene cada umbral), `tests/calendar-day-dots.test.ts:73-83` (el detalle existe y se oculta en 700 px) y el E2E `tests/e2e-auth/calendar-ux.spec.ts:20`.
- Decisión anterior registrada: la leyenda «pasa a una sola línea que nombra cada color con palabras y conserva la regla “verde 90% o más y críticos confirmados”» (`docs/STATUS-HISTORIAL.md:148`, 5.2b, decisión del dueño). Cualquier cambio tiene que mantener esa regla y que el color no sea la única señal.
- Rama móvil: ver H2. Lo que ya hizo no incluye leyenda, así que no hay nada que duplicar; sí hay que **rebasar sobre ella**, porque cambia `calendar-month.tsx` y el test `calendar-day-dots.test.ts` (cambia `min-height` de 56 a 44 px).
- Evidencia de «densa»: viene de la crítica de diseño degradada (adenda 3 del informe independiente) y de una captura de escritorio. Esta pasada no la volvió a ver.

### Qué decisión falta y quién la toma
Decide el dueño con diseño: (a) si la leyenda debe estar plegada por defecto o visible, y (b) dónde queda el texto de umbrales para móvil (hoy oculto).

### Opciones
| Opción | Qué hace | Pros | Contras |
|---|---|---|---|
| A. `<details>` «¿Qué significan los colores?» (plegado), resumen con «Borde = cobertura · Punto = tipo» | Los umbrales quedan a un toque, también en móvil | Resuelve escritorio y móvil con un solo patrón; accesible sin JS | Rompe el test `calendar-legend.test.ts` (uno solo `<p>`, sin `<details>`) y el E2E; esconde una regla que es parte del significado |
| B. Dejar la línea corta siempre visible y llevar los umbrales a un botón/popover | Línea de una frase siempre visible | Más descubrible | Popover = componente cliente nuevo, foco y Escape que probar; más código |
| C. Solo en escritorio: partir los umbrales en una lista corta de 4 chips con texto | No esconde nada | No reduce el espacio; cambia poco | Sigue ocupando altura sobre la grilla |

### Recomendación
**A**, usando el mismo patrón `<details>` que ya se usa en la app (por ejemplo «Primeros pasos» de Inicio), con el resumen como frase corta y los cuatro umbrales adentro, abierto por defecto en escritorio solo si el dueño lo pide. Los umbrales siguen en el texto de cada reunión (ya lo es). Antes de implementar, **rebasar sobre `claude/ux-movil-e96b31`** o integrar esa rama, para no resolver conflictos dos veces.

### Pasos pequeños
1. Resolver el orden de integración con la rama móvil (pregunta P7).
2. Reescribir `tests/calendar-legend.test.ts`: ahora hay `<details>` con un resumen y los cuatro umbrales como texto (deben seguir ahí, el contenido no se pierde); sigue siendo una sola leyenda.
3. Actualizar `tests/calendar-day-dots.test.ts:73-83`: ya no hay `display:none` del detalle en 700 px; el detalle está en el `<details>`.
4. Implementar `CalendarLegend` con `<details>`/`<summary>` (foco visible, alto táctil ≥44 px, sin color literal).
5. Ajustar `globals.css` (quitar `.calendar-legend-detail { display:none }` y el margen duplicado de la rama móvil); en móvil el `<details>` va plegado.
6. Actualizar el E2E `calendar-ux.spec.ts` (solo corre en CI).
7. `STATUS.md` y nota en `DECISIONS.md` (es una decisión del dueño sobre una anterior).

### Riesgo
`Risk: none` en datos y permisos. Atención: la regla «verde = 90 % **y** críticos confirmados» no se puede perder; si queda detrás de un pliegue sin texto equivalente en otro lado, se rompe el criterio de `AGENTS.md` («texto además de color»). Los tests de leyenda existentes son justamente la red de seguridad; hay que reescribirlos sin quitar los umbrales.

### Wireframe de media fidelidad previo
**Sí**, una lámina con tres estados: móvil plegado, móvil abierto y escritorio. Debe mostrar dónde cae el resumen respecto a «Hoy ‹ ›» y la grilla en 390 px, y cómo se ve el chip de cobertura en la celda.

## 6. Orden de ejecución sugerido

| Orden | Paso | Depende de | Por qué en este lugar |
|---|---|---|---|
| 1 | Decidir qué se hace con `claude/ux-movil-e96b31` (integrar antes o rebasar) | Dueño | Toca Administración, calendario y `globals.css` |
| 2 | Punto 4 (`.button`), opción C | Elección de variante por uso | Mecánico, bajo riesgo, desbloquea botones visibles en otros puntos |
| 3 | Punto 3 (Administración), opción A | Aprobar redacción (P5) | Solo texto; hay que hacerlo sobre la versión correcta de la página |
| 4 | Wireframes de los puntos 1, 2 y 5 (en este orden de valor) | Dueño/diseño | Ninguno de los tres se debe tocar sin lámina |
| 5 | Punto 1 (Inicio de integrantes) | Wireframe aprobado | Mayor impacto: es la primera pantalla de quien entra |
| 6 | Punto 5 (leyenda plegable) | Wireframe aprobado + paso 1 | Depende de la rama móvil |
| 7 | Punto 2 (Tipos y plantillas) | Wireframe aprobado | Pantalla secundaria y de baja prioridad según el informe independiente |

En cada punto: tests RED primero, cambio, `npm run check` (lint, tipos, formato, tests, build) y actualización de `docs/STATUS.md`. Ningún cambio de este plan toca permisos, RLS, migraciones, la separación borrador/publicado ni WhatsApp.

## 7. Preguntas concretas al dueño del producto

1. **Inicio (P1):** ¿cada asignación debe aparecer **una sola vez** en el Inicio del integrante? ¿Alcanza con la opción A (podar la bienvenida) o querés la B (tarjeta única de próximo paso)?
2. **Inicio (P2):** ¿la bienvenida («Tu cuenta está lista») debe ir **arriba** la primera vez, o seguir al final? ¿Conserva el enlace «Confirmar participación» (hoy va a Participantes, no a Confirmaciones)?
3. **Inicio (P3):** cuando la próxima reunión de la organización es la misma que la asignada, ¿se muestra la tarjeta grande de reunión y no la asignación, o al revés?
4. **Tipos y plantillas (P4):** ¿querés filas compactas con edición por elemento (opción A) y que «Eliminar plantilla» pase al menú «⋯» igual que «Eliminar tipo»?
5. **Administración (P5):** ¿aprobar y pertenecer a un equipo son dos cosas separadas (como dice `PRODUCT.md`)? Si sí, ¿validás la redacción del borrador de la sección 3, u otra? ¿Querés que el campo «Equipo» aparezca solo con «Responsable de equipo»?
6. **`.button` (P6):** ¿confirmás variante explícita (opción C) y la tabla de variantes por uso: «Confirmar» primaria, «Crear reunión» primaria, «Enviar feedback» primaria, «Ver agenda pública» contorno, «Volver a Inicio» primaria o contorno?
7. **Calendario (P7):** ¿integramos primero la rama móvil o rebaseamos esta tarea sobre ella? ¿La leyenda debe venir plegada por defecto también en escritorio?
8. **Calendario (P8):** ¿la regla «verde = 90 % o más y todos los críticos confirmados» se puede mover a un pliegue, o tiene que estar siempre visible?

## 8. Límites de este plan

- Verificado leyendo código y `git`: los números de línea citados, el comportamiento de `approve_member_core`, la lista de `.button` sin variante y el contenido de la rama móvil.
- No verificado: ninguna de las pantallas en navegador; no abrí la captura de Tipos y plantillas; no ejecuté tests ni build en esta pasada; no confirmé si `/cronograma/{id}/participantes` sirve a un integrante ni si «Eliminar plantilla» pide confirmación.
- Fuentes leídas: `AGENTS.md`, `DESIGN.md`, `PRODUCT.md`, `docs/STATUS.md` (sección de la revisión independiente), el informe `UX-REVISION-INDEPENDIENTE-2026-11-06.md` y los archivos de código citados.
