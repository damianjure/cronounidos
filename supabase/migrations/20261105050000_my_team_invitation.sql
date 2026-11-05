-- What an invited person sees when choosing their teams (owner request of
-- 05/11/2026). An account that is still pending cannot read teams through RLS,
-- so this read-only function returns just what the person needs, and only for
-- their own live invitation: the teams the inviter chose, the active teams of
-- that organization, the teams they already belong to and their pending requests.
create function public.my_team_invitation() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r public.directory_access_requests;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into r from public.directory_access_requests q
   where q.user_id = auth.uid() and q.status in ('pending', 'approved')
     and (q.expires_at is null or q.expires_at > now())
   order by q.invited_at desc nulls last limit 1;
  if r.id is null then return null; end if;
  if exists(select 1 from public.memberships m where m.org_id = r.org_id and m.user_id = auth.uid() and m.status = 'suspended') then
    return null;
  end if;
  return jsonb_build_object(
    'orgId', r.org_id,
    'offered', coalesce((
      select jsonb_agg(distinct t.id) from public.teams t
      where t.org_id = r.org_id and t.active
        and (t.id = r.team_id or t.id in (
          select (e ->> 'team')::uuid from jsonb_array_elements(coalesce(r.area_levels, '[]'::jsonb)) e
          where e ->> 'team' ~ '^[0-9a-fA-F-]{36}$'))
    ), '[]'::jsonb),
    'member', coalesce((
      select jsonb_agg(m.team_id) from public.team_memberships m
      where m.org_id = r.org_id and m.person_id = r.person_id), '[]'::jsonb),
    'requested', coalesce((
      select jsonb_agg(j.team_id) from public.team_join_requests j
      where j.org_id = r.org_id and j.user_id = auth.uid() and j.status = 'pending'), '[]'::jsonb),
    'teams', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name) order by t.name)
      from public.teams t where t.org_id = r.org_id and t.active), '[]'::jsonb)
  );
end $$;
revoke all on function public.my_team_invitation() from public, anon;
grant execute on function public.my_team_invitation() to authenticated;
