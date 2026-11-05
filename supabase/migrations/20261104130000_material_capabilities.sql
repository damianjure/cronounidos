-- What the caller may do on a meeting's Material, so the screen only shows the
-- controls that will work. It mirrors the checks of mark_material_prepared,
-- add_material_note and add_block_link; those stay the real gate.
create function public.material_capabilities(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden'; end if;
  return jsonb_build_object(
    'canMark', private.is_multimedia_writer(m.org_id),
    'canLink', private.block_link_area(m.org_id) is not null and m.status not in ('finished', 'cancelled'),
    'canNoteAll', private.can(m.org_id, 'administer') or private.is_production(m.org_id),
    'noteBlocks', coalesce((
      select jsonb_agg(distinct b.client_key)
      from public.assignments a
      join public.meeting_blocks b on b.id = a.block_id
      join public.meeting_revisions r on r.id = b.revision_id
      where a.meeting_id = m.id and r.meeting_id = m.id
        and a.person_id = private.my_person_id(m.org_id)
        and a.status <> 'unavailable' and a.replaced_by_id is null), '[]'::jsonb));
end $$;

revoke all on function public.material_capabilities(uuid) from public, anon;
grant execute on function public.material_capabilities(uuid) to authenticated;
