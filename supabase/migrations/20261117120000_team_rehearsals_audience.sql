-- V2 stage 5 · team rehearsals (T3b): recipients. private.meeting_audience feeds
-- notifications and the shared-repertoire scope; for a rehearsal it must list
-- only people who may read it, evaluated per user (not for the caller).
alter function private.meeting_audience(uuid) rename to meeting_audience_all;
create function private.meeting_audience(p_meeting uuid) returns table(user_id uuid)
language sql stable security definer set search_path = '' as $$
  select a.user_id from private.meeting_audience_all(p_meeting) a
  where not exists(select 1 from public.meetings m where m.id = p_meeting and m.owner_team_id is not null)
  union
  select u.user_id from public.meetings m
  join public.memberships u on u.org_id = m.org_id and u.status = 'approved'
  where m.id = p_meeting and m.owner_team_id is not null and (
    exists(select 1 from public.permission_grants g where g.org_id = m.org_id and g.subject_user_id = u.user_id and g.permission = 'administer' and g.team_id is null)
    or exists(select 1 from public.area_roles r where r.org_id = m.org_id and r.user_id = u.user_id and r.team_id = m.owner_team_id)
    or exists(select 1 from public.profiles pr join public.team_memberships tm on tm.person_id = pr.person_id and tm.org_id = pr.org_id
              where pr.user_id = u.user_id and pr.org_id = m.org_id and tm.team_id = m.owner_team_id)
    or exists(select 1 from public.assignments a join public.profiles pr on pr.person_id = a.person_id and pr.org_id = a.org_id
              where a.meeting_id = m.id and a.replaced_by_id is null and a.status <> 'unavailable' and pr.user_id = u.user_id)
    or exists(select 1 from public.rehearsal_invitations i join public.area_roles r on r.org_id = i.org_id and r.team_id = i.team_id and r.level = 'responsible'
              where i.meeting_id = m.id and i.status = 'accepted' and r.user_id = u.user_id))
$$;
revoke all on function private.meeting_audience(uuid), private.meeting_audience_all(uuid) from public, anon, authenticated;
