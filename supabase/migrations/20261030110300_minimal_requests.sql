-- U7 · Minimal requests: text, meeting, sender, recipient (an area or the
-- pastor) and state pendiente/respondido. No chat, attachments or forwarding:
-- the only operations are create, answer (first answer closes) and list. The
-- table is deny-all; reads go through list_requests, which applies the rules:
--   sender · recipient area Responsable/Colabora (or the pastor) · Producción/Admin
-- The pastor's answer is plain text typed by them; nothing else of their
-- material is reachable from a request.
create table public.meeting_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  meeting_id uuid not null,
  sender_user uuid not null references auth.users(id),
  sender_kind text not null check (sender_kind in ('area','production','pastor')),
  sender_team uuid,
  to_team uuid,
  to_user uuid references auth.users(id),
  body text not null check (length(btrim(body)) between 1 and 1000),
  state text not null default 'pending' check (state in ('pending','answered')),
  answer text check (answer is null or length(btrim(answer)) between 1 and 2000),
  answered_by uuid references auth.users(id),
  answered_at timestamptz,
  created_at timestamptz not null default now(),
  check ((to_team is null) <> (to_user is null)),
  check ((state = 'answered') = (answer is not null)),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade,
  foreign key (org_id, to_team) references public.teams(org_id, id),
  foreign key (org_id, sender_team) references public.teams(org_id, id)
);
create index meeting_requests_meeting_idx on public.meeting_requests(meeting_id, created_at desc);
alter table public.meeting_requests enable row level security;
revoke all on public.meeting_requests from public, anon, authenticated;

create function private.is_pastor(p_org uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.special_roles s join public.memberships m on m.org_id = s.org_id and m.user_id = s.user_id and m.status = 'approved'
    where s.org_id = p_org and s.user_id = p_user and s.role = 'consulta')
$$;
create function private.request_notice(p_req public.meeting_requests, p_kind public.assignment_notice_kind, p_users uuid[], p_person text) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_req.meeting_id;
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select p_req.org_id, u, p_req.meeting_id, p_kind,
    jsonb_build_object('title', m.title, 'date', to_char(m.date, 'YYYY-MM-DD'), 'time', to_char(m.start_local_time, 'HH24:MI'),
      'message', left(p_req.body, 200), 'person', p_person,
      'team', (select name from public.teams where id = p_req.to_team))
  from unnest(p_users) u where u is distinct from auth.uid();
end $$;

-- Pastor accounts a request can be addressed to (senders only).
create function public.pastor_recipients(p_org uuid) returns table(user_id uuid, name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (private.can(p_org, 'administer') or private.is_production(p_org) or private.is_pastor(p_org, auth.uid())
      or exists(select 1 from public.area_roles a where a.org_id = p_org and a.user_id = auth.uid() and a.level = 'responsible' and private.is_member(p_org))) then
    raise exception 'Forbidden';
  end if;
  return query select s.user_id, coalesce(private.person_label(p_org, s.user_id), 'Pastor') from public.special_roles s
    where s.org_id = p_org and s.role = 'consulta' and s.user_id <> auth.uid() and private.is_pastor(p_org, s.user_id);
end $$;
revoke all on function public.pastor_recipients(uuid) from public, anon;
grant execute on function public.pastor_recipients(uuid) to authenticated;

create function public.create_request(p_meeting uuid, p_to_team uuid, p_to_user uuid, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; kind text; steam uuid; rid uuid; r public.meeting_requests; rcpt uuid[];
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden'; end if;
  if private.can(m.org_id, 'administer') or private.is_production(m.org_id) then kind := 'production';
  elsif private.is_pastor(m.org_id, auth.uid()) then kind := 'pastor';
  else
    select a.team_id into steam from public.area_roles a where a.org_id = m.org_id and a.user_id = auth.uid() and a.level = 'responsible' order by a.team_id limit 1;
    if steam is null then raise exception 'Forbidden'; end if;
    kind := 'area';
  end if;
  if m.status in ('finished','cancelled') then raise exception 'Closed meeting'; end if;
  if (p_to_team is null) = (p_to_user is null) then raise exception 'Invalid recipient'; end if;
  if p_to_team is not null and not exists(select 1 from public.teams where id = p_to_team and org_id = m.org_id and active) then raise exception 'Invalid recipient'; end if;
  if p_to_user is not null and (p_to_user = auth.uid() or not private.is_pastor(m.org_id, p_to_user)) then raise exception 'Invalid recipient'; end if;
  if length(btrim(coalesce(p_body, ''))) not between 1 and 1000 then raise exception 'Invalid text'; end if;
  insert into public.meeting_requests(org_id, meeting_id, sender_user, sender_kind, sender_team, to_team, to_user, body)
  values (m.org_id, m.id, auth.uid(), kind, steam, p_to_team, p_to_user, btrim(p_body)) returning * into r;
  rcpt := case when p_to_user is not null then array[p_to_user]
    else coalesce((select array_agg(a.user_id) from public.area_roles a join public.memberships ms on ms.org_id = a.org_id and ms.user_id = a.user_id and ms.status = 'approved'
      where a.org_id = m.org_id and a.team_id = p_to_team and a.level in ('responsible','collaborator')), array[]::uuid[]) end;
  perform private.request_notice(r, 'request_received', rcpt, private.person_label(m.org_id, auth.uid()));
  return r.id;
end $$;

create function public.answer_request(p_request uuid, p_text text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.meeting_requests;
begin
  select * into r from public.meeting_requests where id = p_request for update;
  if r.id is null or not private.is_member(r.org_id) then raise exception 'Forbidden'; end if;
  -- coalesce: area_level is NULL without a role, and «not NULL» would not raise.
  if not coalesce(r.to_user = auth.uid()
      or (r.to_team is not null and (private.can(r.org_id, 'administer') or private.area_level(r.org_id, r.to_team) in ('responsible','collaborator'))), false) then
    raise exception 'Forbidden';
  end if;
  if r.state = 'answered' then raise exception 'Already answered'; end if;
  if length(btrim(coalesce(p_text, ''))) not between 1 and 2000 then raise exception 'Invalid text'; end if;
  update public.meeting_requests set state = 'answered', answer = btrim(p_text), answered_by = auth.uid(), answered_at = now() where id = r.id returning * into r;
  perform private.request_notice(r, 'request_answered', array[r.sender_user], private.person_label(r.org_id, auth.uid()));
end $$;

create function public.list_requests() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'meetingId', r.meeting_id, 'meetingTitle', m.title, 'date', to_char(m.date, 'YYYY-MM-DD'),
    'body', r.body, 'state', r.state, 'answer', r.answer, 'createdAt', r.created_at, 'answeredAt', r.answered_at,
    'sender', private.person_label(r.org_id, r.sender_user), 'senderKind', r.sender_kind,
    'to', coalesce((select name from public.teams where id = r.to_team), 'Pastor'),
    'answeredBy', private.person_label(r.org_id, r.answered_by),
    'canAnswer', coalesce(r.state = 'pending' and (r.to_user = auth.uid()
      or (r.to_team is not null and (private.can(r.org_id, 'administer') or private.area_level(r.org_id, r.to_team) in ('responsible','collaborator')))), false)
  ) order by r.created_at desc), '[]'::jsonb)
  from public.meeting_requests r join public.meetings m on m.id = r.meeting_id and m.org_id = r.org_id
  where private.is_member(r.org_id) and (
    r.sender_user = auth.uid() or r.to_user = auth.uid()
    or private.can(r.org_id, 'administer') or private.is_production(r.org_id)
    or (r.to_team is not null and private.area_level(r.org_id, r.to_team) in ('responsible','collaborator')))
$$;

revoke all on function private.is_pastor(uuid, uuid), private.request_notice(public.meeting_requests, public.assignment_notice_kind, uuid[], text) from public, anon;
grant execute on function private.is_pastor(uuid, uuid) to authenticated;
revoke all on function public.create_request(uuid, uuid, uuid, text), public.answer_request(uuid, text), public.list_requests() from public, anon;
grant execute on function public.create_request(uuid, uuid, uuid, text), public.answer_request(uuid, text), public.list_requests() to authenticated;
