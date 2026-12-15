# Plan: dónde va la cobertura y dónde se saca (15/12/2026)

**Estado:** propuesta del asistente, **sin aprobar y sin construir**. Se retoma cuando haya presupuesto. Salió de leer el código; falta abrir cada pantalla con cada rol antes de borrar nada.

## El problema

Un solo dato, «qué falta para la próxima reunión y quién lo resuelve», se muestra de ocho formas (barra, caras, fichas de equipo, círculos con número, porcentaje, línea de estado, dos matrices). Cada pantalla lo cuenta distinto. La cobertura debe aparecer donde alguien puede actuar, una vez, y con el mismo texto.

## Dónde sobra (a sacar, con lo que hay hoy)

| # | Lugar | Qué es | Propuesta |
|---|---|---|---|
| 1 | Reuniones, vistas Calendario y Lista (`MonthCoverage` en `src/components/meeting-views.tsx`, usado en `cronograma/page.tsx` y `calendario/page.tsx`) | Bloque «Cobertura del mes» con Puestos y Personas; es navegación con forma de selector, repetido en las dos vistas | **Sacar.** El acceso pasa al menú «···» de Reuniones, solo para quien ve la matriz. Cambia la decisión del 10/12/2026 (cobertura a un toque). |
| 2 | `/cobertura` y `/cobertura/personas` con `CoverageTabs` (`src/components/coverage-tabs.tsx`) | Dos pantallas de matriz con pestañas Calendario, Puestos y Personas | **Unir** en una sola vista de Producción y Admin. «Personas» (a quién poner en un hueco) ya vive dentro del hueco de la reunión. |
| 3 | Dentro de una reunión: `positions-coverage.tsx` (barra «3 de 5»), `personas-summary.tsx` (caras), `status-line.tsx`, ficha de `cronograma-faces.tsx` | La cobertura dicha cuatro veces | **Dejar** la línea de estado (abre «qué falta y dónde arreglarlo») y la ficha de la lista. **Revisar** si la barra y el resumen de caras sirven a otro rol antes de quitarlos. |
| 4 | `administracion/reportes/page.tsx` | Porcentaje y tabla «Cobertura por equipo», a posteriori | **Dejar** como informe; que no parezca herramienta de trabajo y no repita el número de otra pantalla. |
| 5 | `calendar-month.tsx` | Texto de cobertura de puestos requeridos del mes | **Revisar** si el rol lo necesita; el estado se lee en texto (decisión 10/12). |

## Dónde ponerla (lo útil)

1. **Inicio del Responsable y de quien coordina:** una tarjeta con la próxima reunión. «Faltan 2: Cámara, Voz»; cada falta lleva a asignarla. Si está cubierto, una línea. Ya existe «Falta para el domingo» (`meeting-missing.ts`, `home-team.ts`); **falta comprobar** si el Inicio de esos roles muestra la cobertura de su equipo.
2. **Avisos:** que avise cuando alguien confirmado se baja. Es cobertura en riesgo y no hay que ir a buscarla.
3. **Producción y Admin:** una sola vista, desde el menú «···» de Reuniones. Mejor una lista de reuniones de las próximas semanas con huecos, ordenada por urgencia, que una matriz de círculos (a 360 px se lee mal).
4. **Equipo (Mi área):** se mantiene la próxima reunión con lo que falta.
5. **Integrante:** no ve cobertura, solo su respuesta.

## Orden sugerido (cada paso se muestra antes de tocar código)

1. Revisión de flujo con cada rol: qué ve hoy cada uno y en cuántos lugares.
2. Wireframe de Reuniones (ya hecho en el lienzo de «antes y después», lámina «Reuniones») y de Inicio.
3. Sacar «Cobertura del mes» de Reuniones y llevar el acceso al menú «···».
4. Tarjeta de cobertura en Inicio.
5. Unir las dos matrices y decidir la lista por urgencia.
6. Aviso de baja de confirmado.
7. Limpiar los duplicados de dentro de la reunión (punto 3).

## Riesgos

- No cambia ningún permiso, pero quitar accesos cambia hábitos de Producción y Admin: avisar antes.
- Pasar Puestos y Personas al menú los deja a dos toques en vez de uno.
- No hay medición de uso real; la propuesta es criterio, no datos.
