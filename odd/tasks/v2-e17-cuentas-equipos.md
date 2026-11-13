# V2 E17 · Cuentas y equipos

Objetivo: los equipos cambian de Responsable sin perder el control de sus facultades; salidas y suspensiones tienen efectos claros; «Stream» se ve como «Transmisión»; las notas siguen las reglas de acceso del acta. Rama `claude/v2-e17-cuentas-equipos-a91f47` (worktree desde la rama de E16, sin push). Estrategia de entrega: `ask-on-risk`, un commit por tarea. Runner: `npm test` (vitest) y `npm run test:rls` (PGlite); Docker apagado, así que no se aplica nada al Supabase local. Plan: [V2-PLAN-ETAPAS-12-21](../../docs/V2-PLAN-ETAPAS-12-21.md) §8.

## Specs

- **S1 Transmisión:** «"Stream" pasa a llamarse **Transmisión** (video y cámaras) y "Sonido Stream" sigue (audio de la transmisión). La clave interna `stream` no cambia; solo el nombre visible.» El acta L66 dice que los equipos base no se renombran: la excepción es solo del nombre visible, decidida por el propietario.
- **S2 Historial de facultades:** acta L80 «El historial registra facultad, autor y fecha, y la pantalla explica qué permite antes de activarla.»
- **S3 Sucesión y autonomía:** acta L82 «si cambia la persona Responsable de Programa, la nueva hereda la capacidad de gestionar las facultades de los equipos sin Responsable creados por responsables de Programa y recibe un aviso de los equipos que gestiona.» L84 «Cuando se nombra un Responsable y acepta, el equipo pasa a ser autónomo; se conservan las facultades individuales habilitadas y el nuevo Responsable recibe un resumen para revisarlas. Si vuelve a quedar sin Responsable, Programa recupera la gestión […] Se avisa a los Integrantes quién gestiona el equipo en cada cambio.» L965 «Al nombrar Responsable, explicar que debe aceptar antes de que el equipo pase a ser autónomo».
- **S4 Salida y regreso:** acta L90 «Al salir del equipo se desactivan sus facultades individuales allí; si vuelve, comienzan desactivadas […] Quien deja de ser Responsable de Programa pierde la facultad de gestionar esos permisos por ese acceso, aunque haya creado el equipo.»
- **S5 Retirar a un Integrante:** acta L94 «La persona conserva su cuenta y accesos a otros equipos, recibe una notificación interna y el cambio queda en el historial con autor y fecha. Se quitan sus asignaciones futuras de ese equipo, incluso las confirmadas, y se avisa al Responsable del equipo y a Programa para buscar reemplazo.»
- **S6 Directorio para Integrantes:** acta L92 «pueden consultar nombres de compañeros de sus equipos, Responsables de otros equipos y Administración, además de las personas asignadas a reuniones y tareas que tengan autorizadas. Teléfono, correo y otros datos personales de contacto no se abren por defecto.»
- **S7 Suspensión:** acta L896 «Una cuenta suspendida conserva sus asignaciones futuras para revisión, pero no cuentan como confirmadas para cobertura mientras dure la suspensión.» L963 «marcarlas para revisión y avisar a Responsables de equipo y Programa. Si la persona conducía un equipo, avisar a Administración […] Al reactivar la cuenta no devolver automáticamente una asignación que otra persona ya cubrió. Registrar suspensión y reactivación con autor y fecha».
- **S8 Eliminación de cuenta:** acta L961 «Al eliminar una cuenta, advertir específicamente y pedir confirmación explícita; no inferir borrado automático de la ficha de persona ni de sus antecedentes. Antes de confirmar mostrar efectos conocidos y asuntos que requieren revisión». L959 «Diferenciar retirar de un equipo, suspender o retirar un acceso general y eliminar una cuenta.» Decidido (P11): desactivación definitiva, estado «eliminada», sin borrar la fila de Auth hasta decidir la retención.
- **S9 Notas:** «Notas (se rehace en E17): mecanismo propio como el acta: se registra quién pierde y quién recupera acceso al cambiar su equipo o su confirmación; al volver a un equipo no se recuperan las notas.» L151 «al dejar de pertenecer al equipo destinatario, una persona pierde acceso a las notas particulares […] Si la persona vuelve al equipo, no recupera automáticamente las notas anteriores; recibe las nuevas». L152 lo mismo para notas generales. L150 confirmación perdida y recuperada. L153 «cuando una persona pierde el acceso a una nota, el aviso correspondiente desaparece de su bandeja». L154 «vuelve a recibir un aviso interno […] Evitar avisos duplicados». L142 «Cada respuesta nueva genera aviso interno a la autora y a las personas autorizadas, excepto quien respondió.» L144 «si llega una respuesta a una nota archivada, vuelve a aparecer». L137 «Administración puede tanto leer como responder las notas generales».
- **S10 Responsable de participación:** acta L921 «el Responsable del equipo puede elegir durante la preparación a la persona responsable o prioritaria entre quienes dieron su OK; Responsable de Programa o Administración también pueden designarla […] Si todavía no se eligió, mostrar "Falta elegir responsable". Este pendiente no impide publicar».

Reglas del propietario: no push/PR/merge; nada a producción ni consulta a producción sin «sí» explícito; solo Supabase local (`supabase migration up --local`, nunca `db reset`); datos ficticios; no tocar `live_*` ni la consola del vivo (E15). Migraciones con prefijo `20261123…`.

## Tasks

| T | S | Ruta | Estado | Commit |
| --- | --- | --- | --- | --- |
| T1 | S1 | inline · rls-reviewer | hecha (RED→GREEN, 4 pruebas; rls-reviewer sin hallazgos altos ni medios) | ver commit |
| T2 | S2 | inline · rls-reviewer | hecha (RED→GREEN, 6+2 pruebas) | ver commit |
| T3 | S3 | inline · rls-reviewer · verificación independiente | pendiente | — |
| T4 | S4 | inline | pendiente | — |
| T5 | S5 | inline · rls-reviewer | pendiente | — |
| T6 | S6 | inline · rls-reviewer | pendiente | — |
| T7 | S7 | inline · rls-reviewer · verificación independiente | pendiente | — |
| T8 | S8 | inline · rls-reviewer · verificación independiente | pendiente | — |
| T9 | S9 | inline · rls-reviewer · verificación independiente | pendiente | — |
| T10 | S9 | inline · rls-reviewer | pendiente | — |
| T11 | S10 | inline · rls-reviewer | pendiente | — |
| T12 | docs | inline | pendiente | — |

## Log

- L1 (13/11/2026, pedido original de la sesión que me abrió): «Construí la etapa E17 «Cuentas y equipos» de Crono Unidos V2. Está definida en `docs/V2-PLAN-ETAPAS-12-21.md` §8 (requisitos, 12 tareas, archivos, datos, pruebas, riesgo). […] Las migraciones son aditivas, usan los timestamps reservados para E17 en el plan §0.1, y pasan por el agente `rls-reviewer` antes de commitear. El riesgo de la etapa es alto: pedí verificación independiente en las tareas que toquen permisos, cuentas o datos. […] NO hagas push, PR ni merge. NO apliques ninguna migración a producción ni consultes la base de producción (el proyecto Supabase `ivmhgizuofxdvvvzdxnl`) sin un «sí» explícito del propietario […] Solo se usa el Supabase local […]. E15 (vivo completo) corre en paralelo en otra rama y otra sesión: no toques sus archivos (consola del vivo, `live_*`).»
- L2: Docker apagado: todas las pruebas de base corren en PGlite (`tests/integration`, `npm run test:rls`).
- L3: T1. Migración `20261123090000`. `rls-reviewer`: tres bajos aceptados (si ya existe otro equipo «Transmisión» el UPDATE lo salta y queda «Stream»; un equipo suelto «Transmisión» se resuelve como `stream`; el renombre de datos existentes no tiene prueba porque PGlite aplica todo desde cero). Prueba antigua cambiada a propósito: `program-area-seed` espera «Transmisión» en una organización nueva.
- L4: T2. Migración `20261123100000`: `private.member_faculty_events` (sin FK, RLS activada, sin grants), disparador sobre insert/delete de `member_faculties` (volver a activar una ya activa es UPDATE: no registra), `list_faculty_history(p_team)` para quien gestiona facultades. Pantalla: lista y explicación por facultad en «Equipo del área». `rls-reviewer` sin altos ni medios; bajo corregido (RLS). Sin prueba: camino de Programa sobre equipo sin Responsable ni otra organización (lo cubre `can_manage_faculties`, ya probado en `v2-programa-equipos`).
