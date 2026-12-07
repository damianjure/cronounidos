# T7 · Pasada final (06/12/2026)

## Anchos 768 y 1280, claro y oscuro (`auditar-diseno --abrir-pliegues`, base `main` contra rama)
Personas, Cierre, En vivo y Recursos › Canciones, 16 combinaciones. Sin diferencias entre anchos ni temas.
- Corregido (era mío): enlace «‹ Cronograma» de Cierre medía 32 px (regla `main > a:first-child` pisaba al chip) → 44 px; Participantes plegado dejaba tarjeta dentro de tarjeta → `fold-block`.
- No cambiado: Requerido ámbar + Crítico rojo en Cierre. DESIGN.md (línea 413) los define como un solo acento; el detector los cuenta como dos familias. Queda como diferencia conocida del detector.
- Personas: `acento-familias`, `elegir-select` y `vacio-suelto` solo aparecen «con pliegues abiertos»: son los mismos elementos que la base ya tenía a la vista (rojo + ámbar, 30 opciones, «Todavía no hay participantes»); cambia dónde los agrupa el detector, no el contenido.
- Huecos (`medir-aire`, 360 px, claro y oscuro): Cierre «panel → stack: 0» y En vivo «12» ya estaban en la base; no se tocaron.

## Residuos en la base local
Escrituras de las últimas 20 h fuera de lo que restaura `snap/`: `assignment_events` (80 filas: 63 son la carga inicial a las 17:00; el resto son de las pasadas de prueba, historial sin efecto), `area_roles`/`special_roles`/`pastor_access`/`message_preachers`/`account_status_events` (altas de los 12 roles de prueba).
Único estado alterado: «Ensayo de mañana» había quedado `confirmed` por una prueba de T2; se devolvió a `pending` y se borró su evento de cambio. No quedan otras asignaciones fuera del Domingo alteradas por las pruebas.

## e2e autenticado local (flows, live-control, availability)
Primera corrida: 22 pasan, 4 fallan, todos en `flows.spec.ts` (escritorio y móvil). Causas, una por una:
1. «confirmaciones: lote por persona…»: el aviso de conflicto de la pestaña vieja ahora lo dice Personas arriba («La reunión cambió…»). Spec actualizado; pasa en escritorio y móvil.
2. «Sprint 3…»: Solapamientos y los equipos vienen plegados (T4a): el spec los abre; la redirección de `/confirmaciones` termina en `/respuestas?meeting=…&tab=confirmar` (regex ajustado).
3. Hallazgo real, resuelto: quien tiene solo permisos de equipo para asignar y ver personas, sin lectura de la reunión, veía `/puestos`; Personas respondía «No encontramos esta reunión».

## Acceso con permisos de equipo (decisión del propietario: abrir Personas)
- Sin cambios de RLS ni migraciones. Si la fila de `meetings` no se ve, Personas pregunta a `get_meeting_staffing` (la misma guarda que usaba Puestos) y dibuja solo puestos, responsables y respuestas; no dibuja Participantes ni el resumen de contenido.
- Revisión `rls-reviewer`: PASS, sin bloqueantes. Su observación (resumen de contenido) se aplicó.
- Prueba RLS nueva en `tests/integration/editor.test.ts`: sin leer la reunión, la RPC devuelve solo su equipo y otra iglesia recibe «Forbidden».
- e2e «Sprint 3» pasa completo (también hubo que abrir el equipo plegado antes de «Reemplazar»).

## Regresión de T6 encontrada y corregida
«Ver respuestas» de En vivo apuntaba a Personas. Quien opera el vivo sin planificar, asignar ni confirmar caía en «sin acceso» (antes iba a Respuestas). Ahora va a Personas solo quien puede abrirla (`tests/live-page-access.test.ts`).

## Acciones de En vivo y de puestos
`en-vivo/[id]/actions.ts` → `lib/live-actions.ts` y `puestos/actions.ts` → `lib/staffing-actions.ts`: la única diferencia con la base es que ya no revalidan las rutas retiradas. Sin cambios de SQL fuera del buscador de canciones.
e2e: availability, flows, live-control, live-stage y swaps, 15/15.
**No se ejecutaron a mano:** interrumpir, reanudar y cerrar interrumpida, suplente, `dismissControlLoss`, `respondLiveReplacement`. Se apoyan en la igualdad de código de arriba y en las pruebas RLS.

## Cierre a 360 px con asistencia (`t7-cierre-domingo-*.png`)
El pliegue «Cómo funciona» está y aparece una sola vez. «Domingo completo» se pasó a `finished` para la captura y volvió a `published` (`snap/restore.sh` no restaura ese campo; se repuso a mano). Sin solicitudes de feedback ni registros nuevos.
`auditar-diseno` marca cuatro cosas en elementos que esta rama no creó: 4 formularios de asistencia iguales abiertos en un equipo, «Feedback» con tarjeta dentro de tarjeta y dos textos de vacío fuera de `EmptyState`. Anotado en PENDIENTES.

## No probado
Roles «consulta», «colabora» y «solo-ve»: no existen en la base de prueba y no se crearon.

## Verificación final
Unitarias 5570 (13 omitidas), RLS 1992/1992 (182 archivos), typecheck, lint (0 errores), prettier y `npm run build`.
