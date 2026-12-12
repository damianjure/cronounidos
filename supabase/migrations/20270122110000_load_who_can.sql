-- Loading a meeting brings in whoever already answered "puedo" for that day,
-- whatever came first, the answer or the meeting. Owner decisions 12/12/2026:
-- the first to answer wins a position; when copying a meeting, someone who said
-- "puedo" for the new day takes the place of a copied person who did not answer.
-- Days a person offers on their own (person_offered_days) load nobody.

-- The one rule, previously inside respond_availability: requested or primary
-- function, free position, no overlap, no absence, never over a manual choice.
create function private.load_position(p_position uuid, p_person uuid default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  p public.meeting_required_positions;
  day date;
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
  day := private.meeting_day(p.meeting_id);
  for c in
    select r.person_id
      from private.availability_requests r
      left join public.team_primary_functions f
        on f.org_id = r.org_id and f.team_id = r.team_id and f.person_id = r.person_id
     where r.org_id = p.org_id and r.team_id = p.team_id and r.date = day
       and r.response = 'can'
       and (p_person is null or r.person_id = p_person)
       and coalesce(r.role_id, f.role_id) = p.role_id
       and exists (
         select 1 from public.people pe
         join public.team_memberships tm on tm.person_id = pe.id and tm.org_id = pe.org_id
         where pe.id = r.person_id and pe.org_id = r.org_id and pe.active and tm.team_id = r.team_id)
       -- declined or replaced here by this team: a manual choice. A fresh
       -- answer (p_person) is a new yes and passes, as before.
       and (p_person is not null or not exists (
         select 1 from public.assignments a
          where a.meeting_id = p.meeting_id and a.person_id = r.person_id
            and a.team_id = r.team_id))
       -- already serving this team that day
       and not exists (
         select 1 from public.assignments a
         left join public.meeting_required_positions q on q.id = a.position_id
         left join public.meeting_blocks b on b.id = a.block_id
         join public.meetings om on om.id = a.meeting_id and om.status <> 'cancelled'
          where a.org_id = p.org_id and a.person_id = r.person_id
            and a.replaced_by_id is null and a.status <> 'unavailable'
            and coalesce(q.team_id, b.team_id) = p.team_id
            and private.meeting_day(a.meeting_id) = day)
     order by r.responded_at, r.person_id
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

create function private.load_available(p_meeting uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  pos uuid;
  loaded integer := 0;
begin
  for pos in
    select id from public.meeting_required_positions
     where meeting_id = p_meeting order by role_id, quantity_index, id
  loop
    if private.load_position(pos) then loaded := loaded + 1; end if;
  end loop;
  return loaded;
end $$;

-- Copying: positions, then who already said yes for the new day, and only then
-- the copied people who did not answer, in the positions still free.
create function private.copy_meeting_staffing(p_source uuid, p_target uuid, p_people boolean)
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
    if pass = 1 and day is distinct from private.meeting_day(p_source) then
      perform private.load_available(p_target);
    end if;
  end loop;
end $$;

revoke all on function private.load_position(uuid, uuid), private.load_available(uuid),
  private.copy_meeting_staffing(uuid, uuid, boolean) from public, anon, authenticated;

-- Moving a meeting: the old yes falls, the one given for the new day counts, and
-- free positions take whoever can that day.
create or replace function private.reset_confirmations_on_date_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.meeting_live_state
              where meeting_id = new.id and status in ('running', 'interrupted')) then
    return null;
  end if;
  update public.assignments
     set status = case when status = 'confirmed' then 'pending' else status end,
         responded_at = case when status = 'confirmed' then null else responded_at end,
         review_prev_status = case when review_prev_status = 'confirmed' then 'pending' else review_prev_status end
   where meeting_id = new.id and replaced_by_id is null
     and (status = 'confirmed' or review_prev_status = 'confirmed');
  update public.block_participants
     set status = 'pending', responded_at = null, confirmed_by = null,
         confirmed_by_kind = null, version = version + 1
   where meeting_id = new.id and status = 'confirmed';
  update public.assignments a
     set status = 'confirmed', responded_at = clock_timestamp()
   where a.meeting_id = new.id and a.replaced_by_id is null
     and a.status = 'pending' and a.review_reason is null
     and exists (
       select 1 from private.availability_requests r
        where r.org_id = a.org_id and r.person_id = a.person_id and r.date = new.date
          and r.response = 'can'
          and r.team_id = coalesce(
            (select q.team_id from public.meeting_required_positions q where q.id = a.position_id),
            (select b.team_id from public.meeting_blocks b where b.id = a.block_id)))
     and not exists (
       select 1 from public.person_unavailability u
        where u.org_id = a.org_id and u.person_id = a.person_id
          and new.date between u.starts_on and u.ends_on);
  perform private.load_available(new.id);
  return null;
end $$;

-- respond_availability uses the shared rule; new: it skips meetings already live.
create or replace function public.respond_availability(p_team uuid, p_date date, p_response text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  req private.availability_requests;
  fn uuid;
  m record;
  pos uuid;
begin
  if auth.uid() is null then raise exception 'Forbidden'; end if;
  if p_response is null or p_response not in ('can', 'cannot') then
    raise exception 'Invalid response';
  end if;
  select r.* into req from private.availability_requests r
  where r.team_id = p_team and r.date = p_date
    and private.my_person(r.org_id, r.person_id)
  for update;
  if req.id is null then raise exception 'Not requested'; end if;
  if exists (
    select 1 from public.assignments a
    left join public.meeting_required_positions pos on pos.id = a.position_id
    left join public.meeting_blocks b on b.id = a.block_id
    where a.org_id = req.org_id and a.person_id = req.person_id
      and a.replaced_by_id is null and a.status <> 'unavailable'
      and coalesce(pos.team_id, b.team_id) = req.team_id
      and private.meeting_day(a.meeting_id) = req.date) then
    raise exception 'Already assigned';
  end if;
  update private.availability_requests
     set response = p_response, responded_at = clock_timestamp()
   where id = req.id;

  if p_response <> 'can' then return; end if;
  fn := coalesce(req.role_id, (
    select f.role_id from public.team_primary_functions f
    where f.org_id = req.org_id and f.team_id = req.team_id and f.person_id = req.person_id));
  if fn is null then return; end if;

  for m in
    select mt.id from public.meetings mt
    where mt.org_id = req.org_id and mt.status not in ('finished', 'cancelled')
      and private.meeting_day(mt.id) = req.date
    order by mt.id
  loop
    perform 1 from public.meetings where id = m.id for update;
    select p.id into pos from public.meeting_required_positions p
    where p.meeting_id = m.id and p.team_id = req.team_id and p.role_id = fn
      and not exists (
        select 1 from public.assignments a where a.position_id = p.id and a.replaced_by_id is null)
    order by p.quantity_index, p.id limit 1;
    if pos is null then continue; end if;
    if private.load_position(pos, req.person_id) then
      update public.meetings set version = version + 1 where id = m.id;
      exit;
    end if;
  end loop;
end
$$;

-- The other places that create positions, patched where they already are.
do $$
declare
  d text;
  n text;
begin
  -- New meeting (blank, template, usual meeting, series, parallel programme).
  d := pg_get_functiondef('public.create_editor_meeting(uuid,jsonb,uuid)'::regprocedure);
  n := replace(d, 'return private.editor_snapshot(meeting);',
    'perform private.load_available(meeting);
 return private.editor_snapshot(meeting);');
  if n = d then raise exception 'create_editor_meeting patch did not apply'; end if;
  execute n;

  -- A position added by hand: only the new ones, not those emptied on purpose.
  d := pg_get_functiondef('public.configure_meeting_position(uuid,integer,uuid,uuid,public.position_priority,integer)'::regprocedure);
  n := replace(d, 'update public.meetings set version=version+1 where id=m.id;',
    'perform private.load_position(x.id) from public.meeting_required_positions x
   where x.meeting_id=m.id and x.role_id=p_role and x.quantity_index>start_index order by x.quantity_index;
 update public.meetings set version=version+1 where id=m.id;');
  if n = d then raise exception 'configure_meeting_position patch did not apply'; end if;
  execute n;

  -- "Reintentar carga": only the teams this person may staff.
  d := pg_get_functiondef('public.retry_availability_link(uuid)'::regprocedure);
  n := replace(d, 'get diagnostics n = row_count;',
    'get diagnostics n = row_count;
  if (select bool_or(private.load_position(x.id)) from (
        select q.id from public.meeting_required_positions q
         where q.meeting_id = m.id and (planner or private.can_staff_team(q.org_id, q.team_id))
         order by q.role_id, q.quantity_index, q.id) x) then
    update public.meetings set version = version + 1 where id = m.id;
  end if;');
  if n = d then raise exception 'retry_availability_link patch did not apply'; end if;
  execute n;

  -- Copy. Also drops the blanket "everything pending" of 20270122100000: copied
  -- confirmations are still not carried over, but a "puedo" for the new day is
  -- a yes of its own.
  d := pg_get_functiondef('public.duplicate_editor_meeting(uuid,jsonb,jsonb)'::regprocedure);
  n := regexp_replace(d,
    'for pos in select \* from public\.meeting_required_positions where meeting_id=m\.id loop.*?end loop;\s*end if;',
    'null;
 end if;');
  if n = d then raise exception 'duplicate_editor_meeting loop patch did not apply'; end if;
  d := n;
  n := replace(d,
    'update public.assignments set status=''pending'',responded_at=null where meeting_id=target and status=''confirmed'';', '');
  if n = d then raise exception 'duplicate_editor_meeting reset patch did not apply'; end if;
  -- Staffed once the copy has its revision, or overlaps would go unseen.
  d := n;
  n := replace(d, 'update public.meetings set draft_revision_id=revision where id=target;',
    'update public.meetings set draft_revision_id=revision where id=target;
 if (p_options->>''structure'')::boolean then
 perform private.copy_meeting_staffing(m.id,target,(p_options->>''responsibles'')::boolean);
 end if;');
  if n = d then raise exception 'duplicate_editor_meeting staffing patch did not apply'; end if;
  execute n;
end $$;
