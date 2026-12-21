# Flujos de usuario

Diagramas Mermaid de los recorridos de la app, creados con el skill `diagrama-de-flujo` (`.claude/skills/diagrama-de-flujo/SKILL.md`). Cada archivo declara objetivo, rol, estado y fuente.

**Convenciones:** ⚠ marca una fricción detectada; ★ marca un cambio propuesto. Los «Antes» se leyeron en el código el 24/11/2026, **no se vieron en pantalla**. Los «Después» son propuestas **sin aprobar**: nada de acá es vigente hasta que se decida y se registre en [DECISIONS.md](../DECISIONS.md) y `DESIGN.md`.

Los roles son los de la interfaz actual: Responsable e Integrante por equipo, Programa, Pastor y Admin (`src/lib/area-roles.ts`). «Colabora» y «Solo ve» ya no existen.

| Flujo | Rol | Estado |
| --- | --- | --- |
| [Disponibilidad por función y «Días que puedo»](disponibilidad-por-funcion.md) | Responsable e Integrante | implementado |
| [Responder una asignación y proponer reemplazo](integrante-responder-asignacion.md) | Integrante | antes y propuesta |
| [Contestar disponibilidad y marcar días](integrante-disponibilidad.md) | Integrante | antes y propuesta |
| [Abrir la letra antes del ensayo](integrante-letra-del-ensayo.md) | Integrante (música) | antes y propuesta |
| [Armar, duplicar, publicar y compartir](programa-armar-duplicar-publicar.md) | Programa y Admin | antes y propuesta |
| [Completar puestos y consultar disponibilidad](responsable-puestos-y-propuestas.md) | Responsable | antes y propuesta |
| [Operar el en vivo y pasar el control](en-vivo-operar-y-ceder.md) | Quien opera el vivo | antes y propuesta menor |
| [Consultar y hacer un pedido](pastor-y-publico.md) | Pastor y público | antes y propuesta |
| [Dos «Avisos» y qué pasa sin permiso](avisos-y-sin-acceso.md) | Todos | antes y propuesta |
| [Por rol: app anterior y copia «Simplificar por rol»](por-rol-anterior-y-copia.md) | Coordinación, Responsable e Integrante | anterior implementado; copia en prueba (20/12/2026) |
| [Crono reordenada con las decisiones del 25/11](app-reordenada-2026-11-25.md) | Todos | esquema, recorridos y qué simplificar |

## Resumen de toques (estimado desde el código)

| Tarea | Antes | Después propuesto |
| --- | --- | --- |
| Confirmar una asignación | 1 | 1 |
| Proponer reemplazo al decir «no puedo» | unos 4 más, por la campana | en la misma hoja |
| Contestar una consulta de disponibilidad | 3 | 1 |
| Abrir la letra de la próxima reunión | 4 | 1 o 2 |
| Copiar la reunión anterior con fecha nueva | unos 5 y corregir la fecha a mano | 3, con fecha pedida |
| Completar un puesto vacío desde Inicio | 1 más un desvío por Equipo | directo |
| Pastor: hacer un pedido | 4 | 2 |

Son estimaciones de lectura de código. La prueba con personas ([PRUEBA-USABILIDAD-5-TAREAS.md](../producto/PRUEBA-USABILIDAD-5-TAREAS.md)) las confirma o las desmiente.
