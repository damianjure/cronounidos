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
- T4 · S3 · UI y RPC de lectura acotada para bandeja Admin/Responsable · HECHO local · 20261105060000 + 20261105070000; la autorización de resolución permanece en `resolve_team_request`; revisión independiente de seguridad aprobada; sin migración remota.
- T5 · S5 · sugerencia de un clic en «Vincular tu cuenta» · HECHO local · commit `5c0abf4`; tests y revisión independiente aprobados.
- T6 · cierre · docs/STATUS.md, DECISIONS si corresponde, verificación completa · HECHO local con límites: suite completa 2321/2321 antes del último refuerzo, pruebas focales posteriores 40/40, lint/tipos/formato/build/diff-check pasaron; navegador/E2E no verificados; migraciones solo PGlite, sin aplicación remota.

## Log
- L1 (2026-11-05): «Dale: “Haz eso” para habilitar las pruebas de invitaciones y el bloque de invitaciones sin fricción.» / «Sí, empezá»
- L2: mapa del flujo (explorador): `claim_my_invitation` solo se llama desde `src/app/pendiente/page.tsx`; no hay tabla de solicitudes de equipo; `directory_access_requests` es admin-only por RLS; `private.led_teams` sirve para el alcance del responsable; no existe función de vínculo invocable por el usuario.

- L3 (2026-11-05): decisión del propietario sobre A1: «Sí, vincular» (invitaciones de admin/editor vinculan al reclamar con email verificado; el acceso sigue esperando a un admin).
- L4 (2026-11-05): «Leé odd/tasks/invitaciones-sin-friccion-PROMPT.md y seguí desde ahí con T4, T5 y T6.»
- L5: T4 y T5 son unidades de UI independientes con superficies disjuntas; el explorer configurado falló `invalid_request` y no hay Agent nativo expuesto. No tocar migraciones/RLS; la base y sus pruebas existentes conservan la autoridad de permisos.
- L6: dos intentos de despacho a `gentle-ai-worker` fueron rechazados antes de arrancar (`invalid-published-state` y luego `Writer bootstrap requires the original safe project root`). No hubo cambios de código por workers.
- L7: `session_worktree_register` confirmó que este repo es independiente del safe root; la delegación requiere `subagent_run(repository_root=...)` y consentimiento directo del propietario.
- L8: se detuvo antes de escribir código, esperando autorización explícita para dos workers en el repo independiente; no hubo cambios de código.
- L9: el propietario autorizó «Sí, autorización acotada» para dos workers en `/Users/damian/Documents/ChatGPT/Crono Unidos`, limitada a código/tests de T4/T5, sin migraciones, cambios RLS, commits ni push.
- L10: el despacho paralelo no pudo iniciar T4 por solapamiento de superficies que informó el runtime; T5 arrancó y terminó `invalid_request`. No se reintentó un worker equivalente; no hubo cambios de código.
- L11: diagnóstico de solo lectura: `gentle-ai-worker` sí figura configurado; `~/.gentle-shell/agent/subagents.json` tiene perfiles solo para los cuatro reviewers, ninguno para `gentle-ai-worker`. El `invalid_request` no incluye causa ni modelo solicitado, así que no hay evidencia para atribuirlo al router o al proveedor.
- L12: el agente de seguridad encontró bypass: la política anterior permitía `SELECT` directo de responsables sobre todas las columnas/estados de sus equipos; el RPC mínimo no era por sí mismo el único boundary.
- L13: migración aditiva 20261105070000 restringe el `SELECT` directo a filas propias o Admin. La prueba primero falló mostrando la fila al Responsable y luego pasó (sin filas directas); por RPC conserva solo pendientes y etiquetas. Revisión adversarial independiente aprobada; Admin conserva alcance de organización vía `private.can`, solicitante conserva sus propias filas.
- L14: T4–T6 completados localmente. El refuerzo RLS final pasó las suites focales; el flujo no se verificó con sesión real en navegador/E2E. Ninguna migración se aplicó a Supabase local/remoto.
- L15 (2026-11-06, nota de reconciliación): las migraciones `20261105030000`–`20261105070000` y `20261106031058_team_request_fk_indexes_and_policy_initplan` se aplicaron al Supabase de producción `ivmhgizuofxdvvvzdxnl` (sa-east-1) por autorización del propietario el 06/11/2026; las `20261105010000` y `20261105020000` ya estaban en el ledger remoto. T4–T6 se fusionaron a `main` mediante [PR #140](https://github.com/damianjure/cronounidos/pull/140) (merge `8ef0ff6`) y su deployment quedó `Ready` con alias `unidos.digital` (ver [STATUS.md](../../docs/STATUS.md), «Invitaciones sin fricción — T4–T6 fusionados y desplegados»). Las notas «migraciones solo PGlite, sin aplicación remota» de T6 y L14 describen el estado local previo y se conservan como histórico.
