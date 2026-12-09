# Rutas candidatas a retirar (aplicada en parte, 06/12/2026)

> **Estado (08/12/2026):** las cuatro páginas se retiraron: `participacion` y `participantes` redirigen a Cierre y Personas, y `puestos` y `confirmaciones` a Personas y a Respuestas (redirecciones en `next.config.ts`, PR #317). Los cinco alias (`canciones`, `repertorio`, `disponibilidad`, `disponibilidad/equipo`, `cronograma/contenidos`) siguen como páginas que redirigen: no pasaron a `redirects()`. El texto de abajo es el análisis original del 06/12/2026.

Fecha: 06/12/2026 · rama `claude/pasada-roles-1` · **el análisis original fue de solo lectura** (ver el estado arriba). Pregunta de origen: «¿la cantidad de rutas está bien o está sobredimensionada? Hablo de la mantención». Método: `grep` de cada ruta en `src/` y `tests/` (quién la enlaza, quién importa sus acciones), más lectura de `requireDemoSession`.

## Resumen

La app tiene **60 páginas y 11 endpoints** (los «63» del informe 15 eran rutas probadas, con variantes). La cantidad no es el problema. **Hay 4 páginas que de verdad se pueden retirar** (no 8, como dije antes: al mirar quién las enlaza, tres de las que nombré siguen vivas). El mayor beneficio de mantención no es borrar páginas: es sacar las **acciones de servidor que viven dentro de carpetas de rutas** y se importan desde otras funciones.

## Tabla

| Ruta | Quién la enlaza hoy | Tests que la nombran | Veredicto |
|---|---|---|---|
| `cronograma/[id]/participacion` | **Nadie** (0 enlaces en `src/`). Su `actions` lo importa `components/cierre/attendance.tsx`. | 4 | **Hecho (06/12/2026).** Acciones movidas a `cierre/attendance-actions.ts`, página borrada y redirección a Cierre; evidencia en `evidencia/f17/` (T1). |
| `cronograma/[id]/participantes` | 2 sitios: el encabezado de `puestos/page.tsx:62` y `confirmaciones/page.tsx:211`. Personas ya tiene «Participantes» (`personas-participants.tsx` importa sus acciones). | 8 | **Retirar cuando se saquen esos 2 enlaces.** |
| `cronograma/[id]/puestos` | ~10 sitios: `notice-inbox.tsx` ×2, `area/team-positions.tsx` (con ancla `#puesto-…`), `team/team-availability.tsx`, `resumen/page.tsx`, `confirmaciones/page.tsx`, `lib/staffing/return-to.ts`, más `revalidatePath` en `avisos`, `confirmaciones` y `mi-area/equipo`. Sus acciones las importan Personas y `cobertura/personas`. | 13 | **Migración real.** Personas tiene que absorber las anclas y las vueltas. |
| `confirmaciones` | 4 sitios: `notice-inbox.tsx`, `respuestas/confirm-tab.tsx`, `live/live-console.tsx`, `puestos/page.tsx`. Sus acciones las importan Inicio, `confirmations/response-forms`, `personas-confirmations` y Respuestas. | 15 | **Migración real**, después de `puestos`. |
| `cronograma/[id]/equipos/[teamId]` | 3 sitios: lista de Cronograma, `programa-team-content.tsx`, acción de confirmaciones. | 8 | **Se queda.** |
| `cobertura/personas` | Pestaña «Personas» de Calendario (`coverage-tabs.tsx`). | 2 | **Se queda.** Es una pestaña, no una pantalla suelta. |
| `demo/cronograma`, `demo/editor`, `demo/sistema` | Solo desde sí mismas. Devuelven 404 en producción (`requireDemoSession`, `NODE_ENV === "production"`). | — | **Se quedan.** Costo bajo, no salen a producción. |
| 5 alias que solo redirigen: `canciones`, `repertorio`, `disponibilidad`, `disponibilidad/equipo`, `cronograma/contenidos` | Enlaces viejos y marcadores. | — | **Conservar el destino, cambiar la forma:** pasarlos a `redirects()` de `next.config.ts` (5 archivos menos sin romper enlaces). |

## Correcciones a lo que dije antes

- «`puestos`, `participantes` y `participacion` ya están absorbidos en Personas»: **solo `participacion` está libre.** `puestos` y `confirmaciones` tienen entre 4 y 10 puntos de entrada cada una, y los avisos de la bandeja (`notice-inbox`) los usan.
- «`cobertura/personas` es el tercer lugar donde se asigna»: sigue siéndolo, pero está colgada de Calendario y se queda.
- «No verifiqué si `demo/*` sale a producción»: verificado, **no sale** (404).
- «8 páginas»: son **4** (`participacion`, `participantes`, `puestos`, `confirmaciones`) + 5 alias convertibles.

## Orden propuesto

1. **Mover las acciones compartidas fuera de las carpetas de rutas** (`puestos/actions`, `confirmaciones/actions`, `participantes/actions`, `en-vivo/[id]/actions` se importan desde otras funciones). Es el cambio que más baja el riesgo y no cambia ninguna pantalla. Hacerlo antes de borrar nada.
2. Retirar `participacion` (0 enlaces).
3. Con Personas ya acortada (plan 16) y la línea de estado, apuntar los enlaces de `puestos`, `participantes` y `confirmaciones` a Personas con ancla.
4. Dejar en `next.config.ts` una `redirects()` para cada ruta retirada. **No un 404:** las notificaciones y avisos ya enviados pueden traer esos enlaces guardados.
5. Recién ahí borrar las páginas y los tests que solo las cubrían.

## No verificado

- Si hay enlaces guardados en la base (avisos, correos, notificaciones push) con estas rutas: `notice-inbox` arma el enlace al dibujar, pero no revisé lo que ya se envió. Por eso van como redirección.
- Qué ve cada rol en `puestos` y `confirmaciones` frente a Personas: la migración exige repetir la prueba con los seis roles.
- Cuántos de los 13 + 15 + 8 + 4 archivos de test cubren solo la página y cuántos prueban reglas que seguirán en Personas.

**06/12/2026 (T3):** `participantes` retirada; redirige a Personas; evidencia en `evidencia/f17/t4-participantes.md`.

**06/12/2026:** las acciones de `puestos`, `participantes`, `confirmaciones` y `en-vivo/[id]` ya viven en `src/lib/*-actions.ts`; retirar esas rutas ya no arrastra lógica compartida.
