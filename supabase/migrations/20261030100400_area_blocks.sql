-- Blocks of the meeting an area can annotate (name and order only). Same gate
-- as the area's tasks: Admin, Producción, the area's Responsable, or a person
-- with a task there (A27).
create function public.list_area_blocks(p_meeting uuid, p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.can_see_area(m.org_id, m.id, p_team) then raise exception 'Forbidden'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('blockKey', b.client_key, 'name', b.name, 'durationSeconds', b.duration_seconds) order by b.sort_order)
    from public.meeting_blocks b where b.revision_id = coalesce(m.draft_revision_id, m.published_revision_id)), '[]'::jsonb);
end $$;
revoke all on function public.list_area_blocks(uuid, uuid) from public, anon;
grant execute on function public.list_area_blocks(uuid, uuid) to authenticated;
