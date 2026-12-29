-- «Pedir {puesto}» (owner, 29/12/2026):
--   * goes to the Responsables of the team, not to the whole team. A team with no
--     Responsable with an account: to Coordinación; and only to who may open that
--     meeting (private.meeting_team_notice_people, the rule of the other team
--     notices): the private rehearsal of a team goes to Administración instead;
--   * is open while that post is empty. Nothing to keep in step: the request
--     points at its post (meeting_requests.position_id) and
--     private.request_outcome works the state out each time. Covered by any way
--     (by hand, «Puedo», a replacement) it is closed; if that person steps down
--     it is open again. A written answer closes it too, until somebody steps
--     down after it, and is still read once the post is covered. A meeting that
--     passed or was cancelled closes it. Removing the post removes the request
--     and its notice; one already answered stays, with its answer.
--   * who sent it is told once when the post is covered.
-- Every request, of a post or not:
--   * the notice of an answer carries the answer (it repeated the question), and
--     both notices carry the request id;
--   * whoever stops being one of the people it was addressed to loses its notice,
--     which had the text of the request in Bandeja › Leer. A suspended account
--     keeps them (it cannot read them meanwhile): they are looked at again when
--     it comes back.
--
-- Additive: no existing row is touched. A request made before this (or by the old
-- app before it is replaced) is an ordinary one, whatever its text.
--
-- Reverse. BEFORE applying this, save the current definition of what it replaces:
--   select pg_get_functiondef(p.oid) || ';' from pg_proc p
--    where p.oid in ('public.list_requests()'::regprocedure,
--      'public.answer_request(uuid,text)'::regprocedure,
--      'public.list_my_open_posts(uuid)'::regprocedure,
--      'private.request_notice(public.meeting_requests,public.assignment_notice_kind,uuid[],text)'::regprocedure);
-- Older migrations do not have it: later ones patched the bodies in place. To
-- go back, first write down what is worked out today, or every covered request
-- would come back as pending. Those still open come back to the whole team:
-- reverse> update public.meeting_requests r set state = 'answered', answered_at = coalesce(r.answered_at, now()),
-- reverse>   answer = coalesce(r.answer, case private.request_outcome(r) when 'cancelled' then 'La reunión se canceló.'
-- reverse>     when 'past' then 'La reunión ya pasó.' else 'Puesto cubierto.' end)
-- reverse>  where r.about_post and r.state = 'pending' and private.request_outcome(r) <> 'pending';
-- Then drop the triggers request_covered (public.assignments),
-- request_notices_on_role_end (public.area_roles), request_notices_on_grant_end
-- (public.permission_grants), request_notices_on_team_off (public.teams),
-- request_notices_on_return (public.memberships) and request_post_removed
-- (public.meeting_required_positions); drop functions
-- public.request_position(uuid,integer,uuid,uuid), private.notify_request_covered(),
-- private.request_notices_on_change(), private.request_post_removed() and
-- private.prune_request_notices(uuid,uuid); run the four saved definitions; drop
-- functions private.request_outcome, request_answer_stands, request_user_reads and
-- request_audience; alter table public.meeting_requests drop column position_id,
-- drop column about_post. The deleted notices do not come back.

alter table public.meeting_requests add column if not exists position_id uuid;
-- It asked for a post, also after that post was removed: its reader is still the
-- Responsable, never the whole team.
alter table public.meeting_requests add column if not exists about_post boolean not null default false;
do $$
begin
  if not exists(select 1 from pg_constraint where conname = 'meeting_requests_position_fkey') then
    -- Removing the post: see private.request_post_removed.
    alter table public.meeting_requests add constraint meeting_requests_position_fkey
      foreign key (meeting_id, position_id) references public.meeting_required_positions(meeting_id, id)
      on delete set null (position_id);
    alter table public.meeting_requests add constraint meeting_requests_about_post_check
      check ((position_id is null or about_post) and (not about_post or to_team is not null));
  end if;
end $$;
create index if not exists meeting_requests_position_idx on public.meeting_requests(position_id) where position_id is not null;

-- Who a request is addressed to today (accounts, not names). Volatile: whether
-- somebody may open the meeting is asked as that person.
create or replace function private.request_audience(r public.meeting_requests) returns table(user_id uuid)
language sql volatile security definer set search_path = '' as $$
  select r.to_user where r.to_user is not null
  union
  select p.user_id from private.meeting_team_notice_people(r.meeting_id, r.to_team, null) p where r.about_post
  union
  select a.user_id from public.area_roles a
    join public.teams t on t.org_id = a.org_id and t.id = a.team_id and t.active
    join public.memberships ms on ms.org_id = a.org_id and ms.user_id = a.user_id and ms.status = 'approved'
   where not r.about_post and a.org_id = r.org_id and a.team_id = r.to_team
     and a.level in ('responsible', 'collaborator')
$$;

-- The same people list_requests shows it to, for a user who is not the caller.
create or replace function private.request_user_reads(r public.meeting_requests, p_user uuid) returns boolean
language sql volatile security definer set search_path = '' as $$
  select (r.sender_user = p_user
      or exists(select 1 from private.request_audience(r) a where a.user_id = p_user)
      or private.user_is_admin(r.org_id, p_user)
      or private.user_is_program_responsible(r.org_id, p_user))
    and exists(select 1 from public.meetings m where m.id = r.meeting_id
                and (m.owner_team_id is null or private.rehearsal_ok_as(p_user, m.id)))
$$;

-- A written answer holds until somebody leaves that post after it (their own
-- «No puedo», taken off by hand or replaced): every change of an assignment
-- leaves a row in assignment_events. Replacing who had already said «No puedo»
-- is not leaving.
create or replace function private.request_answer_stands(r public.meeting_requests) returns boolean
language sql stable security definer set search_path = '' as $$
  select r.state = 'answered' and not exists(
    select 1 from public.assignments a
    join public.assignment_events e on e.org_id = a.org_id and e.assignment_id = a.id and e.at > r.answered_at
     where a.position_id = r.position_id and e.details_json ->> 'previous_status' <> 'unavailable'
       and (e.details_json ->> 'status' = 'unavailable' or e.details_json ->> 'replaced_by_id' is not null))
$$;

-- pending · answered · covered · cancelled · past
create or replace function private.request_outcome(r public.meeting_requests) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when r.position_id is null then r.state
    when exists(select 1 from public.assignments a
                 where a.position_id = r.position_id and a.replaced_by_id is null and a.status <> 'unavailable') then 'covered'
    when private.request_answer_stands(r) then 'answered'
    else (select case when m.status = 'cancelled' then 'cancelled'
                 when m.status = 'finished' or coalesce(rv.local_date, m.date) < (now() at time zone 'America/Argentina/Buenos_Aires')::date then 'past'
                 else 'pending' end
            from public.meetings m
            left join public.meeting_revisions rv on rv.id = coalesce(m.published_revision_id, m.draft_revision_id)
           where m.id = r.meeting_id)
  end
$$;

create or replace function private.request_notice(p_req public.meeting_requests, p_kind public.assignment_notice_kind, p_users uuid[], p_person text) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_req.meeting_id;
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select p_req.org_id, u, p_req.meeting_id, p_kind,
    jsonb_build_object('title', m.title, 'date', to_char(m.date, 'YYYY-MM-DD'), 'time', to_char(m.start_local_time, 'HH24:MI'),
      'message', left(case when p_kind = 'request_answered' then coalesce(p_req.answer, p_req.body) else p_req.body end, 200),
      'person', p_person, 'requestId', p_req.id,
      'team', (select name from public.teams where id = p_req.to_team))
  from unnest(p_users) u where u is distinct from auth.uid();
end $$;

-- Asks for one post: it is born empty and required, and its request goes with
-- it. configure_meeting_position checks who may do it, the version and that the
-- meeting is open. Returns who it went to: lead · coordination · admin · self
-- (only the caller can solve it, so nobody was told) · none · covered (somebody
-- who had said «Puedo» took it at once, so there is nobody to ask).
create or replace function public.request_position(p_meeting uuid, p_version integer, p_team uuid, p_role uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.meeting_requests; v_people uuid[]; v_others uuid[];
begin
  perform public.configure_meeting_position(p_meeting, p_version, p_team, p_role, 'required', 1);
  insert into public.meeting_requests(org_id, meeting_id, sender_user, sender_kind, to_team, position_id, about_post, body)
  select p.org_id, p.meeting_id, auth.uid(), 'production', p.team_id, p.id, true,
         'Hay 1 puesto nuevo de ' || ro.name || ' en ' || t.name || '. Falta elegir quién.'
    from public.meeting_required_positions p
    join public.roles ro on ro.id = p.role_id
    join public.teams t on t.id = p.team_id
   where p.meeting_id = p_meeting and p.role_id = p_role and p.team_id = p_team
   order by p.quantity_index desc limit 1
  returning * into r;
  if private.request_outcome(r) <> 'pending' then return 'covered'; end if;
  v_people := array(select a.user_id from private.request_audience(r) a);
  v_others := array_remove(v_people, auth.uid());
  perform private.request_notice(r, 'request_received', v_others, private.person_label(r.org_id, auth.uid()));
  return case
    when cardinality(v_others) = 0 then case when auth.uid() = any(v_people) then 'self' else 'none' end
    when exists(select 1 from private.team_responsibles(r.org_id, r.to_team, null) l where l.user_id = any(v_others)) then 'lead'
    when exists(select 1 from unnest(v_others) u where private.user_is_program_responsible(r.org_id, u)) then 'coordination'
    else 'admin' end;
end $$;

create or replace function public.answer_request(p_request uuid, p_text text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.meeting_requests;
begin
  select * into r from public.meeting_requests where id = p_request for update;
  if r.id is null or not private.is_member(r.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  -- Admin answers for a team, but the request of a post is only for whoever it
  -- was addressed to. The meeting, as in list_requests: only if they may open it.
  if not coalesce((exists(select 1 from private.request_audience(r) a where a.user_id = auth.uid())
        or (r.to_team is not null and not r.about_post and private.can(r.org_id, 'administer')))
      and exists(select 1 from public.meetings m where m.id = r.meeting_id
                  and (m.owner_team_id is null or private.rehearsal_ok(m.id))), false) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  if private.request_outcome(r) <> 'pending' then raise exception 'Already answered' using errcode = 'CU406'; end if;
  if length(btrim(coalesce(p_text, ''))) not between 1 and 2000 then raise exception 'Invalid text'; end if;
  update public.meeting_requests set state = 'answered', answer = btrim(p_text), answered_by = auth.uid(), answered_at = now() where id = r.id returning * into r;
  perform private.request_notice(r, 'request_answered', array[r.sender_user], private.person_label(r.org_id, auth.uid()));
end $$;

create or replace function public.list_requests() returns jsonb
language sql stable security definer set search_path = '' as $$
  -- The people addressed are the same for every request of a team (of a post: of
  -- that team in that meeting): worked out once for each, not once per request.
  with addressed as materialized (
    select g.org_id, g.to_team, g.to_user, g.post_meeting, array(select a.user_id from private.request_audience(g.sample) a) as people
      from (select distinct on (r.org_id, r.to_team, r.to_user, case when r.about_post then r.meeting_id end)
                   r.org_id, r.to_team, r.to_user, case when r.about_post then r.meeting_id end as post_meeting, r as sample
              from public.meeting_requests r where private.is_member(r.org_id)) g
  ), org as materialized (
    select o.org_id, private.can(o.org_id, 'administer') as admin, private.is_production(o.org_id) as production
      from (select distinct org_id from addressed) o
  ), seen as materialized (
    select r as req, m.title, m.date, o.admin, auth.uid() = any(d.people) as asked,
           d.people <@ array[auth.uid()] as only_me
      from public.meeting_requests r
      join addressed d on d.org_id = r.org_id and d.to_team is not distinct from r.to_team
       and d.to_user is not distinct from r.to_user
       and d.post_meeting is not distinct from case when r.about_post then r.meeting_id end
      join org o on o.org_id = r.org_id
      join public.meetings m on (m.owner_team_id is null or private.rehearsal_ok(m.id)) and m.id = r.meeting_id and m.org_id = r.org_id
     where r.sender_user = auth.uid() or auth.uid() = any(d.people) or o.admin or o.production
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'meetingId', r.meeting_id, 'meetingTitle', s.title, 'date', to_char(s.date, 'YYYY-MM-DD'),
    'body', r.body,
    'state', case when x.outcome = 'pending' then 'pending' else 'answered' end,
    -- Why it is closed; `state` stays for whoever only needs open or closed.
    'outcome', x.outcome,
    'answer', case when x.outcome = 'pending' then null when x.written then r.answer
      when x.outcome = 'covered' then 'Puesto cubierto.'
      when x.outcome = 'cancelled' then 'La reunión se canceló.'
      when x.outcome = 'past' then 'La reunión ya pasó.' end,
    'createdAt', r.created_at,
    'answeredAt', case when x.written then r.answered_at end,
    'sender', private.person_label(r.org_id, r.sender_user), 'senderKind', r.sender_kind,
    'to', coalesce((select name from public.teams where id = r.to_team), 'Pastor'),
    'answeredBy', case when x.written then private.person_label(r.org_id, r.answered_by) end,
    'mine', coalesce(r.sender_user = auth.uid(), false),
    -- Nobody else could answer it: a request to the Pastor has no team.
    'alone', r.to_user is not null or s.only_me,
    'canAnswer', coalesce(x.outcome = 'pending' and (s.asked or (r.to_team is not null and not r.about_post and s.admin)), false)
  ) order by r.created_at desc), '[]'::jsonb)
  from seen s
  cross join lateral (select (s.req).*) r
  cross join lateral (select case when r.position_id is null then r.state else private.request_outcome(s.req) end as outcome) o
  -- What somebody wrote is still read once the post is covered.
  cross join lateral (select o.outcome, r.state = 'answered' and o.outcome in ('answered', 'covered') as written) x
$$;

-- Same as 20270218120800; «requestedBy» is now whoever asked for that very post,
-- else the latest open request to the team.
create or replace function public.list_my_open_posts(p_org uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'meetingId', m.id,
    'title', m.title,
    'date', to_char(coalesce(rev.local_date, m.date), 'YYYY-MM-DD'),
    'teamId', t.id,
    'teamName', t.name,
    'positionId', p.id,
    'role', r.name,
    'priority', p.priority,
    'requestedBy', (
      select private.person_label(q.org_id, q.sender_user)
        from public.meeting_requests q
       where q.org_id = m.org_id and q.meeting_id = m.id and q.to_team = t.id
         and (not q.about_post or q.position_id = p.id) and private.request_outcome(q) = 'pending'
       order by q.about_post desc, q.created_at desc limit 1)
  ) order by coalesce(rev.local_date, m.date), m.id, r.name, p.quantity_index), '[]'::jsonb)
  from public.meeting_required_positions p
  join public.meetings m on m.id = p.meeting_id and m.org_id = p.org_id
  join public.teams t on t.id = p.team_id and t.org_id = p.org_id
  join public.roles r on r.id = p.role_id and r.org_id = p.org_id
  left join public.meeting_revisions rev on rev.id = m.draft_revision_id
  where p.org_id = p_org
    and private.is_member(p_org)
    and m.published_revision_id is null
    and m.status not in ('finished', 'cancelled')
    and t.active
    and p.priority <> 'optional'
    and not exists (select 1 from public.assignments a where a.position_id = p.id and a.replaced_by_id is null)
    and private.user_in_team(auth.uid(), p_org, t.id)
    and private.can_assign_in_team(p_org, t.id)
    and private.can(p_org, 'read_people', t.id)
$$;

-- The post stopped being empty: whoever asked is told, and the notice that asked
-- for it is read. Only a message: the state of the request does not depend on it,
-- and a failure never stops the assignment.
create or replace function private.notify_request_covered() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.meeting_requests;
begin
  -- It was covered already: the same person answering, or a replacement.
  if tg_op = 'UPDATE' and old.replaced_by_id is null and old.status <> 'unavailable' then return null; end if;
  if tg_op = 'INSERT' and exists(select 1 from public.assignments a
      where a.replaced_by_id = new.id and a.status <> 'unavailable') then return null; end if;
  begin
    for r in select q.* from public.meeting_requests q where q.position_id = new.position_id loop
      update public.assignment_notifications set read_at = now()
       where meeting_id = r.meeting_id and kind = 'request_received' and read_at is null
         and payload_json ->> 'requestId' = r.id::text;
      continue when private.request_answer_stands(r)
        or not exists(select 1 from public.memberships ms where ms.org_id = r.org_id and ms.user_id = r.sender_user and ms.status = 'approved')
        or not private.rehearsal_ok_as(r.sender_user, r.meeting_id);
      select 'Puesto cubierto: ' || ro.name || ' en ' || t.name || '.' into r.answer
        from public.meeting_required_positions p
        join public.roles ro on ro.id = p.role_id join public.teams t on t.id = p.team_id
       where p.id = r.position_id;
      perform private.request_notice(r, 'request_answered', array[r.sender_user], private.person_label(r.org_id, auth.uid()));
    end loop;
  exception when others then raise warning 'notify_request_covered: %', sqlerrm;
  end;
  return null;
end $$;
drop trigger if exists request_covered on public.assignments;
create trigger request_covered after insert or update of status, replaced_by_id on public.assignments
  for each row when (new.position_id is not null and new.replaced_by_id is null and new.status <> 'unavailable')
  execute function private.notify_request_covered();

-- Removing an empty post: nobody has to solve it any more, so its notice goes
-- and so does the request, unless it was answered (the foreign key empties
-- position_id and the answer stays).
create or replace function private.request_post_removed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.assignment_notifications n using public.meeting_requests r
   where r.position_id = old.id and n.meeting_id = r.meeting_id and n.kind = 'request_received'
     and n.payload_json ->> 'requestId' = r.id::text;
  delete from public.meeting_requests r where r.position_id = old.id and r.state = 'pending';
  return old;
end $$;
drop trigger if exists request_post_removed on public.meeting_required_positions;
create trigger request_post_removed before delete on public.meeting_required_positions
  for each row execute function private.request_post_removed();

-- Deletes the «te hizo un pedido» notices of requests their owner no longer
-- reads (one person's, or the whole church's). Never of a suspended account:
-- that is undone, and a deleted notice is not.
create or replace function private.prune_request_notices(p_org uuid, p_user uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare n record; v_removed integer := 0;
begin
  for n in
    select x.id, x.user_id, r as req from public.assignment_notifications x
      join public.memberships ms on ms.org_id = x.org_id and ms.user_id = x.user_id and ms.status = 'approved'
      join public.meeting_requests r on r.org_id = x.org_id and r.meeting_id = x.meeting_id and r.id::text = x.payload_json ->> 'requestId'
     where x.kind = 'request_received' and x.org_id = p_org and (p_user is null or x.user_id = p_user)
  loop
    if not private.request_user_reads(n.req, n.user_id) then
      delete from public.assignment_notifications where id = n.id;
      v_removed := v_removed + 1;
    end if;
  end loop;
  return v_removed;
end $$;

-- Whatever can take a request away from somebody: a team level, an org-wide
-- permission, their team turned off, or coming back from a suspension during
-- which any of those changed. Deferred, like note_access_on_leave: saving an
-- account's access deletes every row and writes them again.
create or replace function private.request_notices_on_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'teams' then perform private.prune_request_notices(new.org_id, null);
  elsif tg_table_name = 'permission_grants' then perform private.prune_request_notices(old.org_id, old.subject_user_id);
  else perform private.prune_request_notices(old.org_id, old.user_id);
  end if;
  return null;
end $$;
drop trigger if exists request_notices_on_role_end on public.area_roles;
create constraint trigger request_notices_on_role_end after delete or update on public.area_roles
  deferrable initially deferred for each row execute function private.request_notices_on_change();
drop trigger if exists request_notices_on_grant_end on public.permission_grants;
create constraint trigger request_notices_on_grant_end after delete or update on public.permission_grants
  deferrable initially deferred for each row when (old.team_id is null and old.permission in ('administer', 'publish', 'plan'))
  execute function private.request_notices_on_change();
drop trigger if exists request_notices_on_team_off on public.teams;
create constraint trigger request_notices_on_team_off after update on public.teams
  deferrable initially deferred for each row when (old.active and not new.active)
  execute function private.request_notices_on_change();
drop trigger if exists request_notices_on_return on public.memberships;
create constraint trigger request_notices_on_return after update on public.memberships
  deferrable initially deferred for each row when (new.status = 'approved' and old.status <> 'approved')
  execute function private.request_notices_on_change();

revoke all on function private.request_audience(public.meeting_requests),
  private.request_user_reads(public.meeting_requests, uuid),
  private.request_answer_stands(public.meeting_requests),
  private.request_outcome(public.meeting_requests),
  private.request_notice(public.meeting_requests, public.assignment_notice_kind, uuid[], text),
  private.notify_request_covered(),
  private.prune_request_notices(uuid, uuid),
  private.request_post_removed(),
  private.request_notices_on_change() from public, anon, authenticated;
revoke all on function public.request_position(uuid, integer, uuid, uuid), public.answer_request(uuid, text),
  public.list_requests(), public.list_my_open_posts(uuid) from public, anon;
grant execute on function public.request_position(uuid, integer, uuid, uuid), public.answer_request(uuid, text),
  public.list_requests(), public.list_my_open_posts(uuid) to authenticated;
