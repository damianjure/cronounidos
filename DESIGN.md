---
name: Crono Unidos
description: Sistema de diseño único de Crono Unidos: identidad azul PDF, tokens por función, escalas y reglas de uso. Los valores servidos viven en src/app/tokens.css.
---

# Sistema de diseño: Crono Unidos

Este es el único documento de diseño, UI y UX visual del proyecto. Todo documento que hable de diseño enlaza aquí; las propuestas, auditorías y cierres anteriores se conservan como historial (ver «Documentos relacionados»). Actualizado el 30/10/2026.

## Estado y fuentes de verdad

**Identidad vigente (decisión del propietario, 30/10/2026): azul PDF.** Confirma A61–A65 de [Unificación Códex](docs/UNIFICACION-CODEX.md): acento azul convencional de los PDFs, fondo gris cálido unificado con el lateral y dirección oscura carbón. El azul petróleo/celeste deja de ser la identidad objetivo.

**Estado de implementación:** `src/app/tokens.css` todavía sirve la paleta petróleo/celeste (por ejemplo `--accent: #165c7d`, `--bg: #f1f5f7`, `--sidebar: #163c53`). Pasar a la paleta de este documento es una edición de tokens que aún no está autorizada: se decide después del piloto (ver [STATUS](docs/STATUS.md), cierre de la PR #22). Hasta entonces, los valores servidos mandan en `tokens.css` y la intención manda aquí.

| Qué | Dónde |
|---|---|
| Valores: colores, sombras, escalas, movimiento; claro (`:root`) y oscuro (`.dark`) | `src/app/tokens.css` |
| Valores que necesita JavaScript (barra del navegador, manifiesto PWA, exportar imagen) | `src/lib/design-tokens.ts`, espejo de `tokens.css` |
| Catálogo vivo de tokens y componentes base | `/demo/sistema` |
| Guardia automática: falla ante un color literal fuera de `tokens.css`/`design-tokens.ts`, un token inexistente o un espejo desalineado | `tests/design-tokens.test.ts` |
| Referencias visuales y PDFs fuente | Retiradas del árbol el 03/11/2026; recuperables con `git show 72af62e:docs/design/crono-azul-pdf/README.md` ([DECISIONS](docs/DECISIONS.md#limpieza-del-árbol--03112026)) |

## Reglas de uso

- Componentes y pantallas solo referencian tokens (`var(--accent)`, `var(--shadow-soft)`…). Nunca escriben un color literal.
- Para cambiar el diseño (por ejemplo, la paleta) se editan los valores en `tokens.css`; el resto de la app se actualiza solo.
- Si un componente necesita un color nuevo, se agrega primero como token con nombre por función, no por apariencia.
- Conservar temas claro, oscuro y sistema, foco visible, movimiento reducido, targets de al menos 44 px y espaciado de 4/8 px.
- Sin fuentes nuevas ni conversión global de clases por esta vía. Las acciones frecuentes no llevan animación ni demora artificial.

## Tokens por función

Los nombres ya son por función y se conservan. «Hoy» es lo que sirve `tokens.css`; «Objetivo» es la paleta azul PDF aprobada (A61–A65), tomada de `paleta-objetivo.json` (retirado del árbol el 03/11/2026; commit `72af62e`).

| Función | Token | Claro hoy | Claro objetivo | Oscuro hoy | Oscuro objetivo |
|---|---|---|---|---|---|
| Fondo | `--bg` | `#f1f5f7` | `#F3F0ED` | `#101e29` | `#191B1F` |
| Superficie | `--panel` | `#fff` | `#FFFFFF` | `#192c39` | `#24272D` |
| Texto principal | `--text` | `#19384b` | `#302D2B` | `#eef5f8` | `#EDF0F3` |
| Texto secundario | `--muted` | `#526b7a` | por derivar | `#a4bac8` | `#B5BDC7` |
| Borde | `--line` | `#d9e3e9` | por derivar | `#365060` | por derivar |
| Acento | `--accent` | `#165c7d` | `#1B4F89` | `#87d3ef` | `#A9C9F2` |
| Botón primario | `--primary-bg` | `var(--accent)` | `#1B4F89`, texto claro | `#3fb4e0` | `#1B4F89`, texto claro |
| Selección suave | `--wash` | `#e8f2f6` | `#DCE8F5` (propuesta) | `#213c4d` | `#263B55` |
| Lateral | `--sidebar` | `#163c53` | `#F3F0ED` (A62) | `#0e283a` | `#191B1F` |
| Éxito | `--status-green` | `#15803d` | se conserva | `#5fd38a` | se conserva |
| Error | `--danger` | `#a82b3a` | se conserva | `#ffa2b0` | se conserva |

Al migrar hay que cubrir además:

- **Lateral claro (A62):** `--on-sidebar`, `--sidebar-text`, `--sidebar-link`, `--sidebar-active-bg/fg` y `--sidebar-footer` hoy son claros sobre fondo oscuro y hay que invertirlos.
- **Valores por derivar:** `--muted`, `--line` y `--control` en claro, y `--line` y `--control` en oscuro, no tienen objetivo aprobado. Se derivan y se verifican por contraste.
- **Duplicados por consolidar:** `--danger`, `--status-red` y `--sync-offline` son tres rojos para el mismo significado. `--status-green` y `--sync-online` son dos verdes. `--coverage-stripe-gray/red/green` repiten `--status-*` y pueden ser alias.
- **Azul de documentos:** `--doc-blue: #1b4f89` ya existe para el programa compartido (papel). Es el mismo azul, pero no es un token de interfaz.

**Regla de estado:** el acento de marca no sustituye verde, amarillo, rojo ni gris semánticos. Listo/confirmado, pendiente/advertencia, error/crítico y sin datos llevan texto además de color. La cobertura se calcula por puestos requeridos y críticos, no por personas únicas ni por tareas completadas.

Antes de implementar, comprobar contraste de texto, controles y foco en cada combinación real; las imágenes aprobadas no pasaron una auditoría de accesibilidad. La dirección oscura (A63) usa fondo unificado lateral/contenido, paneles carbón diferenciados y acento azul; referencia: `tareas-escritorio-oscuro-propuesta.png` (retirada del árbol el 03/11/2026; commit `72af62e`). Son valores de intención, no igualdad píxel a píxel con la imagen. Los estados semánticos conservan etiquetas y significado: no se convierten al azul.

## Contraste y color

Auditoría del 31/10/2026 (WCAG 2.x, ratios calculados sobre los valores de `tokens.css`, claro y oscuro). Todo texto cumple 4,5:1 y los bordes de campos y tarjetas del vivo cumplen 3:1. Reglas que salen de ella:

- **`--line` es decorativo** (1,2 a 2,0:1): solo para separadores y bordes de paneles. Un borde que identifica un control (botón secundario, botón de icono) usa `--control` (3,4 a 5,5:1).
- **Foco:** el anillo usa `--accent`, que en claro no se ve sobre el lateral oscuro (1,58:1). Dentro de `.sidebar` el anillo usa `--on-sidebar`.
- **Márgenes justos a vigilar:** `--sync-polling` en claro (4,69:1) y las franjas de cobertura amarilla y gris en oscuro (3,18 y 3,02:1). No oscurecer ni aclarar estos valores sin recalcular.
- **Sin solo color:** estados con texto además del color (ya vigente). Texto sobre imágenes o degradados: no hay casos; si aparece uno, se verifica sobre el peor punto del fondo.
- Al cambiar un token de color se recalcula el par afectado en ambos temas antes de integrarlo.

## Escalas

Definidas en `tokens.css` (30/10/2026). En `globals.css` ya se usan donde el valor coincidía exactamente (sin cambio visual: 248 espaciados, 35 tamaños de fuente, 38 pesos y 43 radios).

| Escala | Pasos | Tokens |
|---|---|---|
| Tipografía | 14, 16, 20, 28 px; 36 px para el `h1` desde 768 px | `--text-xs/sm/md/lg/xl/2xl` (`xs` = `sm` = 14 px desde el 30/10/2026) |
| Interlínea | 1,2 · 1,35 · 1,4 · 1,55 | `--leading-tight/snug/ui/body` |
| Pesos | 400, 600, 700 | `--weight-regular/strong/bold` |
| Espaciado | 4, 8, 12, 16, 24, 32, 48 px (dentro del componente 8–16, entre componentes 24, entre secciones 32 móvil / 48 escritorio) | `--space-1…7` |
| Radios | 8, 12 px y píldora | `--radius-sm`, `--radius`, `--radius-pill` |

**Pendiente: valores sueltos que cambiarían el diseño** y por eso se resuelven uno por uno, mirando la pantalla:

- Espaciado: ya ajustado a la escala. Los valores con un único paso cercano pasaron a él (18→16, 17→16, 22→24, 34→32, 9→8, 7→8, 5→4, 3→4) y los que caían entre dos pasos se redondearon al mayor (20→24, 10→12, 6→8, 14→16). Quedan literales solo dentro de `calc()`/`clamp()`, hairlines de 1–2 px y medidas de componente (`28px`, `40px`, `115px`…).
- Pesos, radios y tamaños de fuente: ya ajustados (30/10/2026). Pesos 650→600 y 800→700; radios 10px y 14px→`--radius`, 6px y 5px→`--radius-sm`; tamaños de 0.9rem a 2rem al paso más cercano de la escala (empates hacia arriba).
- Quedan fuera de la escala, a propósito: `border-radius` de 4px y 16px, `50%`, los `clamp()` y los tamaños en `pt` de impresión.

Los `clamp()` de pantallas grandes (reloj del vivo, portada) quedan fuera de la escala. `share-program.css` (papel e impresión) no se tokeniza.

## Typography

Dirección elegida: una sans legible, con títulos de trabajo claros, nombres/personas en segundo nivel, estados inequívocos y detalle secundario sin competir. Usar números tabulares para horas, duraciones, porcentajes y cronómetros.

La app carga Nunito Sans (`src/app/layout.tsx`, variable `--font-sans`) con respaldo Avenir Next / Segoe UI / sans-serif. No se incorpora una fuente nueva por suposición. Las imágenes aprobadas no demuestran su tipografía; tamaño exacto, pesos y escala se validan con texto real, nombres largos y móvil, no midiendo capturas generadas.

El propietario pidió aumentar **solo la fuente de «Abrir reunión»**, sin agrandar el botón ni su tarjeta. Es una decisión local de énfasis, no autorización para aumentar todos los controles.

## Layout

### Navegación

- Mantener menús y pantallas distintos por rol; no volver al menú uniforme ni al selector global de contexto rechazados.
- En móvil, mantener la navegación del rol y «Más» para las opciones secundarias.
- En escritorio, mostrar directamente en el lateral las opciones autorizadas y quitar «Más» cuando hay espacio. Agrupar configuración sin simular nuevos permisos.
- Ver una reunión, pertenecer a un área y tener una tarea asignada no son equivalentes: la disposición nunca amplía la autorización.

### Jerarquías aprobadas por superficie

| Superficie | Qué manda | Qué acompaña |
|---|---|---|
| Tareas del área | Títulos de tareas; necesarias y opcionales separadas | Resumen de pendientes intermedio, responsables y estados |
| Detalle de tarea | Título e instrucción de trabajo | Personas asignadas y acción de cierre de quien corresponda |
| Inicio de Producción | Próxima reunión y acceso a ella | Cobertura por puestos, preparación de áreas y pendientes en secciones distintas |
| Vivo móvil | Ahora arriba; Sigue grande debajo con nota visible | Reloj/desfase y controles; detalles secundarios plegados |
| Programa dentro del seguimiento en vivo | Bloque actual y próximos | Cerrados contraídos y reabribles; no cerrar por hora; no trasladar esta consola a la consulta del calendario |
| Configuración PDF | Tipo de documento y campos elegibles | Encabezado, Bloques y Pie plegables, un grupo abierto a la vez |

Móvil: lista y detalle en pantallas sucesivas, contenido desplazable sin solapar acciones ni navegación. Escritorio: lista a la izquierda y detalle a la derecha para la adaptación aprobada; no imponer esa distribución a todas las superficies. El ejemplo de escritorio es Colabora en Sonido, no un panel administrador.

Anchuras, puntos de ruptura y columnas exactas se verifican en código y ventanas reales. La grilla de 4 px y los controles de al menos 44 px son antecedentes de ingeniería a conservar.

## Elevation & Depth

Fondos neutros, paneles claros y separación sobria. La profundidad no debe competir con tareas, horarios o controles. No se aprobaron gradientes decorativos, texturas ni sombras concretas: algunos son efectos incidentales de las imágenes. Las sombras vigentes son los tokens `--shadow-*` y los velos `--scrim-*`.

## Shapes

Controles y tarjetas de forma consistente y familiar; selección ligera, con superficie clara y énfasis del acento de marca. No copiar redondeados o alturas píxel a píxel de una imagen generada. Radios vigentes: `--radius` (12 px) más la propuesta de la sección Escalas.

Mantener controles táctiles, foco visible, navegación de teclado y alternativas accesibles a drag. Estados de carga, error, vacío, desconexión y guardado deben diseñarse y probarse: no quedan validados por dibujar el estado normal.

## Do's and Don'ts

### Hacer
- Separar cobertura, preparación y publicación.
- Hacer legibles la tarea, la persona responsable y su estado sin abrir un detalle innecesario.
- Diferenciar responsable de área, responsable de tarea y colaborador.
- Mantener visible la nota de Sigue en el vivo autorizado, sin exponerla al público.
- Usar los presets A56–A57 para el PDF del equipo; solo contenido publicado.
- Registrar entorno y evidencia al verificar: maqueta, aplicación local, E2E y producción no son lo mismo.

### Evitar
- No usar azul petróleo como identidad ni el acento de marca para todos los estados.
- No convertir una barra de estado en el elemento dominante de todas las páginas.
- No mostrar «Más» en escritorio por copiar el menú móvil cuando cabe todo.
- No dar botones de gestión a Colabora por tener espacio en el layout.
- No confundir cerrar una tarea con cambiar manualmente el estado global del área.
- No exponer nombres ni bloques internos en el PDF público o enlace anónimo.
- No tomar las maquetas como una app funcional: son referencia de intención.

### Separación de vistas (A65)

Calendario/elegir reunión abre consulta del cronograma publicado; Editar abre borrador separado; En vivo abre la consola de operación ya iterada. Si una reunión transcurre, el calendario no se transforma en consola. Tocar un bloque publicado permite consultar los datos autorizados de esa versión: la ficha inferior sigue propuesta, y **no se aprobó incluir ahí cronómetros, tiempos reales o controles del vivo**. Publicado no significa público: los límites anónimos siguen vigentes.

### Excepción local de cabecera (A64)

Solo en Publicado y Borrador: logo pequeño y nombre del usuario en lugar de avatar para reducir altura de cabecera. No es un cambio global de marca ni del resto de pantallas.

## Referencias visuales

Las copias durables, el alcance de aprobación y los PDFs fuente (`docs/design/`, `.impeccable/`) se retiraron del árbol el 03/11/2026 y siguen en el historial de git: `git show 72af62e:docs/design/crono-azul-pdf/README.md` ([DECISIONS](docs/DECISIONS.md#limpieza-del-árbol--03112026)). Cada imagen tenía un sidecar con prompt y alcance. La aprobación de una maqueta no aprueba cada icono, cifra ficticia, sombra o textura incidental generada.

Maquetas aprobadas (archivos de `` en el commit `72af62e`; ya no están en el árbol):

- Tareas B ajustada: `jerarquia-tareas-media-v2.png`.
- Inicio de Producción: `inicio-produccion-media-v3.png`.
- Configuración PDF: `compartir-programa-config-v2.png`.
- Detalle de tarea: `detalle-tarea-media.png`.
- Escritorio sin Más: `tareas-escritorio-media-v2.png`.
- Vivo móvil: Ahora arriba y Sigue debajo según A52; no se adopta la alternativa que ubicaba Sigue arriba.

## Contratos de interacción vigentes

Trasladados desde la antigua guía `design-system/MASTER.md` (retirada del árbol el 03/11/2026). El detalle de cada uno está en el documento enlazado.

- **Formularios:** mensaje por campo y foco al inválido, entradas conservadas ante fallo y botón pendiente. Selector móvil enfoca Cancelar y no abre teclado sin intención; en escritorio se enfoca búsqueda/nombre por paso. Hover solo con puntero compatible. El catálogo reutiliza el contrato: error junto al campo, conservar título/artista/enlaces/tipo/checkbox y sección expandida, limpiar solo altas exitosas, sin redirigir por validación. ([UX-HARDENING](docs/archivo/UX-HARDENING-2026-10-20.md))
- **Navegación:** sin «Abriendo…» visible junto a pestañas; barra gráfica global acotada a espera real, sin porcentaje inventado. Llegada por opacidad de 160 ms, sin retraso artificial ni remount; movimiento reducido omite la llegada. No introducir un loading boundary que cambie 404 a 200. Selector Desktop/Mobile solo en Configuración y en computador con puntero fino, nunca en teléfono, tablet táctil o standalone; preferencia local al navegador. ([NAVIGATION-SETTINGS](docs/archivo/NAVIGATION-SETTINGS-2026-10-20.md))
- **Instalación PWA:** pasos numerados inline, foco y retorno, botón confirmatorio separado del de abrir guía; no mostrar instalada solo por aceptar el prompt.
- **Inicio:** prioriza una acción: preparar reunión para quien puede editar, consultar cronograma para el resto; administración solo con permiso real. «Mi espacio» lleva a Inicio protegido, no al login.
- **Filtros y búsqueda:** compartibles sin nombres personales en la URL; los términos de búsqueda viven solo en la pestaña y se limpian al salir. `theme-color` usa el fondo resuelto claro/oscuro.
- **Contacto del directorio:** correo/teléfono en formulario separado de nombres y Auth, con etiqueta `htmlFor/id` estable; ayuda y error enlazados por `aria-describedby`. Error conserva entradas, estado pendiente evita doble envío, éxito requiere persistencia comprobada; lectura y edición según permisos, nunca solo ocultación CSS. ([CONTACTOS-DIRECTORIO](docs/CONTACTOS-DIRECTORIO.md))
- **Consulta antes de editar, detalle por niveles y movimiento desde handle exclusivo:** [MOBILE-UX](docs/MOBILE-UX.md). No introducir snap points automáticamente.
- Publicado y borrador permanecen separados; ninguna caché offline de datos privados ni cola offline de operaciones en vivo.

## Componentes y bibliotecas preparados

Los componentes shadcn y la biblioteca Schedule-X están disponibles (Serwist se quitó el 26/10/2026), pero no se importan en rutas actuales ni se registran nuevos service workers. Antes de usarlos: conectar tokens/contraste y animaciones, traducir etiquetas, revisar teclado/foco/safe areas, tamaños táctiles y validar desktop/mobile en ambos temas. Cualquier migración de calendario o PWA requiere una tarea explícita, pruebas de regresión y conservar los límites de privacidad. Inventario y versiones: [BOOTSTRAP-DESIGN](docs/BOOTSTRAP-DESIGN.md).

## Documentos relacionados

Todos son historial o complemento; ninguno define valores ni reglas por su cuenta. Si contradicen este documento, manda este.

| Documento | Rol |
|---|---|
| [MOBILE-UX](docs/MOBILE-UX.md) | Contrato de interacción móvil y consulta, vigente como complemento |
| [GUIA-VISUAL](docs/GUIA-VISUAL.md) (sus imágenes, `docs/design/visual-guide-v1/`, se retiraron del árbol) | Propuesta visual del 18/10, histórica |
| [BOOTSTRAP-DESIGN](docs/BOOTSTRAP-DESIGN.md) (la salida `design-system/reference/ui-ux-pro-max.generated.md` se retiró del árbol) | Skills instaladas y salida del generador (violeta/dorado), **no aprobada** |
| [UX-AUDIT](docs/archivo/UX-AUDIT-2026-10-20.md), [UX-HARDENING](docs/archivo/UX-HARDENING-2026-10-20.md), [UI-SECOND-PASS](docs/UI-SECOND-PASS.md), [CIERRE-UX](docs/archivo/CIERRE-UX-2026-10-21.md) | Auditorías y cierres de la segunda pasada |
| [UX-EXPLORATION](docs/archivo/UX-EXPLORATION-2026-10-20.md), [UX-FOLLOWUP](docs/archivo/UX-FOLLOWUP-2026-10-20.md), [UX-SKILLS-REVIEW](docs/archivo/UX-SKILLS-REVIEW-2026-10-21.md), [UX-WIREFRAMES-INTEGRALES](docs/archivo/UX-WIREFRAMES-INTEGRALES-2026-10-21.md) | Exploraciones y wireframes |
| [MATRIZ-UI](docs/MATRIZ-UI.md) | Matriz de cobertura y marca «Crono US» |
| [Unificación Códex](docs/UNIFICACION-CODEX.md), [Continuidad](docs/archivo/CONTINUIDAD-CODEX-2026-10-28.md) | Acuerdos A01–A65 y cómo retomar |
