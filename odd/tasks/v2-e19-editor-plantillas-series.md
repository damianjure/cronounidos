# V2 E19 · Editor, plantillas y series

Objetivo: armar el cronograma es directo (insertar entre actividades, deslizar para borrar), las plantillas traen partes y tareas con plazo, las reuniones habituales se preparan desde una base y las series se nombran y numeran. Rama `claude/v2-e19-editor-plantillas-series-bf879f` (desde `origin/main` e877bbb, sin push). Estrategia: `ask-on-risk`, un commit por tarea. Runner: `npm test` (vitest) y `npm run test:rls` (PGlite). Plan: [V2-PLAN-ETAPAS-12-21](../../docs/V2-PLAN-ETAPAS-12-21.md) §10.

## Specs

- **S1 Insertar:** acta L1932 «permitir agregar entre dos actividades desde "Agregar aquí" o al final. Abrir una ventana para elegir tipo y completar datos básicos: nombre y duración […] Al cancelar, no crear una actividad vacía ni alterar el cronograma. Recalcular horas posteriores y final previsto». L1934 formulario (errores junto al campo, «Sin guardar» y reintentar, cruce de medianoche).
- **S2 Deslizar para borrar:** acta L1926 «deslizar horizontalmente un bloque hacia la izquierda muestra la acción "Borrar"; no borra por el gesto solo. Al tocar "Borrar", si el bloque contiene canciones, tareas o indicaciones, mostrar una ventana que explique su contenido antes de confirmar. Ofrecer también "Borrar" en el menú de la actividad.» L1928–1930 efectos (canciones quedan en Biblioteca; tareas solo del bloque se quitan; terminadas quedan en historial; bloque vacío se quita sin segunda ventana).
- **S3 Partes como plantilla:** acta L2137 «Personas autorizadas pueden crear bloques con partes y nombres propios y guardarlos como plantilla reutilizable.» L2139 «Cambiar una parte en una reunión afecta solo esa reunión, no la plantilla. La plantilla puede incluir indicaciones y tareas.»
- **S4 Tareas de plantilla con plazo relativo:** acta L2141 «puede recordar el equipo responsable y una persona específica, y guardar un plazo relativo». L2143 «La persona recordada aparece como sugerencia, sin asignación automática […] El plazo relativo se mueve automáticamente cuando cambia la fecha de la reunión.» L2145 «Si al aplicar la plantilla el plazo relativo calculado ya pasó, pedir elegir otro plazo». L2147 «Sin plazo» y aplicar el mismo a varias. L2201 «al mover la fecha de la reunión, desplazar también un plazo modificado manualmente la misma cantidad de días» (reemplaza a L685, que conservaba los ajustados a mano).
- **S5 Bases habituales:** acta L1616 «guardar y reutilizar varias bases de reunión habitual, cada una con su nombre, día o patrón y horario». L1620 «consultar disponibilidad usando una base habitual no crea reuniones ni borradores». L1628 permisos (Programa y Administración bases generales; Responsable usa y crea propias). L1680–1684 varios días, visibilidad, archivo y reactivación.
- **S6 Crear desde base:** acta L1622 resumen de respuestas a vincular; L1626 «"Ver reunión existente", "Crear otra reunión" y "Cancelar"». L1768 vista previa de plantilla, respuestas por base y fecha. L1770 «Permitir crear una reunión sin plantilla […] Agregar debajo del nombre de la reunión un campo opcional "Nombre de la serie"». L1788 «exigir nombre de reunión, fecha y hora; serie, base habitual y plantilla son opcionales. Tras crear, abrir directamente el borrador y mostrar confirmación breve "Borrador creado".»
- **S7 Series:** acta L1774 sugerir coincidencias, crear, quitar o cambiar sin alterar las demás, renombrar la serie completa con conteo y confirmación. L1776 permisos y «Para cambiar esta serie completa, contactá a Administración». L1778 acceso a las demás, archivo; L1784 numeración desde la última finalizada; L1786 «mostrar nombre y número de serie juntos en la reunión y en la agenda pública de reuniones principales publicadas». **Regla cambiada (P13, 12/11/2026):** la agenda pública no muestra nombre ni número de serie; queda como hoy y `AGENTS.md:21` no cambia. Se conserva mostrarlos juntos en la reunión (vista interna).
- **S8 Tipos de reunión:** Parte A: «No hay pantalla para crear tipos de reunión, así que "Tipo" queda siempre en "Sin tipo".»
- **S9 Calendario de equipo:** acta L1664 «identificar estas reuniones como "Reunión de equipo · [equipo]"; mostrarlas en el calendario de personas con acceso autorizado; ofrecer a Programa y Administración un filtro de todas, reuniones principales y reuniones de equipo.»

Reglas del propietario: no push/PR/merge; nada a producción; solo PGlite o Supabase local (`supabase migration up --local`, nunca `db reset`); datos ficticios; migraciones con prefijo `20261125…`; no tocar `public_agenda`, `src/lib/agenda/public-summary.ts`, `src/components/public-agenda.tsx` ni `AGENTS.md:21`; no unir series duplicadas, no renumerar series en fechas pasadas, sin eventos ni jornadas. Decisiones de producto no resueltas: lo más conservador, anotado aquí y en PENDIENTES.

## Tasks

| T | S | Ruta | Estado | Commit |
| --- | --- | --- | --- | --- |
| T1 | S1 | inline | hecha (RED→GREEN: 5 pruebas de modelo; «Agregar aquí» entre filas y picker con posición; cancelar no cambia la lista) | commit T1+T2 |
| T2 | S2 | inline | hecha (RED→GREEN: modelo de borrado + 5 de gesto/estructura; deslizar solo revela «Borrar», menú «Borrar», ventana con consecuencias, deshacer) | commit T1+T2 |
| T3 | S3 | inline · rls-reviewer | pendiente | |
| T4 | S4 | inline · rls-reviewer | pendiente | |
| T5 | S5 | inline · rls-reviewer | pendiente | |
| T6 | S6 | inline · rls-reviewer | pendiente | |
| T7 | S7 | inline · rls-reviewer · verificación independiente (ítem 1) | pendiente | |
| T8 | S7 | inline · rls-reviewer | pendiente | |
| T9 | S8 | inline · rls-reviewer si hay migración | pendiente | |
| T10 | S9 | inline | pendiente | |
| T11 | docs | inline | pendiente | |

## Log

- L1 (13/11/2026, pedido original de la sesión que me abrió): «Construí la etapa E19 «Editor, plantillas y series» de Crono Unidos V2. Está definida en `docs/V2-PLAN-ETAPAS-12-21.md` §10 (requisitos S1–S9, tareas T1–T11, archivos, pruebas, riesgo) […] NO hagas push, PR ni merge. Commits locales por unidad (Conventional Commits, con tests y docs), uno por tarea. […] NO apliques migraciones a producción ni consultes la base de producción […] Migraciones aditivas, solo con el prefijo `20261125…` […] Cada regla arranca con una prueba en ROJO (observala fallar), por la interfaz pública; por cada función existente que toques, una prueba de que lo anterior sigue igual. Todo cambio de RLS o de acceso a datos pasa por el agente `rls-reviewer` (T3–T8 y T9 si hay migración). Ítem de riesgo alto: T7 […] lleva verificación independiente además de rls-reviewer. P13 (decidido): la agenda pública NO muestra nombre ni número de serie […] No unas series duplicadas, no renumeres series en fechas pasadas, no hagas eventos ni jornadas […] Si algo es una decisión de producto del propietario […] elegí lo más conservador, anotalo en el ODD y en PENDIENTES.md y reportalo al final.»
- L2: la rama ya salía de `origin/main` (e877bbb, 258 migraciones, última `20261128100000`). Verificado con git antes de escribir.
- L3: hallazgo para T2: `area_tasks` cuelga de la reunión y el equipo, no de un bloque (no hay relación tarea↔bloque). La ventana de borrado lista lo que sí cuelga del bloque (canciones, indicaciones/notas, partes, paralelas, invitados/responsables, recursos). El caso «tarea en dos bloques conserva la otra relación» no existe en el modelo actual; se anota en PENDIENTES.
- L4: T1 y T2 comparten `meeting-editor.tsx` y `sortable-block.tsx` (se commitearon juntas). El gesto real de deslizar en móvil NO está verificado (solo la decisión `swipeReveal` y la estructura); el E2E con gesto real queda condicionado a que ande el stack local. Prettier reformateó por error `globals.css` completo: se revirtió y solo se agregó el bloque E19 (no volver a formatear ese archivo).
