-- Live mode v2 · T3: messages from the live console.
-- * Stage: one message at a time on the stage view, until cleared or
--   replaced. Read through get_live_snapshot.
-- * Everyone / one team: an in-app notice to the approved accounts linked to
--   the people assigned to that meeting (declines and replaced rows excluded).
-- Only operators (operate_live) send or clear. Never notes or private data.
create table public.live_messages (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  meeting_id uuid not null,
  target text not null check (target in ('stage', 'all', 'team')),
  team_id uuid,
  body text not null check (length(body) between 1 and 80),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default clock_timestamp(),
  cleared_at timestamptz,
  check ((target = 'team') = (team_id is not null)),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id),
  foreign key (org_id, team_id) references public.teams(org_id, id)
);
create index live_messages_meeting on public.live_messages(meeting_id, created_at desc);
alter table public.live_messages enable row level security;
revoke all on public.live_messages from public, anon, authenticated;

-- Bumped on every stage change so live screens refetch through Realtime
-- without touching the operational version that commands compare.
alter table public.meeting_live_state add column message_version integer not null default 0;

-- Teams with someone currently assigned in the meeting.
create function private.live_message_teams(p_meeting uuid)
returns table (id uuid, name text)
language sql stable security definer set search_path = '' as $$
  select distinct t.id, t.name
  from public.assignments a
  left join public.meeting_required_positions p on p.id = a.position_id
  left join public.meeting_blocks b on b.id = a.block_id
  join public.teams t on t.id = coalesce(p.team_id, a.team_id, b.team_id)
  where a.meeting_id = p_meeting and a.replaced_by_id is null
    and a.status <> 'unavailable'
$$;

create function public.send_live_message(
  p_meeting uuid, p_target text, p_team uuid, p_body text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  m public.meetings;
  live public.meeting_live_state;
  body text := btrim(coalesce(p_body, ''));
  created uuid;
  label text;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.can(m.org_id, 'operate_live') then
    raise exception 'Forbidden';
  end if;
  select * into live from public.meeting_live_state where meeting_id = m.id;
  if m.status <> 'published' or live.status = 'finished' then
    raise exception 'Meeting not live';
  end if;
  if length(body) not between 1 and 80 then raise exception 'Invalid message'; end if;
  if p_target not in ('stage', 'all', 'team')
    or (p_target = 'team') <> (p_team is not null)
    or (p_target = 'team' and not exists (
      select 1 from private.live_message_teams(m.id) t where t.id = p_team)) then
    raise exception 'Invalid target';
  end if;
  if p_target = 'stage' then
    update public.live_messages set cleared_at = clock_timestamp()
    where meeting_id = m.id and target = 'stage' and cleared_at is null;
  end if;
  insert into public.live_messages (org_id, meeting_id, target, team_id, body, created_by)
  values (m.org_id, m.id, p_target, p_team, body, auth.uid())
  returning id into created;
  if p_target = 'stage' then
    update public.meeting_live_state set message_version = message_version + 1
    where meeting_id = m.id;
    return created;
  end if;
  select coalesce((select name from public.teams where id = p_team), 'Todos los equipos')
  into label;
  insert into public.assignment_notifications
    (org_id, user_id, meeting_id, assignment_id, kind, payload_json)
  select distinct on (pr.user_id) m.org_id, pr.user_id, m.id, null::uuid, 'live_message',
    jsonb_build_object('title', coalesce(r.title, m.title),
      'date', coalesce(r.local_date, m.date)::text, 'message', body,
      'audience', label, 'messageId', created)
  from public.assignments a
  left join public.meeting_required_positions p on p.id = a.position_id
  left join public.meeting_blocks b on b.id = a.block_id
  join public.profiles pr
    on pr.person_id = a.person_id and pr.org_id = m.org_id and pr.approved_at is not null
  join public.memberships ms
    on ms.org_id = m.org_id and ms.user_id = pr.user_id and ms.status = 'approved'
  left join public.meeting_revisions r on r.id = m.published_revision_id
  where a.meeting_id = m.id and a.replaced_by_id is null and a.status <> 'unavailable'
    and (p_team is null or coalesce(p.team_id, a.team_id, b.team_id) = p_team)
    and pr.user_id is distinct from auth.uid();
  return created;
end
$$;

create function public.clear_live_message(p_meeting uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.can(m.org_id, 'operate_live') then
    raise exception 'Forbidden';
  end if;
  update public.live_messages set cleared_at = clock_timestamp()
  where meeting_id = m.id and target = 'stage' and cleared_at is null;
  update public.meeting_live_state set message_version = message_version + 1
  where meeting_id = m.id;
end
$$;

revoke all on function private.live_message_teams(uuid),
  public.send_live_message(uuid, text, uuid, text),
  public.clear_live_message(uuid)
  from public, anon, authenticated;
grant execute on function public.send_live_message(uuid, text, uuid, text),
  public.clear_live_message(uuid) to authenticated;

-- Current definition (20261023090000) plus the stage message and the teams
-- an operator can address.
create or replace function public.get_live_snapshot(p_meeting uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.meetings; live public.meeting_live_state; r public.meeting_revisions; result jsonb; operator boolean;
begin
 select * into m from public.meetings where id=p_meeting;
 if not found or not(private.can(m.org_id,'read_agenda') or private.can(m.org_id,'plan') or private.can(m.org_id,'operate_live')) then raise exception 'Forbidden';end if;
 select * into live from public.meeting_live_state where meeting_id=m.id;
 if live.meeting_id is null and (m.published_revision_id is null or m.status<>'published') then raise exception 'Published meeting required';end if;
 select * into r from public.meeting_revisions where id=coalesce(live.revision_id,m.published_revision_id);
 operator=private.can(m.org_id,'operate_live') or private.can(m.org_id,'plan');
 with planned as (
 select b.*,r.scheduled_start+coalesce(sum(b.duration_seconds) over(order by b.sort_order,b.id rows between unbounded preceding and 1 preceding),0)*interval '1 second' planned_start
 from public.meeting_blocks b where b.revision_id=r.id)
 select jsonb_build_object('meetingId',m.id,'title',coalesce(r.title,m.title),'revisionId',r.id,'timezone',r.timezone,
 'version',coalesce(live.version,0),'status',coalesce(live.status,'ready'),'canOperate',private.can(m.org_id,'operate_live'),
 'startedAt',live.started_at,'closedAt',live.closed_at,'activeBlockId',live.active_block_id,'serverNow',clock_timestamp(),
 -- The stage view is public to everyone who can open the live screen.
 'stageMessage',(select jsonb_build_object('id',lm.id,'body',lm.body,'at',lm.created_at) from public.live_messages lm
   where lm.meeting_id=m.id and lm.target='stage' and lm.cleared_at is null order by lm.created_at desc limit 1),
 'messageTeams',case when private.can(m.org_id,'operate_live') then coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'name',t.name) order by t.name) from private.live_message_teams(m.id) t),'[]'::jsonb) else '[]'::jsonb end,
 -- Only before the start, and only for who can still act on it.
 'confirmations',case when live.meeting_id is null and operator then jsonb_build_object(
   'unavailable',(select count(*) from public.assignments a where a.meeting_id=m.id and a.replaced_by_id is null and a.status='unavailable'),
   'pending',(select count(*) from public.assignments a where a.meeting_id=m.id and a.replaced_by_id is null and a.status='pending')) end,
 'blocks',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'name',b.name,'durationSeconds',b.duration_seconds,'plannedStart',b.planned_start,
 'actualStart',e.actual_started_at,'actualEnd',e.actual_ended_at,'status',case when e.actual_ended_at is not null then 'finished' when e.actual_started_at is not null then 'running' else 'pending' end,
 'liveNote',case when operator then b.live_note end,
 'people',coalesce((select jsonb_agg(jsonb_build_object(
     'name',case when private.my_person(a.org_id,a.person_id) or private.can(a.org_id,'read_people',coalesce(pos.team_id,a.team_id,b.team_id)) then concat(pe.first_name,' ',pe.last_name) end,
     'team',t.name,'role',ro.name) order by t.name nulls last,ro.name nulls last,pe.first_name,pe.last_name)
   from public.assignments a
   join public.people pe on pe.id=a.person_id
   left join public.meeting_required_positions pos on pos.id=a.position_id
   left join public.teams t on t.id=coalesce(pos.team_id,a.team_id,b.team_id)
   left join public.roles ro on ro.id=a.role_id
   where a.meeting_id=m.id and a.replaced_by_id is null and a.status<>'unavailable'
     and (a.block_id=b.id or exists(select 1 from public.block_assignment_links l where l.assignment_id=a.id and l.block_id=b.id))),'[]'::jsonb),
 'files',coalesce((select jsonb_agg(jsonb_build_object('id',rs.id,'title',rs.title,'url',rs.url,'hasFile',rs.storage_path is not null) order by rs.title)
   from public.resource_links rl join public.resources rs on rs.id=rl.resource_id
   where rl.block_id=b.id and (private.can(rs.org_id,'read_content') or private.block_can(b.id,'read_content'))),'[]'::jsonb)
 ) order by b.sort_order,b.id) from planned b left join private.block_executions e on e.block_id=b.id),'[]'::jsonb)) into result;
 return result;
end $$;

-- Recipients get the notice live; Realtime applies the table's RLS.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public'
        and tablename = 'assignment_notifications') then
    alter publication supabase_realtime add table public.assignment_notifications;
  end if;
  if exists (select 1 from pg_roles where rolname = 'supabase_realtime_admin') then
    grant select (user_id) on public.assignment_notifications to supabase_realtime_admin;
  end if;
end $$;
