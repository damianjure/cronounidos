-- V2 stage 9 · what the caller may do with the hidden preacher (for the screens
-- only; every write is checked again by set_message_preacher).
create function public.preacher_controls(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_member(p_org) then raise exception 'Forbidden'; end if;
  return jsonb_build_object('canSee', private.can_see_preacher(p_org), 'canHide', private.can_hide_preacher(p_org));
end $$;
revoke all on function public.preacher_controls(uuid) from public, anon;
grant execute on function public.preacher_controls(uuid) to authenticated;
