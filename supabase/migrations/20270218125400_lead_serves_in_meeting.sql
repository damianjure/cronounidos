-- "¿Vos también vas a servir?": the Responsable who builds a team says once per
-- meeting whether they also serve. Owner decision 23/12/2026, sketch approved
-- 24/12/2026. "Sí" counts as their own "puedo" for this meeting; "No" keeps
-- them out of the people to pick and of the automatic loading. It grants
-- nothing and moves no assignment.
--
-- Reverse: drop the three functions and the table, and recreate
-- private.confirm_if_available and private.load_position (20270123100000),
-- private.reset_confirmations_on_date_change (20270122110000) and
-- private.ask_states (20270208100100).

create table if not exists private.meeting_lead_service (
  org_id uuid not null,
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  team_id uuid not null,
  person_id uuid not null,
  -- The day it was answered for: a meeting that moves asks again.
  day date not null,
  serves boolean not null,
  answered_at timestamptz not null default clock_timestamp(),
  primary key (meeting_id, team_id, person_id),
  foreign key (org_id, team_id) references public.teams(org_id, id) on delete cascade,
  foreign key (org_id, person_id) references public.people(org_id, id) on delete cascade
);
create index if not exists meeting_lead_service_team on private.meeting_lead_service(org_id, team_id);
create index if not exists meeting_lead_service_person on private.meeting_lead_service(org_id, person_id);
alter table private.meeting_lead_service enable row level security;
revoke all on private.meeting_lead_service from public, anon, authenticated;

-- Null: not a Responsable of the team, not answered for the meeting's day, or
-- "Sí" and later "no puedo" or a declined post. A "No" stands: a "puedo" for the
-- day may be about another meeting.
create or replace function private.lead_serves(p_meeting uuid, p_team uuid, p_person uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select s.serves
    from private.meeting_lead_service s
   where s.meeting_id = p_meeting and s.team_id = p_team and s.person_id = p_person
     and s.day = private.meeting_day(p_meeting)
     and exists (
       select 1 from public.area_roles a
       join public.profiles pr on pr.user_id = a.user_id and pr.org_id = a.org_id
        where a.org_id = s.org_id and a.team_id = s.team_id
          and a.level = 'responsible' and pr.person_id = s.person_id)
     and not exists (
       select 1 from private.availability_requests r
        where r.org_id = s.org_id and r.team_id = s.team_id and r.person_id = s.person_id
          and r.date = s.day and r.responded_at > s.answered_at
          and s.serves and r.response <> 'can')
     and not exists (
       select 1 from public.assignments a
       left join public.meeting_required_positions q on q.id = a.position_id
       left join public.meeting_blocks b on b.id = a.block_id
        where s.serves and a.meeting_id = s.meeting_id and a.person_id = s.person_id
          and a.status = 'unavailable' and a.responded_at > s.answered_at
          and coalesce(q.team_id, b.team_id) = s.team_id)
$$;

create or replace function private.serves_in_team(p_meeting uuid, p_team uuid, p_person uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.assignments a
    left join public.meeting_required_positions q on q.id = a.position_id
    left join public.meeting_blocks b on b.id = a.block_id
     where a.meeting_id = p_meeting and a.person_id = p_person
       and a.replaced_by_id is null and a.status <> 'unavailable'
       and private.in_current_plan(a.id)
       and coalesce(q.team_id, b.team_id) = p_team)
$$;
revoke all on function private.lead_serves(uuid, uuid, uuid),
  private.serves_in_team(uuid, uuid, uuid) from public, anon, authenticated;

-- One row per listed Responsable of the teams the caller staffs. `ask` is true
-- only on the caller's own row, while they hold no place in that team.
create or replace function public.meeting_lead_service(p_meeting uuid)
returns table (team_id uuid, person_id uuid, serves boolean, ask boolean, day date)
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or auth.uid() is null or not private.is_member(m.org_id)
     or not private.rehearsal_ok(m.id) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return query
  select t.id, pe.id, private.lead_serves(m.id, t.id, pe.id),
         pr.user_id = auth.uid() and m.status not in ('finished', 'cancelled')
           and not private.serves_in_team(m.id, t.id, pe.id),
         private.meeting_day(m.id)
    from public.teams t
    join public.area_roles a on a.org_id = t.org_id and a.team_id = t.id and a.level = 'responsible'
    join public.profiles pr on pr.user_id = a.user_id and pr.org_id = a.org_id
    join public.people pe on pe.id = pr.person_id and pe.org_id = pr.org_id and pe.active
    join public.team_memberships tm on tm.org_id = t.org_id and tm.team_id = t.id and tm.person_id = pe.id
   where t.org_id = m.org_id and t.active
     and private.can(m.org_id, 'assign', t.id) and private.can(m.org_id, 'read_people', t.id);
end $$;

create or replace function public.set_meeting_lead_service(p_meeting uuid, p_team uuid, p_serves boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  m public.meetings;
  v_person uuid;
  v_day date;
begin
  select * into m from public.meetings where id = p_meeting for share;
  if m.id is null or auth.uid() is null or not private.is_member(m.org_id)
     or not private.rehearsal_ok(m.id) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  -- Only for oneself, and only in a team one is Responsable of.
  select pe.id into v_person
    from public.area_roles a
    join public.teams t on t.id = a.team_id and t.org_id = a.org_id and t.active
    join public.profiles pr on pr.user_id = a.user_id and pr.org_id = a.org_id
    join public.people pe on pe.id = pr.person_id and pe.org_id = pr.org_id and pe.active
    join public.team_memberships tm on tm.org_id = a.org_id and tm.team_id = a.team_id and tm.person_id = pe.id
   where a.org_id = m.org_id and a.team_id = p_team and a.user_id = auth.uid()
     and a.level = 'responsible';
  if v_person is null or p_serves is null then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  if m.status in ('finished', 'cancelled') then
    raise exception 'Meeting closed' using errcode = 'CU002';
  end if;
  if not p_serves and private.serves_in_team(m.id, p_team, v_person) then
    raise exception 'Already assigned' using errcode = 'CU105';
  end if;
  v_day := private.meeting_day(m.id);
  insert into private.meeting_lead_service(org_id, meeting_id, team_id, person_id, day, serves)
  values (m.org_id, m.id, p_team, v_person, v_day, p_serves)
  on conflict (meeting_id, team_id, person_id) do update
    set day = excluded.day, serves = excluded.serves, answered_at = clock_timestamp();
end $$;
revoke all on function public.meeting_lead_service(uuid),
  public.set_meeting_lead_service(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.meeting_lead_service(uuid),
  public.set_meeting_lead_service(uuid, uuid, boolean) to authenticated;

-- Running it again leaves the patched functions as they are.
do $$
declare
  d text;
  n text;
begin
  -- Who said "Sí" already answered: the post is born confirmed, like a "puedo".
  -- An absence for that day still wins.
  d := pg_get_functiondef('private.confirm_if_available()'::regprocedure);
  n := case when d ~ 'lead_serves' then d else regexp_replace(d,
    'and exists \(\s*(select 1 from private\.availability_requests r\s+where r\.team_id = team and r\.person_id = new\.person_id and r\.date = day\s+and r\.response = ''can'')\)',
    'and (coalesce(private.lead_serves(new.meeting_id, team, new.person_id), false) or exists (\1))') end;
  if n = d and d !~ 'lead_serves' then raise exception 'confirm_if_available patch did not apply'; end if;
  execute n;

  -- Who said "No" is not put on a post by the automatic loading.
  d := pg_get_functiondef('private.load_position(uuid,uuid,boolean,uuid)'::regprocedure);
  n := case when d ~ 'lead_serves' then d else replace(d, 'and r.role_id = p.role_id',
    'and r.role_id = p.role_id
       and private.lead_serves(p.meeting_id, p.team_id, r.person_id) is not false') end;
  if n = d and d !~ 'lead_serves' then raise exception 'load_position patch did not apply'; end if;
  execute n;

  -- A "Sí" given for a drafted date confirms when that date is published.
  d := pg_get_functiondef('private.reset_confirmations_on_date_change()'::regprocedure);
  n := case when d ~ 'lead_serves' then d else regexp_replace(d,
    'and exists \(\s*(select 1 from private\.availability_requests r.*?where b\.id = a\.block_id\)\))\)',
    'and (coalesce(private.lead_serves(new.id, private.assignment_team(a.id), a.person_id), false) or exists (\1))') end;
  if n = d and d !~ 'lead_serves' then raise exception 'reset_confirmations_on_date_change patch did not apply'; end if;
  execute n;

  -- And nobody asks them again meanwhile.
  d := pg_get_functiondef('private.ask_states(uuid)'::regprocedure);
  n := case when d ~ 'lead_serves' then d else regexp_replace(d, 'when exists \(\s*(select 1 from private\.availability_requests r)',
    'when private.lead_serves(a.meeting_id, private.assignment_team(a.id), a.person_id)
        then ''said_can''
      when exists (\1') end;
  if n = d and d !~ 'lead_serves' then raise exception 'ask_states patch did not apply'; end if;
  execute n;
end $$;
