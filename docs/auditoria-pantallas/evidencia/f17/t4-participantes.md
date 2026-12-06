# T3 — retiro de `/cronograma/[id]/participantes` (06/12/2026)

## Justificación
- La página (74 líneas) solo dibujaba `PersonasParticipants` con `loadParticipantsBoard`, lo mismo que Personas ya muestra. No tenía nada exclusivo.
- 2 enlaces entrantes (`confirmaciones` y el menú «⋮» de `puestos`): reapuntados a Personas.
- Las acciones volvían por defecto a `/participantes` cuando el formulario no traía `back`: ahora vuelven siempre a Personas.
- La ruta vieja redirige a `/cronograma/:id/personas` (no 404) por avisos y marcadores guardados.

## Verificación
| Chequeo | Resultado |
|---|---|
| Lint | 0 errores, 35 avisos (igual que antes) |
| Typecheck | OK |
| Tests | 640 archivos, 5591 tests (igual que al cerrar T2) |
| Build | OK; la tabla de rutas difiere solo en `/cronograma/[id]/participantes` (quitada) |
| Guardián y redirección | `tests/retired-routes.test.ts` cubre `participacion` y `participantes` |
| Cobertura conservada | el test de la página pasó a `tests/participants-board.test.ts` (8 casos sobre el componente y el cargador que siguen vivos) |

## Antes y después con 12 roles (código `1d5e543` en el puerto 3001 contra el actual)
Archivos: `t4-participantes-antes.json` y `t4-participantes-despues.json`.
- Antes, solo **admin** y **rprog** abrían `/participantes` (con 1 formulario); los otros 10 roles veían «No encontramos…».
- Ahora la URL vieja llega a Personas en los 12 roles, con el mismo resultado que Personas.
- admin y rprog ven el mismo formulario de participantes en Personas (1), y la salida de Personas es idéntica antes y después en los 12 roles.
- Quien antes recibía 404 ahora aterriza en Personas, donde aplican sus permisos de siempre (sin formulario de participantes).
- Casos con problema: 0. Errores 5xx o de JavaScript: ninguno.

## Acciones ejecutadas de verdad (admin)
- `addParticipant` con `back=personas`: `?ok=1` en Personas; participante agregado.
- `confirmParticipant` **sin** `back` (el caso que cambió): vuelve a `personas?ok=1`; `pending` → `confirmed`.
- URL vieja: 200 y termina en Personas.

## Sin probar
Lo listado en `odd/tasks/acortar-pantallas.md › Pendiente de probar` (768/1280 px, oscuro, reemplazos, En vivo irreversible…). El e2e no se repitió para T3 (corrió tras T2: 16 pasan, 6 de entorno).

## Base local
Restaurada desde la copia de «Domingo completo» (participantes: 0).
