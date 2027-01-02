---
name: Crono US
description: Reglas de diseño vigentes de Crono US: identidad Tinta, tokens por función, escalas y una sola forma para cada componente. Los valores servidos viven en src/app/tokens.css.
---

# Sistema de diseño: Crono US

Este documento tiene las reglas que valen para **toda** la app. Es corto a propósito: una regla por cosa, sin historia.

- **El detalle de cada pantalla** (qué muestra, en qué orden, qué se decidió y cuándo) está en [docs/DESIGN-PANTALLAS.md](docs/DESIGN-PANTALLAS.md). Ese archivo es el documento anterior completo.
- **Si chocan, manda este documento.** Una especificación de pantalla que contradice una regla de acá está desactualizada: se corrige al tocar esa pantalla.
- **Cómo se cita:** «DESIGN.md › Estándar de pantalla», con el nombre de la sección. Una cita a una sección que no está acá («DESIGN.md › Correos», «› Publicar», «› Animaciones», «› Vivo», «› Setlist») se busca con el mismo nombre en [docs/DESIGN-PANTALLAS.md](docs/DESIGN-PANTALLAS.md).
- **Cómo se agrega un cambio:** una regla que vale para toda la app va acá. Una decisión sobre una pantalla va en su Parte de [docs/DESIGN-PANTALLAS.md](docs/DESIGN-PANTALLAS.md), con fecha y origen. Las dos se registran en el mismo cambio que las construye, y solo si el propietario las aprobó.

## Fuentes de verdad

| Qué | Dónde |
|---|---|
| Valores: colores, sombras, escalas, movimiento; claro (`:root`) y oscuro (`.dark`) | `src/app/tokens.css` |
| Valores que necesita JavaScript (barra del navegador, manifiesto PWA, exportar imagen) | `src/lib/design-tokens.ts`, generado por `npm run design:sync` |
| Catálogo vivo de tokens y componentes base | `/demo/sistema` |
| Guardia automática: color literal fuera de los tokens, token inexistente o espejo desalineado | `tests/design-tokens.test.ts` |
| Pantallas que siguen el Estándar | `src/lib/pantalla-estandar.ts` |

- Componentes y pantallas usan los tokens de color, espacio y tipografía. Un color nuevo se agrega primero como token, con nombre por función y no por apariencia.
- Para cambiar el diseño (por ejemplo, la paleta) se editan los valores en `tokens.css`; el resto se actualiza solo. Después se corre `npm run design:sync`.
- Se conservan los temas claro, oscuro y sistema, el foco visible y el movimiento reducido.
- No se suman otras fuentes. Las acciones frecuentes no llevan animación ni demora artificial.

## Vocabulario

Decidido por el propietario el 16/11/2026; aplicado a los textos visibles el 18/11/2026 (paso 13). Solo cambia lo que ve la persona: rutas, columnas e identificadores (`mi-area`, `area-prep`) no se renombran.

- **«Equipo», nunca «área»:** «Mi equipo», «Equipos listos 1 de 2», «Quitar del equipo», «Responsable del equipo». Lo vigila `tests/vocabulario.test.ts`.
- **«Admin» es el rol** («Hablá con Admin», «Admin revisa tu cuenta»); «Administración» queda solo como título de la sección. No se escribe «administrador».
- **«Planificación» no es un rol ni una sección; «Producción» no es un rol.**
- **«Reunión» para el evento; «Reuniones» es la pantalla y su entrada en el menú** (10/12/2026). «Cronograma» queda solo en la ruta `/cronograma`. «Encuentro» no se usa.
- **«Setlist», no «Repertorio» (decidido 09/12/2026):** la pantalla de canciones de una reunión se llama «Setlist»; la ruta `/repertorio/…` y los identificadores no se renombran.
- **Errores:** en impersonal y con una sola fórmula, «No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.» Sin «Supabase», «Auth», «membresía», «migraciones», «instancias» ni nombres de variables; si algo es del servicio, «Avisá a Admin».

- **Un estado, un nombre** (02/12/2026). Estado de una asignación, en tercera persona: **Confirmado · Pendiente · No puede · Aún no sabe**. En primera persona, en la tarjeta de quien responde: «No puedo» (y «Aún no lo sé», de vuelta desde el 13/12/2026). No se usan «Confirmó», «Confirmada», «Por confirmar», «Pendiente de confirmar», «Asignado sin responder» ni «No disponible» para una asignación. Lo vigila `tests/vocabulario-estados.test.ts`. «No disponible» y «Sin responder» quedan para la disponibilidad por fecha, que es otro concepto.

**Nombres vigentes desde la etapa 2.2** ([decisión del 25/11/2026](docs/DECISIONS.md#nombres-campana-y-rol-25112026)), sin cambios de permisos:

| Qué se nombra | Texto visible |
| --- | --- |
| El equipo que arma la reunión | Coordinación («queda registrado para Coordinación») |
| Responsable de ese equipo | Coordinador de reunión |
| Integrante de ese equipo | Integrante de Coordinación |
| Pestaña de la reunión con los bloques en orden | Programa (no cambia) |
| Donde se responde y se leen los avisos (`/bandeja`) | Bandeja (pestañas Responder · Leer · Enviado) |
| Rol especial de quien pastorea | Pastor (nunca «Consulta») |
| Pestaña de `/personas` con las invitaciones | Invitaciones (nunca «Accesos») |
| Barra de abajo (21/12/2026) | Inicio · Bandeja · Reuniones · Más. El tercer lugar es «Equipo» para el Responsable de un equipo, y «En vivo» desde una hora antes de una reunión publicada hasta que se cierra o, si nadie la inició, hasta su final previsto (30/12/2026). Siempre queda marcada una: la sección abierta o, si no está en la barra, «Más» (26/12/2026). La marcada va con fondo de tinta, como toda pestaña elegida, y su número invierte los colores; «En vivo», con el fondo violeta de lo que está en vivo (31/12/2026) |
| Biblioteca musical y de material | Recursos (pestañas Canciones · Materiales · Contenidos reutilizables) |
| Equipos de formación y estado de preparación | Formaciones · Equipo listo |

**«Bandeja» (21/12/2026):** un solo lugar para responder, leer avisos y ver lo enviado; no hay campana. Reemplaza las pantallas «Responder», «Avisos» y «Pedidos»: sus direcciones viejas llevan a la pestaña que corresponde. El botón para contestar dice «Responder» y el de una respuesta ya dada, «Cambiar respuesta». El bloque «Notificaciones» de Mi cuenta no cambia.

**Un solo nombre para cada cosa (22/12/2026, aprobado por el propietario):**

- **«Actividad»**, nunca «bloque», para cada renglón del programa: también en plantillas, material, indicaciones, permisos y avisos. Donde este documento dice «bloque» en un texto de pantalla, vale «actividad». Lo vigila `tests/vocabulario.test.ts`.
- **«Rol», «función» y «puesto»** (29/12/2026): **rol** es Responsable, Integrante, Admin o Pastor; **función**, lo que alguien sabe hacer (Guitarra); **puesto**, el lugar a cubrir en una reunión. Una actividad dentro de otra va «en simultáneo», nunca «paralela»; «Programa paralelo» es otra cosa, una reunión con su propio vivo. Lo vigila `tests/vocabulario.test.ts`.
- **«Publicada»** para la reunión. «Publicado» queda para el programa y el ensayo.
- **Revisión de todos los textos (30/12/2026, aprobada por el propietario sobre el antes y después).** Lo vigila `tests/vocabulario.test.ts`:
  - **«Programa»** es lo que se arma y se publica; no se dice «cronograma» ni «agenda publicada».
  - **«Reunión»** también en En vivo, nunca «jornada»: «Interrumpir reunión», «Reanudar la reunión», «Cerrar reunión».
  - **«Contraseña»** para entrar a la app; «clave» es solo la de ProDeck.
  - **«Pedido»**, no «solicitud», para lo que alguien espera que le respondan.
  - **«Choque de horario»**, no «solapamiento».
- **Última revisión de textos (30/12/2026, aprobada por el propietario sobre el antes y después).** Lo vigila `tests/vocabulario.test.ts`:
  - **«Tu sesión venció. Ingresá de nuevo.»** es la única frase cuando la sesión se cortó, también en el editor y En vivo.
  - **Los enlaces y las invitaciones «vencen»**, no «expiran», y se «pide» uno nuevo.
  - **«Enlace que empiece con https://»**, nunca «URL», «HTTPS» sueltos ni «credenciales».
  - **Nunca se muestra un código interno** en lugar de un nombre, ni se promete un correo que no sale.
- **Una falla no se cuenta como falta de permiso (30/12/2026):** «No tenés acceso…» va solo cuando la base lo niega. Si algo no cargó, se dice qué y va el botón «Reintentar» al lado (`RetryNotice`).
- **«Diciembre de 2026»**: el mes con su año lleva «de» y mayúscula. Sale de `monthTitle` (`src/lib/availability/calendar.ts`).
- **«2 h 17 min»**, nunca «137 min»: desde una hora se dice en horas. Excepciones: el número grande del cierre («1 h 15», boceto aprobado) y las comparaciones cortas («28 de 30 min»).

## Fundamentos visuales

Identidad vigente: **Tinta** (propietario, 28/12/2026; reemplaza «Grafito y Ciruela, ajustada»). Botones, selección y tarjetas destacadas en tinta; el color queda para los equipos y los estados. La franja del ingreso es una tarjeta de tinta más y sus caras llevan el color de su equipo. Los correos y el ícono de la app también van en tinta (30/12/2026). El logo suma una sola barra violeta: ver «Logo».

Fuente de la app: Nunito Sans (`--font-ui`), con números tabulares para horas, duraciones, porcentajes y cronómetros. El reloj y los títulos de En vivo y Escenario van en Nunito redondeada, peso 700 (`--font-live`).

### Tokens por función

Los nombres de los tokens se conservan para que sigan resolviendo los consumidores existentes.

| Función | Token | Claro | Oscuro |
|---|---|---|---|
| Fondo | `--bg` | `#e7e7ea` | `#121215` |
| Superficie | `--panel` | `#f6f6f7` | `#2e2e35` |
| Texto principal | `--text` | `#1b1b1f` | `#f2f2f4` |
| Texto secundario | `--muted` | `#4c4c54` | `#c6c6cf` |
| Borde decorativo | `--line` | `#d0d0d5` | `#4e4e58` |
| Borde de control | `--control` | `#6c6c75` | `#9a9aa5` |
| Acento (tinta) | `--accent` | `#1b1b1f` | `#f2f2f4` |
| Botón primario (texto/fondo) | `--primary-text` / `--primary-bg` | `#ffffff` / `#1b1b1f` | `#1b1b1f` / `#f2f2f4` |
| Selección de pestañas (texto/fondo) | `--selection-fg` / `--selection-bg` | `#ffffff` / `#1b1b1f` | `#1b1b1f` / `#f2f2f4` |
| Selección suave | `--wash` | `#dadade` | `#44444e` |
| Lateral | `--sidebar` | Alias de `--bg` | Alias de `--bg` |
| Confirmado (texto/fondo del chip) | `--status-green` / `--coverage-green-bg` | `#1b6932` / `#e9eeeb` | `#7ddc9a` / `#2a3a34` |
| Advertencia (texto/fondo del chip) | `--status-yellow` / `--coverage-yellow-bg` | `#7a4a00` / `#fdebc9` | `#f6c665` / `#4e3e19` |
| Error (texto/fondo del chip) | `--status-red` / `--coverage-red-bg` | `#a3262a` / `#efe5e7` | `#ff9d94` / `#473238` |
| Sin datos | `--status-gray` | `#4c4c54` | `#c6c6cf` |
| Entrada «En vivo» (fondo/texto/secundario) | `--live-now-bg` / `--live-now-fg` / `--live-now-muted` | `#6d28d9` / `#ffffff` / `#ede5fa` | `#c4a5ff` / `#1b1b1f` / `#2f2c3a` |
| Tinte de En vivo fuera del vivo | `--live-next-bg` / `--live-next-line` / `--live-next-tag` | `#e6ddf3` / `#6d28d9` / `#6d28d9` | `#494359` / `#c4a5ff` / `#c4a5ff` |
| Texto sobre ese tinte | `--text` / `--live-tag-text` | `#1b1b1f` / `#ffffff` | `#f2f2f4` / `#1b1b1f` |
| Tarjeta de énfasis (fondo/texto/secundario) | `--emphasis-bg` / `--emphasis-fg` / `--emphasis-muted` | `#1b1b1f` / `#ffffff` / `#d4d4da` | `#4a4a56` / `#ffffff` / `#d4d4da` |
| Dato bueno sobre la tarjeta de énfasis | `--emphasis-good` | `#a9ecbd` | igual |
| Tono de persona N (0–5, fondo/texto) | `--avatar-N-bg` / `--avatar-N-fg` | tintes suaves con texto del mismo tono | tintes oscuros con texto claro del mismo tono |
| Tono de equipo N (0–7, texto/tinte/relleno) | `--team-N` / `--team-N-bg` / `--team-N-solid` | ciruela, petróleo, fucsia, azul, verde azulado, violeta, índigo, malva | los mismos, aclarados; el relleno no cambia |
| Sin equipo | `--team-none` | igual a `--muted` | igual a `--muted` |
| Aviso corto (fondo/texto) | `--toast-bg` / `--toast-fg` | `#0c0c0f` / `#ffffff` | `#4d4d58` / `#ffffff` |
| Borde de lo que se abre encima (gris/bien/no se pudo/borrar/En vivo) | `--overlay-edge` / `--overlay-ok` / `--overlay-warn` / `--overlay-bad` / `--overlay-live` | `#9a9aa5` / `#7ddc9a` / `#f6c665` / `#ff9d94` / `#c4a5ff` | igual |

- **Equipos:** el tono sale del nombre del equipo, por orden alfabético entre los equipos de la iglesia, y es el mismo en toda la app (`src/lib/activity-tone.ts`, `TeamTonesProvider`). Una actividad lleva el tono de su equipo; una sin equipo o un descanso va en gris. El color siempre va junto al nombre y nunca es rojo, amarillo ni verde de estado.
- **Estados y lateral:** `--danger` y `--sync-offline` son alias de `--status-red`; `--sync-online`, de `--status-green`. Las rayas `--coverage-stripe-*` y los primeros planos de los chips reutilizan los `--status-*` correspondientes. El lateral no tiene una barra de otro color y conserva la separación con `--line`.
- **Contraste:** `tests/design-tokens.test.ts` verifica los pares claros y oscuros (texto ≥ 4,5:1, bordes de control e indicadores ≥ 3:1). Las pruebas calculan contraste de tokens; no reemplazan el recorrido con foco y contenido real en ambos temas.

**Regla de estado:** el acento de marca no sustituye verde, amarillo, rojo ni gris semánticos. Listo/confirmado, pendiente/advertencia, error/crítico y sin datos llevan texto además de color. La cobertura se calcula por puestos requeridos y críticos, no por personas únicas ni por tareas completadas.

### Escalas

| Escala | Pasos | Tokens |
|---|---|---|
| Tipografía | 14, 16, 18, 28 px; 36 px para el título de pantalla desde 768 px | `--text-sm`, `--text-md`, `--text-section`, `--text-xl`, `--text-2xl` |
| Interlínea | 1,15 · 1,3 · 1,4 · 1,55 (títulos · ítems · interfaz · lectura) | `--leading-tight/snug/ui/body` |
| Pesos | 400, 600, 700 y 800 (800 solo en el título de sección) | `--weight-regular/strong/bold/heavy` |
| Espaciado | 4, 8, 12, 16, 20, 24, 32, 48 px | `--space-1…7`, `--space-group` (20) |
| Radios | 8 px (control), 12 px, 20 px (tarjeta) y píldora; modales, hojas y toast comparten 24 px | `--radius-sm`, `--radius`, `--radius-card`, `--radius-pill`, `--radius-dialog` |
| Área táctil | 44 px | `--size-touch` |
| Capas | Solo los escalones definidos | `--z-*` |

No se escriben a mano radios, capas ni `44px`: se usa el token. Quedan fuera de la escala, a propósito, los `clamp()` de pantallas grandes (reloj del vivo, portada) y `share-program.css` (papel e impresión).

**Profundidad.** La tarjeta se separa del fondo por su color, sin línea. En oscuro son tres escalones que se distinguen a simple vista: fondo, tarjeta (1,35:1 o más contra el fondo) y tarjeta de tinta (1,5:1 o más contra las demás); lo vigila `tests/design-tokens.test.ts` (propietario, 31/12/2026). Sin gradientes decorativos ni texturas. Las sombras son los tokens `--shadow-*`; hay un solo velo, `--scrim`, para todo modal, hoja y selector.

**En vivo y Escenario van siempre en oscuro**, aunque la app esté en claro, y solo «Ahora» lleva de fondo el color del equipo (08/12 y 29/12/2026). El detalle está en [DESIGN-PANTALLAS › En vivo en franjas](docs/DESIGN-PANTALLAS.md#en-vivo-en-franjas--28122026).

## Estándar de pantalla

Lo que cumple toda pantalla. Las ocho reglas de componentes que siguen, y cinco puntos sueltos («Ver las N», «Publicada», título del estado vacío, botones de respuesta y excepciones a los 44 px), las aprobó el propietario el 22/12/2026 con maqueta, después de medir 43 pantallas a 360 px. **Valen para todo lo nuevo y para lo que se toque.** La app todavía no las cumple en todas las pantallas: se aplican por tandas, anotadas en [docs/PENDIENTES.md](docs/PENDIENTES.md). Los chequeos automáticos se actualizan junto con la tanda que aplica cada regla.

### Texto

| Rol | Tamaño / peso | Uso |
|---|---|---|
| Título de pantalla | 28/700 (36 desde 768 px) | Uno por pantalla |
| Nombre de la reunión | 28/700 | En su página, a todo ancho, y en el panel de Reuniones en computadora |
| Título de sección | 18/800 | Sobre el fondo, con el total o la acción a la derecha |
| Título de tarjeta | 16/700 | El primer título dentro de una tarjeta |
| Título de estado vacío | 18/800 | Igual que el de sección |
| Título de hoja | 18/800 | El nombre de la hoja que sube desde abajo. El diálogo corto de confirmación queda en 16/700 |
| Título de ítem | 16/600 | Fila, actividad, ítem dentro de una tarjeta |
| Cuerpo | 16/400 | Texto que se lee |
| Detalle | 14, siempre atenuado | Bajada, fecha, autor, ayuda |

- No hay otros tamaños de título. Nada baja de 14 px.
- **La letra sigue la del celular (26/12/2026).** Los números de la tabla valen con la letra normal. Si la persona la agranda en Android, todo el texto crece con ella (medido en el Samsung S23 hasta el doble); si la achica, se queda en estos números. Por eso ningún tamaño ni interlínea de texto se escribe en px: van en `rem`, y una caja que contiene texto no lleva alto fijo en px.
- **Lo que tiene tope al crecer:** título de pantalla (36 px a 360 de ancho), días de la semana del calendario, barra de abajo con su número e iniciales de la foto. Comparten un ancho fijo y a más tamaño se pisan. Los nombres de la barra se ven siempre.
- **Con letra grande nada se sale del ancho:** un botón o un estado largo pasa a dos líneas y, desde una vez y media, las dos respuestas van una debajo de la otra y «‹ destino» ocupa su propia fila.
- El rótulo chico en mayúsculas (día de la semana, tarjeta de énfasis, vivo) es una etiqueta de 14 px, no un título.
- Formularios: la pregunta de una tarjeta (`legend`) va en 16/600; la etiqueta de cada campo en 14/600; la pista debajo, en 14/400 atenuado.

### Espacio

- 12 entre la cabecera y lo primero que sigue; 16 si lo que sigue son pestañas.
- 8 entre tarjetas de un mismo grupo.
- 20 arriba de un título de sección y 8 debajo.
- 16 arriba y abajo de una tira de pestañas o filtros.
- Dentro de una tarjeta: 12 de relleno y 8 entre sus elementos.
- Una fila de lista mide 44 px o más y no lleva relleno sobrante en la última.

### 1. Cabecera de página

- **Una fila.** A la izquierda, el título (pantalla de lista) o «‹ destino» (pantalla de detalle, con el título en la fila de abajo). A la derecha, las acciones.
- Hasta tres acciones. Todas miden 44 px de alto y tienen el mismo radio. El menú «···» va siempre último.
- Si la palabra de un botón no entra, el botón queda solo con su ícono y conserva su nombre para el lector de pantalla. **La letra nunca se achica.**
- Buscar no va en la cabecera: va en la fila de filtros.
- **Bajada:** como máximo una línea de detalle bajo el título. Si hay pestañas, van enseguida después; la ayuda («Cómo funciona») y los avisos van debajo de las pestañas, dentro de la sección a la que pertenecen. Así las pestañas quedan a la misma altura en todas las pantallas de un grupo.
- **Volver:** texto en el acento con «‹» y el nombre del destino, 16/600, 44 px de alto, sin caja, arriba a la izquierda (`.back-link`).

#### Cabecera de la reunión («Ficha», propietario, 25/12/2026)

En el celular, el título de una reunión es una tarjeta, la misma en todas sus pestañas (`MeetingHeading` y el editor, sobre `MeetingTitle`):

- A la izquierda, el recuadro de la fecha con el día, el número y el mes (`DateTile`, `month`). A la derecha, el nombre de la reunión, «10:00–12:17 · Raíces N.º 1» y el estado. La fecha no se repite en la línea; el lector de pantalla la sigue diciendo.
- «‹ Volver», las acciones y «···» van sobre la tarjeta.
- **Las pestañas son la base de la tarjeta**, sin aire en el medio: es la única excepción a los 16 px alrededor de una tira y a la pista rellena. La elegida lleva la letra en tinta y una raya de 3 px.
- Los avisos y «Te toca» van debajo de las pestañas.
- Un dato que falta o que no se pudo leer (hora de fin, serie) no se muestra.
- Desde 701 px sigue como antes: título y una línea con la fecha, la hora y el estado.

### 2. Menú «···»

- Un solo componente: 44 × 44 px, radio 8, con borde, igual que cualquier otro botón.
- Dentro de una fila de lista puede ir sin borde, pero mide lo mismo.
- Se llama «Más acciones» para el lector de pantalla. No lleva flecha.

### 3. Pestañas y filtros

El aspecto lo decide **qué hace el control**, no la pantalla. Hay tres:

| Qué hace | Aspecto | Ejemplo |
|---|---|---|
| Cambia de sección: se reemplaza todo lo que se ve | Pista suave (`--wash`) con la elegida rellena en tinta; en la reunión, en el celular, la base de su tarjeta | Programa · Personas · Material |
| Cambia la vista de una misma lista | Rellena en tinta, sin pista | Responder · Leer · Enviado |
| Filtra: achica la lista sin cambiar de lugar | Píldoras; la elegida, rellena | Próximas · Mías · Historial |

- Un enlace a otra página no se dibuja como pestaña: va como fila con flecha.
- La letra de una pestaña mide 16 px siempre. Si no entran todas, la tira se desliza y la última asoma cortada; no se achica la letra para que entren.
- Una pestaña con algo pendiente adentro lleva un punto de aviso junto al nombre.
- Todos miden 44 px de alto al tocar. La elegida se comunica con `aria-current` o `aria-selected`, no solo con color.
- **Responde al toque (02/01/2027):** la pestaña, el filtro o el mes que se toca queda marcado enseguida. Si la respuesta tarda más de 150 ms, debajo aparece la carga en lugar de lo anterior. Lo hace `NavPending` (`src/components/ui/nav-pending.tsx`) dentro del enlace; `LinkTabs` ya lo trae.

### 4. Botones

- 44 px de alto, radio 8, letra 16/600. Siempre el componente `Button`; no se arma un botón con clases sueltas.
- Tres pesos: **relleno** para la acción principal, **con borde** para las demás, **texto** para la de menor peso.
- Un solo botón relleno por pantalla. En una lista, solo el primer ítem pendiente lo lleva.
- El radio de píldora queda para filtros y pastillas, no para botones.
- **Responder una invitación:** «Confirmar», «No puedo» con borde y «Aún no lo sé» como texto. «Confirmar» va relleno solo en la primera invitación pendiente de la pantalla; en las demás, con borde.
- **Un botón que espera lo dice (02/01/2027):** se apaga, muestra el giro y cambia el texto («Enviando…», «Tomando el control…»). Si salió de una pregunta, la pregunta queda abierta hasta que llega la respuesta. Si la conexión se corta, el aviso queda a la vista; nunca vuelve al principio en silencio.
- **El botón dice lo que hace:** si copia un enlace se llama «Copiar enlace», no «Añadir a…».
- **Excepciones a los 44 px**, las únicas dos: la franja «+» entre actividades del editor (32 px de alto, todo el ancho de la fila) y la franja «+» de la celda del calendario en escritorio (34 px, todo el ancho de la celda). No se agrega otra sin aprobación del propietario.

### 5. Títulos de sección

Ver la tabla de «Texto»: página 28/700, sección 18/800, tarjeta 16/700. Excepción: los títulos de grupo de «Más» van en 14/600 y gris, porque solo ordenan un menú (30/12/2026, propietario).

### 6. Pastilla de estado

- Una familia: redonda, 24 px de alto, letra 14/600 (`.st`).
- Cuatro tonos: bien (verde), aviso (amarillo), problema (rojo) y neutro (gris). El rojo es solo para un problema real, nunca para «falta».
- **Lo normal no se anuncia.** En una lista de reuniones, también en Calendario, «Publicada» no lleva nada; solo las excepciones llevan pastilla («Borrador», «Cancelada», «Con cambios sin publicar»). Dentro de la reunión, «Publicada» va como pastilla verde bajo el título.
- Un estado se dice una vez por pantalla. En filas angostas la pastilla va debajo del texto, no al lado.
- **El número con pastilla propia se invierte sobre la opción activa** (barra de abajo y pestañas de Bandeja): con el mismo fondo, su relleno no se ve y el texto queda descentrado (propietario, 31/12/2026).

### 7. Tarjetas

- Fondo `--panel`, sin línea de borde, radio 20 (`--radius-card`), relleno 12, 8 entre tarjetas (`.panel`).
- **Tarjeta de tinta:** la que dice lo primero de la pantalla (el día en Inicio, los totales de un reporte) va oscura en los dos temas. Una sola por pantalla.
- Una lista de filas es **una sola tarjeta** con filas separadas por línea fina. Nunca una tarjeta dentro de otra.
- El estado vacío es la única tarjeta con más aire: 24 arriba y abajo.

### 8. Lo que se despliega

- La flecha la pone un solo componente, a la derecha, y gira al abrir. Nadie la dibuja a mano.
- Contenido repetido por equipo o por día va plegado: abre solo el primero con algo pendiente.

### 9. Fechas, equipos y capas (28/12/2026)

- **Una fecha es un renglón de itinerario:** el recuadro con el día, el nombre al lado y los días que faltan a la derecha.
- **Un equipo es una cápsula:** en el programa, cada actividad lleva la cápsula del color de su equipo, más alta cuanto más dura (`ActivityCapsule`). Donde la duración no dice nada va el círculo (`TeamDot`), y en una persona, el color de su equipo en la foto (`TeamAvatar`).
- **Lo que se abre encima** (cartel, menú, hoja) es oscuro en los dos temas. El aviso corto es negro en claro y lavado en oscuro. Todos llevan borde: verde si salió bien, amarillo si no se pudo, rojo al borrar, violeta en En vivo, el color del equipo si es de uno y gris si no dice nada.
- **«¿Cerrar sin guardar?»:** el botón relleno es «Seguir editando» (`discards`).

### Estructura

- Un enlace suelto subrayado no es una acción: se convierte en fila de lista, en botón o en filtro, según lo que haga. Subrayado solo dentro de un párrafo.
- **«Ver las N»:** un resumen dentro de otra pantalla muestra 5 filas; un catálogo largo, 10. El resto queda tras «Ver las N», donde N es el total. La pantalla que es la lista muestra todo, sin corte.
- Una fecha completa no se repite si el recuadro de día ya la muestra; queda solo para lectores de pantalla.
- Todo campo tiene caja visible, con contraste 3:1 o más contra su fondo.
- Estado vacío: va en `EmptyState` (título, una línea gris y la acción como botón con borde), nunca suelto.
- Elegir personas o equipos: nunca más de 12 casillas ni un `<select>` de personas.

### Acento

- **Borde de atención:** lo que todavía necesita a la persona (una nota sin leer, un pedido que espera respuesta) lleva la tarjeta con borde de 2 px en `--accent`. Cuando se atiende, vuelve al borde normal. Es la única excepción a «1 px como máximo».
- Relleno de color solo en lo que hay que atender (rojo o amarillo), y uno solo por pantalla. Lo que está bien lleva reborde verde sin relleno; los datos, gris.
- Una sola tarjeta de énfasis para «lo que sigue».

### Íconos

(Propietario, 31/12/2026, sobre el antes y después.)

- **El trazo sigue al texto que acompaña:** junto a negrita, grueso (`--icon-stroke-strong`, 2); junto a texto normal, fino (`--icon-stroke`, 1.5).
- **La flecha «›» al final de una fila va siempre fina:** solo dice que se abre.
- La lista de lugares con trazo grueso está una sola vez, en `01-base.css`. Un componente no pone su propio `strokeWidth`: no tiene efecto (lo vigila `tests/icon-stroke.test.ts`).
- El ícono no baja de brillo respecto de su texto.

### Movimiento

(Propietario, 31/12/2026: eligió cada tiempo probándolo en un muestrario.)

| Qué | Al abrir | Al cerrar |
| --- | --- | --- |
| Hojas (también la de una canción) | suben, 540 ms | bajan, 150 ms |
| Modales y preguntas | aparecen y crecen apenas, 520 ms | 220 ms |
| Menús «···» y filtros | fundido, 310 ms | 150 ms |
| Avisos cortos | 290 ms | 230 ms |
| Recorrido guiado | 250 ms | 100 ms |
| Pliegue | 150 ms; la flecha, 70 | 100 ms |

- Apretar un botón, 80 ms; cambiar de pestaña e interruptor, 100; el gris de una fila, 310; entrar a una pantalla, 220; reordenar, 110.
- **Los tiempos viven solo en `tokens.css`** (`--duration-*`, `--cycle-*`); ninguna hoja de estilos escribe el suyo, salvo el ingreso, que es una escena aparte (`tests/motion.test.ts`). Las reglas de abrir y cerrar están en `34-motion.css`.
- **Cerrar no demora nada:** la ventana real se cierra al instante y lo que sale es una copia muda (`src/lib/motion.ts`). «Atrás», el foco y el guardado no esperan.
- Una hoja que ya estaba abierta y se vuelve a dibujar al guardar no sube otra vez.
- **En vivo no cambia:** sus ventanas y menús abren y cierran de golpe, con sus propios tiempos en `tokens.css`. Tampoco se animan las tablas ni las listas al desplazarse, ni el panel del costado en computadora.
- Con «reducir movimiento» no hay ninguna animación.

### Texto en pantalla

**Texto explicativo**
- Cada pantalla muestra como máximo una frase que dice qué se hace ahí, con el verbo primero y sin explicar el sistema («Proponé a alguien para cubrir el puesto»).
- El cómo funciona, los casos raros y los «qué pasa si» van en un pliegue cerrado (`details.page-help`), y la explicación siempre después del estado vacío o de la acción.
- El título del pliegue es «Cómo funciona», corto y fijo, siempre. «Cuándo pasa» solo aparece si la pantalla tiene una regla de tiempo real (plazos, recordatorios, caducidad); si no la hay, no se agrega. Sin títulos largos tipo «Cómo se actualizan los puestos y su cobertura». Única excepción (30/12/2026): en Personas de la reunión, donde hay varios pliegues juntos, cada uno dice de qué trata («Cómo funcionan los reemplazos», «Cómo se detectan», «Cómo cuentan en la cobertura»).
- No se repite lo que la pantalla ya muestra: si cada fila dice «0 de 2 confirmados», no hace falta una frase que lo cuente.
- Prueba: si quitás el párrafo y se sigue entendiendo qué tocar, se pliega o se borra.

**Cómo compactar un texto largo (aprobado el 03/12/2026 sobre Equipo y la ficha de persona).** **Se usa siempre (propietario, 22/12/2026):** en toda pantalla nueva o que se toque, sin que lo pida, y para todos sus textos: títulos, explicaciones, botones, casillas, confirmaciones, avisos y errores. Cada texto visible pasa estas preguntas en orden:

1. **¿El botón o la etiqueta de al lado ya dice lo que hace?** Entonces el texto se borra. «Quitar del equipo» no lleva abajo un párrafo que explique que quita del equipo.
2. **¿Agrega algo que no se ve en pantalla** (consecuencia, a quién se avisa, caso raro)? Va a «Cómo funciona», una sola vez por pantalla, como término y explicación (`dl.facts`). Si hay confirmación, la consecuencia se dice ahí y no se repite junto al botón.
3. **¿La acción no se puede deshacer o afecta a otra persona?** Queda a la vista una sola línea con lo que no se recupera o no se borra («No se puede deshacer. El directorio y el historial se conservan.»). El detalle, a «Cómo funciona».
4. **¿Se puede decir con la palabra común?** «Permiso», «Dónde», «Quitar», «Por su cargo», «Sin funciones». La casilla de confirmación dice solo lo que se acepta («Entiendo que es definitivo»).
5. **¿El dato cambia alguna vez?** Si siempre dice lo mismo («Hasta cuándo: Sin vencimiento»), no se muestra.
6. **¿El título repite al de arriba?** «1 invitación» y debajo «Invitación a ensayo» dicen lo mismo: queda uno, y el otro solo para lectores de pantalla.
7. **¿La fecha va corta?** En tarjetas, filas y preguntas: «mar 29/12». El año solo en listas de archivo, cuando no es el actual; la fecha larga queda para documentos.
8. **¿Sigue siendo cierto en todos los casos?** Compactar no puede prometer de más: se coteja con el código cada variante (la casilla anterior decía que se borraban datos de perfil también cuando no se borraban).

Lo que quede a la vista entra en una frase de hasta 100 caracteres (el límite del chequeo automático). Antes de cambiar textos de una pantalla se muestra la tabla de antes y después, con boceto si cambia la disposición; después se aplica a **todos** los textos de esa pantalla, para no volver, y se mide en claro y oscuro.

**Confirmación con varias consecuencias (aprobado el 13/12/2026 sobre el diálogo de publicar).** Si una confirmación junta más de dos hechos, no va en un párrafo: primero «Para revisar», una lista con lo que puede frenar la acción (lo más grave arriba; sin pendientes no aparece), y después una línea por consecuencia, atenuada. Se borra lo que ya dicen los botones.

### Antes de dar una pantalla por hecha

1. ¿Revisé la pantalla entera, de arriba a abajo, y no solo el bloque pedido?
2. ¿Cada bloque sigue Texto, Espacio, las ocho reglas, Estructura y Acento?
3. ¿Sin scroll horizontal a 360, 768 y 1280 px, en claro y oscuro?
4. ¿Probé cómo funciona (acciones, filtros y estados, también vacíos) con todos los roles?
5. ¿Cada texto pasó «Cómo compactar un texto largo», con la tabla de antes y después aprobada?
6. ¿La medí? `node scripts/medir-aire.mjs <estado.json> <ruta…>` a 360 px, en claro y con `THEME=dark`. Una pantalla con un hueco fuera de regla no está terminada.
7. `npm run build` y contraste AA.

Chequeo automático de las reglas medibles: `node scripts/auditar-diseno.mjs [--abrir-pliegues] <estado.json> <ancho> <ruta…>`. Falla = incumple una cifra de este documento; duda = depende de criterio y se revisa a ojo.

## Patrones de pantalla

Clases compartidas de la hoja de estilos (`src/app/globals.css` y sus partes en `src/app/styles/`). Para cambiar cómo se ve un patrón en toda la app se cambia la clase, no cada pantalla. `tests/design-patterns.test.ts` comprueba que todas existan.

| Patrón | Clase |
|---|---|
| Cabecera de página | `.page-heading` |
| Volver | `.back-link` |
| Título de sección, con total o acción a la derecha | `.section-heading` |
| Tarjeta | `.panel` |
| Lista de filas que se tocan | `.tap-list` |
| Ítem: título y línea de detalle | `.item-title`, `.meta-line` |
| Pastilla de estado | `.st` |
| Ayuda plegada «Cómo funciona» | `.page-help` |
| Estado vacío | `.empty-state` |
| Campo de formulario | `.field` |
| Diálogo de confirmación | `.confirm-dialog` |
| Tarjeta de un recorrido guiado | `.tour-card` |

### Recorridos guiados (propietario, 30/12/2026)

Para tareas largas, un recorrido señala las cosas en la pantalla real (`src/components/tour/`, con driver.js).

- **Se ofrece, no se impone:** la primera vez en cada aparato, con «Mostrame» y «Ahora no». Después queda en «Cómo funciona» y en Más › Ayuda › Paso a paso.
- **La persona hace la tarea:** el recorrido nunca crea, invita ni publica. Donde el paso es una acción que guarda, no hay «Siguiente»: se toca el botón de la pantalla.
- **Se sale en cualquier paso** con la «×», sin perder lo cargado. Tocar afuera no lo cierra.
- **Contador:** «Recorrido: 1 de 8», para no confundirlo con el «Paso 1 de 3» de la pantalla. Un paso que esa pantalla no tiene (un puesto vacío, por ejemplo) no aparece ni se cuenta.
- **Bienvenida:** la primera vez, arriba en Inicio, «¿Te muestro lo principal?» con el rol y tres pasos sobre el menú de esa persona. Se contesta una vez por cuenta. Sin equipo no aparece. Baja lo pendiente solo hasta contestar.
- **Para quien hace la tarea:** «Crear una reunión», Admin y Coordinación; «Cargar equipos», Admin; «Preparar mi equipo», el Responsable con una reunión por delante.
- **Textos:** un título que dice qué hacer y una sola oración. La tarjeta no tapa lo que señala. Sobre una ventana oscura, la tarjeta va clara.

## Contratos de interacción

**Avisos y capas.** El toast confirma una acción ya hecha, o dice por qué no se hizo cuando la pantalla vuelve a la lista (26/12/2026), y no pide respuesta (8 s, arriba al centro, con botón de cerrar; la ✕ y «Deshacer» se ven chicos, pero se tocan en 44 px). El diálogo de confirmación es para acciones que no se pueden deshacer y para responder un turno; sale centrado, también en celular, y es siempre el mismo (`useConfirm`). Desde abajo salen solo las hojas, que son para consultar o editar con contexto. No se crea un cuarto patrón sin cambiar este documento.

**Alto de las hojas (propietario, 02/01/2027).** Una hoja mide lo que ocupa su contenido, hasta el 94 % de la pantalla; si hay más, se desplaza adentro. Queda siempre al 94 % solo la que cambia mientras se usa, para que no salte: la que tiene pestañas o un buscador y la ficha de una canción. Sale sola de `21-tinta.css`; ninguna hoja fija su propio alto. Un campo al lado de su botón mide 44 px, igual que el botón.

**Confirmaciones y fallas (25/12/2026).** Botón rojo (relleno en el cartel, de contorno en las listas) solo para lo que no tiene vuelta atrás; si la acción es «Cancelar algo», el otro botón dice «Volver»; perder lo escrito pregunta siempre «¿Cerrar sin guardar?» con «Seguir editando» y «Cerrar sin guardar» (una hoja que al reabrirse conserva lo escrito no pregunta; se arma con `useGuardedStack` y, si adentro hay formularios, `useDirtyForms`); una falla que se puede repetir termina en «Reintentá.».

**Estados.** Carga, error, vacío, desconexión y guardado se diseñan y se prueban: no quedan validados por dibujar el estado normal. Se mantienen los controles táctiles, el foco visible, la navegación con teclado y una alternativa accesible a arrastrar.

**Navegación por rol.** Menús y pantallas distintos por rol. En celular, la navegación del rol y «Más» para lo secundario; en escritorio, las opciones autorizadas directamente en el lateral. Ver una reunión, pertenecer a un equipo y tener una tarea asignada no son equivalentes: la disposición nunca amplía la autorización.

Trasladados desde la antigua guía `design-system/MASTER.md` (retirada del árbol el 03/11/2026). El detalle de cada uno está en el documento enlazado.

- **Formularios:** mensaje por campo y foco al inválido, entradas conservadas ante fallo y botón pendiente. Selector móvil enfoca Cancelar y no abre teclado sin intención; en escritorio se enfoca búsqueda/nombre por paso. Hover solo con puntero compatible. El catálogo reutiliza el contrato: error junto al campo, conservar título/artista/enlaces/tipo/checkbox y sección expandida, limpiar solo altas exitosas, sin redirigir por validación. ([UX-HARDENING](docs/archivo/UX-HARDENING-2026-10-20.md))
- **Campo obligatorio vacío (26/12/2026):** «Completá este campo.» en rojo debajo del campo y foco en el primero; se va al escribir. Lo hace solo `watchInvalidFields` (`src/lib/invalid-fields.ts`) en cualquier formulario con `required`, en lugar del globo del navegador; si el valor está mal, usa el texto del navegador. Un error que descubre el código va igual, con `showFieldError(campo, texto)`.
- **Un envío que falla (29/12/2026):** sin conexión o con el servidor caído, el formulario queda abierto con lo escrito y dice qué pasó. Lo hacen `KeepForm` y `keepOnFailure` (`src/lib/keep-on-failure.ts`); todo formulario con texto usa uno de los dos, y `ConfirmForm` ya lo trae.
- **Un dato que la persona no puede abrir (29/12/2026):** va como texto, con el equipo a cargo, sin flecha ni enlace.
- **Varios formularios en una pantalla (25/12/2026):** guardar uno no borra lo escrito en los demás: guarda ahí mismo y lo dice debajo del botón. Si una acción tiene que recargar la pantalla, antes pregunta «¿Seguir sin guardar?» («Seguir editando» / «Seguir sin guardar»): ahí no se cierra nada. Componente `SideForm` (`src/components/side-form.tsx`).
- **Cartel de una respuesta (26/12/2026):** debajo de «¿Confirmás que vas?», «No puedo» y «Aún no lo sé» se nombra lo que se responde: la reunión en negrita y, abajo, «Dom 3/1 · 10:00 · Cámara». Un dato que no se sabe se omite; no se inventa. Componente `answerDetail` (`src/components/confirmations/answer-detail.tsx`).
- **Dos personas con el mismo nombre (26/12/2026):** al elegir, se distinguen por su equipo o su función: «Juan Pérez · Alabanza». Solo si el nombre se repite en esa lista (`personLabel`, `src/lib/people-label.ts`).
- **«Atrás» y lo abierto (26/12/2026):** un panel o un pliegue que tapa o cambia la pantalla se cierra con «Atrás» antes de salir de ella (`BackDetails`, `createPanelEntry` y las hojas).
- **Lector de pantalla (26/12/2026):** el nombre de un botón empieza con las mismas palabras que se ven; lo que falta para entenderlo se suma después, oculto. No se reemplaza con otro texto.
- **Pantallas recordadas (30/12/2026):** Inicio, Reuniones, Calendario, Mi servicio, Equipo, Recursos y Personas se recuerdan 30 segundos, así volver es inmediato (`unstable_dynamicStaleTime` y `<RereadAfterSave />` en la página). Nunca En vivo, Bandeja ni la ficha de una reunión. Quien guarda ve su cambio enseguida: la acción llama a `revalidatePath` o, si no puede redibujar la pantalla, a `noteSaved()`. Lo vigila `tests/remembered-screens.test.ts`.
- **Agregar en serie (25/12/2026):** el campo desde el que se agregan varias cosas seguidas no se deshabilita ni pierde el foco al guardar, así el teclado queda abierto. Con el teclado abierto, ese campo queda a la vista, arriba de la barra inferior.
- **Navegación:** sin «Abriendo…» visible junto a pestañas; barra gráfica global acotada a espera real, sin porcentaje inventado. Llegada por opacidad de 220 ms (`--duration-arrival`), sin retraso artificial ni remount; movimiento reducido omite la llegada. No introducir un loading boundary que cambie 404 a 200. Selector Desktop/Mobile solo en Mi cuenta → Este dispositivo y en computador con puntero fino, nunca en teléfono, tablet táctil o standalone; preferencia local al navegador. ([NAVIGATION-SETTINGS](docs/archivo/NAVIGATION-SETTINGS-2026-10-20.md))
- **Instalación PWA:** pasos numerados inline, foco y retorno, botón confirmatorio separado del de abrir guía; no mostrar instalada solo por aceptar el prompt.
- **Logo** (propietario, 30/12/2026, sobre el antes y después): «Ya viene», cuatro barras que dan la vuelta y arman la C, con «Crono US» en Outfit. La última barra es lo próximo y va en violeta (`--brand-next`: `#6d28d9` en claro, `#b59bff` en oscuro y sobre tinta); el resto toma el color del texto. Sin mosaico detrás. Lo dibuja solo `<BrandLogo />`, con las formas de `src/lib/brand.json`; el nombre va en trazos, no carga otra fuente, y crece con la letra de la persona. Archivos para usar afuera: `design/logo/crono-us/`.
- **El logo mientras carga:** las barras se atenúan y se prenden en ronda, con la violeta al final, mientras la pantalla muestra sus formas grises. Arranca entero, así una carga corta no parpadea. Queda quieto si la carga se trabó o con «reducir movimiento». No reemplaza los esqueletos.
- **Icono y arranque de la app instalada:** fondo oscuro (`background_color` y `theme_color` = `--bg` oscuro) y el símbolo del logo, blanco con su barra violeta clara, sobre tinta (`--emphasis-bg` del tema claro). Dentro de un fondo, la C va apenas corrida a la izquierda (3,5 % de su alto): se abre a la derecha y, con márgenes iguales, se ve descentrada (propietario, 30/12/2026, sobre la comparación). Ocupa el 56 % del alto del ícono (46 % en el de Android con recorte y 54 % en iPhone), para que le quede aire. El corrimiento vale también para las fotos redondas de afuera; el logo suelto no cambia. Si cambia el dibujo o el color, se corre `node scripts/generate-app-icons.mjs` y se sube la versión de `public/sw.js`. Lo vigila `tests/brand.test.ts`.
- **Inicio** (el orden de «Ahora» lo reemplazó «Inicio y Avisos: seis arreglos», 04/12/2026): prioriza una acción: preparar reunión para quien puede editar, consultar cronograma para el resto; administración solo con permiso real. «Mi espacio» lleva a Inicio protegido, no al login.
- **Filtros y búsqueda:** compartibles sin nombres personales en la URL; los términos de búsqueda viven solo en la pestaña y se limpian al salir. `theme-color` usa el fondo resuelto claro/oscuro.
- **Contacto del directorio:** correo/teléfono en formulario separado de nombres y Auth, con etiqueta `htmlFor/id` estable; ayuda y error enlazados por `aria-describedby`. Error conserva entradas, estado pendiente evita doble envío, éxito requiere persistencia comprobada; lectura y edición según permisos, nunca solo ocultación CSS. ([CONTACTOS-DIRECTORIO](docs/CONTACTOS-DIRECTORIO.md))
- **Consulta antes de editar, detalle por niveles y movimiento desde handle exclusivo:** [MOBILE-UX](docs/MOBILE-UX.md). No introducir snap points automáticamente.
- Publicado y borrador permanecen separados; ninguna caché offline de datos privados ni cola offline de operaciones en vivo.

## Revisión de flujo

Antes de rediseñar o simplificar una pantalla (aprobada el 03/12/2026).

Pedido del propietario tras Equipo, la ficha de persona y Ajustes de reuniones. Primero se revisa cómo se usa la pantalla; recién después el aspecto (`Estándar de pantalla`) y los textos (`Cómo compactar`). Se responde con evidencia (código y app), en este orden:

1. **Para qué se entra y quién.** La tarea de cada rol que la ve, y cuál es la frecuente. Lo frecuente queda primero y a un toque; lo raro, detrás de una fila o un pliegue.
2. **Cómo se llega y cómo se vuelve.** Todas las entradas (menú, enlaces, redirecciones) y cuántos toques son. Sin entradas muertas ni vueltas a una pantalla distinta de la de origen.
3. **Qué se repite en la pantalla.** El mismo dato, texto o acción dos veces.
4. **Qué se repite en otras pantallas.** Si lo mismo se gestiona en dos lugares, se elige un dueño y el otro enlaza.
5. **Qué sobra o se puede unir.** Bloques vacíos, datos que nunca cambian, formularios siempre abiertos, pasos que pueden ser uno.
6. **Permisos.** Quién ve la entrada, quién entra y quién puede cada acción: tienen que coincidir (nada que termine en «no encontrado» o «sin permiso»). Manda la base, no la pantalla. Si un permiso se otorga o se explica en dos lugares, se unifica.
7. **Nombres.** La misma cosa se llama igual en todas las pantallas (`scripts/mapa/check.mjs`).

**Cuando el propietario pide revisar el flujo de trabajo (regla del 04/12/2026)** se recorren los siete puntos completos, y como mínimo se contesta por escrito: **de dónde viene** cada entrada y cada dato (y a dónde se vuelve), qué **se repite en otras páginas**, y qué **callejones sin salida** hay (sin vuelta, vacíos sin acción, enlaces a «no encontrado» o «sin permiso»). Con un punto sin mirar, la revisión se informa como parcial; no se da por hecha. Además, la página se **prueba en la app con cada rol** (Admin, Coordinación, Responsable de equipo, Integrante y Pastor): qué ve, qué puede hacer y qué le pasa si entra por un enlace que no le corresponde; se informa rol por rol.

**Tres reglas que van siempre juntas (regla del propietario, 04/12/2026).** Revisar una pantalla es pasarle, sin que lo pida: (1) esta Revisión de flujo, (2) «Cómo compactar un texto largo» y el resto del Estándar, y (3) la **prueba con todos los roles**. La tercera es probar cómo funciona la pantalla, no solo que cargue: cada acción, filtro, pestaña y estado (borrador, publicada, cancelada, historial, vacío) con Admin, Coordinación, Responsable de equipo, Integrante y Pastor, con datos ficticios que le den a cada rol algo que ver. Un rol o una acción sin probar deja la revisión como parcial y se dice cuál.

**Entregable antes de cambiar código:** hallazgos con su propuesta, boceto si cambia la disposición y tabla de textos antes/después; se dice qué no se verificó. Se cambia lo aprobado y se cierra midiendo la pantalla entera.

## Dónde está cada pantalla

Las especificaciones con fecha están en [docs/DESIGN-PANTALLAS.md](docs/DESIGN-PANTALLAS.md), en estas partes:

| Parte | Contenido |
|---|---|
| 3 · Estructura y navegación | Disposición general, menú por rol, escritorio |
| 4 · Estándar de pantalla | Historia del Estándar, pantallas migradas, elegir personas, deshacer |
| 5 · Componentes y contratos | Sin conexión, ingreso, pantallas de cuenta |
| 6 · Inicio, Avisos y Mi servicio | Inicio, Bandeja, disponibilidad, Equipo |
| 7 · Cronograma, Calendario y la reunión | Reuniones, editor, publicar, personas de la reunión, cierre |
| 8 · En vivo | Consola y pantalla de escenario |
| 9 · Música y Recursos | Setlist, canciones, material |
| 10 · Personas, equipos y agenda pública | Directorio, fichas, agenda |
| 11 · Proceso, historial y referencias | Auditorías, correos, animaciones |
