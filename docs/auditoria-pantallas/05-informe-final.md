# Auditoría de pantallas · Fase 3b · Informe final

Fecha: 03/12/2026 · rama `feat/jerarquia-piloto` · solo lectura: no se tocó código, tests ni scripts, sin commit.

## Resumen

1. F3a marcó **117 fallas únicas en 36 pantallas** (las «42» incluyen pantallas que solo tienen dudas). Se miraron las 117; todas se reprodujeron.
2. Resultado: **65 reales · 35 dudas de diseño · 17 falsos positivos**. Las reales están en 20 pantallas.
3. Causas de las reales: acento de color 20 · campo sin caja 11 · enlace subrayado 8 · tarjeta dentro de tarjeta 8 · selector largo de personas 5 · desborde horizontal 4 · peso 900 3 · falta acordeón 3 · otras 3.
4. Lo más grave: 4 desbordes (menú «···» de Cronograma, «Quitar del equipo», ficha de persona) y campos sin caja visible (editor, ficha, Iglesia, catálogos).
5. **El chequeo automático deja pasar cosas** (control a ojo): en Resumen/Cierre «Crítico», «Requerido» y «Pendiente» salen en **verde**; enlaces subrayados hechos con `<button>`; «volver» sin el patrón; huecos de 0 y 24 px.
6. Causa transversal probable: la `.pill` sin `data-tone` se pinta en verde (medido: `rgb(31,122,58)`), aun para «Pendiente» o «Sin responsable».
7. Casi todas las dudas se resuelven con **5 decisiones** (sección c) más la de qué pantallas entran al Estándar (sección b).
8. Muestra de control (6 pantallas sin fallas): sin desborde a 360/768/1280 y sin fallas de contraste a 360 claro/oscuro, pero 4 de las 6 tienen algo para corregir o revisar.
9. No está cubierto: Coord-R, roles no Admin/Coord-I con datos, estados de error/sin conexión, y 768/1280 en las pantallas con fallas.
10. No se corrigió nada: queda a la espera de tu aprobación.

## (a) Hallazgos de F3a clasificados

Cómo se midió: [hechos.jsonl](evidencia/f3b/hechos.jsonl) (estilos computados, HTML y reproducción por captura) y [hallazgos.json](evidencia/f3b/hallazgos.json). Una captura por pantalla·rol·regla, con los elementos marcados en rosa; sirve para varias filas. Cada hallazgo se capturó con **un** rol representativo (el primero de la columna Rol). Las reglas de color (acento, campo sin caja) se capturaron en claro y oscuro; el resto en claro. «Pliegue abierto» = solo aparece al abrir un `<details>`. El círculo «N» de algunas capturas es el indicador de Next en desarrollo, no la app. Sondeo de bordes y rótulos: [sondeo-campos-rotulos.txt](evidencia/f3b/sondeo-campos-rotulos.txt).

**Motivos (columna «Motivo»)**

| Código | Explicación |
|---|---|
| acento | Se mezclan familias de color de estado, o se pinta de color un dato neutro (equipos, BPM, etiquetas). |
| sincaja | `border: 0` y fondo transparente medidos: no se ve dónde empieza el campo. |
| enlace | Enlace suelto subrayado fuera de un párrafo. |
| anidada | `details.panel` dentro de `section.panel`. |
| select | `<select>` con 20–32 personas (ya está en la lista «Por migrar» de DESIGN.md). |
| desborde | `scrollWidth` > 360 con ese pliegue abierto; el contenido se ve cortado. |
| peso900 | `strong` dentro de un `summary` que termina en 900. |
| acordeon | Bloques repetidos con formulario abierto. |
| primario | «Marcar como preparado» repetido como botón primario. |
| rotulo | «Después» (agenda pública) sin mayúsculas, a diferencia del rótulo de grupo. |
| h2publico | Fecha como `h2` de 16 px (debería ser 20). |
| D1–D5 | Dudas de diseño: ver sección (c). |
| F1 | Es un título de tarjeta de 20 px, que es lo que pide «Texto»; solo usa etiqueta `h3`. |
| F2 | Es el acento permitido («1 crítico», «No puede»); el problema son los otros colores de la misma pantalla, ya contados. |
| F3 | La caja la dibuja el `form.song-search` que envuelve al campo (borde 1 px visible). |
| F4 | Es un selector de reuniones, no de personas ni equipos; el chequeo lo confundió por el texto de las opciones. |
| F5 | Es un rótulo de grupo: 14 px, 600, mayúsculas medidas. Correcto. |
| F6 | `/demo/editor`: herramienta interna, no es pantalla de usuario. |
| F7 | El enlace está dentro de una frase («¿No tenés cuenta? Crear cuenta»), en un `span`, no en un `p`. |

| # | Ruta | Rol | Ancho | Tema | Regla | Selector | Valor | Clasif. | Motivo | Captura |
|---|---|---|---|---|---|---|---|---|---|---|
| 115 | `/` | anon | 360 | claro | texto-titulo | `div.upcoming:nth-child(2) > section:nth-child(2) > h2.upcoming-later-title:nth-child(1)` | h2 14px | REAL | rotulo | [claro](evidencia/f3b/raiz-anon-light-texto-titulo.png) |
| 99 | `/administracion/iglesia` | admin | 360 | claro y oscuro | campo-sin-caja | `form.panel.stack:nth-child(3) > label:nth-child(3) > input:nth-child(1)` | 1.00:1 | REAL | sincaja | [claro](evidencia/f3b/administracion-iglesia-admin-light-campo-sin-caja.png) · [oscuro](evidencia/f3b/administracion-iglesia-admin-dark-campo-sin-caja.png) |
| 109 | `/avisos` | admin | 360 | claro | estructura-enlace-subrayado | `ol.notice-list:nth-child(2) > li.panel.notice-item:nth-child(1) > a.touch-link:nth-child(5)` | subrayado fuera de <p> | REAL | enlace | [claro](evidencia/f3b/avisos-admin-light-estructura-enlace-subrayado.png) |
| 69 | `/calendario` | admin, integ, pastor, soloVe | 360 | claro | estructura-enlace-subrayado | `section.calendar-upcoming:nth-child(6) > div.calendar-upcoming-head:nth-child(1) > a:nth-child(2)` | subrayado fuera de <p> | REAL | enlace | [claro](evidencia/f3b/calendario-admin-light-estructura-enlace-subrayado.png) |
| 71 | `/calendario` | coordi, resp | 360 | claro | estructura-enlace-subrayado | `section.calendar-upcoming:nth-child(7) > div.calendar-upcoming-head:nth-child(1) > a:nth-child(2)` | subrayado fuera de <p> | REAL | enlace | [claro](evidencia/f3b/calendario-coordi-light-estructura-enlace-subrayado.png) |
| 110 | `/confirmaciones` | admin | 360 | claro y oscuro | acento-familias | `section.panel.person-card:nth-child(7) > div.person-head:nth-child(1) > span.pill:nth-child(2)` | 2 familias (amarillo, rojo); esta: amarillo, 14 usos | REAL | acento | [claro](evidencia/f3b/confirmaciones-admin-light-acento-familias.png) · [oscuro](evidencia/f3b/confirmaciones-admin-dark-acento-familias.png) |
| 7 | `/cronograma` | admin | 360 | claro y oscuro | acento-familias | `div.schedule-row-main:nth-child(1) > p.muted:nth-child(2) > span.pill.schedule-state:nth-child(2)` | 2 familias (amarillo, verde); esta: amarillo, 10 usos | REAL | acento | [claro](evidencia/f3b/cronograma-admin-light-acento-familias.png) · [oscuro](evidencia/f3b/cronograma-admin-dark-acento-familias.png) |
| 8 | `/cronograma` | admin | 360 | claro y oscuro | acento-familias | `div.schedule-row-main:nth-child(1) > p.muted:nth-child(2) > span.pill.schedule-state:nth-child(2)` | 2 familias (amarillo, verde); esta: verde, 7 usos | REAL | acento | [claro](evidencia/f3b/cronograma-admin-light-acento-familias.png) · [oscuro](evidencia/f3b/cronograma-admin-dark-acento-familias.png) |
| 47 | `/cronograma` | coordi | 360 | claro y oscuro | acento-familias | `div.schedule-row-main:nth-child(1) > p.muted:nth-child(2) > span.pill.schedule-state:nth-child(2)` | 2 familias (amarillo, verde); esta: verde, 6 usos | REAL | acento | [claro](evidencia/f3b/cronograma-coordi-light-acento-familias.png) · [oscuro](evidencia/f3b/cronograma-coordi-dark-acento-familias.png) |
| 48 | `/cronograma` | coordi | 360 | claro y oscuro | acento-familias | `div.schedule-row-main:nth-child(1) > p.muted:nth-child(2) > span.pill.schedule-state:nth-child(2)` | 2 familias (amarillo, verde); esta: amarillo, 5 usos | REAL | acento | [claro](evidencia/f3b/cronograma-coordi-light-acento-familias.png) · [oscuro](evidencia/f3b/cronograma-coordi-dark-acento-familias.png) |
| 9 | `/cronograma` | admin, coordi | 360 | claro | desborde (pliegue abierto) | `html` | scrollWidth 402 | REAL | desborde | [claro](evidencia/f3b/cronograma-admin-light-desborde.png) |
| 17 | `/cronograma/:id` | admin, coordi | 360 | claro y oscuro | campo-sin-caja (pliegue abierto) | `li:nth-child(1) > label:nth-child(2) > select:nth-child(2)` | 1.00:1 | REAL | sincaja | [claro](evidencia/f3b/cronograma-id-admin-light-campo-sin-caja.png) · [oscuro](evidencia/f3b/cronograma-id-admin-dark-campo-sin-caja.png) |
| 18 | `/cronograma/:id` | admin, coordi | 360 | claro y oscuro | campo-sin-caja (pliegue abierto) | `li:nth-child(2) > label:nth-child(2) > select:nth-child(2)` | 1.00:1 | REAL | sincaja | [claro](evidencia/f3b/cronograma-id-admin-light-campo-sin-caja.png) · [oscuro](evidencia/f3b/cronograma-id-admin-dark-campo-sin-caja.png) |
| 19 | `/cronograma/:id` | admin, coordi | 360 | claro y oscuro | campo-sin-caja (pliegue abierto) | `li:nth-child(3) > label:nth-child(2) > select:nth-child(2)` | 1.00:1 | REAL | sincaja | [claro](evidencia/f3b/cronograma-id-admin-light-campo-sin-caja.png) · [oscuro](evidencia/f3b/cronograma-id-admin-dark-campo-sin-caja.png) |
| 20 | `/cronograma/:id` | admin, coordi | 360 | claro y oscuro | campo-sin-caja (pliegue abierto) | `li:nth-child(4) > label:nth-child(2) > select:nth-child(2)` | 1.00:1 | REAL | sincaja | [claro](evidencia/f3b/cronograma-id-admin-light-campo-sin-caja.png) · [oscuro](evidencia/f3b/cronograma-id-admin-dark-campo-sin-caja.png) |
| 21 | `/cronograma/:id` | admin, coordi | 360 | claro y oscuro | campo-sin-caja (pliegue abierto) | `li:nth-child(5) > label:nth-child(2) > select:nth-child(2)` | 1.00:1 | REAL | sincaja | [claro](evidencia/f3b/cronograma-id-admin-light-campo-sin-caja.png) · [oscuro](evidencia/f3b/cronograma-id-admin-dark-campo-sin-caja.png) |
| 16 | `/cronograma/:id` | admin, coordi | 360 | claro | texto-peso | `details.panel.editor-metadata:nth-child(6) > summary:nth-child(1) > strong:nth-child(1)` | 900 | REAL | peso900 | [claro](evidencia/f3b/cronograma-id-admin-light-texto-peso.png) |
| 35 | `/cronograma/:id/participacion` | admin | 360 | claro | repetido-con-form | `div.shell:nth-child(3) > main.main:nth-child(4) > section.panel.stack:nth-child(4)` | 4 bloques iguales con formulario abierto | REAL | acordeon | [claro](evidencia/f3b/cronograma-id-participacion-admin-light-repetido-con-form.png) |
| 36 | `/cronograma/:id/participacion` | admin | 360 | claro | repetido-con-form | `main.main:nth-child(4) > section.panel.stack:nth-child(5) > div:nth-child(2)` | 4 bloques iguales con formulario abierto | REAL | acordeon | [claro](evidencia/f3b/cronograma-id-participacion-admin-light-repetido-con-form.png) |
| 33 | `/cronograma/:id/participantes` | admin | 360 | claro | elegir-select | `form.auth-form:nth-child(2) > label.field:nth-child(5) > select:nth-child(1)` | 32 opciones | REAL | select | [claro](evidencia/f3b/cronograma-id-participantes-admin-light-elegir-select.png) |
| 27 | `/cronograma/:id/personas` | admin | 360 | claro y oscuro | acento-familias | `a.reunion-row:nth-child(2) > span:nth-child(1) > span.st:nth-child(1)` | 3 familias (amarillo, rojo, verde); esta: amarillo, 19 usos | REAL | acento | [claro](evidencia/f3b/cronograma-id-personas-admin-light-acento-familias.png) · [oscuro](evidencia/f3b/cronograma-id-personas-admin-dark-acento-familias.png) |
| 28 | `/cronograma/:id/personas` | admin | 360 | claro y oscuro | acento-familias | `div:nth-child(3) > p:nth-child(1) > span.pill:nth-child(1)` | 3 familias (amarillo, rojo, verde); esta: verde, 5 usos | REAL | acento | [claro](evidencia/f3b/cronograma-id-personas-admin-light-acento-familias.png) · [oscuro](evidencia/f3b/cronograma-id-personas-admin-dark-acento-familias.png) |
| 31 | `/cronograma/:id/personas` | admin | 360 | claro y oscuro | acento-familias (pliegue abierto) | `a.reunion-row:nth-child(2) > span:nth-child(1) > span.st:nth-child(1)` | 3 familias (amarillo, rojo, verde); esta: amarillo, 21 usos | REAL | acento | [claro](evidencia/f3b/cronograma-id-personas-admin-light-acento-familias.png) · [oscuro](evidencia/f3b/cronograma-id-personas-admin-dark-acento-familias.png) |
| 32 | `/cronograma/:id/personas` | admin | 360 | claro y oscuro | acento-familias (pliegue abierto) | `div:nth-child(3) > p:nth-child(1) > span.pill:nth-child(1)` | 3 familias (amarillo, rojo, verde); esta: verde, 32 usos | REAL | acento | [claro](evidencia/f3b/cronograma-id-personas-admin-light-acento-familias.png) · [oscuro](evidencia/f3b/cronograma-id-personas-admin-dark-acento-familias.png) |
| 29 | `/cronograma/:id/personas` | admin | 360 | claro | elegir-select | `form.auth-form:nth-child(2) > label.field:nth-child(6) > select:nth-child(1)` | 32 opciones | REAL | select | [claro](evidencia/f3b/cronograma-id-personas-admin-light-elegir-select.png) |
| 11 | `/cronograma/catalogos` | admin, coordi | 360 | claro y oscuro | campo-sin-caja | `li.catalog-item:nth-child(1) > form.field-grid:nth-child(1) > input:nth-child(3)` | 1.00:1 | REAL | sincaja | [claro](evidencia/f3b/cronograma-catalogos-admin-light-campo-sin-caja.png) · [oscuro](evidencia/f3b/cronograma-catalogos-admin-dark-campo-sin-caja.png) |
| 12 | `/cronograma/catalogos` | admin, coordi | 360 | claro y oscuro | campo-sin-caja | `li.catalog-item:nth-child(2) > form.field-grid:nth-child(1) > input:nth-child(3)` | 1.00:1 | REAL | sincaja | [claro](evidencia/f3b/cronograma-catalogos-admin-light-campo-sin-caja.png) · [oscuro](evidencia/f3b/cronograma-catalogos-admin-dark-campo-sin-caja.png) |
| 13 | `/cronograma/catalogos` | admin, coordi | 360 | claro y oscuro | campo-sin-caja | `li.catalog-item:nth-child(3) > form.field-grid:nth-child(1) > input:nth-child(3)` | 1.00:1 | REAL | sincaja | [claro](evidencia/f3b/cronograma-catalogos-admin-light-campo-sin-caja.png) · [oscuro](evidencia/f3b/cronograma-catalogos-admin-dark-campo-sin-caja.png) |
| 10 | `/cronograma/catalogos` | admin, coordi | 360 | claro | texto-peso | `summary.catalog-two-line:nth-child(1) > span:nth-child(1) > strong:nth-child(1)` | 900 | REAL | peso900 | [claro](evidencia/f3b/cronograma-catalogos-admin-light-texto-peso.png) |
| 43 | `/en-vivo/:id` | admin, coordi | 360 | claro | texto-peso | `details.live-plan-fold:nth-child(1) > summary:nth-child(1) > strong:nth-child(1)` | 900 | REAL | peso900 | [claro](evidencia/f3b/en-vivo-id-admin-light-texto-peso.png) |
| 100 | `/feedback/admin` | admin | 360 | claro | estructura-enlace-subrayado | `main.main.estandar:nth-child(4) > div.page-heading:nth-child(1) > a:nth-child(2)` | subrayado fuera de <p> | REAL | enlace | [claro](evidencia/f3b/feedback-admin-admin-light-estructura-enlace-subrayado.png) |
| 5 | `/inicio` | admin | 360 | claro y oscuro | acento-familias (pliegue abierto) | `li.tap-row:nth-child(1) > a:nth-child(1) > span.st:nth-child(3)` | 2 familias (amarillo, verde); esta: amarillo, 1 usos | REAL | acento | [claro](evidencia/f3b/inicio-admin-light-acento-familias.png) · [oscuro](evidencia/f3b/inicio-admin-dark-acento-familias.png) |
| 6 | `/inicio` | admin | 360 | claro y oscuro | acento-familias (pliegue abierto) | `details:nth-child(1) > ul.home-chips:nth-child(2) > li.pill:nth-child(1)` | 2 familias (amarillo, verde); esta: verde, 6 usos | REAL | acento | [claro](evidencia/f3b/inicio-admin-light-acento-familias.png) · [oscuro](evidencia/f3b/inicio-admin-dark-acento-familias.png) |
| 44 | `/inicio` | coordi | 360 | claro y oscuro | acento-familias | `section.home-next:nth-child(2) > p:nth-child(2) > span.st:nth-child(1)` | 3 familias (amarillo, rojo, verde); esta: verde, 1 usos | REAL | acento | [claro](evidencia/f3b/inicio-coordi-light-acento-familias.png) · [oscuro](evidencia/f3b/inicio-coordi-dark-acento-familias.png) |
| 1 | `/inicio` | admin, coordi | 360 | claro | estructura-enlace-subrayado (pliegue abierto) | `li.home-meeting-item:nth-child(1) > div:nth-child(2) > a.touch-link:nth-child(1)` | subrayado fuera de <p> | REAL | enlace | [claro](evidencia/f3b/inicio-admin-light-estructura-enlace-subrayado.png) |
| 2 | `/inicio` | admin, coordi | 360 | claro | estructura-enlace-subrayado (pliegue abierto) | `li.home-meeting-item:nth-child(2) > div:nth-child(2) > a.touch-link:nth-child(1)` | subrayado fuera de <p> | REAL | enlace | [claro](evidencia/f3b/inicio-admin-light-estructura-enlace-subrayado.png) |
| 3 | `/inicio` | admin, coordi | 360 | claro | estructura-enlace-subrayado (pliegue abierto) | `li.home-meeting-item:nth-child(3) > div:nth-child(2) > a.touch-link:nth-child(1)` | subrayado fuera de <p> | REAL | enlace | [claro](evidencia/f3b/inicio-admin-light-estructura-enlace-subrayado.png) |
| 4 | `/inicio` | admin | 360 | claro | estructura-enlace-subrayado (pliegue abierto) | `li.home-meeting-item:nth-child(4) > div:nth-child(2) > a.touch-link:nth-child(1)` | subrayado fuera de <p> | REAL | enlace | [claro](evidencia/f3b/inicio-admin-light-estructura-enlace-subrayado.png) |
| 96 | `/material/:id` | admin | 360 | claro | boton-primario-unico | `section.panel.stack:nth-child(4) > form:nth-child(4) > button.button.button-primary:nth-child(5)` | 2 primarios fuera de un formulario abierto | REAL | primario | [claro](evidencia/f3b/material-id-admin-light-boton-primario-unico.png) |
| 92 | `/material/:id` | admin | 360 | claro | estructura-tarjeta-en-tarjeta | `main.main:nth-child(4) > section.panel.stack:nth-child(3) > details.panel:nth-child(6)` | tarjeta dentro de tarjeta | REAL | anidada | [claro](evidencia/f3b/material-id-admin-light-estructura-tarjeta-en-tarjeta.png) |
| 93 | `/material/:id` | admin | 360 | claro | estructura-tarjeta-en-tarjeta | `main.main:nth-child(4) > section.panel.stack:nth-child(3) > details.panel:nth-child(7)` | tarjeta dentro de tarjeta | REAL | anidada | [claro](evidencia/f3b/material-id-admin-light-estructura-tarjeta-en-tarjeta.png) |
| 94 | `/material/:id` | admin | 360 | claro | estructura-tarjeta-en-tarjeta | `main.main:nth-child(4) > section.panel.stack:nth-child(4) > details.panel:nth-child(5)` | tarjeta dentro de tarjeta | REAL | anidada | [claro](evidencia/f3b/material-id-admin-light-estructura-tarjeta-en-tarjeta.png) |
| 95 | `/material/:id` | admin | 360 | claro | estructura-tarjeta-en-tarjeta | `main.main:nth-child(4) > section.panel.stack:nth-child(4) > details.panel:nth-child(6)` | tarjeta dentro de tarjeta | REAL | anidada | [claro](evidencia/f3b/material-id-admin-light-estructura-tarjeta-en-tarjeta.png) |
| 66 | `/mi-area/equipo` | admin | 360 | claro | desborde (pliegue abierto) | `html` | scrollWidth 393 | REAL | desborde | [claro](evidencia/f3b/mi-area-equipo-admin-light-desborde.png) |
| 82 | `/mi-area/equipo` | resp | 360 | claro | desborde (pliegue abierto) | `html` | scrollWidth 377 | REAL | desborde | [claro](evidencia/f3b/mi-area-equipo-resp-light-desborde.png) |
| 63 | `/mi-area/equipo` | admin | 360 | claro | elegir-select | `form:nth-child(3) > label.field:nth-child(4) > select:nth-child(1)` | 22 opciones | REAL | select | [claro](evidencia/f3b/mi-area-equipo-admin-light-elegir-select.png) |
| 64 | `/mi-area/equipo` | admin | 360 | claro | elegir-select | `form:nth-child(2) > label.field:nth-child(3) > select:nth-child(1)` | 20 opciones | REAL | select | [claro](evidencia/f3b/mi-area-equipo-admin-light-elegir-select.png) |
| 61 | `/mi-area/equipo` | admin | 360 | claro | estructura-tarjeta-en-tarjeta | `main.main.estandar:nth-child(4) > section.panel:nth-child(6) > details.panel:nth-child(2)` | tarjeta dentro de tarjeta | REAL | anidada | [claro](evidencia/f3b/mi-area-equipo-admin-light-estructura-tarjeta-en-tarjeta.png) |
| 62 | `/mi-area/equipo` | admin | 360 | claro | estructura-tarjeta-en-tarjeta | `main.main.estandar:nth-child(4) > section.panel:nth-child(6) > details.panel:nth-child(3)` | tarjeta dentro de tarjeta | REAL | anidada | [claro](evidencia/f3b/mi-area-equipo-admin-light-estructura-tarjeta-en-tarjeta.png) |
| 79 | `/mi-area/equipo` | resp | 360 | claro | estructura-tarjeta-en-tarjeta | `main.main.estandar:nth-child(4) > section.panel:nth-child(5) > details.panel:nth-child(2)` | tarjeta dentro de tarjeta | REAL | anidada | [claro](evidencia/f3b/mi-area-equipo-resp-light-estructura-tarjeta-en-tarjeta.png) |
| 80 | `/mi-area/equipo` | resp | 360 | claro | estructura-tarjeta-en-tarjeta | `main.main.estandar:nth-child(4) > section.panel:nth-child(5) > details.panel:nth-child(3)` | tarjeta dentro de tarjeta | REAL | anidada | [claro](evidencia/f3b/mi-area-equipo-resp-light-estructura-tarjeta-en-tarjeta.png) |
| 58 | `/personas/:id` | admin | 360 | claro y oscuro | campo-sin-caja (pliegue abierto) | `form:nth-child(5) > label:nth-child(5) > select:nth-child(1)` | 1.00:1 | REAL | sincaja | [claro](evidencia/f3b/personas-id-admin-light-campo-sin-caja.png) · [oscuro](evidencia/f3b/personas-id-admin-dark-campo-sin-caja.png) |
| 59 | `/personas/:id` | admin | 360 | claro y oscuro | campo-sin-caja (pliegue abierto) | `form:nth-child(5) > label:nth-child(6) > select:nth-child(1)` | 1.00:1 | REAL | sincaja | [claro](evidencia/f3b/personas-id-admin-light-campo-sin-caja.png) · [oscuro](evidencia/f3b/personas-id-admin-dark-campo-sin-caja.png) |
| 60 | `/personas/:id` | admin | 360 | claro | desborde (pliegue abierto) | `html` | scrollWidth 396 | REAL | desborde | [claro](evidencia/f3b/personas-id-admin-light-desborde.png) |
| 57 | `/personas/:id` | admin | 360 | claro | elegir-select | `form:nth-child(3) > label.field:nth-child(5) > select:nth-child(1)` | 32 opciones | REAL | select | [claro](evidencia/f3b/personas-id-admin-light-elegir-select.png) |
| 85 | `/recursos` | admin, coordi | 360 | claro y oscuro | acento-familias (pliegue abierto) | `span.song-row-text:nth-child(2) > span.song-flags:nth-child(3) > span.pill:nth-child(1)` | 2 familias (amarillo, verde); esta: amarillo, 29 usos | REAL | acento | [claro](evidencia/f3b/recursos-admin-light-acento-familias.png) · [oscuro](evidencia/f3b/recursos-admin-dark-acento-familias.png) |
| 86 | `/recursos` | admin, coordi | 360 | claro y oscuro | acento-familias (pliegue abierto) | `div.song-open:nth-child(2) > p.song-flags:nth-child(1) > span.pill:nth-child(1)` | 2 familias (amarillo, verde); esta: verde, 90 usos | REAL | acento | [claro](evidencia/f3b/recursos-admin-light-acento-familias.png) · [oscuro](evidencia/f3b/recursos-admin-dark-acento-familias.png) |
| 87 | `/recursos` | admin | 360 | claro y oscuro | acento-familias | `li.panel.enlaces-meeting:nth-child(1) > div.content-head:nth-child(1) > span.st:nth-child(3)` | 2 familias (amarillo, verde); esta: verde, 6 usos | REAL | acento | [claro](evidencia/f3b/recursos-contenidos-admin-light-acento-familias.png) · [oscuro](evidencia/f3b/recursos-contenidos-admin-dark-acento-familias.png) |
| 88 | `/recursos` | admin | 360 | claro y oscuro | acento-familias | `li.panel.enlaces-meeting:nth-child(2) > div.content-head:nth-child(1) > span.st:nth-child(3)` | 2 familias (amarillo, verde); esta: amarillo, 7 usos | REAL | acento | [claro](evidencia/f3b/recursos-contenidos-admin-light-acento-familias.png) · [oscuro](evidencia/f3b/recursos-contenidos-admin-dark-acento-familias.png) |
| 97 | `/recursos` | coordi | 360 | claro y oscuro | acento-familias | `li.panel.enlaces-meeting:nth-child(1) > div.content-head:nth-child(1) > span.st:nth-child(3)` | 2 familias (amarillo, verde); esta: amarillo, 7 usos | REAL | acento | [claro](evidencia/f3b/recursos-contenidos-coordi-light-acento-familias.png) · [oscuro](evidencia/f3b/recursos-contenidos-coordi-dark-acento-familias.png) |
| 98 | `/recursos` | coordi | 360 | claro y oscuro | acento-familias | `li.panel.enlaces-meeting:nth-child(2) > div.content-head:nth-child(1) > span.st:nth-child(3)` | 2 familias (amarillo, verde); esta: verde, 5 usos | REAL | acento | [claro](evidencia/f3b/recursos-contenidos-coordi-light-acento-familias.png) · [oscuro](evidencia/f3b/recursos-contenidos-coordi-dark-acento-familias.png) |
| 89 | `/repertorio/:id` | admin | 360 | claro y oscuro | acento-familias | `li.panel:nth-child(1) > p.song-marks:nth-child(3) > span.pill:nth-child(1)` | 2 familias (amarillo, verde); esta: verde, 6 usos | REAL | acento | [claro](evidencia/f3b/repertorio-id-admin-light-acento-familias.png) · [oscuro](evidencia/f3b/repertorio-id-admin-dark-acento-familias.png) |
| 90 | `/repertorio/:id` | admin | 360 | claro y oscuro | acento-familias | `li.panel:nth-child(3) > p.song-marks:nth-child(3) > span.pill:nth-child(1)` | 2 familias (amarillo, verde); esta: amarillo, 4 usos | REAL | acento | [claro](evidencia/f3b/repertorio-id-admin-light-acento-familias.png) · [oscuro](evidencia/f3b/repertorio-id-admin-dark-acento-familias.png) |
| 91 | `/repertorio/:id` | admin | 360 | claro | repetido-con-form | `div.stack.repertoire-cards:nth-child(4) > ol.stack:nth-child(2) > li.panel:nth-child(1)` | 4 bloques iguales con formulario abierto | REAL | acordeon | [claro](evidencia/f3b/repertorio-id-admin-light-repetido-con-form.png) |
| 116 | `/reuniones/:id` | anon | 360 | claro | texto-titulo | `div.public-agenda:nth-child(1) > section:nth-child(1) > h2:nth-child(1)` | h2 16px | REAL | h2publico | [claro](evidencia/f3b/reuniones-id-anon-light-texto-titulo.png) |
| 103 | `/administracion/diagnostico` | coordi, resp, integ, pastor, soloVe | 360 | claro | texto-titulo | `main.main.estandar:nth-child(4) > section.panel.empty:nth-child(1) > h1:nth-child(2)` | h1 20px | DUDA | D3 | [claro](evidencia/f3b/administracion-diagnostico-coordi-light-texto-titulo.png) |
| 102 | `/administracion/historial` | coordi, integ, pastor, soloVe | 360 | claro | texto-titulo | `main.main.estandar:nth-child(4) > section.panel.empty:nth-child(1) > h1:nth-child(2)` | h1 20px | DUDA | D3 | [claro](evidencia/f3b/administracion-historial-coordi-light-texto-titulo.png) |
| 104 | `/administracion/iglesia` | coordi, resp, integ, pastor, soloVe | 360 | claro | texto-titulo | `main.main.estandar:nth-child(4) > section.panel.empty:nth-child(1) > h1:nth-child(2)` | h1 20px | DUDA | D3 | [claro](evidencia/f3b/administracion-iglesia-coordi-light-texto-titulo.png) |
| 101 | `/administracion/reportes` | coordi, resp, integ, pastor, soloVe | 360 | claro | texto-titulo | `main.main.estandar:nth-child(4) > section.panel.empty:nth-child(1) > h1:nth-child(2)` | h1 20px | DUDA | D3 | [claro](evidencia/f3b/administracion-reportes-coordi-light-texto-titulo.png) |
| 72 | `/calendario` | coordi | 360 | claro y oscuro | acento-familias | `li.tap-row:nth-child(1) > a:nth-child(1) > span.st:nth-child(3)` | 2 familias (rojo, verde); esta: rojo, 2 usos | DUDA | D5 | [claro](evidencia/f3b/calendario-coordi-light-acento-familias.png) · [oscuro](evidencia/f3b/calendario-coordi-dark-acento-familias.png) |
| 73 | `/calendario` | coordi | 360 | claro y oscuro | acento-familias | `li.tap-row:nth-child(3) > a:nth-child(1) > span.st:nth-child(3)` | 2 familias (rojo, verde); esta: verde, 1 usos | DUDA | D5 | [claro](evidencia/f3b/calendario-coordi-light-acento-familias.png) · [oscuro](evidencia/f3b/calendario-coordi-dark-acento-familias.png) |
| 75 | `/cobertura` | integ, pastor, soloVe | 360 | claro | texto-titulo | `main.main.estandar:nth-child(4) > section.panel.empty:nth-child(1) > h1:nth-child(2)` | h1 20px | DUDA | D3 | [claro](evidencia/f3b/cobertura-integ-light-texto-titulo.png) |
| 76 | `/cobertura/personas` | resp, integ, pastor, soloVe | 360 | claro | texto-titulo | `main.main.estandar:nth-child(4) > section.panel.empty:nth-child(1) > h1:nth-child(2)` | h1 20px | DUDA | D3 | [claro](evidencia/f3b/cobertura-personas-resp-light-texto-titulo.png) |
| 68 | `/cobertura/personas` | admin | 360 | claro | vacio-suelto | `main.main.estandar:nth-child(4) > section.panel:nth-child(7) > p.muted:nth-child(2)` | texto de vacío fuera de EmptyState | DUDA | D2 | [claro](evidencia/f3b/cobertura-personas-admin-light-vacio-suelto.png) |
| 15 | `/cronograma/:id` | admin, coordi | 360 | claro | texto-titulo | `main.main:nth-child(4) > div.editor-mobile-heading:nth-child(2) > h1:nth-child(1)` | h1 20px | DUDA | D1 | [claro](evidencia/f3b/cronograma-id-admin-light-texto-titulo.png) |
| 37 | `/cronograma/:id/cierre` | admin | 360 | claro | vacio-suelto | `main.main:nth-child(4) > section.panel:nth-child(6) > p.muted:nth-child(2)` | texto de vacío fuera de EmptyState | DUDA | D2 | [claro](evidencia/f3b/cronograma-id-cierre-admin-light-vacio-suelto.png) |
| 52 | `/cronograma/:id/cierre` | coordi | 360 | claro | vacio-suelto | `main.main:nth-child(4) > section.panel:nth-child(5) > p.muted:nth-child(2)` | texto de vacío fuera de EmptyState | DUDA | D2 | [claro](evidencia/f3b/cronograma-id-cierre-coordi-light-vacio-suelto.png) |
| 38 | `/cronograma/:id/observacion` | admin, coordi | 360 | claro | vacio-suelto | `main.main:nth-child(4) > section.panel:nth-child(5) > p.muted:nth-child(2)` | texto de vacío fuera de EmptyState | DUDA | D2 | [claro](evidencia/f3b/cronograma-id-observacion-admin-light-vacio-suelto.png) |
| 51 | `/cronograma/:id/participantes` | coordi | 360 | claro | texto-titulo | `main.main:nth-child(4) > section.panel.empty:nth-child(1) > h1:nth-child(2)` | h1 20px | DUDA | D3 | [claro](evidencia/f3b/cronograma-id-participantes-coordi-light-texto-titulo.png) |
| 34 | `/cronograma/:id/participantes` | admin | 360 | claro | vacio-suelto | `main.main:nth-child(4) > section.panel:nth-child(4) > p.muted:nth-child(2)` | texto de vacío fuera de EmptyState | DUDA | D2 | [claro](evidencia/f3b/cronograma-id-participantes-admin-light-vacio-suelto.png) |
| 30 | `/cronograma/:id/personas` | admin | 360 | claro | vacio-suelto | `section:nth-child(19) > section.panel:nth-child(3) > p.muted:nth-child(2)` | texto de vacío fuera de EmptyState | DUDA | D2 | [claro](evidencia/f3b/cronograma-id-personas-admin-light-vacio-suelto.png) |
| 50 | `/cronograma/:id/puestos` | coordi | 360 | claro | texto-titulo | `main.main:nth-child(4) > section.panel.empty:nth-child(1) > h1:nth-child(2)` | h1 20px | DUDA | D3 | [claro](evidencia/f3b/cronograma-id-puestos-coordi-light-texto-titulo.png) |
| 54 | `/cronograma/catalogos` | resp, integ, pastor, soloVe | 360 | claro | texto-titulo | `main.main.estandar:nth-child(4) > section.panel.empty:nth-child(1) > h1:nth-child(2)` | h1 20px | DUDA | D3 | [claro](evidencia/f3b/cronograma-catalogos-resp-light-texto-titulo.png) |
| 53 | `/cronograma/nueva` | integ, pastor, soloVe | 360 | claro | texto-titulo | `main.main.estandar:nth-child(4) > section.panel.empty:nth-child(1) > h1:nth-child(2)` | h1 20px | DUDA | D3 | [claro](evidencia/f3b/cronograma-nueva-integ-light-texto-titulo.png) |
| 67 | `/disponibilidad` | admin, coordi | 360 | claro | vacio-suelto | `main.main:nth-child(4) > section.panel:nth-child(4) > p.muted:nth-child(2)` | texto de vacío fuera de EmptyState | DUDA | D2 | [claro](evidencia/f3b/disponibilidad-admin-light-vacio-suelto.png) |
| 39 | `/en-vivo/:id` | admin, coordi | 360 | claro | texto-titulo | `div.page-heading.live-heading:nth-child(1) > div:nth-child(1) > h1:nth-child(1)` | h1 16px | DUDA | D1 | [claro](evidencia/f3b/en-vivo-id-admin-light-texto-titulo.png) |
| 40 | `/en-vivo/:id` | admin, coordi | 360 | claro | texto-titulo | `div.live-columns:nth-child(1) > section.panel.live-card:nth-child(1) > h2:nth-child(4)` | h2 24px | DUDA | D1 | [claro](evidencia/f3b/en-vivo-id-admin-light-texto-titulo.png) |
| 41 | `/en-vivo/:id` | admin, coordi | 360 | claro | texto-titulo | `section.panel.live-card:nth-child(1) > div.live-people:nth-child(7) > h3:nth-child(1)` | h3 14px | DUDA | D1 | [claro](evidencia/f3b/en-vivo-id-admin-light-texto-titulo.png) |
| 42 | `/en-vivo/:id` | admin, coordi | 360 | claro | texto-titulo | `div.live-columns:nth-child(1) > section.live-after-list:nth-child(2) > h2:nth-child(1)` | h2 14px | DUDA | D1 | [claro](evidencia/f3b/en-vivo-id-admin-light-texto-titulo.png) |
| 105 | `/feedback/admin` | coordi, resp, integ, pastor, soloVe | 360 | claro | texto-titulo | `main.main.estandar:nth-child(4) > section.panel.empty:nth-child(1) > h1:nth-child(2)` | h1 20px | DUDA | D3 | [claro](evidencia/f3b/feedback-admin-coordi-light-texto-titulo.png) |
| 45 | `/inicio` | coordi | 360 | claro y oscuro | acento-familias | `li.tap-row:nth-child(1) > a:nth-child(1) > span.st:nth-child(3)` | 3 familias (amarillo, rojo, verde); esta: rojo, 1 usos | DUDA | D4 | [claro](evidencia/f3b/inicio-coordi-light-acento-familias.png) · [oscuro](evidencia/f3b/inicio-coordi-dark-acento-familias.png) |
| 46 | `/inicio` | coordi | 360 | claro y oscuro | acento-familias | `li.tap-row:nth-child(2) > a:nth-child(1) > span.st:nth-child(3)` | 3 familias (amarillo, rojo, verde); esta: amarillo, 2 usos | DUDA | D4 | [claro](evidencia/f3b/inicio-coordi-light-acento-familias.png) · [oscuro](evidencia/f3b/inicio-coordi-dark-acento-familias.png) |
| 78 | `/mi-area` | pastor, soloVe | 360 | claro | vacio-suelto | `main.main.estandar:nth-child(4) > section.panel:nth-child(1) > p.muted:nth-child(2)` | texto de vacío fuera de EmptyState | DUDA | D2 | [claro](evidencia/f3b/mi-area-pastor-light-vacio-suelto.png) |
| 70 | `/mi-area/equipo` | coordi, integ, pastor, soloVe | 360 | claro | texto-titulo | `main.main.estandar:nth-child(4) > section.panel.empty:nth-child(1) > h1:nth-child(2)` | h1 20px | DUDA | D3 | [claro](evidencia/f3b/mi-area-equipo-coordi-light-texto-titulo.png) |
| 65 | `/mi-area/equipo` | admin | 360 | claro | vacio-suelto | `main.main.estandar:nth-child(4) > section.panel:nth-child(4) > p.muted:nth-child(2)` | texto de vacío fuera de EmptyState | DUDA | D2 | [claro](evidencia/f3b/mi-area-equipo-admin-light-vacio-suelto.png) |
| 81 | `/mi-area/equipo` | resp | 360 | claro | vacio-suelto | `main.main.estandar:nth-child(4) > section.panel:nth-child(3) > p.muted:nth-child(2)` | texto de vacío fuera de EmptyState | DUDA | D2 | [claro](evidencia/f3b/mi-area-equipo-resp-light-vacio-suelto.png) |
| 74 | `/mi-servicio` | integ, pastor, soloVe | 360 | claro | vacio-suelto | `main.main.estandar:nth-child(4) > section.panel:nth-child(7) > p.muted:nth-child(2)` | texto de vacío fuera de EmptyState | DUDA | D2 | [claro](evidencia/f3b/mi-servicio-integ-light-vacio-suelto.png) |
| 83 | `/mi-servicio` | resp | 360 | claro | vacio-suelto | `main.main.estandar:nth-child(4) > section.panel:nth-child(8) > p.muted:nth-child(2)` | texto de vacío fuera de EmptyState | DUDA | D2 | [claro](evidencia/f3b/mi-servicio-resp-light-vacio-suelto.png) |
| 106 | `/notas/:id` | coordi | 360 | claro | texto-titulo | `main.main:nth-child(4) > section.panel.empty:nth-child(1) > h1:nth-child(2)` | h1 20px | DUDA | D3 | [claro](evidencia/f3b/notas-id-coordi-light-texto-titulo.png) |
| 77 | `/personas` | pastor, soloVe | 360 | claro | texto-titulo | `main.main.estandar:nth-child(4) > section.panel.empty:nth-child(1) > h1:nth-child(2)` | h1 20px | DUDA | D3 | [claro](evidencia/f3b/personas-pastor-light-texto-titulo.png) |
| 107 | `/avisos` | admin, coordi, integ | 360 | claro | texto-titulo | `main.main.estandar:nth-child(4) > section.notice-group:nth-child(3) > h2:nth-child(1)` | h2 14px | FALSO + | F5 | [claro](evidencia/f3b/avisos-admin-light-texto-titulo.png) |
| 108 | `/avisos` | admin | 360 | claro | texto-titulo | `main.main.estandar:nth-child(4) > section.notice-group:nth-child(4) > h2:nth-child(1)` | h2 14px | FALSO + | F5 | [claro](evidencia/f3b/avisos-admin-light-texto-titulo.png) |
| 111 | `/confirmaciones` | admin | 360 | claro y oscuro | acento-familias | `section.panel.person-card:nth-child(21) > div.person-head:nth-child(1) > span.pill:nth-child(2)` | 2 familias (amarillo, rojo); esta: rojo, 1 usos | FALSO + | F2 | [claro](evidencia/f3b/confirmaciones-admin-light-acento-familias.png) · [oscuro](evidencia/f3b/confirmaciones-admin-dark-acento-familias.png) |
| 26 | `/cronograma/:id/personas` | admin | 360 | claro y oscuro | acento-familias | `div.vista-personas-reunion:nth-child(1) > section.people-summary:nth-child(3) > span.st:nth-child(2)` | 3 familias (amarillo, rojo, verde); esta: rojo, 2 usos | FALSO + | F2 | [claro](evidencia/f3b/cronograma-id-personas-admin-light-acento-familias.png) · [oscuro](evidencia/f3b/cronograma-id-personas-admin-dark-acento-familias.png) |
| 22 | `/cronograma/:id/personas` | admin | 360 | claro | texto-titulo | `div.vista-personas-reunion:nth-child(1) > section:nth-child(6) > h2.reunion-kicker:nth-child(1)` | h2 14px | FALSO + | F5 | [claro](evidencia/f3b/cronograma-id-personas-admin-light-texto-titulo.png) |
| 23 | `/cronograma/:id/personas` | admin | 360 | claro | texto-titulo | `main.main:nth-child(4) > div.vista-personas-reunion:nth-child(1) > h2.reunion-kicker:nth-child(8)` | h2 14px | FALSO + | F5 | [claro](evidencia/f3b/cronograma-id-personas-admin-light-texto-titulo.png) |
| 24 | `/cronograma/:id/personas` | admin | 360 | claro | texto-titulo | `div.vista-personas-reunion:nth-child(1) > section:nth-child(18) > h2.reunion-kicker:nth-child(1)` | h2 14px | FALSO + | F5 | [claro](evidencia/f3b/cronograma-id-personas-admin-light-texto-titulo.png) |
| 25 | `/cronograma/:id/personas` | admin | 360 | claro | texto-titulo | `div.vista-personas-reunion:nth-child(1) > section:nth-child(19) > h2.reunion-kicker:nth-child(1)` | h2 14px | FALSO + | F5 | [claro](evidencia/f3b/cronograma-id-personas-admin-light-texto-titulo.png) |
| 14 | `/cronograma/catalogos` | admin | 360 | claro | elegir-select (pliegue abierto) | `form.field-grid:nth-child(4) > label.field:nth-child(5) > select:nth-child(2)` | 20 opciones | FALSO + | F4 | [claro](evidencia/f3b/cronograma-catalogos-admin-light-elegir-select.png) |
| 49 | `/cronograma/catalogos` | coordi | 360 | claro | elegir-select (pliegue abierto) | `form.field-grid:nth-child(4) > label.field:nth-child(5) > select:nth-child(2)` | 19 opciones | FALSO + | F4 | [claro](evidencia/f3b/cronograma-catalogos-coordi-light-elegir-select.png) |
| 113 | `/demo/editor` | admin, coordi | 360 | claro | texto-peso | `details.panel.editor-metadata:nth-child(5) > summary:nth-child(1) > strong:nth-child(1)` | 900 | FALSO + | F6 | [claro](evidencia/f3b/demo-editor-admin-light-texto-peso.png) |
| 112 | `/demo/editor` | admin, coordi | 360 | claro | texto-titulo | `main.main:nth-child(4) > div.editor-mobile-heading:nth-child(1) > h1:nth-child(1)` | h1 20px | FALSO + | F6 | [claro](evidencia/f3b/demo-editor-admin-light-texto-titulo.png) |
| 114 | `/ingresar` | anon | 360 | claro | estructura-enlace-subrayado | `div.auth-links:nth-child(3) > span.muted:nth-child(1) > a:nth-child(1)` | subrayado fuera de <p> | FALSO + | F7 | [claro](evidencia/f3b/ingresar-anon-light-estructura-enlace-subrayado.png) |
| 0 | `/inicio` | admin | 360 | claro | texto-titulo | `section.inicio-group:nth-child(2) > div.home-next.inicio-respond:nth-child(2) > h3:nth-child(2)` | h3 20px | FALSO + | F1 | [claro](evidencia/f3b/inicio-admin-light-texto-titulo.png) |
| 55 | `/inicio` | pastor | 360 | claro | texto-titulo | `section.inicio-group:nth-child(2) > div.panel.home-step:nth-child(2) > h3:nth-child(2)` | h3 20px | FALSO + | F1 | [claro](evidencia/f3b/inicio-pastor-light-texto-titulo.png) |
| 56 | `/inicio` | soloVe | 360 | claro | texto-titulo | `section.inicio-group:nth-child(2) > div.panel.home-step:nth-child(2) > h3:nth-child(1)` | h3 20px | FALSO + | F1 | [claro](evidencia/f3b/inicio-soloVe-light-texto-titulo.png) |
| 84 | `/recursos` | admin, coordi | 360 | claro y oscuro | campo-sin-caja | `main.main.estandar:nth-child(4) > form.song-search:nth-child(4) > input:nth-child(3)` | 1.00:1 | FALSO + | F3 | [claro](evidencia/f3b/recursos-admin-light-campo-sin-caja.png) · [oscuro](evidencia/f3b/recursos-admin-dark-campo-sin-caja.png) |

### Muestra de 5 dudas en pantallas sin fallas

| Pantalla · rol | Duda | Clasificación | Evidencia |
|---|---|---|---|
| `/cronograma/:id/resumen` · admin | 9 pastillas de 30 px | REAL (la regla dice 24) | [captura](evidencia/f3b/cronograma-id-resumen-admin-light-duda.png) · [salida](evidencia/f3b/muestras.jsonl) |
| `/cronograma/:id/ver` · coordi | Pastilla «Mi equipo» de 30 px | REAL | [captura](evidencia/f3b/cronograma-id-ver-coordi-light-duda-abierto.png) · [salida](evidencia/f3b/sondeo-dudas-coordi.txt) |
| `/cronograma/:id/equipos/:id` · admin | Explicación de 128 caracteres a la vista | REAL | [captura](evidencia/f3b/cronograma-id-equipos-id-admin-light-duda.png) |
| `/pedidos` · admin | Primarios «+ Pedido» y «Responder» | FALSO + (acción de cabecera y envío de un formulario) | [captura](evidencia/f3b/pedidos-admin-light-duda.png) |
| `/notas` · coordi | Primario «+ Nota» | FALSO + (acción de cabecera) | [captura](evidencia/f3b/notas-coordi-light-duda-abierto.png) |

### Muestra de control: 6 pantallas sin fallas en F3a

Medidas: [muestras.jsonl](evidencia/f3b/muestras.jsonl) (desborde a 360/768/1280, reglas a 360), [control-aire-contraste.txt](evidencia/f3b/control-aire-contraste.txt), [sondeo-control.txt](evidencia/f3b/sondeo-control.txt), [muestra-aire-extra.txt](evidencia/f3b/muestra-aire-extra.txt). `medir-aire.mjs` no devolvió huecos para `/registro` ni `/compartir` en la primera corrida: no cuenta como aprobado.

| Pantalla · rol | Qué se encontró | Capturas |
|---|---|---|
| `/cuenta` · admin | «Cambiar foto» es un `button.link-action` subrayado (enlace suelto). El correo se parte a mitad de palabra. Huecos correctos (16/8/16). | [claro](evidencia/f3b/cuenta-admin-light-control.png) · [oscuro](evidencia/f3b/cuenta-admin-dark-control.png) |
| `/mas` · resp | 24 px entre grupos (la regla dice 32 entre grupos, 8 dentro). Rótulos de grupo en 20 px, no en el estilo de rótulo (revisar). | [claro](evidencia/f3b/mas-resp-light-control.png) · [oscuro](evidencia/f3b/mas-resp-dark-control.png) |
| `/respuestas` · integ | Ninguna pestaña marcada como activa (`aria-current` nulo en las tres, borde transparente). El estado vacío pone título y línea lado a lado y suma una segunda línea. | [claro](evidencia/f3b/respuestas-integ-light-control.png) · [oscuro](evidencia/f3b/respuestas-integ-dark-control.png) |
| `/cronograma/:id/compartir` · admin | «Volver» pegado al título (0 px) y con «‹» en vez de «←». | [claro](evidencia/f3b/cronograma-id-compartir-admin-light-control.png) · [oscuro](evidencia/f3b/cronograma-id-compartir-admin-dark-control.png) |
| `/cronograma/:id/en-vivo` · coordi | Cabecera → momentos: 24 px (debería 16); luego huecos de 12. «Abrir en vivo ›» es una acción como texto suelto dentro de la tarjeta. | [claro](evidencia/f3b/cronograma-id-en-vivo-coordi-light-control.png) · [oscuro](evidencia/f3b/cronograma-id-en-vivo-coordi-dark-control.png) |
| `/registro` · anónimo | «‹ Ingresar» no usa el chip `.back-link` (usa `.auth-back`), 0 px con el título. Nada más. | [claro](evidencia/f3b/registro-anon-light-control.png) · [oscuro](evidencia/f3b/registro-anon-dark-control.png) |

**Visto además, fuera de la muestra de control** (no está en los 117):

- `/cronograma/:id/resumen`: «Crítico», «Requerido» y «Pendiente» en verde (`data-tone` ausente). El chequeo lo aprueba porque es «una sola familia». [captura](evidencia/f3b/cronograma-id-resumen-admin-light-duda.png)
- `/pedidos` y `/notas`: 0 px entre los chips de filtro y la primera tarjeta (debería 16). [salida](evidencia/f3b/muestra-aire-extra.txt)
- `/recursos`: «Elegir otra reunión…» y «Canciones →» subrayados. [canciones](evidencia/f3b/recursos-admin-light-acento-familias.png) · [contenidos](evidencia/f3b/recursos-contenidos-admin-light-acento-familias.png)

**Puntos ciegos del chequeo** (para una próxima corrida): solo mira subrayado en `<a>`; solo reconoce «volver» si empieza con «←»; una pantalla toda verde pasa «acento»; excluye 404 solo por el título de la pestaña.

## (b) Pantallas de formato distinto (inventario §5)

| Pantallas | Por qué no entran hoy | Fallas reales / dudas vistas |
|---|---|---|
| `/inicio`, `/cronograma/:id/personas` | Clase propia (son el origen del Estándar). | Sí: acento y enlaces en Inicio; acento y selector en Personas. |
| Editor `/cronograma/:id`, `/en-vivo/:id` | Afuera a propósito (DESIGN.md: layout propio). | Reales: campos sin caja, peso 900. Dudas: tamaños de título (D1). |
| Subrutas de reunión: `ver`, `puestos`, `participantes`, `participacion`, `resumen`, `cierre`, `en-vivo`, `observacion`, `compartir`, `equipos/:id` | No están en `pantalla-estandar.ts`; DESIGN.md no dice por qué. | Acordeón, selectores, verde en Resumen, huecos. |
| `/material/:id` | No está en la lista, aunque `/repertorio/:id` (hermana) sí. | Reales: tarjeta anidada y primario repetido. |
| `/notas/:id`, `/disponibilidad`, `/confirmaciones` | No están en la lista (las dos últimas solo dibujan en algunos casos). | Acento en Confirmaciones. |
| Ingreso y cuenta pendiente, `/unirse` | Usan el armazón de autenticación. | «Volver» distinto en Registro. |
| `/`, `/reuniones/:id` | Agenda pública, otro encabezado. | Rótulo y `h2` fuera de escala. |
| `/demo/*` | Herramientas internas. | No se cuentan. |

Detalle de rutas en [01-inventario.md §5](../archivo/auditoria-pantallas/01-inventario.md). **Pregunta: ¿estas pantallas entran al Estándar?** Recomiendo: sí las subrutas de reunión, `/material/:id`, `/notas/:id` y `/confirmaciones`; editor y En vivo mantienen layout propio pero cumplen color, campos y enlaces; auth y agenda pública, solo esas mismas reglas básicas.

## (c) Dudas de diseño para decidir

| # | Duda | Filas | Recomendación |
|---|---|---|---|
| D1 | Editor (`h1` 20) y En vivo (`h1` 16, `h2` 24, `h3` 14) usan tamaños propios. | 15, 39–42 | Anotar la excepción en DESIGN.md; no forzar 28/20/16. |
| D2 | Sección con título y una línea gris «No hay…»: la regla exige `EmptyState`, pero meterlo ahí daría tarjeta dentro de tarjeta. | 30, 34, 37, 38, 52, 65, 67, 68, 74, 78, 81, 83 | Permitir «título de tarjeta + una línea gris» como estado vacío de sección; `EmptyState` para la pantalla entera (la fila 78 es el único caso dudoso de pantalla entera). |
| D3 | «No encontramos esta página» usa `h1` de 20 (tamaño de `EmptyState`) y no 28. | 50, 51, 53, 54, 70, 75–77, 101–106 | Dejar 20 y anotarlo como excepción. |
| D4 | «Requerido» (amarillo) y «Crítico» (rojo) son «el acento permitido», pero son dos familias. | 45, 46 | Permitir ambos como una sola escala de urgencia; todo lo demás en gris. |
| D5 | Cobertura en porcentaje usa rojo y verde como semáforo. | 72, 73 | Rojo solo para lo incompleto; 100 % en gris. |

Otras preguntas menores: ¿«‹ destino» (como está hoy) o «← destino» (como dice DESIGN.md)? Recomiendo documentar el ícono «‹». Coordinación recibe «No encontramos esta reunión» en `puestos` y `participantes` de una reunión que sí ve en otras pantallas (filas 50, 51): conviene verificar si el permiso es intencional (no se investigó).

## (d) Lo NO cubierto

- **Anchos:** las 117 fallas se miraron solo a 360 px. 768 y 1280 solo en las 11 pantallas de las muestras y solo para desborde.
- **Tema oscuro:** capturado para acento y campo sin caja; las demás reglas, solo claro. Contraste de texto medido en esta fase únicamente en las 6 de control.
- **Roles:** Coord-R sin medir. Resp, Integ, Pastor y Solo ve usan la organización vacía «Demostración»; sus pantallas con datos no se vieron.
- **Un rol por hallazgo:** cada fila se verificó con un rol representativo, no con todos los que lista.
- **Dudas:** de las 105 de F3a se revisaron solo las 5 de la muestra. Las dudas de pantallas con fallas no se clasificaron.
- **Estados:** sin error/carga fallida, sin conexión, enlaces reales de correo (`/actualizar-clave`, `/confirmar-enlace`), ingreso con Google, invitaciones. Los pliegues se abrieron para ubicar el hallazgo; no se probaron envíos de formularios.
- **Reglas no medibles:** foco, teclado, lector de pantalla, textos, y `npm run build` no se evaluaron.
- **Datos:** base local; cantidades y largos dependen de la organización «Pasada».

## (e) Las 10 pantallas más largas (360 px) para revisar una a una

Medidas y causas de [03-largo-pantallas.md](../archivo/auditoria-pantallas/03-largo-pantallas.md) (F2, no se volvieron a medir). Las filas 6 y 9 son redirecciones a Recursos.

| # | Pantalla | Alto (px) | Causa probable |
|---|---|---|---|
| 1 | `/cronograma/:id/personas` | 14261 | Una fila por persona/puesto con su formulario: 140 pliegues, 129 campos. |
| 2 | `/demo/sistema` | 10073 | Herramienta interna con 28 paneles; se puede ignorar. |
| 3 | `/cronograma/:id/puestos` | 9732 | «Responsables de actividades», «Música» y un panel por equipo; 66 pliegues. |
| 4 | `/confirmaciones` | 8220 | Una tarjeta por persona (15), sin agrupar. |
| 5 | `/recursos` | 5025 | Lista de 60 canciones sin paginación. |
| 6 | `/canciones` → `/recursos` | 5025 | La misma lista. |
| 7 | `/mi-area/equipo` | 4782 | Personas, invitar, pedir y nombrar apilados. |
| 8 | `/repertorio/:id` | 4764 | 4 tarjetas de canción con todos los formularios abiertos (ver fila 91). |
| 9 | `/cronograma/contenidos` → `/recursos?tab=contenidos` | 4628 | Una tarjeta por reunión (13), sin corte. |
| 10 | `/cronograma` | 3581 | 20 reuniones apiladas, sin corte por mes ni «ver más». |
