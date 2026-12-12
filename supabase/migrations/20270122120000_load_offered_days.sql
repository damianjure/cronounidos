-- Days a person offered on their own also load them, as pending, because nobody
-- asked them about that meeting. Owner decision 12/12/2026. A "puedo" answered
-- to the question goes first, and in a copy an offered day never takes the place
-- of a copied person. Same rule as 20270122110000, with that second source.

drop function private.load_available(uuid);
drop function private.load_position(uuid, uuid);

create function private.load_position(p_position uuid, p_person uuid default null, p_offered boolean default true)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  p public.meeting_required_positions;
  v_day date;
  c record;
begin
  select * into p from public.meeting_required_positions where id = p_position;
  if not found
     or exists (select 1 from public.assignments a
                 where a.position_id = p.id and a.replaced_by_id is null)
     -- A team rehearsal would spend the yes given for that day's service.
     or exists (select 1 from public.meetings m
                 where m.id = p.meeting_id
                   and (m.status in ('finished', 'cancelled') or m.owner_team_id is not null))
     or exists (select 1 from public.meeting_live_state s
                 where s.meeting_id = p.meeting_id and s.status in ('running', 'interrupted')) then
    return false;
  end if;
  v_day := private.meeting_day(p.meeting_id);
  for c in
    with asked as (
      select r.person_id, coalesce(r.role_id, f.role_id) as role_id, 1 as rank, r.responded_at as since
        from private.availability_requests r
        left join public.team_primary_functions f
          on f.org_id = r.org_id and f.team_id = r.team_id and f.person_id = r.person_id
       where r.org_id = p.org_id and r.team_id = p.team_id and r.date = v_day and r.response = 'can'
    ), offered as (
      -- Days marked on their own. A "no" answered for that day wins.
      select o.person_id, f.role_id, 2 as rank, o.created_at as since
        from private.person_offered_days o
        join public.team_primary_functions f
          on f.org_id = o.org_id and f.team_id = p.team_id and f.person_id = o.person_id
       where p_offered and p_person is null and o.org_id = p.org_id and o.day = v_day
         and not exists (
           select 1 from private.availability_requests r
            where r.org_id = o.org_id and r.team_id = p.team_id and r.person_id = o.person_id
              and r.date = o.day and r.response is not null)
    )
    select r.person_id
      from (select * from asked union all select * from offered) r
     where (p_person is null or r.person_id = p_person)
       and r.role_id = p.role_id
       and exists (
         select 1 from public.people pe
         join public.team_memberships tm on tm.person_id = pe.id and tm.org_id = pe.org_id
         where pe.id = r.person_id and pe.org_id = p.org_id and pe.active and tm.team_id = p.team_id)
       -- declined or replaced here by this team: a manual choice. A fresh
       -- answer (p_person) is a new yes and passes, as before.
       and (p_person is not null or not exists (
         select 1 from public.assignments a
          where a.meeting_id = p.meeting_id and a.person_id = r.person_id
            and a.team_id = p.team_id))
       -- already serving this team that day
       and not exists (
         select 1 from public.assignments a
         left join public.meeting_required_positions q on q.id = a.position_id
         left join public.meeting_blocks b on b.id = a.block_id
         join public.meetings om on om.id = a.meeting_id and om.status <> 'cancelled'
          where a.org_id = p.org_id and a.person_id = r.person_id
            and a.replaced_by_id is null and a.status <> 'unavailable'
            and coalesce(q.team_id, b.team_id) = p.team_id
            and private.meeting_day(a.meeting_id) = v_day)
     order by r.rank, r.since, r.person_id
  loop
    begin
      insert into public.assignments(org_id, meeting_id, position_id, person_id, team_id, role_id)
      values (p.org_id, p.meeting_id, p.id, c.person_id, p.team_id, p.role_id);
      if exists (
        select 1 from private.staffing_pairs(p.meeting_id) x
         where x.person_id = c.person_id
           and not exists (
             select 1 from private.staffing_exceptions e
              where e.org_id = x.org_id and e.fingerprint = x.fingerprint)) then
        raise exception 'auto-assign conflict' using errcode = 'P0900';
      end if;
      return true;
    exception when others then
      null; -- absence or overlap: try the next person
    end;
  end loop;
  return false;
end $$;

create function private.load_available(p_meeting uuid, p_offered boolean default true)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  pos uuid;
  loaded integer := 0;
begin
  for pos in
    select id from public.meeting_required_positions
     where meeting_id = p_meeting order by role_id, quantity_index, id
  loop
    if private.load_position(pos, null, p_offered) then loaded := loaded + 1; end if;
  end loop;
  return loaded;
end $$;

create or replace function private.copy_meeting_staffing(p_source uuid, p_target uuid, p_people boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  pos public.meeting_required_positions;
  a public.assignments;
  new_position uuid;
  pairs jsonb := '[]';
  item jsonb;
  day date := private.meeting_day(p_target);
  answer text;
  pass integer;
begin
  for pos in
    select * from public.meeting_required_positions
     where meeting_id = p_source order by role_id, quantity_index, id
  loop
    insert into public.meeting_required_positions(org_id, meeting_id, team_id, role_id, priority, quantity_index)
    values (pos.org_id, p_target, pos.team_id, pos.role_id, pos.priority, pos.quantity_index)
    returning id into new_position;
    if p_people then
      select * into a from public.assignments
       where position_id = pos.id and replaced_by_id is null
       order by (status <> 'unavailable') desc, responded_at desc nulls last, id limit 1;
      if found then
        pairs := pairs || jsonb_build_object('position', new_position, 'from', a.id);
      end if;
    end if;
  end loop;

  for pass in 1..2 loop
    for item in select value from jsonb_array_elements(pairs) loop
      select * into a from public.assignments where id = (item->>'from')::uuid;
      select r.response into answer from private.availability_requests r
       where r.org_id = a.org_id and r.team_id = a.team_id and r.person_id = a.person_id and r.date = day;
      if (pass = 1 and answer is not distinct from 'can')
         or (pass = 2 and answer is null
             and not exists (select 1 from public.assignments x
                              where x.position_id = (item->>'position')::uuid and x.replaced_by_id is null)) then
        begin
          insert into public.assignments(org_id, meeting_id, position_id, person_id, team_id, role_id, status, responded_at)
          values (a.org_id, p_target, (item->>'position')::uuid, a.person_id, a.team_id, a.role_id, 'pending', null);
        exception when raise_exception then
          null; -- absent on the new day: the position stays free
        end;
      end if;
    end loop;
    -- A copy on the same day brings nobody new: its date is usually changed next.
    -- Offered days go last: they fill what the copied people leave free.
    if day is distinct from private.meeting_day(p_source) then
      perform private.load_available(p_target, pass = 2);
    end if;
  end loop;
end $$;

revoke all on function private.load_position(uuid, uuid, boolean),
  private.load_available(uuid, boolean) from public, anon, authenticated;
