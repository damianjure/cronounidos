# Invitaciones sin fricción
Objetivo: equipos propuestos por la persona invitada + vínculo automático de cuenta con su persona.
Rama: feat/invitaciones-sin-friccion · Entrega: ask-on-risk · Runner: vitest (`npx vitest run <filtro> --maxWorkers=2`; integración contra PGlite)

## Specs
- S1 (pedido 05/11/2026): «al aceptar la invitación, la persona ve los equipos que puso quien invitó (si los puso) y puede confirmarlos, corregirlos o agregar otros».
- S2: «Lo que elige es una solicitud, no un permiso: queda pendiente y no da acceso hasta que un admin, o el responsable de ese equipo, la valide.»
- S3: «El control debe estar en la base (funciones y RLS), no solo en la pantalla.» El responsable solo ve y resuelve los pedidos de sus propios equipos.
- S4: «nunca vincular solo por email coincidente; solo con email verificado (Google o link de invitación)».
- S5: «quien entró sin invitación (caso del propietario) ve una sugerencia precargada en “Vincular tu cuenta”, confirmable con un clic».
- S6: «un admin no se agrega automáticamente a equipos: permiso y pertenencia son cosas distintas».
- S7: «lo otorgado por un admin llega ya aprobado, a diferencia de lo que se propone la propia persona».
- S8: al invitar un admin o encargado desde una persona del directorio, la cuenta queda vinculada a esa persona; los encargados, como responsables de los equipos de la invitación.
- Supuesto A1 (a confirmar): en invitaciones de admin/editor (`needs_admin`) se vincula la persona al reclamar con email verificado, pero el acceso sigue esperando a un admin (vínculo ≠ permiso).

## Tasks
- T1 · S2,S3,S7 · inline · Migración: tabla de solicitudes de equipo + RLS + funciones (enviar, resolver) + tests de integración · Risk: item 2 (seguridad/RLS) y 1 (migración) · HECHO · 5a743e6 + corrección de avisos del verificador (sin bloqueos; conteo de rechazados y cuenta suspendida) · integración 692/692
- T2 · S4,S5,S8,A1 · inline · Migración: vincular al reclamar invitación + función de sugerencia/vínculo propio verificado + tests · Risk: item 2 · HECHO · ed06264 + corrección (contacto no roba personas con invitación vigente) · integración 708/708 · verificador sin bloqueos
- T3 · S1 · inline · UI: paso de equipos al aceptar (lee equipos de la invitación; confirmar/corregir/agregar) + tests · HECHO · my_team_invitation (solo lectura, solo la invitación propia) + «Tus equipos» en /completar-perfil · suite completa 2284/2284, eslint y tsc limpios · sin verificador independiente (solo lectura propia)
- T4 · S3 · inline · UI: bandeja de solicitudes para admin y responsable · pendiente
- T5 · S5 · inline · UI: sugerencia de un clic en «Vincular tu cuenta» · pendiente
- T6 · cierre · docs/STATUS.md, DECISIONS si corresponde, verificación completa · pendiente

## Log
- L1 (2026-11-05): «Dale: “Haz eso” para habilitar las pruebas de invitaciones y el bloque de invitaciones sin fricción.» / «Sí, empezá»
- L2: mapa del flujo (explorador): `claim_my_invitation` solo se llama desde `src/app/pendiente/page.tsx`; no hay tabla de solicitudes de equipo; `directory_access_requests` es admin-only por RLS; `private.led_teams` sirve para el alcance del responsable; no existe función de vínculo invocable por el usuario.

- L3 (2026-11-05): decisión del propietario sobre A1: «Sí, vincular» (invitaciones de admin/editor vinculan al reclamar con email verificado; el acceso sigue esperando a un admin).