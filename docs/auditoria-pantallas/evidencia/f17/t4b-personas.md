# T4a — Personas: filas plegadas, una fila por persona y «Ver las N» (06/12/2026)

Diseño aprobado por el propietario sobre la maqueta `docs/wireframes/acortar-pantallas` (Personas, antes y después).

## Qué cambió
- «Reemplazos», «Solapamientos», «Responsables de actividades» y «Participantes» son filas plegadas con su estado en una píldora (`FoldPanel`). Puestos usa los mismos componentes y no cambia (`folded` es opcional).
- «Respuestas»: una fila por persona, la primera (o la recién guardada) abierta, 5 a la vista y «Ver las N».
- CSS: 10 líneas (píldora sin partirse). Sin colores ni tokens nuevos.

## Verificación
| Chequeo | Resultado |
|---|---|
| Lint | 0 errores, 35 avisos (igual) |
| Typecheck | OK |
| Tests | 640 archivos pasan, 5593 tests (+2 nuevos; 1 actualizado a propósito) |
| Build | OK |
| Altura a 360 px, Admin, claro | 15 246 → 3 945 px (meta ≤ 4 000) |
| `medir-aire`, claro y oscuro | sin huecos fuera de regla |

## 12 roles, código anterior (`bf20fab`) contra el nuevo (`t4b-personas-antes/despues.json`)
- Formularios: igual cantidad y misma firma de campos en los 12 roles (admin 124, rprog 126, rmus 60, imusfac 38, rsonido 19, rmulti 12, iprog y suplente 2, los otros 0).
- Personas con respuesta y botones Confirmar / No puedo: idénticos (admin 36, rprog 38).
- Sin 5xx ni errores de JavaScript. Roles sin formularios siguen igual (800 px).
- Alturas (antes → después): admin 15 246 → 3 945; rprog 15 482 → 4 181 (algo sobre la meta); rmus 9 647 → 4 335; imusfac 5 078 → 1 713; rsonido 3 449 → 2 499; rmulti 3 442 → 2 774.

## Acciones reales (Admin, base local, restaurada después)
- Confirmar desde la fila abierta: 5→6, 6→7 de 21; aviso «Respuesta guardada en esta tarjeta».
- Confirmar desde una fila escondida en «Ver las N»: funciona; la persona guardada pasa primera y queda abierta.
- «Dejar una nota» desde una fila: `?ok=nota-asignacion`, la nota aparece.
- Pestañas «Pendientes» / «Todos»: filas 14 / 16 y «Ver las N» acorde.

## Defecto encontrado y corregido
Con `name` compartido (acordeón exclusivo) la fila recién guardada quedaba cerrada, porque la fila que el usuario había abierto antes la cerraba al reinsertarse. Se quitó el `name`; test actualizado.

## Sin probar (va a T7)
768 y 1280 px; «No puedo» y reemplazos reales; Solapamientos con datos; roles consulta, colabora y solo-ve; e2e.

Base local restaurada (5 confirmadas, sin nota de prueba).
