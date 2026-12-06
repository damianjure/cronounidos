# T4b — línea de estado «Qué falta» en Programa (06/12/2026)

Maqueta `docs/wireframes/estado-reunion` (aprobada al sumarla al plan; el pedido fue «T4b y línea de estado»).

## Qué cambió
- `src/lib/staffing/pending.ts`: `meetingPending()` calcula lo que falta con la misma cuenta que «N de M confirmados» de Personas (sin opcionales; crítico primero) y el enlace de cada pendiente a su fila de Personas (`?estado=…#puesto-…`).
- `src/components/meeting/status-line.tsx`: la línea (botón) y la hoja «Qué falta» (`DetailSheet`).
- `editor-content.tsx` lee `get_meeting_staffing` en paralelo con las otras lecturas; `meeting-editor.tsx` acepta `statusLine` opcional (antes de las pestañas en móvil, bajo el encabezado en escritorio).
- CSS: 7 líneas (`.status-line`, `.status-item`, `.status-action`). Sin colores ni tokens nuevos.

## Verificación
| Chequeo | Resultado |
|---|---|
| Lint | 0 errores, 35 avisos (igual) |
| Typecheck | OK |
| Tests | 641 archivos pasan, 5599 tests (+6 nuevos de `meeting-pending`). Corrección posterior (T5): `status-line.test.tsx` no corría porque vitest solo toma `.ts`; se renombró a `.test.ts` y sus 3 tests pasan |
| Build | OK |
| `medir-aire` Programa, claro y oscuro | 16 bajo el encabezado y 16 sobre las pestañas; sin huecos fuera de regla |
| Altura Programa, Admin, 360 px | 3 138 → 3 253 px (+115, la línea) |

## 12 roles, código anterior (`bb982da`) contra el nuevo (`t4c-programa-antes/despues.json`)
- La línea aparece solo para admin y rprog, que son quienes leen los puestos; para los otros 10 no aparece y la pantalla es idéntica (botones, enlaces, formularios y actividades iguales; 800 px donde ya no había acceso).
- Sin 5xx ni errores de JavaScript.

## En la app (Admin)
- «Faltan 7 requeridos · Proyección, Letras, Teclado y 4 más · 1 crítico» = los 12 puestos requeridos de Personas, 5 confirmados.
- La hoja lista los 7 con «Resolver» / «Asignar»; el primer enlace llega a Personas con ese puesto visible y su equipo abierto.
- Claro y oscuro revisados en capturas.

## Sin probar (va a T7)
Estado «Todo cubierto» con datos reales (solo test de render); reunión cerrada; roles consulta, colabora y solo-ve; 768 y 1280 px; teclado y lector en la hoja.
