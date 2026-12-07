# T1 + T2 — pasada completa (06/12/2026)

Base local con la org ficticia del tamaño de Pasada, 360 px, Chrome headless.
12 roles: admin, rprog, imus, pastor, iprog, iprogvivo, suplente, rsonido, rmus, imusfac, rmulti, pastormus.
(Los roles «consulta», «colabora» y «solo-ve» eran de una base vieja y no existen en esta; los reemplazan los 8 roles nuevos.)

## 1. Pantallas de T1 y T2 con los 12 roles

7 pantallas × 12 roles = 84 lecturas (`t3-12-roles-pantallas.json`): Cierre, la URL vieja de Participación, Personas, Puestos, Confirmaciones, En vivo de la reunión y consola En vivo.
Resultado: 0 errores 5xx, 0 errores de JavaScript, 0 pantallas rotas, 0 desbordes.
La URL vieja terminó en Cierre con el mismo resultado que Cierre en los 12 roles.

## 2. Antes y después con una reunión terminada (asistencia real)

«Domingo completo» pasada a `finished` (temporalmente). Se corrió el código base (`357f6c3`, pantalla `/participacion` incluida) en otro puerto contra los mismos datos.
Formularios de asistencia que ve cada rol:

| Rol | `/participacion` antes | Cierre antes | Cierre ahora |
|---|---|---|---|
| admin | 9 | 9 | 9 |
| rprog | 0 | 0 | 0 |
| rmus | 4 | 4 | 4 |
| rsonido | 2 | 2 | 2 |
| rmulti | 2 | 2 | 2 |
| los otros 7 | 0 | 0 | 0 |

Idéntico en los 12 roles: quien podía marcar asistencia sigue pudiendo y nadie ganó acceso.
Diferencia de altura: +108 px en los roles que ven asistencia (el pliegue cerrado «Cómo funciona»); sin cambios en el resto.
Datos: `t3-cierre-terminada-antes.json` y `t3-cierre-terminada-despues.json`.

## 3. Acciones ejecutadas de verdad (clic real, efecto leído en la base)

| Acción | Quién | Efecto |
|---|---|---|
| `setCierreParticipation` (modificada en T1) | rsonido (responsable de equipo) | registro `worked`; segundo cambio a `partial` con 2 eventos de historial; `?asistencia=ok`, aviso «Participación guardada» |
| `setNonTeamParticipation` (modificada en T1) | admin | evento de invitado `worked`; mismo redirect y aviso |
| `operateLive` (iniciar y avanzar bloque) | admin | estado en vivo creado; bloque siguiente; eventos registrados |
| `operateLive` (rechazo) | iprogvivo, sin confirmar en la reunión | «Para iniciar o cerrar tenés que estar confirmado en esta reunión.»; sin cambios |
| consola En vivo | iprog | «Solo ver», sin botón de operar |
| `sendLiveMessage` y `clearLiveMessage` | admin | mensaje guardado; `cleared_at` marcado |
| `createGroup` | admin | grupo creado (luego borrado) |
| `addParticipant`, `confirmParticipant` | admin | participante agregado; `pending` → `confirmed` |

## 4. Lo que sigue sin probarse

- Interrumpir y reanudar la jornada, ceder el control, cerrar la reunión (irreversible y avisan a todas las personas asignadas).
- `justifyConflict`, `replaceBlockPerson`, `liveReplacement`, `respondLiveReplacement`, `answerLiveReplacement`, `retryAvailabilityLink`.
- 768 y 1280 px; modo oscuro; `npm run test:rls` y `npm run test:e2e`.

## 5. Estado en que quedó la base local

Las filas de «Domingo completo» se restauraron desde una copia previa (59 tablas con `meeting_id`; todos los conteos coinciden). El grupo de prueba se borró.
No se pudo comparar contra una línea base: tablas sin `meeting_id` (notificaciones y similares) donde las acciones pudieron dejar filas.
Residuos de la pasada anterior (T2) que quedaron en la copia: una asignación `pending` en un puesto de «Domingo completo» y una asignación `confirmed` en otra reunión.
