-- Vista de lectura › responsables para quien edita (12/12/2026, propietario):
-- el editor muestra los responsables a quien puede editar la reunión, pero la
-- lectura (RLS de block_assignment_links) solo a quien puede asignar, así que un
-- integrante de Programa veía «0 asignados» en lo que acababa de armar.
-- Esta función aplica la regla del editor (private.editor_allowed) y devuelve
-- lo mismo que él muestra; a cualquier otra cuenta le devuelve una lista vacía.
create function public.get_program_people(p_revision uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.block), '[]'::jsonb)
  from (
    select jsonb_build_object(
      'blockKey', b.client_key,
      'people', jsonb_agg(jsonb_build_object(
        'personId', p.id,
        'name', p.first_name || ' ' || p.last_name,
        'role', r.name,
        'teamId', t.id,
        'teamName', t.name
      ) order by p.first_name, p.last_name, a.id)
    ) as block
    from public.meeting_blocks b
    join public.meeting_revisions v on v.id = b.revision_id
    join public.assignments a on a.org_id = b.org_id and a.meeting_id = v.meeting_id
      and a.replaced_by_id is null
      and (a.block_id = b.id or exists (
        select 1 from public.block_assignment_links l
        where l.assignment_id = a.id and l.block_id = b.id))
    join public.people p on p.id = a.person_id and p.org_id = a.org_id
    left join public.teams t on t.id = a.team_id and t.org_id = a.org_id
    left join public.roles r on r.id = a.role_id and r.org_id = a.org_id
    join public.meetings m on m.id = v.meeting_id
    where b.revision_id = p_revision
      -- Only the current draft or published version, like the editor.
      and b.revision_id in (m.draft_revision_id, m.published_revision_id)
      and private.revision_visible(b.revision_id)
      and private.editor_allowed(b.org_id)
    group by b.id, b.client_key
  ) x;
$$;

revoke all on function public.get_program_people(uuid) from public, anon;
grant execute on function public.get_program_people(uuid) to authenticated;
