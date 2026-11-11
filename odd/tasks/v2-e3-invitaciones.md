# V2 · Etapa 3 — Invitaciones

Objetivo: que invitar sea un paso y la persona entre sin trámites de más (plan V2, etapa 3). Rama `v2-e3-invitaciones` (salida de `main`, que ya incluye las etapas 1, 2 y 10). Entrega: sin push ni PR (lo decide el propietario). Corredor de pruebas: `vitest` (integración sobre PGlite con todas las migraciones, `npm run test:rls`). Migraciones desde `20261114090000`. Riesgo alto: es la puerta de entrada a la aplicación.

## Specs

- S1 Quién invita: Administración a cualquier acceso; Responsable de Programa a Integrantes, Responsables (de equipos que no son Programa), Integrantes de Programa y Pastor; Responsable de equipo solo a Integrantes de su equipo (persona de su nómina, nivel Integrante, sin Pastor ni rol especial). Nadie salvo Administración crea una invitación de Administración ni de «producción».
- S2 Invitación con correo: quien corresponde carga el correo y el acceso. Con Google y ese correo verificado entra directo con los permisos dados; con usuario y contraseña recibe el correo de activación y después entra. Se reutilizan `claim_my_invitation`, `directory_access_requests`, `/auth/confirm`, `/actualizar-clave`. Correo distinto o no verificado no canjea.
- S3 Administración por invitación: entra directo, sin segunda aprobación (decisión del propietario, 11/11/2026), solo si la creó Administración (y sigue siéndolo al canjear) y con correo verificado.
- S4 Invitación a quien ya tiene cuenta: el acceso se suma, nunca reemplaza ni quita el que ya tiene; no se manda otro correo de alta.
- S5 Enlace para Integrantes: un solo uso, sin correo previo, solo nivel Integrante de un equipo (Programa incluido, por decisión del 11/11/2026). Abrirlo no lo consume; se canjea al iniciar sesión con correo verificado y confirmar. Vence a los 30 días. Cancelado, vencido o ya usado no canjea. Dos cuentas que canjean a la vez: gana una.
- S6 Estados visibles: pendiente, aceptada, vencida y cancelada, sin prometer que el correo llegó.
- S7 Pantallas: solo lo necesario en Administración, Personas y Equipo, con componentes y estilos existentes.
- S8 Cada flujo existente que se toca sigue igual (invitación preaprobada, aprobación manual, solicitudes de equipo, alta de personas).
- S9 Prueba real con Google: no se puede hacer en este entorno; queda anotada como pendiente con pasos exactos.

## Tasks

- T0 Docs: aprobar Google OAuth e invitación directa de Administración — hecho, commit 300793d
- T1 (S1-S5, S8) pruebas de integración primero — hecho, commit 35c5036 (fallaban antes de las migraciones)
- T2 (S1-S4) migración de autoridad, canje y alta — hecho, commit 186ee45 (migración 20261114090000)
- T3 (S5, S6) migración del enlace para Integrantes — hecho, commits 98844db y 750bad7 (migración 20261114100000)
- T3b cuenta existente por correo (servicio) — hecho, commit 6e7cc2d (migración 20261114110000)
- T3c endurecimiento tras `rls-reviewer` — hecho, commit 0fce258 (migración 20261114120000)
- T4 (S2-S7) envío sin ser Administración y a cuentas existentes, panel en Equipo, página `/unirse`, estados — hecho, commits siguientes a 20fb224 (directory-invitation, equipo, unirse)
- T6 (S5) enlace también para Programa — hecho, commit 5998190 (migración 20261114130000)
- T7 (S1, S7) panel «Invitar con acceso» en Personas — hecho, commit 88005f8
- T5 cierre: verificación independiente, `verify`, `test:rls` — pendiente

Ruta: todas inline (sin razón de escritor delegado). Riesgo alto (puerta de entrada, permisos).

## Log

- L1 (2026-11-11, pedido original, resumido; el texto completo está en la sesión que lo originó): implementar la etapa 3 (Invitaciones) de V2 según `docs/V2-PLAN-ETAPA-1.md`: invitación con correo con entrada directa por Google y activación por correo para usuario y contraseña (reutilizando `claim_my_invitation`, `directory_access_requests`, `/auth/confirm`, `/actualizar-clave`); Administración por invitación entra directo (solo Administración la crea, exige correo verificado); enlace para Integrantes de un solo uso, sin correo previo, solo nivel Integrante de un equipo, que abrirlo no consume y se canjea al iniciar sesión con correo verificado, vence a los 30 días (antecedente `team_join_requests`); quién invita: Administración a cualquier acceso, Responsable de Programa a Integrantes, Responsables, Integrantes de Programa y Pastor, Responsable de equipo solo a Integrantes de su equipo; estados visibles pendiente, aceptada, vencida y cancelada sin prometer que el correo llegó; pantallas solo lo necesario en Administración, Personas y Equipo. Pruebas exigidas: canje con correo distinto, enlace vencido o cancelado, dos cuentas que canjean a la vez, invitación a quien ya tiene cuenta, más negativos de quién invita a qué y de correo no verificado. Prueba real con Google: dejarla anotada. Migraciones desde `20261114090000`.
- L2 Mapa (definiciones efectivas volcadas desde PGlite con todas las migraciones): `claim_my_invitation` (parchada con `replace()` en `20261104100100`) bloquea hoy `special_role='admin'`, `requested_role in (admin, editor, planner)` devolviendo `needs_admin` (solo vincula la identidad); exige `status='pending'`, `user_id = auth.uid()`, correo verificado igual al invitado, `expires_at` vigente y membresía `pending`. `approve_directory_request` rechaza con `Access already defined` si la cuenta ya tiene roles. `claim_directory_invitation`, `finish_directory_invitation`, `resume_directory_membership`, `cancel/renew_directory_invitation` son `security invoker` y exigen `administer`; la tabla `directory_access_requests` tiene lectura, inserción y actualización solo para Administración y `unique(org_id, person_id)`. `register_invited_member` exige `administer`. `team_join_requests` no tiene token: es una solicitud de una cuenta con invitación vigente.
- L3 Diseño: (a) `private.user_may_invite(org, user, special, areas, person)` es la única regla de «quién invita a qué»; se evalúa al crear, al gestionar y de nuevo al canjear con el usuario que creó la invitación (si perdió el permiso, no canjea). (b) Quienes invitan que no son Administración escriben por RPC `security definer` (`invite_person_access`), no por la tabla; la lectura de la tabla se amplía a las invitaciones que cada uno puede gestionar. (c) Cuenta existente: el canje suma (el mayor nivel por equipo, conserva rol especial, agrega Pastor) con `save_member_access_core` y se dispara al entrar a Inicio, porque una cuenta aprobada no pasa por «Pendiente». (d) El enlace guarda solo el hash (sha256) del token; el token se muestra una vez al crearlo. (e) El enlace excluye el equipo Programa: un Integrante de Programa deriva `plan` y `edit_schedule` globales, demasiado para un enlace sin nombre; esa invitación va por correo. Decisiones mías, a confirmar por el propietario.
- L4 `rls-reviewer` (migraciones 1 y 2): dos bloqueantes y cuatro advertencias. B1: `finish_directory_invitation` con `p_registered=false` no validaba el correo y `resume_directory_membership` registraba cualquier cuenta; B2: la membresía se insertaba antes de validar intento y estado; W1: `redeem_member_link` dejaba membresía pendiente en las salidas por `identity_conflict`/`already_member`; W4: `cancel_member_link` distinguía enlace inexistente. Corregidos en `20261114120000` con pruebas. W2 (reutilizar la fila de quien ya entró pierde el rastro de quién invitó antes) y W3 (solicitud vieja `admin` ahora entra directo) quedan aceptadas y documentadas.
- L5 (2026-11-11, respuestas del propietario, verbatim): 1. «Que entren directo». 2. «Permitir Programa». 3. «Aceptable». 4. «Agregarla ahora».
