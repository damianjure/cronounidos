# T5a — Confirmaciones: una fila por persona (06/12/2026)

Mismo diseño aprobado para Personas (maqueta `docs/wireframes/acortar-pantallas`, Confirmaciones).

## Qué cambió
- `PersonResponseRow` (`src/components/confirmations/person-response-row.tsx`): la fila por persona, extraída de «Respuestas» de Personas. La usan Personas y Confirmaciones; `volver` omitido conserva el retorno a Confirmaciones.
- Confirmaciones dibuja todas las filas (es la lista), la primera o la recién guardada abierta.
- CSS: `.person-row` ya no depende de `.vista-personas-reunion`; `.person-card` 24 → 8 de margen; 16 bajo el título cuando le siguen las pestañas de reuniones. Sin colores ni tokens nuevos.
- `tests/status-colors.test.ts` ahora lee el componente compartido.

## Verificación
| Chequeo | Resultado |
|---|---|
| Lint | 0 errores, 35 avisos (igual) |
| Typecheck | OK |
| Tests | 643 archivos pasan, 5605 tests (+6: `person-response-row`, `status-line` ya corriendo) |
| Build | OK |
| Altura 360 px, Admin | 9 168 → 1 970 px (maqueta 1 950) |
| `medir-aire`, claro y oscuro | 16 / 8 en regla; antes 2 huecos fuera (24) |

## 12 roles, código anterior (`b8a1237`) contra el nuevo
`t5a-confirmaciones-antes/despues.json`: mismos formularios (admin y rprog 72, rmus 35, rsonido 12, rmulti 8, otros según rol), misma firma de campos, mismas personas y mismos botones Confirmar / No puedo; los roles que no administran respuestas ajenas siguen yendo a `/respuestas` (imus, iprog, suplente, pastormus) con el mismo resultado. Sin 5xx ni errores de JavaScript. Alturas: admin 9 168 → 2 266 (antes de afinar los huecos; 1 970 después), rmus e imusfac 4 937 → 1 619, rsonido 1 960 → 1 579, rmulti 1 545 → 1 163.

## Acciones reales (Admin, base local, restaurada después)
- Confirmar desde la fila abierta; confirmar desde una fila cerrada (se abre primero); «Dejar una nota»; pestaña «Todos»: todas funcionan y vuelven a Confirmaciones.

## Sin probar (va a T7)
768 y 1280 px; «No puedo»; rol consulta/colabora/solo-ve; reunión de otra fecha por las pestañas de reuniones; e2e.
