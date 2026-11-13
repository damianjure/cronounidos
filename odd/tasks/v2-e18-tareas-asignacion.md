# V2 E18 · Tareas y asignación

Objetivo: las tareas tienen salida cuando alguien no puede hacerlas, avisan antes de vencer, y la asignación aprovecha la función principal sin pisar cruces; el reemplazo durante la reunión queda registrado. Rama `claude/v2-e18-tareas-asignacion-fb206b` (desde `main` con E12–E17, sin push). Estrategia de entrega: `ask-on-risk`, un commit por tarea. Runner: `npm test` (vitest) y `npm run test:rls` (PGlite). Plan: [V2-PLAN-ETAPAS-12-21](../../docs/V2-PLAN-ETAPAS-12-21.md) §9.

## Specs

- **S1 «No puedo hacerla»:** acta L717 «la persona responsable puede indicar "No puedo hacerla" incluso después de haber aceptado la tarea. Mientras una persona propuesta considera asumir la responsabilidad, la tarea muestra "Necesita responsable".» L716, L718–721 (propuesta a una persona por vez, aceptar o rechazar, cancelar propuesta, sin colaboradores → «Necesita responsable» y aviso al Responsable o, sin él, a Responsable de Programa y Administración).
- **S2 Recordatorios:** acta L690 «Las tareas pendientes con fecha límite tienen un recordatorio el día anterior a las 17:00 por defecto o a la hora personal, agrupando las que venzan ese mismo día, y otro al vencerse.» L822 «si la tarea tiene solo fecha límite, vence a las 23:59 de ese día en Buenos Aires». L691 destinatarios. L692–695 hora personal (P12: entra solo la preferencia, 17:00 por defecto, con el corte de 24 h). L804–808 recordatorio de reunión y corte de 24 h.
- **S3 Función principal:** acta L746 «cada persona puede tener una función principal predeterminada por equipo […] Al indicar que está disponible para una reunión, se la asigna automáticamente al puesto correspondiente a esa función». L750 «si la reunión no tiene creado el puesto correspondiente, el Responsable del equipo lo agrega; Crono no lo crea automáticamente». L752–760 cambios, conflictos y excepciones (elección manual se conserva).
- **S4 Cruces:** acta L762 «si al asignar se detecta que dos puestos requieren a la misma persona al mismo tiempo, Crono muestra el conflicto antes de guardar y permite cancelar o continuar con un motivo de excepción.» L764 automática con conflicto queda sin asignar. L2483 «autorizar un cruce con motivo y proponer un reemplazo corresponde al Responsable del equipo que asigna, Responsable de Programa y Administración; no se concede por la sola facultad individual de asignar.» L2485 excepción de Integrante de Programa con «Puede asignar».
- **S5 Reemplazo en la reunión:** acta L770–790: «Necesita reemplazo», propuesta y aceptación específica, una por vez, sin cuenta con registro manual, regreso de la persona original, cobertura sin cubrir mientras tanto.
- **S6 Reuniones idénticas:** acta L2105 «Encuentros con idénticos inicio y fin: elegir uno. Cruces parciales: permitir ambos con advertencia».
- **S7 Disponibilidad que no cargó:** acta L1790 «permitir crear el borrador aun si no se pueden cargar las respuestas de disponibilidad, con advertencia». L1792 «"Reintentar" antes de crear o "Crear borrador igual". En el borrador, mostrar una nota persistente en "Personas y puestos" con "Reintentar carga" […] al éxito, retirarla y mostrar "Disponibilidad actualizada" […] Al publicar con esta disponibilidad aún sin cargar, advertir en la ventana y permitir continuar». L1794–1796 recuperación parcial e idempotente.
- **S8 Retirar equipo invitado ya aceptado:** acta L1642 «Para retirar a un equipo que ya aceptó, pedir confirmación y avisar a su Responsable y a las personas asignadas de ese equipo. Conservar invitación, aceptación y retiro con fecha y autor». L1644 efectos en reunión futura; L1646 tareas dejan de contar y nueva invitación pide nueva aceptación.
- **S9 Lectura de `area_tasks`:** «Pruebas de integración de lectura de `area_tasks` (sugerido por la revisión de acceso de la etapa 6).»
- **S10 Cancelar y reactivar tareas (P10):** acta L708 «cancelar y eliminar son acciones distintas. Una tarea cancelada deja de afectar la preparación del equipo y deja de generar recordatorios; se avisa internamente a sus personas asignadas. Pueden cancelarla el Responsable del equipo y Administración; si no hay Responsable del equipo, también Responsable de Programa.» L709 «al cancelar se solicita un motivo y la tarea permanece en el historial como "Cancelada"; una persona autorizada puede reactivarla si fue un error.» L710 «Al reactivarse vuelve pendiente o se muestra vencida si ya pasó su fecha límite; se avisa internamente a las personas asignadas.»
- **S11 Eliminar y restaurar tareas (P10):** acta L709 «La eliminación se reserva a tareas creadas por error: desaparecen de la lista, pero el historial conserva quién las eliminó y cuándo.» L710 pueden eliminar el Responsable del equipo y Administración; sin Responsable, también Responsable de Programa. L711 «antes de eliminar se pide confirmación, explicando que la tarea desaparecerá de la lista, y un motivo breve. […] Administración puede restaurarla si la eliminación fue un error; recupera sus datos y asignaciones anteriores y vuelve pendiente para revisar su estado.» L712 «Si ya pasó su fecha límite, queda pendiente y se muestra "Vencida"; si la fecha es futura, se programan los recordatorios que aún no hayan ocurrido. La asignación de una persona que ya no pertenece al equipo queda pendiente de revisión, sin reactivarse automáticamente. El historial registra quién restauró la tarea y cuándo.»
- **S12 Confirmar actividades específicas (P10):** acta L2100 «Confirmar toda la reunión una vez; actividades específicas se responden separadamente.»

Reglas del propietario: no push/PR/merge; nada a producción ni consulta a producción sin «sí» explícito; solo Supabase local (`supabase migration up --local`, nunca `db reset`); datos ficticios; no tocar archivos de E20 (feedback, repertorio, migraciones `20261126…`). Migraciones con prefijo `20261124…`.

## Tasks

| T | S | Ruta | Estado | Commit |
| --- | --- | --- | --- | --- |
| T1 | S9 | inline | hecha (regresión: 5 pruebas en verde desde el inicio, sin migración) | ver commit |
| T12 | S10 | inline · rls-reviewer | hecha (RED→GREEN, 10 pruebas; rls-reviewer: 1 alto, 2 medios corregidos) | ver commit T12+T2 |
| T2 | S1 | inline · rls-reviewer | hecha (RED→GREEN, 9 pruebas; revisión junto con T12) | ver commit T12+T2 |
| T3 | S2 | inline · rls-reviewer | pendiente | |
| T4 | S2 | inline · rls-reviewer | pendiente | |
| T13 | S11 | inline · rls-reviewer · verificación independiente | pendiente | |
| T5 | S3 | inline · rls-reviewer | pendiente | |
| T6 | S3 | inline · rls-reviewer · verificación independiente | pendiente | |
| T7 | S4 | inline · rls-reviewer | pendiente | |
| T8 | S5 | inline · rls-reviewer · verificación independiente | pendiente | |
| T9 | S6 | inline | pendiente | |
| T10 | S7 | inline · rls-reviewer | pendiente | |
| T11 | S8 | inline · rls-reviewer | pendiente | |
| T14 | S12 | inline · rls-reviewer | pendiente | |
| T15 | docs | inline | pendiente | |

## Log

- L1 (13/11/2026, pedido original de la sesión que me abrió): «Construí la etapa E18 «Tareas y asignación» de Crono Unidos V2, definida en `docs/V2-PLAN-ETAPAS-12-21.md` §9 (requisitos S1–S8, 15 tareas, archivos, datos, pruebas, riesgo). […] Abrí `odd/tasks/v2-e18-tareas-asignacion.md` antes del primer cambio de código (specs con citas textuales, tareas, log), con tests en RED antes de cada cambio y commits por unidad con tests y docs. Las migraciones son aditivas y usan solo el prefijo reservado `20261124…` […]. Todo cambio de RLS o de acceso a datos pasa por el agente `rls-reviewer`; las tareas con riesgo alto (ítems 1–4 del plan) llevan verificación independiente. […] NO hagas push, PR ni merge salvo que el propietario lo pida; NO apliques migraciones a producción ni consultes la base de producción […] sin un «sí» explícito […]; solo base local […]; no toques los Supabase de caja-chica ni docu-media-us; datos de prueba ficticios.»
- L2: orden de implementación: T1, T12, T2, T3, T4, T13, T5…T11, T14, T15 (T12 antes de T3 para que los recordatorios excluyan canceladas).
- L3: T12 agrega `due_date` a `area_tasks` (no existía; T3 lo usa) y la tabla `area_task_events` (historial compartido con T13). Los archivos de T12 se numeraron `20261124083000/084000` (antes que T2 `085000/090000`) porque T2 usa sus helpers y ambos redefinen `list_area_prep` (gana la última). Regla: toda redefinición posterior de `list_area_prep` debe conservar los campos anteriores.
- L4: rls-reviewer sobre T12: (alto) Programa sin Responsable no veía las canceladas → `can_see_area` y la política de lectura ahora usan `can_manage_faculties`; (medio) orden de locks reunión→tarea en cancelar/reactivar y en T2; el estado previo se guarda en el evento «reactivated». Pendiente conocido: `set_area_task_done` no usa lock ni guarda de estado, una tarea cancelada en paralelo podría quedar con `done` (se corrige en reactivar, que la deja pendiente). Las tablas con `meeting_id` necesitan la política `rehearsal_audience` (la exige `team-rehearsals-visibility.test.ts`).
- L5: T12 y T2 se commitearon juntos (comparten `list_area_prep`, modelo y pantalla de Mi equipo).
