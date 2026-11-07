# Recorrido integral de UX/UI — 06/11/2026

Revisión de solo lectura: no se cambió código del repo, no se commiteó ni se hizo push. Este archivo es el único entregable dentro del repo.

**Alcance real, dicho de entrada:** es un recorrido **parcial pero medido**. Cubre todas las rutas de `src/app` con un barrido automático (capturas + mediciones calculadas) y unas pocas verificaciones interactivas en el navegador integrado. **No** se aplicaron los skills `impeccable`, `accessibility-scan` (accesslint) ni `make-interfaces-feel-better`; no se probó teclado/foco, animaciones, `prefers-reduced-motion` en ejecución, skeletons, modales, validación de formularios, instalación PWA ni teléfono físico. Todo eso figura en «Sin verificar».

## 1. Método y límites

**Entorno (verificado):** Colima reiniciado (disco con 25 GiB libres), stack local de Supabase `cronounidos-ux-audit` (API `127.0.0.1:54321`), migraciones al día (`20261106031058`). Producción (`ivmhgizuofxdvvvzdxnl`) y los Supabase de caja-chica y docu-media-us no se tocaron; la app corrió con variables que apuntan solo a `127.0.0.1`. Las claves locales y las contraseñas de prueba (aleatorias, solo base local) están en el scratchpad con permisos 600 y no se imprimieron.

**App bajo prueba:** copia del árbol de trabajo de `main` (incluye el `tsconfig.json` modificado sin commitear) compilada con `next build --webpack` en el scratchpad y servida en `127.0.0.1:3130`. Es build de producción, sin overlay de desarrollo.

**Datos ficticios sembrados (scripts en el scratchpad, no en el repo):** 24 personas, 7 equipos activos (Música, Sonido, Stream, Multimedia, Programa, Recepción, Niños) con funciones críticas/requeridas/opcionales; 8 cuentas (`rol-admin`, `-produccion` = Responsable de Programa, `-programa-colabora`, `-responsable` de Música, `-colabora`, `-consulta`, `-solo-ve`, `-pendiente`); 7 reuniones nuevas: borrador (22/11), publicada con cobertura **roja** (8/11: 25 %, con un «No disponible» y un cruce de asignación), **amarilla** (13/11: 75 %), **verde** (15/11: 100 %), **gris** (20/11: sin puestos), **en vivo** (hoy, tres avances) y **cerrada** (1/11, con 12 solicitudes de feedback, 2 respondidas); canciones, repertorio con tonalidad, 3 avisos, un pedido, una solicitud de acceso pendiente. Convivieron con 2 reuniones y 2 personas de una siembra anterior («Encuentro de prueba», «Ensayo de reemplazos», Alex/Sam), por eso aparecen en el calendario.
Limitaciones de la siembra: se escribieron confirmaciones por SQL local; el cierre se retrocedió a hace 2 días; los nombres de pantalla de las cuentas son «Rol …» (por eso el saludo dice «Hola, Rol»); `rol-programa-colabora` quedó sin perfil completo (por eso su Inicio redirige a «Completá tus datos»). Nada de eso es defecto de la app.

**Barrido automático** (Playwright con Chrome del sistema, headless; es **emulación** de viewport, no dispositivo): 64 rutas por combinación (la lista de §2 con los IDs sembrados), 5 combinaciones para Admin (móvil 390×844 claro y oscuro, escritorio 1440×900 claro y oscuro, tablet 768×1024 claro), móvil y escritorio claro para cada otro rol, y 12 rutas como visitante sin sesión (móvil claro/oscuro, escritorio claro). Por ruta: captura de página completa, desborde horizontal, `h1`, zonas táctiles <44 px, contraste de texto y de bordes/relleno de controles calculados con `getComputedStyle` + mezcla alfa (WCAG 2.x), tamaños <14 px, `transition: all`, etiquetas, errores de consola. La función de medición se validó con un caso conocido (texto #aaa sobre blanco = 2,32:1; borde #ddd = 1,36:1: detectados). Las capturas quedan en `…/scratchpad/shots/<rol>/<vp>-<tema>/`; los datos crudos en `…/scratchpad/results/*.json` (nota: en las capturas de página completa la barra inferior fija aparece a mitad de página; es artefacto de la captura).
**Interactivo (navegador integrado, 390×844, Admin):** calendario (tocar un día), Tipos y plantillas, Administración (aprobación y rol/equipo), Disponibilidad (estilos computados).
**No verificado en navegador:** el «tema Sistema» (se probó claro y oscuro explícitos; la emulación `colorScheme` sí se usó para el oscuro), tablet para roles ≠ Admin, oscuro para roles ≠ Admin.

## 2. Matriz ruta × rol × viewport × tema

Leyenda: **OK** = cargó, sin desborde, 1 `h1`, sin falla de contraste de texto en lo medido; **H#** = tiene hallazgo (ver §3); **—** = no ejecutado. «Solo ve / Consulta / Colabora…» ven el mismo shell; el 404 de «sin permiso» se detectó por el contenido (h1 «No encontramos esta página»).
Columnas de viewport/tema: **M-c** móvil claro, **M-o** móvil oscuro, **T-c** tablet claro, **D-c** escritorio claro, **D-o** escritorio oscuro. Para roles ≠ Admin solo M-c y D-c.

| Ruta | Admin (M-c/M-o/T-c/D-c/D-o) | Programa (Resp.) | Resp. equipo | Colabora | Consulta | Solo ve | Pendiente | Anónimo |
|---|---|---|---|---|---|---|---|---|
| `/inicio` | H5 en todas | OK | OK | OK (#144 verificado) | OK | OK | → `/pendiente` | → ingreso |
| `/calendario` | H12 (M); OK resto | OK | OK | OK | OK | OK | → pendiente | — |
| `/confirmaciones`, `/disponibilidad` | disponibilidad: H1 | igual | igual | igual | igual | igual | → pendiente | — |
| `/personas`, `/mi-area`, `/mi-area/equipo` | OK | OK | OK | personas OK; equipo 404 | personas 404 | personas 404 | — | — |
| `/cobertura` (+`/personas`) | H2 en T-c/D-c/D-o; `/personas` OK | H2 | H2 / personas 404 | 404 | 404 | 404 | — | — |
| `/repertorio`, `/canciones`, `/pedidos`, `/avisos`, `/feedback` | avisos y feedback: H1 | idem | idem | idem | idem | idem | — | — |
| `/feedback/admin` | OK | 404 | 404 | 404 | 404 | 404 | — | — |
| `/administracion` (+`?vista=`) | H4, H6 | 404 | 404 | 404 | 404 | 404 | — | — |
| `/administracion/personas`, `/:id` | `/:id`: H3, H1 | 404 | 404 | 404 | 404 | 404 | — | — |
| `/administracion/reportes`, `/diagnostico` | OK (reportes apilado OK) | 404 | 404 | 404 | 404 | 404 | — | — |
| `/cronograma` (listado) | H10 en M | H10 | H10 | H10 | H10 | H10 | — | — |
| `/cronograma/nueva` | OK | OK | 404* | 404* | 404* | 404* | — | — |
| `/cronograma/catalogos`, `/contenidos` | OK (#144 parcial, ver §6) | OK | 404 | 404 | 404 | 404 | — | — |
| editor `/cronograma/[id]` + `/puestos` + `/participantes` | puestos: H1 | OK (puestos OK; participantes OK) | puestos OK, editor 404 | 404 | 404 | 404 | — | — |
| `/cronograma/[id]/ver`, `/compartir`, `/equipos/[id]` | `/ver`: H8 | OK | equipos OK | equipos 404 | 404 | 404 | — | — |
| `/en-vivo/[id]` (vivo, cerrada, verde) | OK a nivel de carga/desborde; flujo sin probar | OK | OK | OK | OK | OK | — | — |
| `/reuniones/[id]` (agenda) | OK | OK | OK | OK | OK | OK | OK | OK (borrador: ver §4) |
| `/repertorio/[id]`, `/material/[id]` | cargan sin desborde | idem | idem | idem | idem | idem | — | — |
| `/mas`, `/configuracion`, `/cambiar-clave`, `/completar-perfil`, `/pendiente` | completar-perfil: H11 | OK | OK | OK | OK | OK | OK | → ingreso |
| `/`, `/ingresar`, `/registro`, `/recuperar`, `/salida` | — | — | — | — | — | — | — | OK en medición; sin revisión visual detallada |
| `/no-existe` (404) | 404 | 404 | 404 | 404 | 404 | 404 | 404 | 404 |
| `/demo/sistema` | abre con sesión de cualquier rol | | | | | | | 404 |

\* `/cronograma/nueva` para roles sin edición: el barrido guardó el contenido, no se leyó el h1 en cada rol; tratar como no concluyente.
**No abiertas:** `/auth/*`, `/actualizar-clave`, `/confirmar-enlace` (requieren token de correo), `/api/*`, `/recursos/[id]` (ruta de archivo), `/demo/cronograma`, `/demo/editor`, `/offline.css`. No se abrió la bandeja de correo local (Inbucket) para recorrer invitación/recuperación.

## 3. Hallazgos

Severidad: alta/media/baja. «Verificado» = medido en el recorrido. Las causas probables son lectura de código puntual, no depuración.

| ID | Pantalla | Rol | Viewport | Evidencia concreta | Sev. | Causa probable | Propuesta mínima |
|---|---|---|---|---|---|---|---|
| H1 | `/disponibilidad` (`#nota`), `/feedback` (textarea de comentario), `/cronograma/[id]/puestos` (inputs «motivo»), `/administracion/personas/[id]` | todos | M y D, claro y oscuro | Borde `rgb(220,217,195)` (`--line`) sobre fondo `rgb(242,238,224)`: **1,34:1** (WCAG 1.4.11 pide 3:1). Los inputs dentro de `.field` sí usan `--control` (`rgb(114,125,132)`). Verificado por estilos computados | **media** | `globals.css:542-552`: `.field-group > input/select/textarea` fija `border:1px solid var(--line)`; el override a `--control` (`globals.css:2246`) cubre solo `.field …` | Mismo `border-color: var(--control)` para `.field-group > …` |
| H2 | `/cobertura` | Admin, Programa, Resp. | T y D | `scrollWidth − clientWidth = 200 px` en el documento (captura de 1640 px de ancho a 1440): la página entera se desplaza en horizontal; además la tabla se corta en vertical (fila «Programa» cortada) y solo caben 5 de 7 columnas | **media** | contenedor de `coverage-matrix.tsx` sin `max-width:100%`/`overflow-x:auto` propio | Limitar el contenedor al ancho del contenido y dejar un único scroll interno |
| H3 | `/administracion/personas/[userId]` | Admin | M y D | Dos `<select>` (vincular persona, rol especial) de **25 px** de alto, sin borde ni relleno (contraste de control 0): se ven como texto con flecha | **media** | selects fuera de `.field`, sin la clase de campo | Envolverlos con `.field`/`field-group` o aplicar el estilo base de campo |
| H4 | `/administracion` → Solicitudes | Admin | M | El «Permiso inicial» ofrece **Editor de cronogramas y contenidos** y **Planificador**, y el texto dice «El Editor gestiona cronogramas y contenidos, sin contactos, cuentas ni permisos». `DECISIONS.md` («Perfil Editor retirado del alta») lo da por retirado. Los selects «Equipo» (aprobación) y «Ámbito» (permisos) listan equipos **archivados** (los 3 que archivé en la base local) | **media** | opciones de rol y consulta de equipos sin filtrar `active` en el formulario de aprobación | Quitar Editor/Planificador del alta si la decisión sigue vigente; filtrar equipos activos |
| H5 | `/inicio` | Admin (también Producción) | M y D | «Falta resolver: 3 asignaciones por responder – Ver» **y** debajo «Tus asignaciones · 3» con los mismos 3 ítems; con reunión **en curso**, el botón principal de la tarjeta es «Completar áreas pendientes» (no «Abrir en vivo»); arriba, «Tu cuenta está lista» con **«Listo» primario relleno** compite con otro relleno | **media** | `inicio/page.tsx`: #144 deduplicó solo la vista del integrante | Aplicar la misma regla a roles con permisos; CTA primario = en vivo cuando la reunión está en curso; «Listo» como contorno/ocultable |
| H6 | `/administracion` | Admin | M | Dos niveles de píldoras con **el mismo estilo** (Accesos/Personas/Reportes/Diagnóstico y Solicitudes·1/Cuentas·7/Invitar): 7 píldoras en 3 filas, no se distingue navegación de sección de subvista. «Solicitudes para sumarse a equipos: No hay solicitudes pendientes» (vacío) aparece **por encima** de las solicitudes reales | **media** | `admin-tabs` y sub-vistas con la clase `page-links` compartida | Diferenciar visualmente nivel 2 (subrayado o segmentado); ocultar o bajar bloques vacíos |
| H7 | rutas sin permiso | todos ≠ Admin | M y D | Páginas que muestran «No encontramos esta página» responden **HTTP 200** (p. ej. `/administracion` con Colabora). `/no-existe` sí responde 404. `DECISIONS.md` pide «el mismo 404» y `DESIGN.md` advierte no introducir un loading boundary que cambie 404 a 200; existen `(interno)/loading.tsx` y otros | **media** (baja si no hay indexación; son rutas privadas) | streaming con `loading.tsx` envía 200 antes de `notFound()` | Comprobar permiso antes del streaming o aceptar y documentar el límite |
| H8 | `/cronograma/[id]/ver` | todos | M y D | **Dos `h1`**: «Culto de domingo · 22 de noviembre» y «Culto de domingo · 22 de noviembre · 22 de noviembre de 2026» (título repetido con fecha repetida) | baja | `ver/page.tsx:46` y cabecera del shell | Un solo `h1`; el segundo como subtítulo |
| H9 | `/cobertura/personas` | Programa (Colabora) | M y D | Sin `h1` (0) | baja | rama de estado degradado del componente | Agregar `h1` |
| H10 | `/cronograma` (listado) | todos | M | Enlaces de título de reunión de **22 px** de alto (7 en la lista) | baja | enlaces en línea sin padding/min-height | `min-height:44px` en el enlace de fila |
| H11 | `/completar-perfil` | todos | M | `input#profile-photo` visualmente oculto (1×1) marcado como control sin contraste/zona; probablemente falso positivo (hay una etiqueta-botón) | baja | patrón de archivo oculto | Confirmar con teclado que la etiqueta es operable |
| H12 | `/calendario` | Admin | M | Al tocar el 13, el scroll baja 133 px y el encabezado «viernes, 13 de noviembre» queda en y=638 de 844: la primera tarjeta queda cortada contra la barra inferior. En ese día el desplegable «2 reuniones» llega cerrado | baja | desplazamiento a la grilla, no al detalle | Alinear el encabezado del detalle bajo la grilla fija o abrir el desplegable |
| H13 | Tipos y plantillas | Admin | M | En la fila «Alabanza y Adoración», «0 campos» pasa a una segunda línea; las otras filas caben en una → alturas desiguales; flecha y ⋯ separadas por un hueco | baja | fila con wrap por ancho del nombre | Fijar `flex-wrap`/alineación |
| H14 | Reportes → Puntualidad | Admin | M | «Empezó +7778 min / Duró −2880 de 100 min» (dato inflado por mi siembra con cierre retrocedido; el **formato** en minutos crudos para diferencias de días no es legible) | baja | formateo de duración | Mostrar días/horas sobre un umbral |
| H15 | En vivo (consola) | Admin | M | Dos barras fijas apiladas: acción «Finalizar y avanzar» sobre la navegación inferior (ya conocido como M7) | baja | decisión pendiente | Ocultar la navegación inferior en la consola |

**Console/errores:** los 404 de rutas sin permiso/no existentes registran un error de recurso en consola (esperable). No hubo `pageerror` ni peticiones fallidas en rutas 200.

## 4. Consistencia

Verificado ahora: `.button` sin variante: **solo** la pestaña actual de Cobertura (`span.button[aria-current]`, excepción documentada en `DECISIONS.md`); el resto de la app usa `button-primary/outline/danger` explícitos. `transition: all`: **0** en `globals.css` (el barrido tampoco halló ninguno computado). Hay 8 bloques `prefers-reduced-motion` (supuesto: cubren las animaciones; no probado en ejecución).
Patrones que se ven distintos para lo mismo (de las capturas):
- **Campos:** borde fuerte (`--control`) en `.field` vs borde casi invisible en `.field-group` y selects sin estilo en la ficha (H1, H3).
- **Navegación por pestañas:** el mismo `page-links` para nivel 1 y 2 en Administración (H6); pestañas de editor tipo píldora y pestañas de Cobertura como botones.
- **Estados vacíos:** a veces tarjeta con texto plano («No hay solicitudes pendientes») por encima de contenido real (H6) y a veces aviso; no se comparó sistemáticamente `EmptyState` en todas las pantallas (sin verificar).
- **Botón primario:** «Listo» (bienvenida) y «Responder» en la misma pantalla con igual peso (H5).
- **Textos:** voseo consistente en lo leído («Aprobá», «Creá», «Tus datos»); no se hizo un barrido de mayúsculas/puntuación. «Hola, Rol» es del dato sembrado.

## 5. Contraste (medido)

Método: color de texto y fondo efectivo calculados con `getComputedStyle` y mezcla alfa; umbrales 4,5:1 (3:1 texto grande) y 3:1 para borde/relleno de controles.
- **Texto:** **0 fallas** en las 64 rutas × combinaciones medidas: Admin en móvil/escritorio claro y oscuro y tablet claro; demás roles en móvil/escritorio claro; anónimo en las 12 rutas públicas. Incluye píldoras de confirmación, insignias de cobertura y los fondos de estado leídos como texto. Esto es consistente con `tests/contrast-tokens.test.ts`.
- **Controles:** falla H1 (borde 1,34:1) en claro y también en oscuro para los campos `.field-group`; H3 (selects sin borde ni relleno).
- **No medido:** foco visible (anillo y su contraste), estados deshabilitados (se excluyen del cálculo), bordes de las tarjetas/píldoras (decorativos), pares de cobertura roja/amarilla/verde/gris en el modo oscuro **como componentes aislados** (solo entran vía texto), «tema Sistema» con cambio de preferencia en vivo, y que ningún estado dependa solo del color: en las capturas vistas, cobertura y confirmación llevan texto («Pendiente», «Confirmado», «Crítico»), pero no se verificó cada pantalla.

## 6. Regresiones de #143 y #144

| Cambio | Estado | Evidencia |
|---|---|---|
| #143 Calendario con agenda a la vista (móvil) | **Funciona, a medias** | Tocar un día desplaza y quita el `<select>` duplicado (0 selects); el detalle queda en el borde inferior (H12) |
| #143 Reportes/Puntualidad apilada | **OK** | Captura 390 px: título, fecha y tres cifras apiladas; sin desborde |
| #143 Administración por tareas (pestañas) | **Funciona, confuso** | Pestañas con contadores `?vista=`; ver H6 |
| #143 Zonas táctiles | **Mayormente OK** | Inicio, Calendario, Avisos sin objetivos <44 px; restan H3, H10 y H11 |
| #143 Repertorio de reunión plegado | **No verificado visualmente** | Carga sin desborde/errores; no se miró la captura ni se abrieron los pliegues |
| #143 Participantes con `ParticipantTarget` | **No verificado** | Carga sin desborde; no se probó el selector Persona/Grupo ni el envío |
| #144 `.button` con variante explícita | **OK (medido)** | 0 `.button` sueltos salvo la pestaña actual de Cobertura |
| #144 Admin: «Equipo» solo con Responsable | **OK (verificado)** | Sin Responsable no hay campo; al elegir «Responsable de equipo» aparece «Equipo» obligatorio. Pero ver H4 (equipos archivados, Editor/Planificador) |
| #144 Inicio del integrante, asignación una sola vez | **OK (Colabora, móvil)** | «Tu próximo paso» (una) + «Otras asignaciones · 2» + «Siguientes · 2». En Admin no se aplica (H5) |
| #144 Tipos y plantillas, filas plegables | **Parcial** | Se ven filas compactas con menú ⋯ (8 menús); no se probó «uno abierto a la vez», ni «Eliminar» en el menú, ni el desborde de la lista de reuniones (H13) |
| #144 Leyenda del calendario plegable en móvil | **OK en móvil** | `<details>` «¿Qué significan los colores?» cerrado; en escritorio no se verificó que quede abierta |

## 7. Flujos por rol (lo que se pudo evaluar)

Solo con lectura de capturas/matriz; no se ejecutaron tareas completas.
- **Admin:** el menú llega a todo. Se pierde en Administración (H6, H4) y en Inicio, que mezcla bienvenida, reunión en curso y asignaciones (H5). Acción primaria poco clara cuando hay una reunión en vivo.
- **Producción / Responsable de Programa:** ve editor, puestos, participantes, compartir, catálogos y contenidos; no ve Administración (correcto). Inicio igual que Admin (H5).
- **Colabora de Programa:** edita pero no ve puestos ni participantes (404 al entrar por URL; coherente con permisos). Su Inicio quedó redirigido por perfil incompleto (siembra).
- **Responsable de equipo:** ve cobertura, su área, contenido de su equipo y puestos; no ve catálogos ni editor. Coherente.
- **Colabora / Consulta / Solo ve:** el mismo grupo de pantallas (Inicio, Calendario, Confirmaciones, Disponibilidad, Mi área, Repertorio, Pedidos, Avisos, Feedback); Consulta y Solo ve sin «Personas». El menú móvil de Colabora tiene «Mi área» en lugar de «Cronograma». Se entiende, pero «En vivo» y «Repertorio» abren para todos (la lectura de contenido por rol no se contrastó con RLS en esta pasada).
- **Pendiente:** cualquier ruta interna redirige a `/pendiente`; `/configuracion`, `/cambiar-clave`, `/completar-perfil` y `/reuniones/[id]` quedan accesibles (esperado).
- **Anónimo:** las rutas internas redirigen al ingreso; `/reuniones/[id]` abre la agenda mínima. **No se verificó** que la agenda pública de una reunión en **borrador** no filtre contenido (se abrió; no se leyó el resultado) ni que no se filtren notas privadas a roles menores.
- **Selector Desktop/Mobile:** visible en `/configuracion` con navegador de escritorio («Vista Desktop» en el texto) y ausente en la emulación táctil de 390 px. **Manifest:** `display: standalone`, `lang es-AR`, `theme_color #f2eee0`, iconos 192/512 (verificado por HTTP; instalación no probada).

## 8. Sin verificar

`impeccable` (critique/audit/detect), `accessibility-scan`, `make-interfaces-feel-better`; teclado y foco; lector de pantalla; animaciones y `prefers-reduced-motion` en ejecución; skeletons y `loading.tsx` frente al layout final (saltos); estados de error, carga y offline; validación de formularios; modal de solicitudes y selector de día; operar en vivo (iniciar/avanzar/cerrar) por UI; editor con drag táctil; confirmaciones y «No puedo»; Participantes (Persona/Grupo); repertorio plegado; Tipos y plantillas (interacciones); feedback con y sin respuesta (contenido); reportes con datos reales; tablet y oscuro para roles ≠ Admin; «tema Sistema»; privacidad de datos entre roles y para anon; PWA instalada/teléfono físico; invitación/recuperación por correo.

## 9. Resumen: 10 hallazgos principales

1. **H1 (media)** Campos `.field-group` con borde 1,34:1 (Disponibilidad, Feedback, motivos de Puestos).
2. **H2 (media)** `/cobertura` desborda el documento 200 px en tablet/escritorio.
3. **H3 (media)** Selects sin estilo de 25 px en la ficha de persona.
4. **H4 (media)** Aprobación aún ofrece Editor/Planificador y equipos archivados.
5. **H5 (media)** Inicio de Admin/Producción duplica asignaciones y su CTA no es «en vivo».
6. **H6 (media)** Administración: dos niveles de píldoras iguales y vacío sobre contenido real.
7. **H7 (media)** Rutas sin permiso devuelven 200 con contenido 404.
8. **H8 (baja)** `/ver` con dos `h1`; **H10** enlaces del listado de 22 px.
9. **H12/H13 (baja)** Detalle del calendario cortado; filas de Tipos desiguales.
10. **H9/H14/H15 (baja)** `/cobertura/personas` sin `h1`, minutos crudos en Puntualidad, doble barra fija en vivo.

**Qué necesito del usuario:** (a) decidir si Editor/Planificador siguen en el alta (H4); (b) aceptar o no que `/administracion` devuelva 200 al denegar (H7); (c) autorizar una segunda pasada con `impeccable`, accesslint y teclado/foco, que son lo que más falta.

## 10. Estado del entorno al cerrar

Quedan corriendo Colima, el stack local `cronounidos-ux-audit`, el servidor `ux-recorrido` (puerto 3130) y un puente de login local (puerto 3199, solo `127.0.0.1`). Se agregó la entrada `ux-recorrido` a `.claude/launch.json` (carpeta sin seguimiento de git; copia previa en el scratchpad). No se borraron volúmenes ni datos. Las reuniones y cuentas sembradas permanecen en la base local.

## 11. Segunda pasada (06/11/2026, misma sesión)

Verificado ahora, sobre la misma app local:
- **`impeccable detect`** (solo patrones por regex) sobre `src/app` y `src/components`: 4 avisos `side-tab` en `globals.css` (líneas 1321, 2964, 3580, 3528: bordes laterales de 3–6 px en gris de cobertura, acento y verde). Son marcas de estado/cobertura; falta decidir si son deliberadas (ya figuraba pendiente en `STATUS.md`).
- **Motor de accesibilidad `@accesslint/core` 0.21.0** (WCAG 2.2 A/AA, inyectado en Chrome headless; no se usó el CLI del skill `accessibility-scan`): 27 rutas × Admin/Colabora/Solo ve × móvil/escritorio (162 páginas). **Una sola regla falló: `heading-order` en `/reuniones/[id]`** (agenda pública: un `h3` sigue a un `h1` sin `h2`; 6 de 6 páginas de esa ruta). No detecta el borde de campos de H1 (no evalúa 1.4.11), así que H1–H3 siguen vigentes.
- **Teclado/foco** (Tab ×40, Admin, escritorio, claro y oscuro, en `/disponibilidad`, Puestos y Calendario): todos los elementos enfocables muestran contorno visible con contraste ≥3:1 frente al fondo, **excepto 2 `input` de `/disponibilidad`** sin contorno ni sombra (probablemente los campos de fecha; no se confirmó si el foco se marca solo con el borde). Es una muestra, no un recorrido completo, y no se verificó orden de tabulación, trampas de foco ni lector de pantalla.
- **Movimiento reducido:** con `no-preference` hay animaciones `skeleton-shimmer` de 1800 ms; con `reduce` no queda ninguna animación activa en `/inicio`. Las transiciones de llegada y de menús no se probaron.

Sigue sin verificar: modal de solicitudes y selector de día, operar en vivo por UI, drag del editor, Participantes (Persona/Grupo), repertorio plegado, interacciones de Tipos y plantillas, saltos de skeleton frente al layout final, offline, teléfono físico.
