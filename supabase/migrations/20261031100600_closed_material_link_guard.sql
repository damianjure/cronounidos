-- Generated with the CLI, then ordered after the pending 30/31 October series.
-- Lock meeting first, like close/cancel/editor, before reading the mutable link.
create or replace function public.remove_block_link(p_link uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.block_links; m public.meetings; mid uuid; my_area text;
begin
  select meeting_id into mid from public.block_links where id = p_link;
  select * into m from public.meetings where id = mid for update;
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden'; end if;
  if m.status in ('finished', 'cancelled') then raise exception 'Meeting closed'; end if;
  select * into l from public.block_links where id = p_link for update;
  if l.id is null or l.meeting_id is distinct from m.id then raise exception 'Forbidden'; end if;
  my_area := private.block_link_area(m.org_id);
  if my_area is null or not (my_area = 'production' or my_area = l.area) then raise exception 'Forbidden'; end if;
  delete from public.block_links where id = l.id;
end $$;
revoke all on function public.remove_block_link(uuid) from public, anon;
grant execute on function public.remove_block_link(uuid) to authenticated;
