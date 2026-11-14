# Invitar al equipo del Responsable con el componente de Personas

Objetivo: el panel «Invitar al equipo» de «Equipo del área» deja de tener su propio formulario y reutiliza «Invitar con acceso» de Personas, acotado al equipo del Responsable (P5). Rama `claude/feat-invitar-equipo-responsable-c6c78a` (worktree, sin push). Estrategia: `ask-on-risk`, un commit por tarea. Runner: `npm test` y `npm run test:rls` (PGlite). Sin migraciones: la guarda `private.user_may_invite` ya cubre el caso.

## Specs

- **S1** PENDIENTES §1: «Panel «Invitar al equipo» del Responsable: que reutilice el componente de Personas acotado a su equipo (P5; quedó fuera de E12 T3).»
- **S2** DECISIONS (P5): «Una sola vía para invitar (P5): Personas («Agregar persona» → «Invitar con acceso»). El panel «Invitar al equipo» del Responsable reutiliza el mismo componente acotado a su equipo; Administración enlaza a Personas (E12 T3).»
- **S3** DECISIONS (etapa 3, «Quién invita»): «Responsable de equipo solo a Integrantes de su equipo y de su nómina.» Nunca Administración, Pastor, otros equipos ni Programa; se evalúa en la base (`private.user_may_invite`), la interfaz solo elige qué mostrar.
- **S4** E16 modelo mixto: invitar a un equipo siempre pide aceptación; la persona nueva o con cuenta recibe una oferta, no acceso directo.
- **S5** Lo anterior sigue igual: lista de invitaciones del equipo, reintento de envío, cancelar/renovar, enlace de un solo uso.
- **S6** Decisión del propietario (13/11/2026): «el Responsable TAMBIÉN puede crear personas nuevas desde el panel («Agregar persona»), no solo invitar a las ya cargadas». La persona nueva queda SOLO en la nómina del equipo del Responsable (nunca otro equipo ni Programa); se busca antes coincidencias por correo y nombre (P7: «Usar esta persona»); la invitación sigue pasando por `private.user_may_invite` sin cambiarla.

## Tasks

| T | S | Ruta | Estado | Commit |
| - | - | - | - | - |
| T1 | S1-S3, S5 | inline | hecho | 13f008a |
| T2 | S3 | verificación independiente + rls-reviewer | hecho: sin bloqueantes; se sumaron 2 pruebas de integración | ver git log |
| T3 | S1 | inline (docs) | hecho | ver git log |
| T4 | S6 | RPC `create_team_person` (migración `20261129100000`) | hecho: 013bedb | 013bedb |
| T5 | S6 | UI «¿No está en la lista?» + «Usar esta persona» | hecho: d55bf67 | d55bf67 |

Risk de T1: ítem 2 (permisos de quién invita; la guarda no cambia, cambia la superficie que la invoca y se elimina una acción de servidor).

## Log

- L1 (2026-11-13, sesión madre): «Construí el pendiente «Panel "Invitar al equipo" del Responsable» de `docs/PENDIENTES.md` §1 (origen: P5 y E12 T3, que lo dejó fuera): el Responsable de un equipo debe poder invitar a personas a SU equipo reutilizando el componente de Personas (flujo «Agregar persona» → «Invitar con acceso»), acotado a su equipo, en lugar de tener un formulario propio. […] el Responsable solo invita a Integrantes de su equipo y de su nómina, nunca a Administración, Pastor, otros equipos ni Programa; verificalo con pruebas negativas […] pasá todo cambio de RLS o de acceso a datos por el agente `rls-reviewer`, y pedí una verificación independiente […] Migraciones solo si hacen falta.»
- L2 (verificación del código): el panel propio YA existe (`TeamInvitations` + `inviteTeamMember`, etapa 3/E16 T7). Lo pendiente es reemplazar su formulario por `ProgramInvitations` («Invitar con acceso» de Personas, que hoy solo ve el Responsable de Programa) con las opciones acotadas a su equipo. Las pruebas negativas de la base ya existen en `tests/integration/v2-invitaciones.test.ts` (otro equipo, Responsable, Pastor, fuera de la nómina, Integrante, otra organización). No hace falta migración.
- L3 (revisiones): `rls-reviewer` y un verificador independiente: sin bloqueantes. Advertencia heredada (no del cambio): `invite_person_access` reutiliza la fila de una persona con invitación aceptada o cancelada ajena y la pisa a borrador con `created_by` propio; acotado a Integrante del propio equipo; no se tocó SQL. Huecos cerrados con pruebas: Responsable de otro equipo con persona de mi nómina, persona inexistente, reinvitar con invitación en curso. Sin probar: equipo inactivo propio y persona de otra organización.
- L4 (2026-11-13, sesión madre, decisión del propietario): «el Responsable TAMBIÉN puede crear personas nuevas desde el panel («Agregar persona»), no solo invitar a las ya cargadas. […] la persona nueva queda SOLO en la nómina del equipo del Responsable (nunca otro equipo ni Programa), se busca antes coincidencias por correo y nombre para no duplicar (P7: ofrecer «Usar esta persona»), y la invitación sigue pasando por la guarda `private.user_may_invite` sin cambiarla.»
- L5 (T4/T5): no existía una acción del Responsable para crear personas en `main` (`create_directory_person` exige `assign` global). Antecedente `0c668c4` (rama `fix/e12-cabos-sueltos`) mirado, no copiado: nueva migración `20261129100000` con `create_team_person(org, team, first, last, email, allow_duplicate)`; solo `assign` en ese equipo, nunca Programa salvo Administración, sin contactos ni acceso. Duplicado por nombre completo (sin mayúsculas ni tildes) o por correo de contacto del directorio: error `Duplicate` sin decir quién ni dónde; se saltea solo con la casilla «Es otra persona: crear de todos modos». Como el Responsable no lee contactos ni personas de otros equipos, la coincidencia visible («Usar esta persona») es solo con su nómina; el resto se detecta en la base. ROJO observado: 4 de 6 pruebas de integración y 6 de 6 de acción/panel fallaron antes de implementar.
- L6 (revisiones de T4/T5, `rls-reviewer` y verificador independiente): sin bloqueantes. Se corrigieron con prueba en ROJO: (a) un Integrante con la facultad «assign» pasaba `private.can`; ahora se exige además `private.can_manage_area` (Responsable del equipo o Administración); (b) el chequeo por correo confirmaba contactos de otros equipos; ahora solo cuenta contactos de personas que quien llama ya puede ver (el nombre sigue siendo org-wide). Pruebas sumadas: Administración en Programa, Pastor en Programa, correo inválido, equipo inexistente. Casilla «crear de todos modos» sin estado propio (se desmonta y no queda tildada). Límites declarados en la migración: sin tope de tasa por llamante (haría falta `created_by` en `people`) y `p_allow_duplicate` lo puede enviar cualquier llamada directa al RPC.
