-- «Se cargaron N personas» with «Deshacer» (approved 12/12/2026), only while the
-- meeting has never been published: nobody was told yet.

-- Which assignments the automatic loading made. A manual answer or change
-- takes the mark off; what the database does on its own (moving the date) not.
create table private.auto_loaded (
  assignment_id uuid primary key references public.assignments(id) on delete cascade
);
-- Who was taken out with «Deshacer»: the loading leaves them alone for that day.
-- It is also the trace of what was removed, by whom and when.
create table private.auto_load_skips (
  org_id uuid not null,
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  person_id uuid not null,
  team_id uuid not null,
  day date not null,
  removed_by uuid not null,
  removed_at timestamptz not null default clock_timestamp(),
  primary key (meeting_id, person_id, team_id, day)
);
alter table private.auto_loaded enable row level security;
alter table private.auto_load_skips enable row level security;
revoke all on private.auto_loaded, private.auto_load_skips from public, anon, authenticated;

create function private.forget_auto_loaded()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from private.auto_loaded where assignment_id = new.id;
  return null;
end $$;
revoke all on function private.forget_auto_loaded() from public, anon, authenticated;
create trigger forget_auto_loaded after update of status, person_id, replaced_by_id, manager_note
  on public.assignments for each row
  -- 0: written by a statement, not by another trigger.
  when (pg_trigger_depth() = 0)
  execute function private.forget_auto_loaded();

-- The loading rule records what it inserts and skips who was taken out. A fresh
-- answer (p_person) is a new yes and passes.
do $$
declare
  d text;
  n text;
begin
  d := pg_get_functiondef('private.load_position(uuid,uuid,boolean,uuid)'::regprocedure);
  n := regexp_replace(d, '\mc record;', 'c record;
  v_new uuid;');
  if n = d then raise exception 'load_position declare patch did not apply'; end if;
  d := n;
  n := replace(d, '-- already serving this team that day',
    'and (p_person is not null or not exists (
         select 1 from private.auto_load_skips k
          where k.meeting_id = p.meeting_id and k.person_id = r.person_id
            and k.team_id = p.team_id and k.day = v_day))
       -- already serving this team that day');
  if n = d then raise exception 'load_position skip patch did not apply'; end if;
  d := n;
  n := replace(d, 'values (p.org_id, p.meeting_id, p.id, c.person_id, p.team_id, p.role_id);',
    'values (p.org_id, p.meeting_id, p.id, c.person_id, p.team_id, p.role_id)
      returning id into v_new;
      insert into private.auto_loaded(assignment_id) values (v_new);');
  if n = d then raise exception 'load_position mark patch did not apply'; end if;
  execute n;
end $$;

-- What «Deshacer» would take out for this person: the planner everything, a
-- Responsable only their teams. Nothing once the meeting was published.
create function private.undoable_auto_load(p_meeting uuid)
returns setof public.assignments language sql stable security definer set search_path = '' as $$
  select a.*
    from public.meetings m
    join public.assignments a on a.meeting_id = m.id and a.replaced_by_id is null
    join private.auto_loaded l on l.assignment_id = a.id
   where m.id = p_meeting and auth.uid() is not null
     and m.published_revision_id is null
     and m.status not in ('finished', 'cancelled')
     and (coalesce(private.can(a.org_id, 'plan'), false)
       or coalesce(private.can_staff_team(a.org_id, a.team_id), false))
$$;
revoke all on function private.undoable_auto_load(uuid) from public, anon, authenticated;

create function public.auto_loaded_count(p_meeting uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select count(distinct person_id)::int from private.undoable_auto_load(p_meeting)
$$;

create function public.undo_auto_load(p_meeting uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  a public.assignments;
  people uuid[] := '{}';
begin
  perform 1 from public.meetings where id = p_meeting for update;
  -- The rows are locked: an answer given meanwhile takes the mark off and the
  -- person stays.
  for a in
    select * from public.assignments
     where id in (select u.id from private.undoable_auto_load(p_meeting) u)
     order by id for update
  loop
    if not exists (select 1 from private.auto_loaded l where l.assignment_id = a.id) then
      continue;
    end if;
    begin
      delete from public.assignment_events where assignment_id = a.id;
      delete from public.assignments where id = a.id;
      insert into private.auto_load_skips(org_id, meeting_id, person_id, team_id, day, removed_by)
      values (a.org_id, p_meeting, a.person_id, a.team_id, private.meeting_day(p_meeting), auth.uid())
      on conflict do nothing;
      people := people || a.person_id;
    exception when foreign_key_violation then
      null; -- already used in the program or in a change request: it stays
    end;
  end loop;
  if cardinality(people) = 0 then return 0; end if;
  update public.meetings set version = version + 1 where id = p_meeting;
  return (select count(distinct x)::int from unnest(people) x);
end $$;
revoke all on function public.auto_loaded_count(uuid), public.undo_auto_load(uuid) from public, anon;
grant execute on function public.auto_loaded_count(uuid), public.undo_auto_load(uuid) to authenticated;
