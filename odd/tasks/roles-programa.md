# Roles por equipo, área Programa y alta de persona unificada

Objective: un solo modelo de acceso (Admin y Consulta globales; Responsable, Colabora y Solo ve por equipo), cinco áreas base (Música, Sonido, Stream, Multimedia, Programa) que reemplazan al rol Producción, interruptores por área, revisión del programa y alta de persona con cumpleaños, nota y equipos nuevos.
Branch: `feat/roles-programa` (worktree `.worktrees/roles-programa`, desde `main` 7f9ad9f) · Delivery: `ask-on-risk`, un PR por slice de alto riesgo · Test runner: `npx vitest run tests/integration/<archivo>` (PGlite, sin red).
Auditoría Opus del plan: 03/11/2026, solo lectura; hallazgos en el Log (L3).

## Specs

- S1 — «Solo Admin es global. Todo lo demás vive dentro de un equipo.» Global: Admin y Consulta. Por equipo: Responsable, Colabora, Solo ve.
- S2 — Cinco equipos base: Música, Sonido, Stream, Multimedia y Programa, con candado: «no se borran». Equipos extra: fijos (Bienvenida, Cierre, Especial musical, Limpieza) o temporales (archivado manual).
- S3 — «Responsable lo nombra solo Admin.» Colabora y Solo ve: Admin, el Responsable en su equipo y el Responsable de Programa en cualquier equipo. Nadie toca su propio nivel ni baja a un Responsable.
- S4 — Interruptores por área (no por persona) para los Colabora; arrancan activados lo que hoy ya pueden hacer. Fijos «solo Responsable»: gestionar el equipo, aprobar tareas propuestas, nombrar Responsables, dar cuentas, contactos.
- S5 — Programa: el Responsable hace lo de Producción; el Colabora «puede asignar», prepara en borrador y opera el vivo si el interruptor está activo; «el responsable es el que termina de dar el ok».
- S6 — Botón «Enviar a revisión», pop-up «Enviado. En espera de aprobación de [Responsable de Programa]», estado «En espera de aprobación».
- S7 — Tareas de Programa a otras áreas: «Propuesta» hasta que el Responsable del área las aprueba.
- S8 — Vivo: ceder a Responsable o Colabora de Programa o a Admin; iniciar y cerrar la reunión solo Responsable o Admin.
- S9 — Alta: cumpleaños `dd/mm/aaaa` con calendario (año opcional), nota interna de 280 caracteres, equipos y funciones nuevos dentro del formulario, sin «Disponibilidad habitual».
- S10 — Cumpleaños, nota y contactos los ven Admin, Responsable de Programa y el Responsable del equipo de la persona, en tablas propias con RLS.
- S11 — Retirar el perfil Editor del alta (el valor `edit_schedule` queda en la base).
- S12 (slice 1, seguridad) — Un equipo base no cambia `area_key`, `name` ni `active` y no se borra; `area_key` solo lo asigna Admin. `team_memberships` registra quién sumó a cada persona.

## Tasks

- [x] T1 · S12 · inline · Seguridad: triggers de equipos y `added_by` — commit: `0d991cc` (RED: 9 de 12 fallas en `tests/integration/team-protection.test.ts` antes de la migración; GREEN: 12/12; `npm run test:rls` 43 archivos / 465 pruebas, lint y typecheck limpios)
- [x] T2 · S5 · inline · Enum `publish` en migración propia — commit: `feat(db): add publish permission value` (hash en el log de git; RED: 3 de 6 fallas en `tests/integration/permission-publish.test.ts` antes de la migración, los otros 3 son fijaciones de presets previos; GREEN: 6/6; `npm run test:rls` 44 archivos / 471 pruebas, lint y typecheck limpios)
- [ ] T3 · S5 · inline · Separar editar de publicar — commit: pendiente
- [ ] T4 · S2 · inline · `area_key` `program`, mapeo, siembra y `is_production` nuevo — commit: pendiente
- [ ] T5 · S1 · inline · Migrar Producción y Editor, limpiar permisos sueltos — commit: pendiente
- [ ] T6 · S4 · inline · Interruptores por área — commit: pendiente
- [ ] T7 · S8 · inline · Vivo — commit: pendiente
- [ ] T8 · S10 · inline · Cumpleaños y nota con RLS — commit: pendiente
- [ ] T9 · S9 · inline · Alta: acceso nuevo y solicitudes viejas — commit: pendiente
- [ ] T10 · S9 · inline · Alta: interfaz y equipos nuevos — commit: pendiente
- [ ] T11 · S7 · inline · Tareas «Propuesta» — commit: pendiente
- [ ] T12 · S6 · inline · Enviar a revisión y cambios pendientes — commit: pendiente
- [ ] T13 · S3 · inline · Navegación y Mi área — commit: pendiente

Route declaration: todo inline; ningún slice pasa el criterio de Writer trigger (unidades dependientes entre sí).

## Log

- L1 (03/11/2026) — Pedido original, textual: «Si el cumpleaños y los datos los ven y la nota también, administración, producción y el responsable de cada equipo que vean día, mes y año, eso es lo mismo, no pasa nada.» · «Bienvenida, cierre, especial, musical. Si quiere la persona, se pueda, si quiere el que hace el programa. Puedo ponerlo como algo fijo, como un equipo» · «El programa, el que colabora, puede asignar también. Asignar personas, el responsable es el que termina de dar el ok y el que revisa el programa es el responsable.» · «Los interruptores van por área.» · «El interruptor de operar el vivo se otorga por área y no de forma fija.» · «Me gustaría que el editor lo retiremos, no pasa nada.»
- L2 — «Ok, cualquier duda, cualquier cosa que necesites cambiar, modificar, escribímelo acá.» Autoriza arrancar el slice 1 en rama nueva.
- L3 — Auditoría Opus (solo lectura): (a) hoy el Responsable ya lee contactos de su equipo (`contact_read`); (b) cumpleaños y nota no pueden ir en `person_contacts` (RLS filtra filas, no columnas); (c) el paquete de Producción no se obtiene con `save_member_access` (falta `plan` y `operate_live` sin equipo); (d) un Responsable puede renombrar o archivar su equipo y cambiar `area_key` por RLS; (e) un Responsable suma a cualquier persona a su equipo y así ve sus datos privados; (f) `operate_live` se chequea sin equipo en unas 18 funciones; (g) `plan` aparece en unas 106 comprobaciones; (h) las solicitudes viejas Planificador o Editor reabren permisos viejos; (i) la siembra de áreas por nombre duplicaría equipos. Verificados por el parent: (a), (c), (d parcial) y la ubicación de `transition_live`.
- L4 — Decisiones del parent, a corregir si el propietario no está de acuerdo: `operate_live` por interruptor como permiso con `source` nuevo y resincronización; Admin y Responsable de Programa crean equipos; los equipos base quedan inmutables; quien suma a alguien a un equipo queda registrado.
- L5 — Corrección: el parent escribió «40 minutos de piloto» sin base. Dato real: producción sin uso hasta alrededor del 02/11/2026; confirmar cuentas Producción y Editor antes de T5.
- L6 (03/11/2026, slice 1) — Hecho en `0d991cc`. Decisiones menores: en contexto de sistema `stamp_team_membership` no pisa `added_by` (solo fuerza el valor cuando hay `auth.uid()`); en el INSERT de `guard_base_team` un `area_key` nulo nunca se bloquea (el trigger `default_area_key` lo deja nulo si la clave ya está tomada). Admin no puede borrar un equipo común con permisos que lo referencian (FK de `permission_grants`), igual que antes. Pendiente para otro slice: el `42501` al editar un equipo base sale como «No se pudo guardar…» genérico (`saveDirectoryItem`) y como `?error=uso` al borrar; las acciones de `personas` no tienen hoy un patrón por SQLSTATE.
- L7 (03/11/2026) — Pedido del propietario, textual: «Ok, ponele un mensaje propio con el rechazo de por qué fue rechazado.» Hecho como segundo commit del slice 1 (`saveDirectoryItem` y `deleteDirectoryItem` reconocen `42501` + «Base team is locked»; `?error=bloqueado`). Revisión nativa del primer commit (`0d991cc`): aprobada y acusada; dos avisos no bloqueantes (R1-001 y R3-membership-audit-update-gap): el trigger de `added_by` solo corre en INSERT, así que un UPDATE de `team_memberships` por quien tiene `assign` podría reescribir `added_by`/`added_at`. Falta decidir en un slice aparte si se bloquea ese UPDATE (por ejemplo con un trigger BEFORE UPDATE que conserve los valores).
- L8 (03/11/2026, slice 2) — Hecho. `publish` queda en `permission_action` y en `permissionActions` (validación del servidor); no está en la lista visible del formulario de permisos sueltos ni en ningún preset. No hay otros lugares que repliquen el enum en `src` (sin tipos generados). Los presets de `approve_member` (admin, planner, editor, leader, member) y `save_member_access` (Producción, Responsable) quedaron fijados por test con sus permisos exactos; ninguno incluye `publish`.
- L9 (03/11/2026, cierre del aviso del slice 1) — Hecho (L8 ya lo ocupa el slice 2). Migración `20261103090500_team_membership_audit_lock.sql`: trigger BEFORE UPDATE `private.keep_team_membership_audit()` (SECURITY INVOKER, `search_path=''`) que con `auth.uid()` no nulo conserva `old.added_by`/`old.added_at` (se ignora lo que mande el UPDATE, igual que el insert); contexto de sistema sin bloqueo. Decisión: ignorar en vez de rechazar con 42501. Tests nuevos en `tests/integration/team-protection.test.ts` (Responsable no cambia los campos; sistema sí). RED: 1 falla; verde: 14/14; `test:rls` 473 pruebas, lint y typecheck pasan.
