# Plan: dónde va la cobertura y dónde se saca (15/12/2026)

**Estado:** propuesta del asistente, **sin construir**. Revisado contra el código el 21/12/2026: dos de los cambios ya estaban hechos y el plan no lo decía.

## Dónde quedamos (leer esto primero al retomar)

| Paso | Estado | Cómo quedó |
|---|---|---|
| Reuniones: sacar «Cobertura del mes» | ✔ **Hecho en su mayor parte** (tanda 7 del plan UI/UX, 18/12/2026, commit `43b9963`) | La Lista ya no la muestra y el selector es uno solo: «Próximas · Mías · Historial». Queda solo en Calendario, **a propósito** (decisión del 18/12: la cobertura del mes vive en la vista del mes). El propietario aprobó el wireframe el 21/12, pero no se toca: sacarla de Calendario revertiría esa decisión para ahorrar una fila. |
| Aviso cuando un confirmado se baja | ✔ **Ya existía** | El disparador `notify_unavailable_response` (migración `20261022120100`, con motivo desde `20261028090300`) avisa cuando una asignación pasa a «no puede», también si antes estaba confirmada. Le llega al Responsable del equipo (`assign` de ese equipo) y a quien planifica o administra (`private.planner_recipients`), y también por correo. Dice «Pedro respondió que no puede · Cámara · dom 20 dic · Motivo: …» con el botón «Reemplazar», que abre el puesto. El «antes» del wireframe («nadie se entera») estaba mal y se corrigió en el lienzo. |
| Mejora opcional del aviso | ☐ Sin aprobar | Distinguir «se bajó» (ya había confirmado) de «respondió que no puede». Pide una migración nueva que agregue el estado anterior al aviso. Vale poco salvo que se hayan pasado bajas por alto. |
| Tarjeta de cobertura en Inicio del Responsable | ✔ **Ya existía** (comprobado en el código el 21/12/2026) | El Responsable de un equipo (que no es de Programa) ve en Inicio cómo está su equipo para la próxima reunión que tiene huecos: «Falta Cámara» / «Faltan Cámara, Voz y 1 más» o «Puestos cubiertos», y quién se bajó (`inicio/page.tsx` con `coverage_matrix` y `nextTeamStaffing`; texto en `missingLine`, `src/lib/home-team.ts`; ajuste en `f23db4e`). Quien arma reuniones ve en Inicio la lista «Falta» de la próxima reunión, cada falta con su enlace para resolverla (Boceto F, `loadMissing`). No hay que construir la tarjeta. Lo único abierto (sin aprobar) es la mejora del tablero «Inicio» del lienzo: cuando una misma persona ve la tarjeta del equipo y la lista «Falta», unirlas en un solo bloque. |
| Unir las matrices en una lista por urgencia | ✔ Aprobado y en construcción (21/12/2026) | Revisión de flujo por rol hecha el 21/12/2026: «Puestos» y «Personas» pasan a una sola vista «Cobertura»; la gente por estado se muda a Personas de la reunión («Quién está libre»). Sin selector «Próximas 4 semanas / Mes»: queda el mes con flechas. Tareas en `odd/tasks/cobertura-unificada.md`. |
| Limpiar lo repetido dentro de la reunión | ☐ Sin aprobar | Solo después de la revisión de flujo con cada rol: no se comprobó que ningún rol use la barra «3 de 5» ni las caras. |

**Lo siguiente:** la unión de las matrices está en construcción (`odd/tasks/cobertura-unificada.md`). Quedan dos ideas sin aprobar: unir en Inicio la tarjeta del equipo y la lista «Falta» cuando alguien ve las dos, y limpiar lo repetido dentro de la reunión. Las dos piden antes la revisión de flujo con cada rol; ninguna es urgente.

## El problema

Un solo dato, «qué falta para la próxima reunión y quién lo resuelve», se muestra de ocho formas (barra, caras, fichas de equipo, círculos con número, porcentaje, línea de estado, dos matrices). Cada pantalla lo cuenta distinto. La cobertura debe aparecer donde alguien puede actuar, una vez, y con el mismo texto.

## Dónde sobra (a sacar, con lo que hay hoy)

| # | Lugar | Qué es | Propuesta |
|---|---|---|---|
| 1 | ✔ (Lista, 18/12; Calendario se queda) Reuniones, vistas Calendario y Lista (`MonthCoverage` en `src/components/meeting-views.tsx`, usado en `cronograma/page.tsx` y `calendario/page.tsx`) | Bloque «Cobertura del mes» con Puestos y Personas; es navegación con forma de selector, repetido en las dos vistas | **Sacar.** El acceso pasa al menú «···» de Reuniones, solo para quien ve la matriz. Cambia la decisión del 10/12/2026 (cobertura a un toque). |
| 2 | `/cobertura` y `/cobertura/personas` con `CoverageTabs` (`src/components/coverage-tabs.tsx`) | Dos pantallas de matriz con pestañas Calendario, Puestos y Personas | **Unir** en una sola vista de Producción y Admin. «Personas» (a quién poner en un hueco) ya vive dentro del hueco de la reunión. |
| 3 | Dentro de una reunión: `positions-coverage.tsx` (barra «3 de 5»), `personas-summary.tsx` (caras), `status-line.tsx`, ficha de `cronograma-faces.tsx` | La cobertura dicha cuatro veces | **Dejar** la línea de estado (abre «qué falta y dónde arreglarlo») y la ficha de la lista. **Revisar** si la barra y el resumen de caras sirven a otro rol antes de quitarlos. |
| 4 | `administracion/reportes/page.tsx` | Porcentaje y tabla «Cobertura por equipo», a posteriori | **Dejar** como informe; que no parezca herramienta de trabajo y no repita el número de otra pantalla. |
| 5 | `calendar-month.tsx` | Texto de cobertura de puestos requeridos del mes | **Revisar** si el rol lo necesita; el estado se lee en texto (decisión 10/12). |

## Dónde ponerla (lo útil)

1. ✔ Ya existe (ver «Dónde quedamos»). **Inicio del Responsable y de quien coordina:** una tarjeta con la próxima reunión. «Faltan 2: Cámara, Voz»; cada falta lleva a asignarla. Si está cubierto, una línea. Ya existe «Falta para el domingo» (`meeting-missing.ts`, `home-team.ts`); **falta comprobar** si el Inicio de esos roles muestra la cobertura de su equipo.
2. **Avisos:** ✔ ya existe (ver «Dónde quedamos»). Que avise cuando alguien confirmado se baja. Es cobertura en riesgo y no hay que ir a buscarla.
3. **Producción y Admin:** una sola vista, desde el menú «···» de Reuniones. Mejor una lista de reuniones de las próximas semanas con huecos, ordenada por urgencia, que una matriz de círculos (a 360 px se lee mal).
4. **Equipo (Mi área):** se mantiene la próxima reunión con lo que falta.
5. **Integrante:** no ve cobertura, solo su respuesta.

## Orden sugerido (cada paso se muestra antes de tocar código)

1. Revisión de flujo con cada rol: qué ve hoy cada uno y en cuántos lugares.
2. Wireframe de Reuniones (ya hecho en el lienzo de «antes y después», lámina «Reuniones») y de Inicio.
3. ~~Sacar «Cobertura del mes» de Reuniones y llevar el acceso al menú «···».~~ Hecho en la Lista (18/12); Calendario se queda.
4. ~~Tarjeta de cobertura en Inicio.~~ Ya existía.
5. Unir las dos matrices y decidir la lista por urgencia. Aprobado el 21/12/2026, en construcción.
6. ~~Aviso de baja de confirmado.~~ Ya existía.
7. Limpiar los duplicados de dentro de la reunión (punto 3).

## Riesgos

- No cambia ningún permiso, pero quitar accesos cambia hábitos de Producción y Admin: avisar antes.
- Pasar Puestos y Personas al menú los deja a dos toques en vez de uno.
- No hay medición de uso real; la propuesta es criterio, no datos.
