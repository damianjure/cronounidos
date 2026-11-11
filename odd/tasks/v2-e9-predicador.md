# V2 etapa 9 — Predicador oculto (riesgo alto)
Rama `feat/v2-e9-predicador` (sale de la etapa 8 terminada). Runner: vitest (`npm test`, `npm run test:rls`, `npm run verify`). Sin push/PR.

## Specs
- S1 «Primer paso obligatorio: definir un único lugar donde se guarda quién predica. Hoy puede estar en cuatro (`messages`, responsables del bloque, participantes e invitados puntuales).» Lugar elegido: la tabla nueva `message_preachers` (deny-all), alimentada desde `messages.preacher_person_id` SIN pérdida (conteo antes = después); esa columna se retira. Responsables, participantes e invitados de un bloque siguen siendo listas genéricas: no son «el predicador».
- S2 «En el bloque Mensaje, Responsable de Programa o Administración pueden ocultar el nombre.» Solo ellos cambian el estado de oculto.
- S3 «Lo ven Administración, Responsable de Programa, Pastor y Responsable de Multimedia; el resto ve «Predicador». Si una persona tiene varios accesos, alcanza con que uno lo permita.»
- S4 «Salidas a cubrir: borrador, publicado, calendario, vivo y vista escenario, búsqueda, avisos, PDF y texto para compartir, copia offline. Los avisos nunca incluyen el nombre.»
- S5 «Pruebas: un texto testigo como nombre y comprobación de que no aparece en ninguna salida para una cuenta sin permiso, incluida la respuesta del servidor y la copia offline.»
- Wireframe: «Predicador» a secas en L1 2A; «Predicador: Pastor Daniel Ruiz» al Pastor en L2 8A. Control de ocultar: sin wireframe (se resuelve en el catálogo de Mensajes).

## Tasks
- T1 inventario de salidas (Log L2)
- T2 pruebas RED + migración `message_preachers` (datos, funciones, permisos) — S1–S3
- T3 salidas: agenda (borrador/publicado), texto para compartir, PDF, copia offline — S3–S5
- T4 catálogo: elegir predicador y ocultar — S2
- T5 revisión rls-reviewer + verificación independiente + STATUS/DECISIONS

## Log
- L1 Pedido: etapa 9; primer paso obligatorio el único lugar; si implica migrar datos con pérdida o decisión de producto, frenar. Prueba con texto testigo en todas las salidas.
- L2 Inventario: el nombre se guarda hoy solo como `messages.preacher_person_id` (catálogo; lo leen la pantalla de contenidos y cualquier `select *` con `read_content`). Ninguna salida actual lo muestra: el borrador/publicado (`agenda/server.ts`), PDF, texto para compartir y copia offline arman «Mensaje» con `id,title`; calendario, vivo/escenario y avisos no leen mensajes; no hay búsqueda por mensaje. Cualquier salida nueva del nombre pasa por `message_preachers(org)` que filtra por acceso.
- L3 Revisión RLS: 1 bloqueante (la app aún usaba la columna retirada; ya corregido en el mismo cambio) y 4 advertencias (FK sin `on delete`, error genérico al elegir persona ajena, `plan` puede reemplazar sin ver, fila oculta sin persona); pruebas faltantes agregadas (p_clear, equipo inactivo, otra organización).
- L4 Verificación independiente: S1, S2, S3, S5 OK; S4 OK con PDF (`print-sheet` imprime `item.text` ya filtrado por `loadAgenda`) y copia offline (solo proyecta canciones) verificados por construcción, sin prueba directa. Sin bloqueantes.
- Commits: `5b2d970` (migraciones 130000 y 140000 juntas con el código: desvío de «migración en commit propio»), fix del alta del catálogo, docs.
