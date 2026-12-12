-- Follow-ups to the automatic loading of 20270122110000 / 20270122120000.

-- 1. Loading forgave every error, so a real failure left the position empty in
-- silence. Only an absence or an overlap may pass to the next person.
do $$
declare
  d text;
  n text;
begin
  d := pg_get_functiondef('private.load_position(uuid,uuid,boolean)'::regprocedure);
  n := regexp_replace(d,
    'exception when others then\s*null; -- absence or overlap: try the next person',
    'exception
      when sqlstate ''P0900'' then null; -- overlap: try the next person
      when raise_exception then
        if sqlerrm <> ''Person unavailable'' then raise; end if;');
  if n = d then raise exception 'load_position patch did not apply'; end if;
  execute n;

  d := pg_get_functiondef('private.copy_meeting_staffing(uuid,uuid,boolean)'::regprocedure);
  n := regexp_replace(d,
    'exception when raise_exception then\s*null; -- absent on the new day: the position stays free',
    'exception when raise_exception then
          -- absent on the new day: the position stays free
          if sqlerrm <> ''Person unavailable'' then raise; end if;');
  if n = d then raise exception 'copy_meeting_staffing patch did not apply'; end if;
  execute n;
end $$;

-- 2. With a draft on another date, "puedo" for that date confirmed a meeting
-- still published on the old one, and stayed confirmed if the draft went back.
-- It confirms only on the meeting's official date; publishing the new date
-- confirms it then (reset_confirmations_on_date_change).
do $$
declare
  d text;
  n text;
begin
  d := pg_get_functiondef('private.confirm_if_available()'::regprocedure);
  n := replace(d, 'if team is not null and day is not null and exists (',
    'if team is not null and day is not null
    and exists (select 1 from public.meetings m where m.id = new.meeting_id and m.date = day)
    and exists (');
  if n = d then raise exception 'confirm_if_available patch did not apply'; end if;
  execute n;
end $$;

-- The loading rule learns to look at one person only, keeping offered days and
-- manual choices (p_person, a fresh answer, skips both).
do $$
declare
  d text;
  n text;
begin
  d := pg_get_functiondef('private.load_position(uuid,uuid,boolean)'::regprocedure);
  n := replace(d, 'p_offered boolean DEFAULT true)',
    'p_offered boolean DEFAULT true, p_only uuid DEFAULT NULL::uuid)');
  if n = d then raise exception 'load_position signature patch did not apply'; end if;
  d := n;
  n := replace(d, 'where (p_person is null or r.person_id = p_person)',
    'where (p_only is null or r.person_id = p_only)
       and (p_person is null or r.person_id = p_person)');
  if n = d then raise exception 'load_position person filter patch did not apply'; end if;
  drop function private.load_position(uuid, uuid, boolean);
  execute n;
end $$;
revoke all on function private.load_position(uuid, uuid, boolean, uuid)
  from public, anon, authenticated;

-- 3. A removed absence left the person out: their answer was already linked to
-- the meeting, so "Reintentar carga" never showed. Owner decision 12/12/2026:
-- it loads on its own.
do $$
declare
  d text;
  n text;
begin
  d := pg_get_functiondef('public.remove_unavailability(uuid)'::regprocedure);
  n := replace(d, 'delete from public.person_unavailability where id = p_id;',
    'delete from public.person_unavailability where id = p_id;
  for row.id in
    select m.id from public.meetings m
     where m.org_id = row.org_id and m.status not in (''finished'', ''cancelled'')
       and private.meeting_day(m.id) between greatest(row.starts_on, current_date) and row.ends_on
     order by m.id
  loop
    perform 1 from public.meetings where id = row.id for update;
    if (select bool_or(private.load_position(x.id, null, true, row.person_id)) from (
          select q.id from public.meeting_required_positions q
           where q.meeting_id = row.id order by q.role_id, q.quantity_index, q.id) x) then
      update public.meetings set version = version + 1 where id = row.id;
    end if;
  end loop;');
  if n = d then raise exception 'remove_unavailability patch did not apply'; end if;
  execute n;
end $$;

-- 4. Someone busy at that time. Owner decision 12/12/2026: a copy leaves the
-- position free. On the source's own day nothing is checked: the source itself
-- occupies everyone at that time.
do $$
declare
  d text;
  n text;
begin
  d := pg_get_functiondef('private.copy_meeting_staffing(uuid,uuid,boolean)'::regprocedure);
  n := replace(d, '(a.org_id, p_target, (item->>''position'')::uuid, a.person_id, a.team_id, a.role_id, ''pending'', null);',
    '(a.org_id, p_target, (item->>''position'')::uuid, a.person_id, a.team_id, a.role_id, ''pending'', null);
          if day is distinct from private.meeting_day(p_source) and exists (
            select 1 from private.staffing_slots(a.org_id, p_target) s
            join private.staffing_slots(a.org_id, p_target) o
              on o.person_id = s.person_id and o.meeting_id <> s.meeting_id
             and s.starts_at < o.ends_at and o.starts_at < s.ends_at
             where s.meeting_id = p_target and s.person_id = a.person_id) then
            raise exception ''auto-assign conflict'' using errcode = ''P0900'';
          end if;');
  if n = d then raise exception 'copy_meeting_staffing overlap patch did not apply'; end if;
  d := n;
  n := replace(d, 'exception when raise_exception then',
    'exception
          when sqlstate ''P0900'' then null; -- busy at that time: stays free
          when raise_exception then');
  if n = d then raise exception 'copy_meeting_staffing handler patch did not apply'; end if;
  execute n;

  -- A moved meeting confirms a "puedo" only when nothing else overlaps.
  d := pg_get_functiondef('private.reset_confirmations_on_date_change()'::regprocedure);
  n := replace(d, 'and a.status = ''pending'' and a.review_reason is null',
    'and a.status = ''pending'' and a.review_reason is null
     and not exists (
       select 1 from private.staffing_pairs(new.id) x
        where x.person_id = a.person_id
          and not exists (
            select 1 from private.staffing_exceptions e
             where e.org_id = x.org_id and e.fingerprint = x.fingerprint)
          -- holding a position and a block of this same meeting is not a clash
          and exists (
            select 1 from private.staffing_slots(a.org_id, new.id) s
            join private.staffing_slots(a.org_id, new.id) o
              on o.person_id = s.person_id and o.meeting_id <> s.meeting_id
             and s.starts_at < o.ends_at and o.starts_at < s.ends_at
             where s.meeting_id = new.id and s.person_id = a.person_id))');
  if n = d then raise exception 'reset_confirmations_on_date_change patch did not apply'; end if;
  execute n;
end $$;
