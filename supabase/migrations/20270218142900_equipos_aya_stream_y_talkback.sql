-- Owner, 02/01/2027: «Música» is shown as «A&A», «Transmisión» as «Stream», and A&A
-- says who does Talkback on the day of a meeting.
--
-- 1. Names. Only what is seen changes: the internal keys (`music`, `stream`) stay, and
--    with them every permission. The old names are still recognized, so a list loaded
--    with «Música» reaches the same team. Replaces private.area_key_for and
--    private.ensure_base_teams (20261123090000). The only data touched is the name of
--    those two base teams while they still carry the previous one.
-- 2. Talkback. It is not a post: whoever already holds an A&A post in the meeting adds
--    it, one person per meeting, optional. Chosen by whoever may assign in A&A
--    (private.can_assign_in_team, the same rule as its posts). It is read as unset when
--    the person no longer holds an A&A post or said «No puedo». Seen by whoever assigns
--    a team of the meeting or plans it and, once published, by whoever serves that day.
--
-- Reversion: drop function public.set_meeting_talkback(uuid, uuid),
-- public.meeting_talkback(uuid), private.talkback_candidate(uuid, uuid, uuid);
-- drop table public.meeting_talkbacks; restore both functions from 20261123090000 and
-- rename the two teams back by area_key.

create or replace function private.area_key_for(p_name text) returns text language sql immutable set search_path = '' as $$
  select case private.normalize_text(p_name) when 'musica' then 'music' when 'a&a' then 'music'
    when 'sonido' then 'sound'
    when 'stream' then 'stream' when 'transmision' then 'stream'
    when 'multimedia' then 'multimedia' when 'programa' then 'program'
    when 'sonido stream' then 'sound_stream' end
$$;

create or replace function private.ensure_base_teams(p_org uuid) returns void
language plpgsql set search_path = '' as $$
declare b record; picked uuid;
begin
  for b in select * from (values ('music', 'A&A'), ('sound', 'Sonido'), ('stream', 'Stream'),
      ('multimedia', 'Multimedia'), ('program', 'Programa'), ('sound_stream', 'Sonido Stream')) v(key, name) loop
    select t.id into picked from public.teams t where t.org_id = p_org and t.area_key = b.key;
    if picked is null then
      select t.id into picked from public.teams t
        where t.org_id = p_org and t.area_key is null and private.area_key_for(t.name) = b.key
        order by t.active desc, t.id limit 1;
      if picked is not null then
        update public.teams set area_key = b.key where id = picked;
      else
        insert into public.teams(org_id, name, area_key) values (p_org, b.name, b.key)
          on conflict (org_id, name) do nothing;
      end if;
    end if;
    update public.teams set active = true where org_id = p_org and area_key = b.key and not active;
  end loop;
end $$;
revoke all on function private.ensure_base_teams(uuid) from public, anon, authenticated;

update public.teams t set name = 'A&A'
  where t.area_key = 'music' and t.name = 'Música'
    and not exists (select 1 from public.teams o where o.org_id = t.org_id and o.name = 'A&A');
update public.teams t set name = 'Stream'
  where t.area_key = 'stream' and t.name = 'Transmisión'
    and not exists (select 1 from public.teams o where o.org_id = t.org_id and o.name = 'Stream');

create table if not exists public.meeting_talkbacks (
  org_id uuid not null,
  meeting_id uuid not null primary key,
  person_id uuid not null,
  set_by uuid references auth.users(id) on delete set null,
  set_at timestamptz not null default now(),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade,
  foreign key (org_id, person_id) references public.people(org_id, id) on delete cascade
);
alter table public.meeting_talkbacks enable row level security;
revoke all on public.meeting_talkbacks from public, anon, authenticated;
-- Same audience guard as every table with a meeting_id (rehearsals, private meetings).
drop policy if exists rehearsal_audience on public.meeting_talkbacks;
create policy rehearsal_audience on public.meeting_talkbacks as restrictive for select to authenticated
  using (private.rehearsal_ok(meeting_id));

-- Holds a current post of that team in the meeting and did not say «No puedo».
create or replace function private.talkback_candidate(p_meeting uuid, p_team uuid, p_person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.assignments a
                  join public.meeting_required_positions p on p.id = a.position_id and p.meeting_id = a.meeting_id
                 where a.meeting_id = p_meeting and p.team_id = p_team and a.person_id = p_person
                   and a.replaced_by_id is null and a.status <> 'unavailable')
$$;
revoke all on function private.talkback_candidate(uuid, uuid, uuid) from public, anon, authenticated;

-- Null: nothing to tell this person. `candidates` only for whoever may choose.
create or replace function public.meeting_talkback(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; v_team uuid; v_can boolean; v_sees boolean; v_people jsonb; v_person uuid;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or auth.uid() is null or not private.is_member(m.org_id) or not private.rehearsal_ok(m.id) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  v_team := private.area_team(m.org_id, 'music');
  if v_team is null then return null; end if;
  v_can := private.can_assign_in_team(m.org_id, v_team);
  v_sees := v_can or private.can(m.org_id, 'plan')
    or exists(select 1 from public.teams t
               where t.org_id = m.org_id and t.active and private.meeting_has_team(m.id, t.id)
                 and private.can_assign_in_team(m.org_id, t.id))
    or (m.published_revision_id is not null and private.in_meeting(m.id));
  if not v_sees then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'roles', x.roles) order by x.name, x.id), '[]'::jsonb)
    into v_people
    from (select pe.id, btrim(pe.first_name || ' ' || coalesce(pe.last_name, '')) as name,
                 jsonb_agg(distinct r.name) as roles
            from public.assignments a
            join public.meeting_required_positions p on p.id = a.position_id and p.meeting_id = a.meeting_id
            join public.roles r on r.id = p.role_id
            join public.people pe on pe.id = a.person_id and pe.org_id = a.org_id
           where a.meeting_id = m.id and p.team_id = v_team
             and private.talkback_candidate(m.id, v_team, pe.id)
             and a.replaced_by_id is null and a.status <> 'unavailable'
           group by pe.id) x;
  select k.person_id into v_person from public.meeting_talkbacks k
   where k.meeting_id = m.id and private.talkback_candidate(m.id, v_team, k.person_id);
  return jsonb_build_object(
    'teamId', v_team,
    'soundTeamId', private.area_team(m.org_id, 'sound'),
    'canSet', v_can and m.status not in ('finished', 'cancelled'),
    'chosen', (select x from jsonb_array_elements(v_people) x where (x ->> 'id')::uuid = v_person),
    'candidates', case when v_can then v_people else '[]'::jsonb end);
end $$;

-- p_person null: nobody does Talkback.
create or replace function public.set_meeting_talkback(p_meeting uuid, p_person uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; v_team uuid;
begin
  select * into m from public.meetings where id = p_meeting for share;
  if m.id is null or auth.uid() is null or not private.is_member(m.org_id) or not private.rehearsal_ok(m.id) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  v_team := private.area_team(m.org_id, 'music');
  if v_team is null or not private.can_assign_in_team(m.org_id, v_team) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  if m.status in ('finished', 'cancelled') then raise exception 'Meeting closed' using errcode = 'CU002'; end if;
  if p_person is null then
    delete from public.meeting_talkbacks where meeting_id = m.id;
    return;
  end if;
  if not private.talkback_candidate(m.id, v_team, p_person) then raise exception 'Invalid person'; end if;
  insert into public.meeting_talkbacks(org_id, meeting_id, person_id, set_by)
  values (m.org_id, m.id, p_person, auth.uid())
  on conflict (meeting_id) do update set person_id = excluded.person_id, set_by = excluded.set_by, set_at = now();
end $$;

revoke all on function public.meeting_talkback(uuid), public.set_meeting_talkback(uuid, uuid) from public, anon;
grant execute on function public.meeting_talkback(uuid), public.set_meeting_talkback(uuid, uuid) to authenticated;
