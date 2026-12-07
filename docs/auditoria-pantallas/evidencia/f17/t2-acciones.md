# T2 — acciones movidas, probadas en la app real (06/12/2026)

Base local (Supabase de Colima) con la org ficticia del tamaño de Pasada, 360 px, rol Admin, Chrome headless.
Cada acción se ejecutó desde su pantalla (clic real, POST de la acción) y se leyó el efecto en la base.

| Módulo (`src/lib/…`) | Acción | Pantalla | Efecto observado en la base | Resultado |
|---|---|---|---|---|
| `confirmation-actions` | `respondAssignments` | `/confirmaciones` (ventana «Sí, confirmo») | asignación `pending` → `confirmed`, con `responded_at` | OK, redirige a `?meeting=…`, sin errores |
| `confirmation-actions` | `setAssignmentNote` | `/cronograma/:id/puestos` | `manager_note` guardada y luego vaciada (`null`) | OK, `?ok=1` |
| `staffing-actions` | `configurePosition` | `/cronograma/:id/personas` | puestos de la reunión 13 → 14 | OK |
| `staffing-actions` | `adjustPosition` (prioridad) | `/cronograma/:id/puestos` | `required` → `optional` | OK, `?ok=1` |
| `staffing-actions` | `adjustPosition` (eliminar) | `/cronograma/:id/puestos` | 14 → 13 (vuelve al inicial) | OK, `?ok=1` |
| `staffing-actions` | `staffPosition` | `/cronograma/:id/puestos` (hoja «Asignar») | 0 → 1 asignación `pending` en el puesto | OK, `?ok=1` |
| `participant-actions` | `addParticipant` (incompleto) | `/cronograma/:id/personas` | sin cambios; `?error=datos` (validación) | OK: rechaza lo incompleto |
| `participant-actions` | `addParticipant` | `/cronograma/:id/personas` | participantes 0 → 1 | OK, `?ok=1` |
| `participant-actions` | `removeParticipant` | `/cronograma/:id/personas` | 1 → 0 (vuelve al inicial) | OK, `?ok=1` |
| `live-actions` | `readLive` | `/en-vivo/:id` y `/cronograma/:id/en-vivo`, roles admin, rprog, imus, pastor | — | 200 y contenido correcto en los 4 roles |

Errores 5xx o `pageerror` en toda la pasada: ninguno.

## Lo que no se probó

- Acciones de escritura de En vivo (`sendLiveMessage`, `operateLive`, `sendLiveChanges`, relevos, etc.): la reunión de prueba «todavía no empezó».
- `answerLiveReplacement`, `justifyConflict`, `replaceBlockPerson`, `liveReplacement`, `respondLiveReplacement`, `retryAvailabilityLink`, `confirmParticipant`, `createGroup`.
- Roles consulta, colabora y solo-ve (sesiones guardadas de otra base).

## Cambios que quedaron en la base local (ficticia, se reconstruye con el fixture)

- Asignación `1f089f82-2988-493b-b30b-8f3d12798b57` (otra reunión): `pending` → `confirmed`.
- Puesto `c86dc69e-ee62-4d4f-84a8-9977cb3faec4` de «Domingo completo»: ahora tiene una asignación `pending` (Carla Domínguez).
- El resto se revirtió (puestos 13, participantes 0, nota vacía).
