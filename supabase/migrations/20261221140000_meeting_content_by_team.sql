-- «Preparar → Personas»: cada equipo dice si tiene canciones y cómo está su
-- material (decisión del propietario del 30/11/2026, opción C: dos estados
-- simples, sin contar ni decidir si «falta»). No cambia quién ve qué: a quien no
-- puede leer contenido se le devuelve una lista vacía, no un error.
create function public.meeting_content_by_team(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; rv uuid;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.is_member(m.org_id) then
    raise exception 'Forbidden';
  end if;
  -- Misma audiencia que get_material: sin permiso de contenido no hay estado.
  if not (private.can(m.org_id, 'administer') or private.is_production(m.org_id)
          or private.is_multimedia_member(m.org_id)) then
    return '[]'::jsonb;
  end if;
  select id into rv from public.meeting_revisions
   where meeting_id = m.id order by revision desc limit 1;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'teamId', t.id,
      'songs', (select count(*) from public.repertoire_items i
                 join public.meeting_blocks b on b.revision_id = rv and b.team_id = t.id
                                              and b.client_key = i.block_key
                where i.meeting_id = m.id),
      'material', case
        when not exists(select 1 from public.material_state st
                          join public.meeting_blocks b on b.revision_id = rv and b.team_id = t.id
                                                       and b.client_key = st.block_key
                         where st.meeting_id = m.id) then 'none'
        when exists(select 1 from public.material_state st
                      join public.meeting_blocks b on b.revision_id = rv and b.team_id = t.id
                                                   and b.client_key = st.block_key
                     where st.meeting_id = m.id and st.state <> 'prepared') then 'pending'
        else 'prepared' end
    ) order by t.name)
    from public.teams t
    where t.org_id = m.org_id and t.active
      and exists(select 1 from public.meeting_blocks b where b.revision_id = rv and b.team_id = t.id)
  ), '[]'::jsonb);
end $$;
revoke all on function public.meeting_content_by_team(uuid) from public, anon;
grant execute on function public.meeting_content_by_team(uuid) to authenticated;
