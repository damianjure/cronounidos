---
name: Crono Unidos
description: Base visual de Crono Unidos con acento azul del PDF y fondo general compartido con el lateral.
---

<!-- SEED: established with the user before implementation; re-run $impeccable document once there's code to capture the actual tokens and components. -->

# Sistema de diseño: Crono Unidos

## Overview

**Estado: dirección visual aprobada, todavía no implementada · 28/10/2026.** Este archivo describe el objetivo elegido con el propietario, no las propiedades actualmente servidas por la aplicación. No autoriza cambios en código, datos, permisos ni despliegues. El propietario cerró la documentación y postergó expresamente la implementación para otro momento.

La interfaz sirve para operar: preparar reuniones, distribuir trabajo y conducir el vivo. La elección posterior A61 reemplaza el coral por el azul convencional de los PDFs; se conserva la estructura y el fondo gris cálido, con jerarquías reconocibles, texto claro y el mínimo de información necesario para actuar. Los PDFs siguen aportando el contenido funcional; las maquetas revisadas precisan la presentación.

**Características elegidas:**
- Tareas y acciones antes que decoración o indicadores gigantes.
- Estado global reconocible, de tamaño intermedio, sin desplazar el trabajo.
- Misma gramática visual con navegación y acciones diferentes por rol.
- Adaptación estructural entre móvil y escritorio, no una pantalla estirada.

Fuentes: [Unificación Códex A50–A65](docs/UNIFICACION-CODEX.md), ambos PDFs seleccionados y las imágenes revisadas en `.impeccable/mocks/decision/crono-mobile/`. La aprobación de una maqueta no aprueba cada icono, cifra ficticia, sombra o textura incidental generada.

## Colors

Paleta objetivo, actualizada por A61. El azul convencional y el fondo unificado del lateral fueron elegidos; el tinte de selección permanece como propuesta:

| Rol | Color objetivo | Uso |
|---|---|---|
| Fondo | `#F3F0ED` | Base gris cálida de la aplicación |
| Panel | `#FFFFFF` | Superficies de trabajo |
| Texto | `#302D2B` | Lectura y jerarquía principal |
| Acento | `#1B4F89` | Azul dominante muestreado en ambos PDFs; elección posterior A61 para acciones y selección activa |
| Selección suave | Pendiente de confirmar; propuesta `#DCE8F5` | Sustituir el tinte coral sin saturar |
| Lateral | `#F3F0ED` | Mismo fondo general de la app, sin color independiente (A62) |

Los valores también están en [paleta-objetivo.json](docs/design/crono-azul-pdf/paleta-objetivo.json), como objetivo, no como CSS activo. Se descartó azul petróleo como identidad.

**Regla de estado:** el acento de marca no sustituye verde, amarillo, rojo ni gris semánticos. Lista/confirmado, pendiente/advertencia, error/crítico y sin datos deben tener texto además de color. La cobertura se calcula por puestos requeridos y críticos, no por personas únicas ni por tareas completadas.

Antes de implementar, comprobar contraste de texto, controles y foco en cada combinación real. No se afirma que las imágenes hayan pasado una auditoría de accesibilidad. La dirección oscura fue aprobada en A63: fondo unificado lateral/contenido, paneles carbón diferenciados y acento azul. No conservar petróleo por inercia. El selector claro/oscuro/sistema sigue requerido; falta validar su implementación.

### Tema oscuro — dirección aprobada A63

| Rol | Objetivo |
|---|---|
| Fondo y lateral | `#191B1F` |
| Panel | `#24272D` |
| Texto principal | `#EDF0F3` |
| Texto secundario | `#B5BDC7` |
| Acción azul del PDF | `#1B4F89` con texto claro |
| Texto/icono de acento sobre oscuro | `#A9C9F2` |
| Superficie seleccionada | `#263B55` |

Referencia aprobada: `.impeccable/mocks/decision/crono-mobile/tareas-escritorio-oscuro-propuesta.png`. Valores de intención de la propuesta; no afirmar igualdad píxel a píxel con la imagen generada. Verificar contraste, foco, errores y controles deshabilitados antes de implementar; estados semánticos conservan etiquetas y su significado, no se convierten todos al azul.

### Tokens implementados (rama `feat/visual-blue-tokens`, 28/10/2026)

Aplicados en `src/app/globals.css` (`:root` y `.dark`). Contraste calculado con la fórmula WCAG y fijado en `tests/design-tokens.test.ts`: texto ≥ 4.5:1 sobre fondo, panel y selección; bordes de control ≥ 3:1. Los bordes `--line` son decorativos (separan superficies, no identifican controles).

| Token | Claro | Oscuro | Uso / contraste |
|---|---|---|---|
| `--bg`, `--sidebar` | `#F3F0ED` | `#191B1F` | Fondo y lateral unificados (A62) |
| `--panel` | `#FFFFFF` | `#24272D` | Paneles |
| `--text` | `#302D2B` | `#EDF0F3` | 12.0:1 / 15.1:1 sobre fondo |
| `--muted` | `#665F59` | `#B5BDC7` | Secundario: 5.5:1 / 7.9:1 (sobre panel); ≥ 5:1 sobre selección |
| `--line` | `#E3DED9` | `#393E46` | Separadores decorativos |
| `--control` | `#857D76` | `#737C88` | Borde de controles: 3.6:1 / 3.5:1 |
| `--accent` | `#1B4F89` | `#A9C9F2` | Texto, iconos, enlaces y foco de acento |
| `--accent-fill` / `--on-accent` | `#1B4F89` / `#FFFFFF` | `#1B4F89` / `#F4F7FA` | Botón primario: 8.3:1 / 7.7:1 |
| `--wash`, `--sidebar-active` | `#DCE8F5` (propuesta) | `#263B55` | Selección y avisos |
| `--status-green` / `--status-gray` | `#146C36` / `#5A6576` | sin cambio | Oscurecidos para pasar 4.5:1 también sobre `#F3F0ED` |
| `--radius` / `--radius-inner` | 16px / 8px | igual | Panel / controles internos; En vivo deriva radios concéntricos (`--radius-live-bar` 18px, `--radius-live-menu` 24px = interno + padding) |

Los demás estados (rojo, amarillo y colores de En vivo) se conservaron. La barra del navegador y la de la app instalada (`theme_color` del manifest) usan el fondo (`#F3F0ED` / `#191B1F`), no el azul: elección del propietario del 28/10/2026. Iconos del armazón: lucide con trazo 1.5, 20px en navegación y 24px en el logo.

## Typography

Dirección elegida: una sans legible, con títulos de trabajo claros, nombres/personas en segundo nivel, estados inequívocos y detalle secundario sin competir. Usar números tabulares para horas, duraciones, porcentajes y cronómetros.

El código existente carga Nunito Sans en `src/app/layout.tsx`; las imágenes no demuestran que esa sea su fuente. La familia y escala exactas del nuevo sistema quedan por verificar durante la implementación, preservando legibilidad y sin incorporar una nueva fuente externa por suposición.

El propietario pidió aumentar **solo la fuente de «Abrir reunión»**, sin agrandar el botón ni su tarjeta. Ese ajuste es una decisión local de énfasis, no autorización para aumentar todos los controles del sistema.

Tamaño exacto, pesos y escala: pendientes de validar con texto real, nombres largos y móvil. No medir tipografía de capturas generadas como si fueran CSS normativo.

## Layout

### Navegación

- Mantener menús y pantallas distintos por rol; no volver al menú uniforme o al selector global de contexto rechazados.
- En móvil, mantener navegación del rol y «Más» para las opciones secundarias.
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

Anchuras, puntos de ruptura, columnas y espaciado exactos: pendientes de verificar en código y ventanas reales. La app existente tiene una cuadrícula de espaciado de 4px y controles de al menos 44px; son antecedentes de ingeniería a conservar como punto de partida, no mediciones de las maquetas nuevas.

## Elevation & Depth

Las muestras elegidas usan fondos neutros, paneles claros y separación sobria. La profundidad no debe competir con tareas, horarios o controles. No se aprobaron gradientes decorativos, texturas ni sombras concretas: algunos son efectos incidentales de las imágenes. Los valores exactos de borde y sombra quedan por resolver en implementación.

## Shapes

Controles y tarjetas de forma consistente y familiar; selección ligera, con superficie clara y énfasis del acento de marca. No copiar redondeados o alturas píxel a píxel de una imagen generada. Radios e iconografía finales pendientes de comprobación con la biblioteca existente.

Mantener controles táctiles, foco visible, navegación de teclado y alternativas accesibles a drag. Estados de carga, error, vacío, desconexión y guardado deben ser diseñados y probados: no quedan validados por dibujar el estado normal.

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
- No considerar estas maquetas una app funcional ni un sistema técnico de tokens ya implementado.

### Separación de vistas (A65)

Calendario/elegir reunión abre consulta del cronograma publicado; Editar abre borrador separado; En vivo abre la consola de operación ya iterada. Si una reunión transcurre, el calendario no se transforma en consola. Tocar un bloque publicado permite consultar los datos autorizados de esa versión: la ficha inferior sigue propuesta, y **no se aprobó incluir ahí cronómetros, tiempos reales o controles del vivo**. Publicado no significa público: los límites anónimos siguen vigentes.

### Excepción local de cabecera (A64)

Solo en Publicado y Borrador: logo pequeño y nombre del usuario en lugar de avatar para reducir altura de cabecera. No es un cambio global de marca ni del resto de pantallas. La ficha inferior de bloque sigue siendo una propuesta pendiente, no un patrón aprobado para todos los detalles.

### Referencias y siguiente validación

Copias durables, alcance de aprobación y PDFs fuente en [el catálogo de referencias](docs/design/crono-azul-pdf/README.md). La ruta histórica con nombre gris-calido-coral contiene solo un aviso hacia la paleta vigente; no es otra fuente de tokens.

Rutas relativas al repositorio; cada imagen tiene un sidecar con prompt y alcance:
- Tareas B ajustada: `.impeccable/mocks/decision/crono-mobile/jerarquia-tareas-media-v2.png`.
- Inicio de Producción: `.impeccable/mocks/decision/crono-mobile/inicio-produccion-media-v3.png`.
- Configuración PDF: `.impeccable/mocks/decision/crono-mobile/compartir-programa-config-v2.png`.
- Detalle de tarea: `.impeccable/mocks/decision/crono-mobile/detalle-tarea-media.png`.
- Escritorio sin Más: `.impeccable/mocks/decision/crono-mobile/tareas-escritorio-media-v2.png`.
- Vivo móvil: elección de orden Ahora arriba y Sigue debajo según A52; no se adopta la alternativa que ubicaba Sigue arriba.

Al implementar: verificar tamaños, contraste, responsive, temas y estados; después ejecutar `$impeccable document` en modo scan para extraer tokens y componentes efectivos y crear `.impeccable/design.json`. **No existe todavía ese sidecar del sistema nuevo:** no se inventa un catálogo de componentes implementados a partir de imágenes.
