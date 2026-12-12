# Armar la reunión · tanda 3

**Aprobada por el propietario el 12/12/2026** (boceto y textos). Sin construir. Boceto: [index.html](index.html) · [imagen](tanda-3.png). Etapa 1 de [PLAN-ARMAR-REUNION.md](../../PLAN-ARMAR-REUNION.md).

## Textos

| Dónde | Hoy | Propuesto |
|---|---|---|
| Personas, tras la carga | (nada) | Se cargaron {N} personas que podían este día. / Se cargó 1 persona que podía este día. |
| Personas, botón | — | Deshacer |
| Personas, tras deshacer | — | Se quitaron las {N} personas / Se quitó 1 persona |
| Duplicar, dónde está | Panel «Duplicar reunión» al pie y «Opciones para duplicar» en el menú | Solo en el menú: Duplicar reunión |
| Duplicar, campos | (sin fecha ni título) | Fecha de la nueva · Título (sin «(copia)») |
| Duplicar, opciones | A la vista | Pliegue «Qué se copia», con las mismas seis |
| Duplicar, explicación | Elegí qué copiar. Todas las confirmaciones de la copia vuelven a Pendiente. | Las personas quedan por confirmar, salvo quien ya dijo que puede ese día. |
| Duplicar, botón | Duplicar como borrador | Duplicar |
| Publicar con fecha nueva, título | ¿Publicar los cambios? | ¿Publicar la fecha nueva? |
| Publicar con fecha nueva, texto | Se avisará a… Pendientes… Los cambios reemplazan la agenda… | Pasa del {día} al {día}. Quienes confirmaron tienen que confirmar de nuevo. Se avisará a {N} personas. Quedan {N} puestos sin asignar. |
| Aviso, título | Cambió el horario de {reunión} | Cambió la fecha de {reunión} (si solo cambia la hora, queda como hoy) |
| Aviso, falta responder | (nada) | Confirmá de nuevo. |

## Revisión de flujo

Hecha leyendo código; sin probar ningún rol.

- **Entradas:** Personas, sin cambios. Duplicar: hoy dos (panel y menú que abre el panel); queda una. Publicar y Notificaciones, sin cambios.
- **Repetido en la pantalla:** el panel y el enlace de Duplicar. En el diálogo de publicar, «Podés publicar igual» repite al botón y «Podés seguir editando…» a «Seguir editando».
- **Repetido en otras pantallas:** «Deshacer» reusa el patrón de `UndoCard` (letras, acordes y setlist). La fecha nueva también se dice en Notificaciones.
- **Permisos (no cambian):** duplicar pide permiso de edición (`editor_allowed`); publicar, el de publicar; Deshacer seguiría el de «Reintentar carga»: quien planifica quita todo, el Responsable solo lo de su equipo (y la línea cuenta solo eso).

## Qué necesita la base

| Cambio | ¿Migración? |
|---|---|
| Decir cuántas se cargaron | **Sí:** hoy una asignación cargada sola no se distingue de una puesta a mano |
| Deshacer | **Sí:** además de la marca, una función que las quite y que la carga no las vuelva a poner |
| Duplicar con fecha y título | No: la función ya recibe ambos |
| Diálogo de publicar | No: leer también la fecha publicada |
| Aviso | No: la tarjeta ya sabe si cambió la fecha y si la persona respondió |

Las de la base son de riesgo alto (asignaciones y permisos): migración aditiva, `rls-reviewer`, verificador y OK antes de producción.

## Decisiones

1. ~~Deshacer, o solo el mensaje.~~ **Decidido 12/12/2026: con Deshacer** (con su migración).
2. ~~Dónde se ve la línea.~~ **Decidido 12/12/2026: solo en borrador.** Publicada no se muestra, aunque haya habido carga.
3. ~~Fecha propuesta.~~ **Decidido 12/12/2026: viene una semana después**, y se puede cambiar.
4. ~~Título de la copia.~~ **Decidido 12/12/2026: sin «(copia)»**, editable.
5. ~~Los textos.~~ **Aprobados el 12/12/2026** como están en la tabla.

Al construir (después de la tanda 2, toca lo mismo): registrar en `DESIGN.md` y marcar la etapa 1 en el plan.

## Queda afuera

El recordatorio de pendientes no vuelve a salir a quien ya lo recibió (necesita base; está en `PENDIENTES.md`).
