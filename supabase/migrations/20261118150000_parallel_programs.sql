-- V2 stage 11 · parallel programs as child meetings. A program is a row of
-- meetings with parent_meeting_id: its revisions, draft, publication, live state,
-- control, executions and feedback are already keyed by meeting_id, so each
-- program has its own with no data migration (existing meetings are untouched).
--  · The child is read like any meeting by id (editor, live, agenda) by whoever
--    plans or takes part in it; everyone else sees only «Otra actividad en curso».
--  · It never appears as a meeting of its own in the anonymous agenda, the
--    org-wide listings, the calendar or Inicio (meeting_list). Person-duty lists
--    (my calendar, confirmations, feedback requests, my tasks) keep their rows.
alter table public.meetings add column parent_meeting_id uuid;
alter table public.meetings add constraint meetings_parent_fk
  foreign key (org_id, parent_meeting_id) references public.meetings(org_id, id);
alter table public.meetings add constraint meetings_parent_not_self check (parent_meeting_id is distinct from id);
create index meetings_parent_idx on public.meetings(parent_meeting_id) where parent_meeting_id is not null;

-- One level only, on an ordinary meeting; once set, the link never changes.
create function private.guard_parent_meeting() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.parent_meeting_id is not null and new.parent_meeting_id is distinct from old.parent_meeting_id then
    raise exception 'Parent cannot change';
  end if;
  if new.parent_meeting_id is not null then
    if new.owner_team_id is not null or not exists(select 1 from public.meetings p
        where p.id = new.parent_meeting_id and p.org_id = new.org_id and p.parent_meeting_id is null and p.owner_team_id is null) then
      raise exception 'Invalid parent';
    end if;
  end if;
  return new;
end $$;
create trigger guard_parent_meeting before insert or update on public.meetings
  for each row execute function private.guard_parent_meeting();

-- May the caller read this child program? Planners and Administración, people
-- assigned or taking part in it, and members of a team with a block in it.
create function private.program_ok(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists(
    select 1 from public.meetings m where m.id = p_meeting and m.parent_meeting_id is not null and private.is_member(m.org_id)
      and (private.can(m.org_id, 'administer') or private.can(m.org_id, 'plan') or private.in_meeting(m.id)
        or exists(select 1 from public.meeting_blocks b where b.revision_id = m.published_revision_id and b.team_id is not null
                  and private.in_team(m.org_id, b.team_id))))
$$;
revoke all on function private.program_ok(uuid), private.guard_parent_meeting() from public, anon;
grant execute on function private.program_ok(uuid) to authenticated;

-- rehearsal_ok is the audience test every reader already calls: a child answers with program_ok.
create or replace function private.rehearsal_ok(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select case when m.parent_meeting_id is not null then private.program_ok(m.id) else
      m.owner_team_id is null
      or private.can(m.org_id, 'administer')
      or private.in_team(m.org_id, m.owner_team_id)
      or private.in_meeting(m.id)
      or exists(select 1 from public.rehearsal_invitations i where i.meeting_id = m.id and i.status = 'accepted'
                and private.is_responsible_of(m.org_id, i.team_id)) end
    from public.meetings m where m.id = p_meeting), false)
$$;
create or replace function private.revision_visible(p_revision uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists(
    select 1 from public.meeting_revisions r join public.meetings m on m.id = r.meeting_id
    where r.id = p_revision and case
      when m.parent_meeting_id is not null
        then private.can(r.org_id, 'administer') or private.can(r.org_id, 'plan')
             or (m.published_revision_id = r.id and r.published_at is not null and private.program_ok(m.id))
      when m.owner_team_id is null
        then private.can(r.org_id, 'plan') or (m.published_revision_id = r.id and r.published_at is not null and private.can(r.org_id, 'read_agenda'))
      else private.can(r.org_id, 'administer') or private.in_team(r.org_id, m.owner_team_id)
           or (m.published_revision_id = r.id and r.published_at is not null and private.rehearsal_ok(m.id)) end)
$$;
drop policy read_rows on public.meetings;
create policy read_rows on public.meetings for select to authenticated using (
  case when parent_meeting_id is not null then private.program_ok(id)
       when owner_team_id is null
    then private.can(org_id, 'plan') or (published_revision_id is not null and private.can(org_id, 'read_agenda'))
    else private.rehearsal_ok(id) end);

-- Listings: the child is not a meeting of its own. Mechanical, like stage 5:
-- the audience test in every org-wide reader gets a «not a child» condition.
do $$
declare
  r record; d text; n text; patched integer := 0;
  listings text[] := array['calendar_overview','coverage_matrix','participant_coverage','my_welcome','onboarding_counts',
    'admin_report','list_my_availability_requests','request_availability','team_cross_assignments','song_last_played','diagnostic_backlog'];
begin
  for r in select p.oid, p.proname from pg_proc p join pg_namespace s on s.oid = p.pronamespace
           where s.nspname = 'public' and p.proname = any(listings) loop
    d := pg_get_functiondef(r.oid);
    n := regexp_replace(d, '([A-Za-z_][A-Za-z0-9_]*\.)?owner_team_id is null or private\.rehearsal_ok\(([^)]*)\)', '(\1parent_meeting_id is null and (\1owner_team_id is null or private.rehearsal_ok(\2)))', 'gi');
    if n = d then raise exception 'listing % has no audience filter to extend', r.proname; end if;
    execute n;
    patched := patched + 1;
  end loop;
  if patched <> cardinality(listings) then raise exception 'listings patched: % of %', patched, cardinality(listings); end if;
end $$;
create or replace view public.meeting_list with (security_invoker = true) as
select m.id, m.org_id, coalesce(r.title,m.title) as title,
       coalesce(r.local_date,m.date) as date, m.status, m.version,
       m.draft_revision_id, m.published_revision_id,
       coalesce(r.start_local_time,m.start_local_time) as start_local_time,
       coalesce(r.timezone,m.timezone) as timezone
from public.meetings m
join public.meeting_revisions r
  on r.id=coalesce(m.published_revision_id,m.draft_revision_id)
 and r.meeting_id=m.id and r.org_id=m.org_id
where m.parent_meeting_id is null;

-- Anonymous surface: a child never appears.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.public_agenda(uuid)'::regprocedure);
  if d !~ 'm\.owner_team_id is null and' then raise exception 'public_agenda patch did not apply'; end if;
  execute replace(d, 'm.owner_team_id is null and', 'm.owner_team_id is null and m.parent_meeting_id is null and');
  d := pg_get_functiondef('public.public_now(uuid)'::regprocedure);
  if d !~ 'm\.owner_team_id is null and' then raise exception 'public_now patch did not apply'; end if;
  execute replace(d, 'm.owner_team_id is null and', 'm.owner_team_id is null and m.parent_meeting_id is null and');
end $$;

-- Cancelling the main program cancels its children: none stays visible.
do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.cancel_editor_meeting(uuid,integer)'::regprocedure);
  n := regexp_replace(d, 'where\s+id\s*=\s*m\.id\s*;', 'where id = m.id or (parent_meeting_id = m.id and status not in (''finished'',''cancelled''));', 'i');
  if n = d then raise exception 'cancel_editor_meeting patch did not apply'; end if;
  execute n;
end $$;

-- Notifications about a child go to planners and the people who take part in it.
create or replace function private.meeting_audience(p_meeting uuid) returns table(user_id uuid)
language sql stable security definer set search_path = '' as $$
  select a.user_id from private.meeting_audience_all(p_meeting) a
  where not exists(select 1 from public.meetings m where m.id = p_meeting and (m.owner_team_id is not null or m.parent_meeting_id is not null))
  union
  select u.user_id from public.meetings m
  join public.memberships u on u.org_id = m.org_id and u.status = 'approved'
  where m.id = p_meeting and m.owner_team_id is not null and (
    exists(select 1 from public.permission_grants g where g.org_id = m.org_id and g.subject_user_id = u.user_id and g.permission = 'administer' and g.team_id is null)
    or exists(select 1 from public.area_roles r where r.org_id = m.org_id and r.user_id = u.user_id and r.team_id = m.owner_team_id)
    or exists(select 1 from public.profiles pr join public.team_memberships tm on tm.person_id = pr.person_id and tm.org_id = pr.org_id
              where pr.user_id = u.user_id and pr.org_id = m.org_id and tm.team_id = m.owner_team_id)
    or exists(select 1 from public.assignments a join public.profiles pr on pr.person_id = a.person_id and pr.org_id = a.org_id
              where a.meeting_id = m.id and a.replaced_by_id is null and a.status <> 'unavailable' and pr.user_id = u.user_id)
    or exists(select 1 from public.rehearsal_invitations i join public.area_roles r on r.org_id = i.org_id and r.team_id = i.team_id and r.level = 'responsible'
              where i.meeting_id = m.id and i.status = 'accepted' and r.user_id = u.user_id))
  union
  select u.user_id from public.meetings m
  join public.memberships u on u.org_id = m.org_id and u.status = 'approved'
  where m.id = p_meeting and m.parent_meeting_id is not null and (
    exists(select 1 from public.permission_grants g where g.org_id = m.org_id and g.subject_user_id = u.user_id and g.permission in ('administer','plan') and g.team_id is null)
    or exists(select 1 from public.assignments a join public.profiles pr on pr.person_id = a.person_id and pr.org_id = a.org_id
              where a.meeting_id = m.id and a.replaced_by_id is null and a.status <> 'unavailable' and pr.user_id = u.user_id))
$$;
revoke all on function private.meeting_audience(uuid) from public, anon, authenticated;

-- «Agregar programa paralelo»: same editor, same date as the main program.
create function public.create_parallel_program(p_parent uuid, p_name text, p_start text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p public.meetings; snap jsonb; cid uuid;
begin
  select * into p from public.meetings where id = p_parent for update;
  if p.id is null or auth.uid() is null or not private.can(p.org_id, 'plan') then raise exception 'Forbidden'; end if;
  if p.parent_meeting_id is not null or p.owner_team_id is not null or p.status in ('finished','cancelled') then raise exception 'Invalid parent'; end if;
  if length(btrim(coalesce(p_name, ''))) not between 1 and 80 or coalesce(p_start, '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'Invalid program'; end if;
  snap := public.create_editor_meeting(p.org_id, jsonb_build_object('title', btrim(p_name), 'date', to_char(p.date, 'YYYY-MM-DD'), 'startLocalTime', p_start, 'timezone', p.timezone));
  cid := (snap ->> 'meetingId')::uuid;
  update public.meetings set parent_meeting_id = p.id where id = cid;
  return snap;
end $$;

-- The programs tied to a main program, as the caller may see them: the ones
-- they plan or take part in with their own data, and how many other published
-- programs are running (no title, no time) for «Otra actividad en curso».
create function public.parallel_programs(p_parent uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare p public.meetings;
begin
  select * into p from public.meetings where id = p_parent;
  if p.id is null or auth.uid() is null or not private.is_member(p.org_id) or p.parent_meeting_id is not null or not private.rehearsal_ok(p.id) then
    raise exception 'Forbidden';
  end if;
  return jsonb_build_object(
    'programs', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'startLocalTime', to_char(c.start_local_time, 'HH24:MI'), 'status', c.status) order by c.start_local_time, c.id)
      from public.meetings c where c.parent_meeting_id = p.id and c.status <> 'cancelled' and private.program_ok(c.id)
        and (c.published_revision_id is not null or private.can(c.org_id, 'plan') or private.can(c.org_id, 'administer'))), '[]'::jsonb),
    'others', (select count(*) from public.meetings c where c.parent_meeting_id = p.id and c.status = 'published'
        and not private.program_ok(c.id)));
end $$;
revoke all on function public.create_parallel_program(uuid, text, text), public.parallel_programs(uuid) from public, anon;
grant execute on function public.create_parallel_program(uuid, text, text), public.parallel_programs(uuid) to authenticated;
