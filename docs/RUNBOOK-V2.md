# Runbook de la V2 — pasar a producción

Preparado el 12/11/2026. **No autoriza ejecutar nada**: cada paso remoto lo decide y lo corre el propietario. Esta rama no aplicó nada a producción ni a ninguna base remota; todo lo medido acá salió de una base local descartable con datos ficticios.

Alcance: llevar la base de producción de la versión `20261106031058` (la última que figura aplicada en el remoto, según [STATUS.md](STATUS.md)) a `20261119120000`. Son **44 migraciones aditivas** más el código de la V2.

## 0. Antes de empezar (decisiones y comprobaciones del propietario)

1. **¿Qué código corre hoy en producción?** El código de la V2 ya está en `main`, y Vercel despliega `main` solo. Si producción ya sirve ese código contra la base vieja, la app puede fallar hasta migrar (por ejemplo, ya no lee el predicador de `messages` ni conoce el nivel «Observa»). Comprobá en Vercel qué commit está en producción. Si ya es el de la V2, migrá cuanto antes dentro de una ventana corta y avisá al equipo.
2. **Ledger remoto.** Corré en el editor SQL de Supabase (solo lectura):
   ```sql
   select version from supabase_migrations.schema_migrations
   where version > '20261106031058' order by version;
   ```
   Si devuelve filas, esas migraciones ya están aplicadas: no se repiten. Si no devuelve nada, se aplican las 44.
3. **Consultas de lectura previas** (sección 1): sus resultados te dicen qué va a cambiar para cada persona. Decidí las cuatro cuestiones de la sección 2 antes de aplicar.
4. Elegí una ventana sin reunión en vivo ni ensayo en curso. No hay migración «hacia atrás»: el retroceso es restaurar el respaldo (sección 6).

## 1. SQL de lectura para el propietario (no modifica nada)

Pegalas una por una en el editor SQL de Supabase del proyecto de producción. Anotá los resultados; el ensayo local usó el mismo esquema.

**1.1 Invitaciones pendientes de Administración**
```sql
select r.id, r.email, r.status, r.requested_role, r.special_role, r.invited_at, r.expires_at
from public.directory_access_requests r
where r.status in ('pending','sending','needs_review')
  and (r.requested_role = 'admin' or r.special_role = 'admin')
order by r.invited_at;
```
La V2 vuelve a comprobar, al canjear, que quien invitó conserve la autoridad. Una invitación Admin pendiente se conserva; si su emisor ya no es Administración, no se canjea.

**1.2 Filas «Observa» (nivel `viewer`), sobre todo en Programa**
```sql
select t.name as equipo, t.area_key, a.level, p.email, a.updated_at,
       (t.area_key = 'program') as se_borra
from public.area_roles a
join public.teams t on t.org_id = a.org_id and t.id = a.team_id
left join public.profiles p on p.user_id = a.user_id
where a.level = 'viewer'
order by se_borra desc, t.name, p.email;
```
Las filas con `se_borra = true` (Programa) **se eliminan**: ahí un Integrante tendría permisos de planificación, así que no se convierte. La persona conserva la cuenta y la lectura de la agenda. Las demás pasan a Integrante, que no suma permisos. Lo mismo vale para las solicitudes pendientes:
```sql
select r.id, r.email, r.status, r.area_levels
from public.directory_access_requests r
where r.area_levels @> '[{"level":"viewer"}]'::jsonb;
```

**1.3 Predicadores cargados (se mueven a una tabla de acceso restringido)**
```sql
select m.id, m.title, pe.first_name || ' ' || coalesce(pe.last_name,'') as predicador
from public.messages m
join public.people pe on pe.org_id = m.org_id and pe.id = m.preacher_person_id
where m.preacher_person_id is not null
order by m.title;
```
Se conservan todos. Quedan visibles para todos hasta que Administración o el Responsable de Programa oculte alguno.

**1.4 Pastores (rol antiguo «consulta») y Producción**
```sql
select s.role, p.email from public.special_roles s
left join public.profiles p on p.user_id = s.user_id
where s.role in ('consulta','production') order by s.role, p.email;
```
Los «consulta» pasan a ser Pastor (acceso propio y combinable). Nadie gana permisos: conservan `read_agenda`.

**1.5 Interruptores por equipo activos (se retiran sin conversión)**
```sql
select t.name as equipo, s.switch, s.enabled, s.updated_at
from public.area_switches s
join public.teams t on t.org_id = s.org_id and t.id = s.team_id
where s.enabled order by t.name, s.switch;
```
Estas facultades **se pierden al migrar** y no se convierten solas: hay que reconcederlas una por una como facultades individuales (sección 5).

**1.6 Inventario general (para comparar después)**
```sql
select 'memberships', count(*) from public.memberships
union all select 'people', count(*) from public.people
union all select 'teams', count(*) from public.teams
union all select 'area_roles ' || level, count(*) from public.area_roles group by level
union all select 'special_roles ' || role, count(*) from public.special_roles group by role
union all select 'meetings', count(*) from public.meetings
union all select 'meeting_revisions', count(*) from public.meeting_revisions
union all select 'messages', count(*) from public.messages
union all select 'requests', count(*) from public.directory_access_requests;
```

## 2. Decisiones del propietario antes de aplicar

1. **Filas «Observa» de Programa** (1.2): se borran. ¿Alguna de esas personas debe quedar como Integrante de Programa a propósito? Si sí, nombralas después desde Administración.
2. **Integrantes que dependían de interruptores** (1.5): ¿qué facultades individuales recibe cada uno?
3. **Pastores** (1.4): ¿confirmás la lista tal cual?
4. **Hijas y mensajes:** un Pastor lee los mensajes de la agenda **publicada** (decisión D1 del cierre) pero no los de programas paralelos ni los borradores.

## 3. Respaldo (antes de tocar nada)

- En el panel de Supabase: **Database → Backups**, confirmá que hay un respaldo reciente y, si el plan lo permite, dejá activo el restablecimiento a un punto en el tiempo (PITR). Anotá la hora exacta.
- Respaldo propio de los datos de `public` (con Docker): `supabase db dump --linked --data-only -f respaldo-v2.sql`. Guardalo fuera del repositorio. (El `pg_dump` local de Homebrew puede ser de otra versión mayor que el servidor y falla; por eso se usa el del CLI.)
- Anotá la versión del despliegue actual de Vercel (para volver a ella).

## 4. Aplicar

Solo con la decisión explícita del propietario y apuntando al proyecto correcto.

1. `supabase migration list --linked` y confirmá que lo pendiente son las migraciones de la sección 7, en ese orden.
2. `supabase db push --dry-run`: debe listar solo esas migraciones.
3. `supabase db push`. En el ensayo local las 44 se aplicaron sin error.
4. Desplegar el código de la V2 (si Vercel todavía no lo tiene), inmediatamente después.
5. Comprobaciones de la sección 5.

**Orden:** primero la base, enseguida la aplicación. Entre una y otra la app vieja no debería recibir tráfico (ver 0.1).

## 5. Comprobaciones posteriores

1. Ledger: `select max(version), count(*) from supabase_migrations.schema_migrations;` → `20261119120000`.
2. Repetí el inventario 1.6 y comparalo con el de antes. Diferencias esperadas: ningún `area_roles viewer`; más Integrantes (los convertidos); ningún `special_roles consulta` (pasaron a `pastor_access`); un equipo nuevo (`Sonido Stream`).
3. Nadie ganó permisos: comparar, por cuenta, `permission_grants` antes y después (mismo recorrido que `scripts/rehearsal-v2/snapshot.sql`). Lo único que debe desaparecer son facultades de los interruptores retirados.
4. Entrar con una cuenta de cada tipo y revisar: Administración, Responsable de Programa, Integrante, Pastor y una cuenta sin acceso (debe ver el 404 unificado en páginas sin permiso).
5. `/confirmaciones` abre sin error (corrección D2 del cierre).
6. Predicador oculto: ocultar uno de prueba y comprobar que no aparece para un Integrante en pantalla, PDF, texto para compartir ni copia sin conexión.
7. Aviso persistente de Supabase por contraseñas filtradas desactivada: sigue pendiente (preexistente).

## 6. Retroceso

Las migraciones son aditivas pero **tres cambian datos de forma irreversible**: borran las filas «Observa» de Programa, mueven el predicador a otra tabla y retiran los interruptores por equipo. No hay migración inversa.

- Si algo falla **antes** de que el equipo use la V2: restaurar el respaldo o el PITR a la hora anotada en la sección 3 y volver al despliegue anterior de Vercel (promover el despliegue guardado).
- Si ya se usó: no restaurar sin hablarlo, porque se perderían los cambios hechos después; corregir hacia adelante con una migración nueva y, si hace falta, volver solo el código.
- Los datos de lectura previa (sección 1) y `respaldo-v2.sql` sirven para reponer manualmente filas «Observa» o interruptores.

## 7. Orden exacto de las migraciones (44)

```text
01. 20261107090000_section_headers.sql
02. 20261111090000_series_template_prep.sql
03. 20261111100000_publish_blocks_stale_review.sql
04. 20261112100000_sonido_stream.sql
05. 20261112110000_retiro_observa.sql
06. 20261112120000_pastor_combinable.sql
07. 20261112130000_facultades_individuales.sql
08. 20261112140000_programa_gestiona_equipos.sql
09. 20261112150000_borrador_responsables.sql
10. 20261112160000_facultades_endurecimiento.sql
11. 20261112170000_equipo_pantalla.sql
12. 20261112180000_accesos_endurecimiento_2.sql
13. 20261113090000_live_relay.sql
14. 20261114090000_invitaciones_autoridad.sql
15. 20261114100000_enlace_integrantes.sql
16. 20261114110000_invitacion_cuenta_existente.sql
17. 20261114120000_invitaciones_endurecimiento.sql
18. 20261114130000_enlace_integrantes_programa.sql
19. 20261115090000_availability_dates.sql
20. 20261115100000_availability_askable_teams.sql
21. 20261115110000_availability_fixes.sql
22. 20261115120000_availability_cross_team.sql
23. 20261115130000_availability_cross_team_fix.sql
24. 20261116090000_me_encargo.sql
25. 20261116100000_meeting_summary.sql
26. 20261116110000_summary_recipients.sql
27. 20261116120000_me_encargo_endurecimiento.sql
28. 20261117090000_team_rehearsals_visibility.sql
29. 20261117100000_team_rehearsals_rpc.sql
30. 20261117110000_team_rehearsals_readers.sql
31. 20261117120000_team_rehearsals_audience.sql
32. 20261117130000_team_rehearsals_no_duplicate.sql
33. 20261118090000_team_notes_notice_kinds.sql
34. 20261118100000_team_notes.sql
35. 20261118110000_team_notes_review_fixes.sql
36. 20261118120000_team_notes_audience_policy.sql
37. 20261118130000_hidden_preacher.sql
38. 20261118140000_preacher_controls.sql
39. 20261118150000_parallel_programs.sql
40. 20261118160000_parallel_programs_draft_fix.sql
41. 20261119090000_pastor_lee_mensajes.sql
42. 20261119100000_confirmation_meetings_ambiguous_id.sql
43. 20261119110000_pastor_lee_mensajes_sin_hijas.sql
44. 20261119120000_pastor_lee_mensajes_sin_ensayos.sql
```

## 8. Tareas manuales del propietario (no se pueden hacer desde el repositorio)

1. **Facultades individuales** para el Integrante que tenía interruptores por equipo (1.5): se otorgan desde Administración o por el Responsable del equipo.
2. **Proveedor de Google**: configurarlo en Supabase (Authentication → Providers) con las credenciales de Google Cloud, y revisar las URLs de redirección. No hay credenciales en el repositorio.
3. **Prueba real con Google** en un entorno de prueba (no en producción): iniciar sesión con una cuenta Google real y comprobar que el correo verificado entra directo con la invitación de Administración. Está sin verificar: ninguna prueba automática usa Google de verdad.
4. Revisar que no haya reunión en vivo abierta al aplicar (la V2 agrega el relevo del control y tablas nuevas del vivo).
5. Avisar a Responsables de equipo de los cambios: ya no existe «Observa»; el Pastor es un acceso aparte; «Me encargo» y las notas entre equipos son nuevos.

## 9. Qué se ensayó y qué no

Ensayo local (`scripts/rehearsal-v2/run.sh`): base reiniciada a `20261106031058`, 1 organización, 12 cuentas, 6 equipos, 4 filas «Observa» (2 en Programa, 2 en otros equipos), 2 Pastores con «consulta» (uno además Integrante de Sonido), 1 de Producción, 1 Administrador, interruptores activos, 5 solicitudes pendientes (una invitación Admin), 3 mensajes (2 con predicador), 3 reuniones con 4 revisiones y un vivo cerrado.

Resultado: las 44 migraciones aplicaron sin error. Se conservaron organización, membresías, personas, mensajes, reuniones, revisiones, bloques, vínculos y el vivo cerrado. Las 4 filas «Observa» dejaron 0: 2 se borraron (Programa) y 2 pasaron a Integrante. Los 2 «consulta» pasaron a Pastor. El predicador de los 2 mensajes se movió sin pérdida. Las solicitudes pendientes siguieron (la de «Observa» en Programa quedó sin niveles). **Ninguna cuenta ganó permisos**; la única que perdió fue la del interruptor retirado (`assign` y `read_content` en Música).

No se ensayó: la app vieja contra la base nueva (la brecha de despliegue de la sección 0.1), datos reales ni su volumen, el proveedor de Google, ni el rendimiento con el tamaño real de producción.

## 10. Reversión por etapa E12 a E21 (plan de la etapa 21, 13/11/2026)

Acta L2643: una reversión de código no siempre revierte una migración ni los datos escritos con el nuevo modelo. **Ninguna migración tiene inversa** (todas son aditivas) y Postgres no permite quitar valores de un `enum`. Por eso la reversión es de dos tipos distintos, y hay que elegir cuál antes de tocar nada:

- **Volver solo el código** (promover el despliegue anterior de Vercel): casi siempre posible; la base nueva sigue ahí y el código viejo ignora lo que no conoce. Excepciones por etapa, abajo.
- **Volver la base** (restaurar el respaldo o el PITR de la sección 3): se pierde todo lo escrito después de la hora anotada, de cualquier persona. Solo antes de que el equipo use la versión o con una decisión del propietario.
- **Corregir hacia adelante** con una migración nueva: lo normal si ya se usó.

Orden si hay que volver la base: 1) cortar el tráfico, 2) promover el despliegue anterior, 3) restaurar, 4) `select max(version) from supabase_migrations.schema_migrations` debe volver a la última migración de la etapa anterior, 5) comprobar con `scripts/rehearsal-v2/snapshot.sql` que los conteos son los de antes. Lo que se debe conservar al restaurar o actualizar (acta L2596): IDs, membresías, asignaciones, historial y publicado/borrador.

| Etapa | Migraciones | Qué cambia la base | Solo código | Datos escritos al usarla | Qué no se puede deshacer |
| --- | --- | --- | --- | --- | --- |
| E12 | `20261119130000`, `20261120090000`, `100000`, `110000` | Funciones del vínculo cuenta–persona y del resumen. Ningún dato migrado. | Sí | Personas creadas al vincular una cuenta. | Nada: las funciones sobrantes quedan inertes. |
| E13 | — | Sin migraciones. | Sí | — | — |
| E15 | `20261121090000` a `160000` (11) | Tablas del vivo (cambios pendientes, ofrecimientos, cesión del control) y ampliación de `meeting_live_state.status` (agrega `interrupted`) y de `live_control_events.action`. | **No con una reunión interrumpida o con cesión abierta**: la consola vieja no conoce esos estados. Cerrar la jornada antes. | Estados `interrupted`, eventos de control nuevos, historial de cambios en vivo. | Volver a poner las restricciones viejas falla si hay filas con valores nuevos. |
| E16 | `20261122090000` a `160000` (10) | Ofrecimientos de equipo en invitaciones; reemplaza `submit_my_team_requests` y `create_member_link` por versiones con un parámetro final opcional (`text default null`; la llamada vieja con dos argumentos sigue resolviendo, las firmas de dos argumentos desaparecen); amplía `invitation_team_offers_check`. | Sí en lo básico; el código viejo no atiende las tablas de ofrecimientos ni los avisos nuevos (`invitation_*`, `access_reduced`). | Invitaciones con ofrecimientos, pedidos a equipos. | Las firmas viejas no vuelven sin migración nueva; los tipos de aviso nuevos; la restricción vieja falla si hay filas nuevas. |
| E17 | `20261123090000` a `180000` (14) | Renombra el equipo `stream` a «Transmisión» solo si se llama «Stream» y no existe ya «Transmisión» (`update` de `teams.name`; `ensure_base_teams` también actualiza `area_key` y `active`; la clave interna no cambia); quita la política de borrado de `team_memberships` (ya no se borra la nómina por la API); estado `deleted` de membresía; registros de suspensión, bajas, notas y facultades. | Sí, salvo que el código viejo borre nómina directo (fallaría). | Bajas de equipo, suspensiones, cuentas eliminadas, notas entre equipos. | El valor `deleted` del `enum`; el nombre anterior se repone a mano con un `update`. |
| E18 | `20261124083000` a `200000` (20) | Amplía restricciones de `area_tasks` y `rehearsal_invitations`; reemplaza la política de lectura de tareas; trabajo programado `crono-unidos-task-reminders` (`pg_cron`). | Sí para pantallas; las tareas canceladas o eliminadas quedan con estados que el código viejo no entiende. | Tareas canceladas, eliminadas, propuestas, función principal, retiros de ensayo. | Restricciones viejas: fallan si hay filas nuevas. Quitar el recordatorio: `select cron.unschedule('crono-unidos-task-reminders');`. |
| E19 | `20261125…` | **No está en `main` ni se aplicó a esta base** (vive en una rama sin fusionar). Sin plan de reversión hasta que se fusione. | — | — | — |
| E20 | `20261126085000` a `157000` (12) | Observaciones, menciones de feedback, registro de participación, historial de letras, copia congelada de repertorios, tipos de aviso nuevos. | Sí. | Observaciones, menciones, participación parcial, correcciones de letra. | Los tipos de aviso nuevos (`enum`). |
| P11 | `20261128100000` | Solo funciones y un disparador (`delete_member_account`, `account_deletion_preview`, guarda de perfil). | Sí, pero ver la columna siguiente. | **Cada cuenta eliminada con esta versión queda bloqueada 100 años, sin identidades ni sesiones y con el perfil vaciado.** | **Irreversible por diseño.** Restaurar la función vieja no repone nada: solo el respaldo o el PITR devuelven correo, nombre, teléfono, nacimiento, foto e identidades, y se pierde todo lo posterior. La foto de Storage no se borra desde SQL. |
| E21 | `20261129090000`, `20261129090500` | `action_history` (solo lectura); columna `meetings.cancelled_at` con su disparador; `private.expire_operational_notices` y el trabajo `crono-unidos-notice-expiry` (`pg_cron`). | Sí. | Fecha de cancelación en cada reunión que se cancela. | **Los avisos retirados a las 48 h no vuelven** (solo el respaldo). Para frenar: `select cron.unschedule('crono-unidos-notice-expiry');` (primera medida si algo sale mal). El historial no se borra nunca. |

**Valores de `enum` que no se pueden quitar** (`alter type … add value`): `assignment_notice_kind` crece en casi todas las etapas (E15 `meeting_closed`, `live_interrupted`, `live_resumed`; E16 `invitation_*`, `access_reduced`; E17 `responsible_*`, `member_removed`, `suspension_review`; E18 `task_*`, `primary_function_changed`, `live_replacement_*`, `rehearsal_team_withdrawn`; E20 observaciones, menciones y letras) y `member_status` suma `deleted` (E17). Restricciones `check` reemplazadas por otras más anchas: `meeting_live_state`, `live_control_events`, `invitation_team_offers`, `assignments_review_reason`, `account_status_events`, `area_tasks`, `rehearsal_invitations`. Una vez escritas filas con los valores nuevos, volver a las restricciones viejas falla.

Comprobaciones tras volver código o base: sección 5, y `select jobname, schedule, active from cron.job where jobname like 'crono-unidos-%';` para confirmar qué trabajos programados quedan.

### Qué se ensayó de la reversión (13/11/2026) y qué no

- **Ensayo en PGlite** (`tests/integration/stage-upgrade-rehearsal.test.ts`, datos ficticios): base en el estado previo a E12 con una reunión publicada, un borrador, una asignación con su registro y membresías; se aplica **cada etapa sola** (E12, E15, E16, E17, E18, E20, P11, E21) y después de cada una se comprueba que todo lo anterior sigue igual (IDs, membresías, equipos, personas, permisos, publicado/borrador, asignaciones, historial). Luego se restaura la copia tomada antes de E21 y se comprueba que vuelven los datos de antes, sin las funciones ni la columna de E21 y con la reunión cancelada de nuevo en borrador. Resultado: 10 de 10 pruebas en verde.
- **`scripts/rehearsal-v2/run.sh`** quedó ampliado con un recuento de lo que debe conservarse **una sola vez, tras la última migración** (no etapa por etapa: eso lo hace solo la prueba en PGlite). Su primer paso reinicia la base local (`supabase db reset --local`): **no se corrió en esta etapa** porque la regla de la sesión prohibía reiniciar bases; lo cubre el ensayo en PGlite.
- **No se ensayó:** la restauración del respaldo o PITR de Supabase de verdad, el volumen de producción, la app vieja contra la base nueva ni el comportamiento de `pg_cron` (PGlite no lo trae; con `pg_cron` disponible la migración de E21 programa el trabajo, sin él avisa con `NOTICE` y los avisos simplemente no caducan).
