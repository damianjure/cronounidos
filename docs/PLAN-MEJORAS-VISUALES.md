# Plan: mejoras visuales (07/12/2026)

Quince mejoras visuales elegidas por el propietario sobre el lienzo [Crono Unidos — 8 mejoras visuales](https://claude.ai/artifact/11UrTxf9grpV6zmn3vY7pJ), donde cada una se compara con la pantalla actual («Hoy» frente a «Propuesta», a 360 px).

**Estado: aprobado el 07/12/2026.** Se aprobaron todas las opciones menos la 9 (marca propia), que el propietario hará más adelante. Ninguna necesita librerías nuevas.

## 1. Lo aprobado

| # | Mejora | Dónde |
|---|---|---|
| 1 | Inicio: la tarjeta de énfasis muestra la próxima reunión, qué te toca y a qué hora llegar; el resto pasa a una lista | `src/components/inicio/*` |
| 2 | Cabecera de la reunión: título 32/800, horario en números tabulares, estado con punto y acciones en una fila | `src/components/meeting/status-line.tsx`, `meeting-back.tsx` |
| 3 | Programa como línea de tiempo: la altura sigue la duración y una barra muestra cuánto está armado | programa de la reunión |
| 4 | Un color por equipo, siempre acompañado de su nombre | tokens `--team-*` y pastillas de equipo |
| 5 | Listas agrupadas por día en una superficie (Avisos) | `/avisos`, `/respuestas` |
| 6 | Una sola fila de pestañas en la reunión; los filtros pasan a chips; menú inferior con la sección activa marcada | `src/components/meeting/meeting-nav.tsx`, `.meeting-tabs` |
| 7 | Cobertura con anillo de progreso, caras y huecos por cada lugar libre | `team-faces.tsx`, `personas-summary.tsx` |
| 8 | Vivo de escenario: Ahora en grande, tiempo restante en 64 px con barra, Sigue con su nota | `src/components/live/live-console.tsx`, `stage-controls.tsx` |
| 10 | Tarjeta de énfasis en oscuro: marino con borde en lugar de `#b4c2d6` | `.dark` en `tokens.css` |
| 11 | Menos etiquetas en mayúscula: títulos de sección 18/800 con la acción a la derecha | regla nueva en DESIGN.md |
| 12 | Tres niveles de botón: principal, secundario y de texto; «volver» siempre de texto | `src/components/ui/button.tsx` (cva) |
| 13 | Un tono por persona en los avatares, calculado a partir del id | `src/components/avatar.tsx`, `.avatar` |
| 14 | Vacíos con ícono, pista y acción; esqueletos con la forma de la tarjeta real | `empty-state.tsx`, `page-skeleton.tsx`, `ui/skeleton.tsx` |
| 15 | La respuesta aparece en el botón: «✓ Confirmado» con «Deshacer»; el toast queda para lo que pasa en otro lado | confirmar turno (`useOptimistic` de React 19) |
| 16 | Agenda pública con cabecera marino, serie, fecha y programa público visible | `src/components/public-agenda.tsx`, `src/components/agenda/*` |

## 2. Reglas de cada etapa

- Antes de tocar una pantalla: **Revisión de flujo** de DESIGN.md (entradas, repetidos, permisos por rol). Si hay hallazgos, se muestran antes de cambiar código.
- Colores solo en `src/app/tokens.css`, en claro y en oscuro, con contraste AA. `globals.css` se edita en bloques chicos, sin `prettier --write`.
- Para medir: `node scripts/medir-aire.mjs` a 360 px en claro y oscuro, `node scripts/auditar-diseno.mjs` y una mirada a **1280 px**. Los dibujos se hicieron solo a 360 px y el escritorio ya tuvo problemas de diseño.
- DESIGN.md se actualiza en el mismo commit que el cambio: lo aprobado pasa a vigente cuando se construye.
- `npm run check` en cada etapa y `npm run build` antes de fusionar. La e2e completa se corre una sola vez, al final.

## 3. Etapas

| Etapa | Contenido | Por qué en este orden |
|---|---|---|
| E1 · Base | 10 (oscuro), 12 (botones), 13 (avatares), tokens `--team-*` de la 4, regla de la 11 en DESIGN.md | Las pantallas se apoyan en esto; arreglarlo primero evita rehacerlas |
| E2 · Piezas compartidas | 14 (vacíos y esqueletos), patrón de lista agrupada de la 5, 15 (respuesta en el botón) | Son componentes que usan muchas pantallas |
| E3 · Inicio | 1, con la 11 aplicada | Es la pantalla que más se ve |
| E4 · La reunión | 6, después 2 y 3 | La 6 cambia la navegación: es la de más riesgo y va primero |
| E5 · Personas y cobertura | 7, con los colores de la 4 | Usa los avatares de E1 |
| E6 · Avisos | 5 | Lista agrupada de E2 |
| E7 · Vivo | 8 | Va aparte: se prueba con una reunión en curso |
| E8 · Agenda pública | 16 | Comprobar que el anónimo sigue viendo solo lo público |
| E9 · Cierre | Escritorio a 1280 px en todas las pantallas tocadas, e2e completa y publicación | Después corresponde la [revisión final en el celular](PLAN-REVISION-FINAL.md), que así revisa el aspecto definitivo |

## 4. Decisiones abiertas (se preguntan al llegar a la etapa)

1. **Color de los equipos (E1).** Los equipos los crea cada iglesia y la tabla no tiene color. Recomendado: 6 tonos fijos asignados a partir del id del equipo, sin migración. Alternativa: que Admin elija el color, lo que requiere migración y pantalla.
2. **Vivo siempre oscuro (E7).** El dibujo lo propone oscuro aunque la app esté en claro. Hay que confirmarlo con una prueba real en el salón.
3. **Reunión con una sola fila de pestañas (E4).** Preparar, En vivo y Cierre hoy son rutas. Juntarlas con Programa y Personas exige revisar qué ve cada rol, para no mostrar una pestaña vacía.

## 5. Fuera de este plan

- 9 · Marca propia (logo, nombre «Crono Unidos» en todos lados, ícono de la app): la hace el propietario más adelante.
