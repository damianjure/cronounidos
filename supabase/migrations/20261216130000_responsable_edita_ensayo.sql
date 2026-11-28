-- Plan 4.3 🔒 · Ensayos unificados con la reunión (DECISIONS 25/11/2026,
-- sección «Ensayos unificados con la reunión»). Frase que se implementa:
-- «El Responsable editando las reuniones de su equipo es un cambio de
-- permisos: `rls-reviewer` y tests de que no edita reuniones de otros.»
--
-- En la base un ensayo ya es una reunión con `owner_team_id` (11/11/2026). El
-- editor completo (get/save/publish_editor_snapshot) pedía `private.editor_allowed`
-- y `publish`, así que el Responsable solo podía usar la lista simple de
-- `save_rehearsal_snapshot`. Esta migración abre **solo** el editor de la
-- reunión que su equipo posee:
--   * `private.rehearsal_editor_allowed(reunión)` = la reunión tiene
--     `owner_team_id` y quien llama es el Responsable de ese equipo
--     (`private.is_responsible_of`) o Administración.
--   * No se toca `private.editor_allowed`, ni las reuniones comunes
--     (`owner_team_id is null`), ni la participación por `meeting_teams`: un
--     Responsable no edita una reunión por el hecho de que su equipo participe.
--   * Publicar el ensayo sigue sin exigir `publish`: el 11/11 ya decidió que el
--     Responsable del equipo dueño publica su ensayo sin revisión.
-- Nada se aplica acá: las cuatro funciones se redefinen completas, con las
-- mismas declaraciones y los mismos grants (CREATE OR REPLACE los conserva).
--
-- Reversa: drop function public.can_edit_rehearsal(uuid);
-- drop function private.rehearsal_editor_allowed(uuid); y volver a crear
-- get_editor_snapshot, save_editor_snapshot, publish_editor_snapshot y
-- publish_revision como están en 20261014042412_meeting_editor.sql y
-- 20261111100000_publish_blocks_stale_review.sql (con los parches de
-- 20261117090000 y 20261103090200).

-- Quién edita el ensayo de su equipo. La lectura ya la decide
-- `private.rehearsal_ok`; esto decide la escritura del programa.
create function private.rehearsal_editor_allowed(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select m.owner_team_id is not null
       and (private.can(m.org_id, 'administer')
            or private.is_responsible_of(m.org_id, m.owner_team_id))
    from public.meetings m where m.id = p_meeting), false)
$$;
revoke all on function private.rehearsal_editor_allowed(uuid) from public, anon;
grant execute on function private.rehearsal_editor_allowed(uuid) to authenticated;

-- Mismo patrón que can_edit_meetings / can_publish_meetings: la pantalla
-- pregunta por esta reunión en particular, no por la iglesia entera.
create function public.can_edit_rehearsal(p_meeting uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select private.rehearsal_editor_allowed(p_meeting)
$$;
revoke all on function public.can_edit_rehearsal(uuid) from public, anon;
grant execute on function public.can_edit_rehearsal(uuid) to authenticated;

-- Lectura del borrador con el mismo editor. Solo agrega la vía del ensayo: quien
-- ya editaba reuniones conserva exactamente el mismo permiso.
create or replace function public.get_editor_snapshot(p_meeting uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare org uuid;begin
 select org_id into org from public.meetings where id=p_meeting and private.rehearsal_ok(p_meeting);
 if org is null or not (private.editor_allowed(org) or private.rehearsal_editor_allowed(p_meeting)) then raise exception 'Forbidden';end if;
 return private.editor_snapshot(p_meeting);end
$$;

-- Guardado del borrador: mismas guardas (versión, reunión cerrada) más la vía
-- del ensayo propio. La auditoría de quién escribió sigue en la revisión.
create or replace function public.save_editor_snapshot(p_meeting uuid,p_expected_version integer,p_metadata jsonb,p_blocks jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare m public.meetings; revision uuid;begin
 select * into m from public.meetings where id=p_meeting and private.rehearsal_ok(p_meeting) for update;
 if m.id is null or not (private.editor_allowed(m.org_id) or private.rehearsal_editor_allowed(m.id)) then raise exception 'Forbidden';end if;
 if (p_expected_version is null or m.version<>p_expected_version) then raise exception 'Version conflict';end if;
 if m.status in ('finished','cancelled') then raise exception 'Meeting closed';end if;
 revision=private.write_editor_revision(m.id,p_metadata,p_blocks);
 update public.meetings set draft_revision_id=revision,version=version+1 where id=m.id;
 return private.editor_snapshot(m.id);end
$$;

-- Publicar: el camino del ensayo no pide `publish` (11/11), pero sigue pidiendo
-- el mismo control de versión, reunión abierta y revisión de borrador.
create or replace function public.publish_revision(p_meeting uuid,p_revision uuid,p_expected_version integer) returns void
language plpgsql security definer set search_path='' as $$
declare m public.meetings; r public.meeting_revisions;begin
 select * into m from public.meetings where id=p_meeting and private.rehearsal_ok(p_meeting) for update;
 if m.id is null then raise exception 'Forbidden';end if;
 if not (private.can(m.org_id,'plan') or private.rehearsal_editor_allowed(m.id)) then raise exception 'Forbidden';end if;
 if not (private.can(m.org_id,'publish') or private.rehearsal_editor_allowed(m.id)) then raise exception 'Publish permission required';end if;
 if (p_expected_version is null or m.version<>p_expected_version) then raise exception 'Version conflict';end if;
 if m.status in ('finished','cancelled') then raise exception 'Meeting closed';end if;
 select * into r from public.meeting_revisions where id=p_revision and meeting_id=m.id and published_at is null;
 if r.id is null then raise exception 'Draft revision required';end if;
 if m.draft_revision_id is not null and m.draft_revision_id<>r.id then raise exception 'Draft revision required';end if;
 if exists(select 1 from private.meeting_reviews w where w.meeting_id=m.id and w.status='pending' and w.submitted_version<>m.version) then raise exception 'Review out of date';end if;
 insert into public.assignment_events(org_id,assignment_id,event,actor_user_id,details_json)
 select m.org_id,a.id,'removed_from_published_plan',auth.uid(),jsonb_build_object('previous_revision',m.published_revision_id,'revision',r.id)
 from public.assignments a where a.meeting_id=m.id
 and exists(select 1 from public.meeting_blocks b where b.revision_id=m.published_revision_id and (a.block_id=b.id or exists(select 1 from public.block_assignment_links l where l.assignment_id=a.id and l.block_id=b.id)))
 and not exists(select 1 from public.meeting_blocks b where b.revision_id=r.id and (a.block_id=b.id or exists(select 1 from public.block_assignment_links l where l.assignment_id=a.id and l.block_id=b.id)));
 update public.meeting_revisions set published_at=now() where id=r.id;
 update public.meetings set published_revision_id=r.id,draft_revision_id=null,status='published',version=version+1,
 title=coalesce(r.title,m.title),date=coalesce(r.local_date,m.date),start_local_time=coalesce(r.start_local_time,m.start_local_time),timezone=r.timezone,
 meeting_type_id=case when r.title is null then m.meeting_type_id else r.meeting_type_id end,series_id=case when r.title is null then m.series_id else r.series_id end where id=m.id;
 end
$$;

create or replace function public.publish_editor_snapshot(p_meeting uuid,p_expected_version integer,p_metadata jsonb,p_blocks jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare snapshot jsonb;begin
 snapshot=public.save_editor_snapshot(p_meeting,p_expected_version,p_metadata,p_blocks);
 -- Permission first: a drafter without `publish` must not learn about a pending review.
 if not (private.can((select org_id from public.meetings where id=p_meeting and private.rehearsal_ok(p_meeting)),'publish')
         or private.rehearsal_editor_allowed(p_meeting)) then raise exception 'Publish permission required';end if;
 if exists(select 1 from private.meeting_reviews w where w.meeting_id=p_meeting and w.status='pending' and w.submitted_version is distinct from p_expected_version) then raise exception 'Review out of date';end if;
 update private.meeting_reviews set submitted_version=(snapshot->>'version')::integer where meeting_id=p_meeting and status='pending';
 perform public.publish_revision(p_meeting,(snapshot->>'revisionId')::uuid,(snapshot->>'version')::integer);
 return private.editor_snapshot(p_meeting);end
$$;
