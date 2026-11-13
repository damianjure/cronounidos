-- E19 T4 (S4): template tasks remember a suggested person (never assigned) and
-- a deadline relative to the meeting date (days before it, 0 = the meeting
-- day, null = «Sin plazo»). Moving the meeting moves every open deadline by
-- the same number of days, including one edited by hand (acta L2201).
-- Effective definitions replaced here, read from the migrations in order:
--  * copy_template_area_prep(uuid, uuid, boolean): 20261030100200
--    (20261030100100 is its first version). It gains p_past_due; the old
--    three-argument function is replaced, so three-argument calls resolve to
--    the new one through the default.
--  * create_meeting_series(uuid, jsonb, uuid, date[], boolean): 20261111090000
--    (unchanged apart from asking for «Sin plazo» on deadlines already past).
alter table public.template_area_tasks
  add column suggested_person_id uuid,
  add column relative_due_days integer check (relative_due_days between -90 and 0),
  add foreign key (org_id, suggested_person_id) references public.people(org_id, id);
alter table public.area_tasks
  add column suggested_person_id uuid,
  add foreign key (org_id, suggested_person_id) references public.people(org_id, id);

drop function public.copy_template_area_prep(uuid, uuid, boolean);
create function public.copy_template_area_prep(
  p_meeting uuid, p_template uuid, p_copy_indications boolean, p_past_due jsonb default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  m public.meetings; defn jsonb; blk jsonb; idx integer := 0; target uuid; entry record;
  today date; mode text; chosen date; has_past boolean;
begin
  m := private.open_meeting(p_meeting);
  if not private.can(m.org_id, 'plan') then raise exception 'Forbidden'; end if;
  select definition_json into defn from public.meeting_templates where id = p_template and org_id = m.org_id;
  if defn is null then raise exception 'Invalid template'; end if;
  if m.version <> 1 or exists(select 1 from public.area_tasks where meeting_id = m.id) then raise exception 'Already prepared'; end if;
  if p_copy_indications is null then raise exception 'Invalid template'; end if;
  today := (now() at time zone coalesce(m.timezone, 'America/Argentina/Buenos_Aires'))::date;
  select exists(
    select 1 from public.template_area_tasks x
    join public.teams t on t.id = x.team_id and t.org_id = m.org_id and t.active
    where x.template_id = p_template and x.org_id = m.org_id
      and x.relative_due_days is not null and m.date + x.relative_due_days < today) into has_past;
  if has_past then
    mode := p_past_due ->> 'mode';
    if mode is null or mode not in ('none', 'date') then raise exception 'Past deadline'; end if;
    if mode = 'date' then
      chosen := (p_past_due ->> 'date')::date;
      if chosen is null or chosen < today then raise exception 'Invalid deadline'; end if;
    end if;
  end if;
  insert into public.area_tasks(org_id, meeting_id, team_id, title, note, required, created_by, due_date, suggested_person_id)
  select m.org_id, m.id, x.team_id, x.title, x.note, x.required, auth.uid(),
    case when x.relative_due_days is null then null
         when m.date + x.relative_due_days >= today then m.date + x.relative_due_days
         when mode = 'date' then chosen
         else null end,
    (select p.id from public.people p where p.id = x.suggested_person_id and p.org_id = m.org_id and p.active)
  from public.template_area_tasks x
  join public.teams t on t.id = x.team_id and t.org_id = m.org_id and t.active
  where x.template_id = p_template and x.org_id = m.org_id;
  if not p_copy_indications then
    -- The trigger removes the mirrored general rows as the notes are cleared.
    update public.meeting_blocks set live_note = null where revision_id = m.draft_revision_id and live_note is not null;
  elsif jsonb_typeof(defn->'blocks') = 'array' then
    for blk in select value from jsonb_array_elements(defn->'blocks') loop
      select b.client_key into target from public.meeting_blocks b where b.revision_id = m.draft_revision_id and b.sort_order = idx;
      if target is not null and jsonb_typeof(blk->'areaIndications') = 'object' then
        for entry in select key, value #>> '{}' as body from jsonb_each(blk->'areaIndications') loop
          if entry.body is not null and length(btrim(entry.body)) between 1 and 140
            and exists(select 1 from public.teams t where t.id::text = entry.key and t.org_id = m.org_id and t.active) then
            insert into public.block_indications(org_id, meeting_id, block_key, team_id, body, updated_by)
            values (m.org_id, m.id, target, entry.key::uuid, btrim(entry.body), auth.uid())
            on conflict (meeting_id, block_key, team_id) where team_id is not null do nothing;
          end if;
        end loop;
      end if;
      idx := idx + 1;
    end loop;
  end if;
end $$;
revoke all on function public.copy_template_area_prep(uuid, uuid, boolean, jsonb) from public, anon;
grant execute on function public.copy_template_area_prep(uuid, uuid, boolean, jsonb) to authenticated;

-- Series: a deadline already past on one of the dates is dropped («Sin plazo»)
-- instead of failing the whole series.
drop function public.create_meeting_series(uuid, jsonb, uuid, date[], boolean);
create function public.create_meeting_series(
  p_org uuid, p_metadata jsonb, p_template uuid, p_dates date[],
  p_copy_indications boolean default true
) returns uuid[] language plpgsql security definer set search_path = '' as $$
declare
  day date;
  created uuid[] := '{}';
  snapshot jsonb;
begin
  if not private.editor_allowed(p_org) then raise exception 'Forbidden'; end if;
  if p_dates is null or cardinality(p_dates) not between 2 and 12
    or exists (select 1 from unnest(p_dates) d where d is null)
    or (select count(distinct d) from unnest(p_dates) d) <> cardinality(p_dates) then
    raise exception 'Invalid series';
  end if;
  for day in select d from unnest(p_dates) d order by d loop
    snapshot := public.create_editor_meeting(
      p_org, jsonb_set(p_metadata, '{date}', to_jsonb(day::text)), p_template);
    if p_template is not null then
      perform public.copy_template_area_prep(
        (snapshot ->> 'meetingId')::uuid, p_template, p_copy_indications, '{"mode":"none"}'::jsonb);
    end if;
    created := created || (snapshot ->> 'meetingId')::uuid;
  end loop;
  return created;
end
$$;
revoke all on function public.create_meeting_series(uuid, jsonb, uuid, date[], boolean)
  from public, anon, authenticated;
grant execute on function public.create_meeting_series(uuid, jsonb, uuid, date[], boolean)
  to authenticated;

-- Moving the meeting moves every open deadline by the same days. Finished and
-- cancelled/deleted tasks keep theirs. Reminders already sent are forgotten so
-- the new date schedules them again.
create function private.shift_task_deadlines() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.date is distinct from old.date then
    delete from private.area_task_reminders r using public.area_tasks t
    where r.task_id = t.id and t.meeting_id = new.id and t.due_date is not null
      and t.status = 'active' and not t.done;
    update public.area_tasks
    set due_date = due_date + (new.date - old.date), updated_at = now()
    where meeting_id = new.id and due_date is not null and status = 'active' and not done;
  end if;
  return new;
end $$;
revoke all on function private.shift_task_deadlines() from public, anon, authenticated;
create trigger shift_task_deadlines after update of date on public.meetings
  for each row execute function private.shift_task_deadlines();

-- The remembered person shows as a suggestion to whoever runs the team; it is
-- never an assignment.
create function public.list_task_suggestions(p_meeting uuid)
returns table(task_id uuid, title text, team_id uuid, suggested_person_id uuid, suggested_name text)
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or auth.uid() is null
    or not exists(select 1 from public.teams t where t.org_id = m.org_id and private.can_manage_area(m.org_id, t.id)) then
    raise exception 'Forbidden';
  end if;
  return query
  select t.id, t.title, t.team_id, t.suggested_person_id, p.first_name || ' ' || p.last_name
  from public.area_tasks t join public.people p on p.id = t.suggested_person_id
  where t.meeting_id = m.id and t.status = 'active' and not t.done
    and private.can_manage_area(t.org_id, t.team_id);
end $$;
revoke all on function public.list_task_suggestions(uuid) from public, anon;
grant execute on function public.list_task_suggestions(uuid) to authenticated;

-- Before creating, the form asks how many deadlines of the template would
-- already be past for a given date, so it can ask for another one first.
create function public.template_past_deadlines(p_org uuid, p_template uuid, p_date date)
returns integer language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.can(p_org, 'plan') then raise exception 'Forbidden'; end if;
  return (select count(*)::integer from public.template_area_tasks x
    join public.teams t on t.id = x.team_id and t.org_id = p_org and t.active
    where x.template_id = p_template and x.org_id = p_org and x.relative_due_days is not null
      and p_date + x.relative_due_days < (now() at time zone 'America/Argentina/Buenos_Aires')::date);
end $$;
revoke all on function public.template_past_deadlines(uuid, uuid, date) from public, anon;
grant execute on function public.template_past_deadlines(uuid, uuid, date) to authenticated;
