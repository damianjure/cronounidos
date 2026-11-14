# Invitar al equipo del Responsable con el componente de Personas

Objetivo: el panel «Invitar al equipo» de «Equipo del área» deja de tener su propio formulario y reutiliza «Invitar con acceso» de Personas, acotado al equipo del Responsable (P5). Rama `claude/feat-invitar-equipo-responsable-c6c78a` (worktree, sin push). Estrategia: `ask-on-risk`, un commit por tarea. Runner: `npm test` y `npm run test:rls` (PGlite). Sin migraciones: la guarda `private.user_may_invite` ya cubre el caso.

## Specs

- **S1** PENDIENTES §1: «Panel «Invitar al equipo» del Responsable: que reutilice el componente de Personas acotado a su equipo (P5; quedó fuera de E12 T3).»
- **S2** DECISIONS (P5): «Una sola vía para invitar (P5): Personas («Agregar persona» → «Invitar con acceso»). El panel «Invitar al equipo» del Responsable reutiliza el mismo componente acotado a su equipo; Administración enlaza a Personas (E12 T3).»
- **S3** DECISIONS (etapa 3, «Quién invita»): «Responsable de equipo solo a Integrantes de su equipo y de su nómina.» Nunca Administración, Pastor, otros equipos ni Programa; se evalúa en la base (`private.user_may_invite`), la interfaz solo elige qué mostrar.
- **S4** E16 modelo mixto: invitar a un equipo siempre pide aceptación; la persona nueva o con cuenta recibe una oferta, no acceso directo.
- **S5** Lo anterior sigue igual: lista de invitaciones del equipo, reintento de envío, cancelar/renovar, enlace de un solo uso.
- **S6** Suposición conservadora (marcada): el Responsable invita solo a personas ya cargadas en la nómina de su equipo; no crea personas nuevas (eso queda como pregunta al propietario).

## Tasks

| T | S | Ruta | Estado | Commit |
| - | - | - | - | - |
| T1 | S1-S3, S5 | inline | hecho | 13f008a |
| T2 | S3 | verificación independiente + rls-reviewer | hecho: sin bloqueantes; se sumaron 2 pruebas de integración | ver git log |
| T3 | S1 | inline (docs) | hecho | ver git log |

Risk de T1: ítem 2 (permisos de quién invita; la guarda no cambia, cambia la superficie que la invoca y se elimina una acción de servidor).

## Log

- L1 (2026-11-13, sesión madre): «Construí el pendiente «Panel "Invitar al equipo" del Responsable» de `docs/PENDIENTES.md` §1 (origen: P5 y E12 T3, que lo dejó fuera): el Responsable de un equipo debe poder invitar a personas a SU equipo reutilizando el componente de Personas (flujo «Agregar persona» → «Invitar con acceso»), acotado a su equipo, en lugar de tener un formulario propio. […] el Responsable solo invita a Integrantes de su equipo y de su nómina, nunca a Administración, Pastor, otros equipos ni Programa; verificalo con pruebas negativas […] pasá todo cambio de RLS o de acceso a datos por el agente `rls-reviewer`, y pedí una verificación independiente […] Migraciones solo si hacen falta.»
- L2 (verificación del código): el panel propio YA existe (`TeamInvitations` + `inviteTeamMember`, etapa 3/E16 T7). Lo pendiente es reemplazar su formulario por `ProgramInvitations` («Invitar con acceso» de Personas, que hoy solo ve el Responsable de Programa) con las opciones acotadas a su equipo. Las pruebas negativas de la base ya existen en `tests/integration/v2-invitaciones.test.ts` (otro equipo, Responsable, Pastor, fuera de la nómina, Integrante, otra organización). No hace falta migración.
- L3 (revisiones): `rls-reviewer` y un verificador independiente: sin bloqueantes. Advertencia heredada (no del cambio): `invite_person_access` reutiliza la fila de una persona con invitación aceptada o cancelada ajena y la pisa a borrador con `created_by` propio; acotado a Integrante del propio equipo; no se tocó SQL. Huecos cerrados con pruebas: Responsable de otro equipo con persona de mi nómina, persona inexistente, reinvitar con invitación en curso. Sin probar: equipo inactivo propio y persona de otra organización.
