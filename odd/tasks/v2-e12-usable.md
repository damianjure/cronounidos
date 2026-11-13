# V2 etapa 12 — Usable en producción
Objetivo: una cuenta nueva puede usar la app (plan `docs/V2-PLAN-ETAPAS-12-21.md` §3). Rama `feat/v2-e12-usable` (desde `docs/v2-etapas-12-21`). Entrega: un commit por tarea, sin push, PR ni merge. Runner: vitest (`npm run check`, `npm run test:rls`).
Migraciones: rango `20261120…`; `20261119130000_ensure_my_person` ya existe y no se reescribe ni se aplica a producción.

## Specs
- S1 «"Tu persona en el directorio" sin callejón. Si la lista está vacía, ofrecer crearla, no obligar a elegir.»
- S2 «"Alta o invitación" crea la persona o la busca antes de crear una nueva, en vez de dejar una cuenta sin persona. Quitar el nombre provisorio "Nueva persona".»
- S3 «Personas con 0 personas: no culpar a un permiso; ofrecer "Agregar persona".»
- S4 «Una sola vía para invitar (hoy "Invitar con acceso" en Personas y "Alta o invitación" en Administración).»
- S5 «Textos de aprobación que se contradicen: unificar lo que dicen Administración, ingreso y alta sobre si "un líder aprueba" o la invitación entra directo; quitar el aviso repetido en la pantalla de alta.»
- S6 «Confirmación de publicar: decir que la reunión aparece en la agenda pública; mostrar pendientes y destinatarios (pedido de la etapa 7, S3); explicar "No se avisará a nadie" cuando las personas asignadas no tienen cuenta. En el editor, "Publicar" hoy es el botón principal grande: revisar su jerarquía.»
- S7 «Puestos: "0 de 0 puestos requeridos confirmados" convive con responsables "Pendiente" en las actividades; que cobertura y asignaciones se lean como una sola cosa.»
- S8 «Mi área abre "Multimedia" sin explicar por qué ni dejar cambiar de área.»
- S9 «Confirmaciones promete "la vas a ver acá" a quien no tiene persona vinculada.»
- S10 «"Primeros pasos" debe incluir vincular la cuenta.»
- S11 «Vínculo cuenta↔persona: definirlo por escrito en el acta y en el plan (hoy ninguno lo hace) y dejarlo en `DECISIONS.md`», con «qué crea la persona, cómo se busca un duplicado, qué pasa con el nombre provisorio».
Decididos: P5 (única vía: Personas), P6 (`needs_name` antes de canjear), P7 (el directorio real lo cargan el propietario o Administración después de E12).

## Tasks
- T1 S1 inline — hecho, 1ebc474
- T2 S3 inline — hecho, c0595c0
- T3 S2,S4 inline — hecho (dc2c141 búsqueda de duplicados; siguiente commit: Administración enlaza a Personas y se retira `ProvisionAccountForm`/`provisionAccountInline`). Pendiente de T3: que el panel «Invitar al equipo» del Responsable reutilice el componente de Personas (no hecho; se anota en PENDIENTES) y retirar `provisionUser` (`administracion/actions.ts`, solo lo usa `tests/admin-provision.test.ts`; decisión del propietario).
- T4 S2 migración `20261120090000_member_link_person_lookup.sql`; inline · rls-reviewer · verificación independiente · commit propio — hecho, 9cfec96; falta verificación independiente aparte y carrera real (ver L4)
- T5 S5 inline — hecho
- T6 S6 migración `20261120100000_summary_assigned_without_account.sql`; inline · rls-reviewer — hecho
- T7 S7 inline — hecho
- T8 S8 inline — hecho
- T9 S9,S10 inline — hecho
- T10 S11 documentos — hecho

## Log
L1 (2026-11-12, propietario): «Vas a construir la etapa E12 («Usable en producción») de Crono Unidos V2. […] Tarea por tarea. Cada regla nueva arranca con una prueba que falle (RED), luego GREEN, luego refactor. Commits chicos por tarea en Conventional Commits, con tests y docs. No hagas push, PR ni merge […] NO apliques ninguna migración a producción ni consultes la base de producción sin mi «sí» explícito.»
L2 (2026-11-12, propietario): «OK, adelante» al resumen de T1 a T3.
L3 T3: no quedan usos de `ProvisionAccountForm` ni `provisionAccountInline` (grep en `src` y `tests`); se retiraron con su prueba. `provisionUser` queda: sigue testeado y es una acción de servidor exportada, retirarla toca superficie de seguridad. La prueba de altura de controles (`touch-targets`) pasó a apuntar a `person-create-panel.tsx`, que ahora es el formulario de alta.
L4 T4: `rls-reviewer` sin bloqueantes. Advertencias: (1) carrera de dos cuentas sobre la misma persona: se agregó `pg_advisory_xact_lock` defensivo (no esperable: el correo de auth es único); (2) a diferencia de `my_person_suggestion`, el canje no exige membresía previa (la crea el canje): quien edite `person_contacts` puede dejar que una cuenta con ese correo verificado se vincule a esa persona al canjear un enlace emitido por alguien autorizado; **decisión del propietario**; (3) un perfil con `display_name` «Nueva cuenta» y sin nombre ahora devuelve `needs_name` en vez de crear persona (pedido). Pruebas agregadas: sin nombre, coincidencia por correo, correo compartido o persona ya vinculada, persona inactiva, sin verificar, `anon`. Sin probar: persona de otra organización y persona con invitación viva de otra cuenta; `npm run test:concurrency` (necesita el stack local de Supabase).
L5 (2026-11-12, propietario): sobre la advertencia 2 de T4: «Aceptarlo tal cual, seguí con T5». El canje vincula por correo verificado sin exigir membresía previa.
L6 T5: texto único en `src/lib/access-note.ts` («Si te invitaron, entrás directo. Si no, Administración revisa tu cuenta.»; el plan lo marca «a validar»). Se usa en ingreso y alta (una sola vez en `/registro`, con o sin Google). Se reemplazó «un líder aprueba» por Administración en completar-perfil, pendiente y el formulario de perfil; también las cadenas de dos E2E (`tests/e2e/foundation.spec.ts`, `tests/e2e-auth/demo/ui-second-pass.spec.ts`), que no se corrieron. `access-forms.tsx:20` ya no existe (se retiró el formulario en T3).
L7 T6: migración con `create or replace public.meeting_summary` que suma `assignedWithoutAccount` y `onPublicAgenda` (el plan nombraba solo el primero; el segundo da la frase «La reunión va a aparecer en la agenda pública» sin afirmarla para reuniones hijas o de equipo). `rls-reviewer` sin bloqueantes; puerta y `recipients` idénticos. `onPublicAgenda` replica la regla de `public_agenda` (owner_team_id y parent_meeting_id nulos) y no mira el estado publicado: se evalúa antes de publicar. Una reunión de equipo no es legible por quien planifica fuera del equipo (RLS), por eso la prueba usa una reunión hija. Jerarquía: «Guardar ahora» pasa a botón principal y «Publicar» a `outline` (decisión de diseño del plan; revisable). Los esquemas del cliente los reciben como opcionales para convivir con una base sin esta migración.
L8 T7: sin puestos requeridos y con responsables de actividades «Pendiente», el resumen de cobertura lo dice («N responsables de actividades por confirmar») y enlaza a la sección de responsables (ancla `responsables-actividades`). La fórmula de cobertura no cambia (`AGENTS.md:14`). Solo se cuentan responsables de actividades (`get_block_staffing`), no puestos opcionales.
L9 T8: Mi área abre primero el equipo propio de Administración o del Responsable de Programa (antes, el primero alfabético: «Multimedia») y explica por qué ve todas las áreas; el selector «Área» ya se mostraba cuando hay más de una. La explicación aparece solo para esos dos roles. Sin equipo propio abre la primera de la lista y lo dice.
L10 T9: «Primeros pasos» suma «Vincular tu cuenta a tu persona» (primero, enlaza a `/disponibilidad`), hecho según el resultado de `ensure_my_person` que Inicio ya llama; si no se pudo leer, el paso se omite. Confirmaciones sin reuniones lee `profiles.person_id` y, si la cuenta no tiene persona, muestra cómo vincularla en lugar de «la vas a ver acá»; si la lectura falla conserva el texto de siempre. Limitación: «Primeros pasos» solo lo ven administradores (quien tiene `onboarding_counts`), así que una cuenta sin persona que no sea administradora ve el pedido de vínculo en Disponibilidad y Confirmaciones, no ahí.
L11 (2026-11-12, propietario): «Dejalo pendiente, seguí con T10»: «Primeros pasos» para no administradores queda en PENDIENTES.
L12 T10: entrada «Vínculo cuenta–persona» en `DECISIONS.md`, regla en el plan de la etapa 1 (§1 «Reglas que cambian»), cierre en `PENDIENTES.md` §1 y `STATUS.md`. S11 pedía también el acta: no se toca (documento de entrada del propietario); queda anotado. Verificación: documentos pasivos, lectura estructural y `npm run check`.
L13 (verificación local, 12/11/2026): navegador real contra el stack local (migraciones aplicadas solo a la base local): T1, T3, T5 a T9 vistos. `npm run test:concurrency` 3/3 tras dar nombre a las cuentas del test (`d2d3993`; solo cubre el uso único del enlace, no la carrera por correo de T4). Suite E2E autenticada: 131 pasaron, 20 omitidas, 3 fallaron; `unified-person` se arregló con correo único (`ab66d82`).
L14 (comparación con la línea base `ef0fff3`): pasa `flows.spec.ts:937` y `:1594`; en E12 fallan, pero la corrida chocó con otra sesión (mismo Supabase y carpeta de resultados). Inconcluso (`9ef78a1`).
L15 (auditoría de solo lectura, 12/11/2026): inconsistencias registradas en `docs/PENDIENTES.md` §1; la más grave es «Sin nombre» en `ensure_my_person` (no reabre T4, decide el propietario).
