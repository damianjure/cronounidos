-- Inicio must not ask the sender to answer their own request: list_requests
-- now says which rows the reader sent. Built from the current definition
-- (it keeps the team-meeting filter patched in later); same grants.
create or replace function public.list_requests() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'meetingId', r.meeting_id, 'meetingTitle', m.title, 'date', to_char(m.date, 'YYYY-MM-DD'),
    'body', r.body, 'state', r.state, 'answer', r.answer, 'createdAt', r.created_at, 'answeredAt', r.answered_at,
    'sender', private.person_label(r.org_id, r.sender_user), 'senderKind', r.sender_kind,
    'to', coalesce((select name from public.teams where id = r.to_team), 'Pastor'),
    'answeredBy', private.person_label(r.org_id, r.answered_by),
    'mine', coalesce(r.sender_user = auth.uid(), false),
    'canAnswer', coalesce(r.state = 'pending' and (r.to_user = auth.uid()
      or (r.to_team is not null and (private.can(r.org_id, 'administer') or private.area_level(r.org_id, r.to_team) in ('responsible','collaborator')))), false)
  ) order by r.created_at desc), '[]'::jsonb)
  from public.meeting_requests r join public.meetings m on (m.owner_team_id is null or private.rehearsal_ok(m.id)) and m.id = r.meeting_id and m.org_id = r.org_id
  where private.is_member(r.org_id) and (
    r.sender_user = auth.uid() or r.to_user = auth.uid()
    or private.can(r.org_id, 'administer') or private.is_production(r.org_id)
    or (r.to_team is not null and private.area_level(r.org_id, r.to_team) in ('responsible','collaborator')))
$$;
