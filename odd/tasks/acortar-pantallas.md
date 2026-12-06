# acortar-pantallas

Objetivo: acortar las pantallas largas y retirar rutas duplicadas, **con evidencia de que nada se rompe**. Rama `feat/acortar-pantallas` (desde `claude/pasada-roles-1`, que solo agrega docs a `origin/main` 8d34ab0). Delivery: `ask-on-risk`. Runner: `vitest` (`npm test`), `tsc` (`npm run typecheck`), `eslint`, `next build --webpack`, Playwright (`npm run test:e2e`, de a una).

## Specs

- **S1.** «cheques con evidencia demostrable que los cambios no van a afectar el buen desarrollo y uso de la aplicación». Cada tarea compara antes/después con el mismo método y deja la salida en `docs/auditoria-pantallas/evidencia/f17/`.
- **S2.** «que las cosas que saques tengan una justificación». Cada ruta o bloque que se retira figura en `docs/auditoria-pantallas/17-rutas-candidatas-a-retirar.md` con quién la enlazaba, qué la reemplaza y qué se pierde (nada, o se dice).
- **S3.** «que realices pruebas para ver que no se rompió nada». Antes: línea base de lint, tipos, tests, build. Después: los mismos, más los tests de lo tocado, más recorrida por rol con `recorrer.mjs` (seis roles, mismas rutas) sin diferencias no pedidas en estado HTTP, destino ni título.
- **S4.** Las rutas que se retiran dejan una redirección (`next.config.ts › redirects()`), no un 404: los avisos ya enviados pueden traer esos enlaces.
- **S5.** Antes de borrar una ruta: ningún enlace de `src/` la nombra (se agrega un test que lo vigila) y sus acciones compartidas ya no viven en su carpeta.
- **S6.** Orden de pantallas (plan 16): Personas → Confirmaciones → Recursos → Puestos. La línea de estado se suma después de Personas.
- **S7.** Sin cambios de permisos, datos ni migraciones. Colores solo en `tokens.css`. Si se toca UI aprobada, registrar en `DESIGN.md` en el mismo cambio.

## Tasks

- [x] **T0** · S3 · inline · línea base: `npm run lint`, `typecheck`, `npm test`, `npm run build` sobre `357f6c3`; fallos previos anotados, no arreglados.
- [x] **T1** · S2, S4, S5 · inline · retirar `cronograma/[id]/participacion` (0 enlaces): mover/limpiar su `actions.ts`, quitar la variante `legacy` de asistencia, redirección a Cierre, actualizar los 4 tests que la nombran.
- [x] **T2** · S5 · inline · sacar las acciones compartidas de `puestos`, `confirmaciones`, `participantes` y `en-vivo/[id]` a un lugar neutro, sin cambiar ninguna pantalla.
- [x] **T3** · S2, S4, S5 · inline · retirar `participantes` (2 enlaces) con redirección.
- [x] **T4a** · S6 · Personas: filas, pliegues con estado y «Ver las N» (maqueta `docs/wireframes/acortar-pantallas`; diseño aprobado 06/12/2026).
- [x] **T4b** · S6 · La línea de estado (maqueta `docs/wireframes/estado-reunion`), en Programa y Personas.
- [ ] **T5** · (T5a Confirmaciones hecha; faltan Recursos y Puestos) · S6 · Confirmaciones, Recursos, Puestos (uno por vez, cada uno con su Revisión de flujo mostrada antes de código).
- [ ] **T6** · S2, S4 · retirar `puestos` y `confirmaciones` tras migrar sus ~14 enlaces.

- [ ] **T7** · S3 · al final de todo (después de T6) · pasada de lo no probado, detallada en `## Pendiente de probar` más abajo; cada ítem se cierra con evidencia en `evidencia/f17/`.

## Pendiente de probar

Anotado el 06/12/2026 a pedido del propietario («anota lo que no probaste y hacelo al final»). Se hace al cerrar T6, con la base local y la copia de «Domingo completo» (`snap/`, método en `evidencia/f17/t3-pasada-completa.md`).

- [ ] En vivo, acciones irreversibles o que avisan a todas las personas asignadas: interrumpir y reanudar la jornada (`interruptLive`, `resumeLive`, `closeInterruptedLive`), ceder y tomar el control (`handOverLive`, `answerLiveHandover`, `controlLive`), suplente (`setLiveSubstitute`), `dismissControlLoss` y cerrar la reunión. Hacerlo sobre una reunión descartable, no sobre «Domingo completo».
- [ ] Reemplazos y conflictos de puestos: `justifyConflict`, `replaceBlockPerson`, `liveReplacement`, `respondLiveReplacement`, `answerLiveReplacement`, `retryAvailabilityLink`.
- [ ] Anchos 768 y 1280 px de Cierre (pliegue «Cómo funciona»), Personas, Puestos, Confirmaciones y En vivo.
- [ ] Modo oscuro de las mismas pantallas, y `node scripts/medir-aire.mjs` y `auditar-diseno.mjs` sobre Cierre con asistencia (la regla de DESIGN.md pide medir, no mirar).
- [ ] Captura de Cierre a 360 px con asistencia real para ver el pliegue «Cómo funciona» (hoy solo se midió, +108 px).
- [ ] Roles «consulta», «colabora» y «solo-ve»: no existen en la base Pasada; crearlos en el fixture o probar con sus equivalentes y decirlo.
- [ ] Residuos fuera de `meeting_id` (notificaciones y similares) tras las pasadas de acciones: contarlos contra una base recién restaurada.
- [ ] Residuos de la pasada de T2 en la base local: asignación `pending` en un puesto de «Domingo completo» y asignación `confirmed` en otra reunión.
- [x] `npm run test:rls` (182 archivos, 1990 tests) y `npm run test:e2e` (16 pasan; 6 fallos de entorno en `foundation.spec.ts`): ver `evidencia/f17/t3-rls-e2e.md`.
- [ ] Cada unidad nueva (T4b a T6) repite lo suyo: base antes/después, 12 roles y acciones reales.

## Log

- **L1 (06/12/2026, pedido original del tema):** «Hablo más que nada por la mantención de la app.» (sobre la cantidad de rutas).
- **L2 (06/12/2026):** «Ok, lo único que te pido es que cheques con evidencia demostrable que los cambios no van a afectar el buen desarrollo y uso de la aplicación, que las cosas que saques tengan una justificación y que realices pruebas para ver que no se rompió nada.»
- **L3:** `docs/PENDIENTES.md` ya tenía «Etapa 3.1» y «Etapa 3.4: borrar las rutas viejas» (puestos, participantes, equipos/[teamId], confirmaciones; resumen, participacion, observacion, feedback/admin), marcadas «Obsoleto probable… Confirmar con el propietario». L2 se toma como esa confirmación **solo para lo que quedó demostrado en `17-…`** (participacion, participantes, puestos, confirmaciones); `equipos/[teamId]`, `resumen`, `observacion` y `feedback/admin` quedan fuera: siguen enlazadas o son vigentes.
- **L4:** supuesto: «Ok» responde a «¿Sumo la línea de estado al plan…?» como aprobación del plan 16 con esa condición de pruebas. Si no, se frena en T4.
- **L5 (06/12/2026, T0/T1 observados):** base `evidencia/f17/base-*` (lint 0 errores/35 avisos; typecheck OK; 638 archivos y 5589 tests; build OK). Tras T1 (`t1-*`): lint igual; typecheck OK; 639 archivos y 5589 tests (+2 archivos nuevos `retired-routes` y `cierre-teams-help`, −1 test heredado de la variante `legacy`); build OK y la tabla de rutas difiere solo en `/cronograma/[id]/participacion` (quitada). Dos ajustes de tests por el cambio buscado: `app-path` (la config ahora trae también la regla retirada; la de la raíz sigue idéntica) y `e20-actions` (el error vuelve a Cierre como `?asistencia=datos`). Typecheck falló una vez por tipos generados viejos en `.next*/types` (ignorados por git); se regeneraron.
- **L6 (T1 por rol, 360 px, base local con Pasada):** admin y responsable de programa: Cierre 200 y la URL vieja llega a Cierre (200). Imus y pastor: «No tenés acceso a esto» en ambas (la redirección no ensancha permisos). Cierre del responsable de programa mide 3394 px antes y después, con las mismas secciones. Antes, la URL vieja medía 800 px para esos tres roles. **No probado:** consulta, colabora y solo-ve (sus sesiones guardadas son de otra base y terminan en `/ingresar`); el pliegue «Cómo funciona» con asistencia real (la reunión de prueba no terminó, no hay registros) se cubre con un test de render.
- **Risk (T1):** item 3 (se quitó una ruta pública: mitigado con redirección y test; sin enlaces internos, `grep` y test guardián) y ninguna otra; sin cambios de datos, permisos ni migraciones.
- **L7 (T2 observado):** `puestos/actions`, `participantes/actions`, `confirmaciones/actions` y `en-vivo/[id]/actions` pasaron a `src/lib/{staffing,participant,confirmation,live}-actions.ts` con `git mv` (sin cambiar una línea de lógica); 30+ archivos reescritos (componentes, páginas, tests y `vi.mock`). Typecheck OK; lint 0 errores; 640 archivos y 5591 tests pasan (igual a T1); build OK y tabla de rutas idéntica a la de T1. Sin pantalla tocada, por eso no se repite la pasada por roles: las rutas y su salida no cambian.
- **Risk (T2):** item 3 descartado (las acciones son internas, no una API pública; los nombres exportados no cambian); ninguna otra. Risk: none.
- **L8 (T2 en la app real):** pasada de escrituras con Admin en la base local: `respondAssignments`, `setAssignmentNote`, `configurePosition`, `adjustPosition` (prioridad y eliminar), `staffPosition`, `addParticipant` (incompleto y completo) y `removeParticipant` hicieron su efecto en la base, sin 5xx; `readLive` carga con 4 roles. Detalle, huecos y residuos en `evidencia/f17/t2-acciones.md`. **No probado:** escrituras de En vivo (la reunión no empezó) y las acciones secundarias listadas allí.
- **L9 (pasada completa T1+T2):** 12 roles × 7 pantallas sin errores; con una reunión terminada, el código base y el nuevo muestran la misma cantidad de formularios de asistencia en los 12 roles; `setCierreParticipation` y `setNonTeamParticipation` corridas de verdad; acciones de En vivo, grupos y participantes probadas. Quedan sin probar interrumpir/cerrar la jornada, reemplazos, 768/1280 px, oscuro, `test:rls` y `test:e2e`. Detalle en `evidencia/f17/t3-pasada-completa.md`.
- **L10 (T3 observado):** `participantes` retirada (página, redirección a Personas, destino por defecto de las acciones y 2 enlaces). Lint, typecheck, 5591 tests y build igual que antes; con 12 roles solo admin y rprog abrían la pantalla vieja y ven el mismo formulario en Personas; nadie pierde acceso. Acciones reales con y sin `back`. Detalle: `evidencia/f17/t4-participantes.md`.
- **Risk (T3):** item 3 (se quitó una ruta pública): mitigado con redirección, test guardián y comparación por rol; sin cambios de datos ni permisos. Cambio de comportamiento aceptado: el destino por defecto de las acciones de participantes es Personas.
- **L11 (T4a observado):** Personas pasa de 15 246 a 3 945 px (Admin, 360 px). Lint, typecheck, build y 5593 tests; 12 roles con los mismos formularios, personas y botones que el código anterior; confirmar y dejar nota de verdad. Defecto propio hallado y corregido: el acordeón exclusivo (`name`) cerraba la fila recién guardada. Detalle: `evidencia/f17/t4b-personas.md`.
- **Risk (T4a):** item 3 mitigado: `PositionsReplacements/Overlaps/Leaders` son compartidos con Puestos; `folded` es opcional y Puestos no cambia; sin datos, permisos ni migraciones. Cambio de comportamiento aceptado: filas cerradas por defecto (los formularios siguen en la página).
- **L12 (T4b observado):** línea «Qué falta» en Programa y hoja con enlaces a Personas. Misma cuenta que Personas. 12 roles: solo Admin y Responsable de programa la ven; el resto de la pantalla, idéntico. Lint, typecheck, build y 5599 tests (corrección en T5: los 3 tests de `status-line` no corrían por la extensión `.tsx`; ya corren). Detalle: `evidencia/f17/t4c-linea-estado.md`.
- **Risk (T4b):** item 3 mitigado: lectura nueva en Programa (`get_meeting_staffing`) con los permisos de la base (Forbidden esconde la línea); `statusLine` opcional en el editor; sin datos, permisos ni migraciones. Recomendados y reemplazos de la hoja quedan fuera.
- **L13 (T5a Confirmaciones observado):** la fila por persona de Personas pasó a un componente compartido (`PersonResponseRow`) que usan Personas y Confirmaciones. Confirmaciones 9 168 → 1 970 px (Admin, 360 px); huecos 16/8 medidos en claro y oscuro (dos huecos que ya estaban mal en la base, 24 en lugar de 16 y 8, se corrigieron al tocar la pantalla). 12 roles con los mismos formularios, personas y botones que el código anterior; confirmar (fila abierta y fila cerrada), nota y «Todos» de verdad. Lint, typecheck, build y 5605 tests. Detalle: `evidencia/f17/t5a-confirmaciones.md`.
- **Risk (T5a):** item 3 mitigado: el componente de fila es compartido con Personas (ya verificada) y `volver` omitido conserva el retorno a Confirmaciones; CSS `.person-card` pasó de 24 a 8 de margen, solo lo usa la fila. Sin datos, permisos ni migraciones. Se retira en T6; la fila compartida no se pierde.

