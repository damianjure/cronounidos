-- Area preparation (A16–A27, A35–A36): tasks per meeting and an area state kept
-- apart from staffing coverage. Additive. Tables are written only through the
-- SECURITY DEFINER functions below; reads go through RLS built on the U1 roles.

-- ---- role helpers (reuse area_roles / special_roles from U1) ----
create function private.is_production(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_member(p_org) and exists(
    select 1 from public.special_roles s
    where s.org_id = p_org and s.user_id = auth.uid() and s.role = 'production')
$$;
create function private.area_level(p_org uuid, p_team uuid) returns text
language sql stable security definer set search_path = '' as $$
  select a.level from public.area_roles a
  where private.is_member(p_org) and a.org_id = p_org and a.user_id = auth.uid() and a.team_id = p_team
$$;
create function private.can_manage_area(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.can(p_org, 'administer') or private.area_level(p_org, p_team) = 'responsible', false)
$$;
create function private.my_person_id(p_org uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select p.person_id from public.profiles p
  where private.is_member(p_org) and p.user_id = auth.uid() and p.org_id = p_org
$$;

create table public.area_tasks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id),
  meeting_id uuid not null,
  team_id uuid not null,
  title text not null check (length(btrim(title)) between 1 and 120),
  note text check (note is null or length(note) <= 1000),
  required boolean not null default true,
  done boolean not null default false,
  done_at timestamptz,
  done_by uuid references auth.users(id),
  done_by_production boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade,
  foreign key (org_id, team_id) references public.teams(org_id, id)
);
create index area_tasks_meeting_idx on public.area_tasks(meeting_id, team_id);

create table public.area_task_assignees (
  task_id uuid not null,
  org_id uuid not null,
  person_id uuid not null,
  is_responsible boolean not null default false,
  primary key (task_id, person_id),
  foreign key (org_id, task_id) references public.area_tasks(org_id, id) on delete cascade,
  foreign key (org_id, person_id) references public.people(org_id, id)
);
create unique index area_task_one_responsible on public.area_task_assignees(task_id) where is_responsible;
create index area_task_assignees_person_idx on public.area_task_assignees(person_id);

create table public.meeting_area_state (
  org_id uuid not null,
  meeting_id uuid not null,
  team_id uuid not null,
  state text not null check (state in ('pending', 'ready', 'not_involved')),
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  primary key (meeting_id, team_id),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade,
  foreign key (org_id, team_id) references public.teams(org_id, id)
);

-- Tasks a template proposes; copied empty (no assignees, not done) to new meetings.
create table public.template_area_tasks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  template_id uuid not null,
  team_id uuid not null,
  title text not null check (length(btrim(title)) between 1 and 120),
  note text check (note is null or length(note) <= 1000),
  required boolean not null default true,
  foreign key (org_id, template_id) references public.meeting_templates(org_id, id) on delete cascade,
  foreign key (org_id, team_id) references public.teams(org_id, id)
);

-- A27: a task assigned to the caller opens that area's content in that meeting only.
create function private.has_task_access(p_org uuid, p_meeting uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_person_id(p_org) is not null, false) and exists(
    select 1 from public.area_tasks t
    join public.area_task_assignees a on a.task_id = t.id
    where t.org_id = p_org and t.meeting_id = p_meeting and t.team_id = p_team
      and a.person_id = private.my_person_id(p_org))
$$;
create function private.can_see_area(p_org uuid, p_meeting uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.is_member(p_org) and (
    private.can(p_org, 'administer') or private.is_production(p_org)
    or private.area_level(p_org, p_team) = 'responsible'
    or private.has_task_access(p_org, p_meeting, p_team)), false)
$$;

alter table public.area_tasks enable row level security;
alter table public.area_task_assignees enable row level security;
alter table public.meeting_area_state enable row level security;
alter table public.template_area_tasks enable row level security;
revoke all on public.area_tasks, public.area_task_assignees, public.meeting_area_state, public.template_area_tasks from anon, authenticated;
grant select on public.area_tasks, public.area_task_assignees, public.meeting_area_state to authenticated;
grant select, insert, update, delete on public.template_area_tasks to authenticated;
create policy read_rows on public.area_tasks for select to authenticated using (private.can_see_area(org_id, meeting_id, team_id));
create policy read_rows on public.area_task_assignees for select to authenticated using (
  exists(select 1 from public.area_tasks t where t.id = task_id and private.can_see_area(t.org_id, t.meeting_id, t.team_id)));
create policy read_rows on public.meeting_area_state for select to authenticated using (private.can_see_area(org_id, meeting_id, team_id));
create policy read_rows on public.template_area_tasks for select to authenticated using (private.can(org_id, 'plan'));
create policy insert_rows on public.template_area_tasks for insert to authenticated with check (private.can(org_id, 'plan'));
create policy update_rows on public.template_area_tasks for update to authenticated using (private.can(org_id, 'plan')) with check (private.can(org_id, 'plan'));
create policy delete_rows on public.template_area_tasks for delete to authenticated using (private.can(org_id, 'plan'));

-- ---- internals ----
-- In-app notice only (A24); people without an account get nothing.
create function private.notify_task(p_org uuid, p_meeting uuid, p_team uuid, p_title text, p_person uuid, p_kind public.assignment_notice_kind)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select m.org_id, pr.user_id, m.id, p_kind,
    jsonb_build_object('title', m.title, 'date', m.date::text, 'team', t.name, 'activity', p_title)
  from public.meetings m
  join public.teams t on t.id = p_team
  join public.profiles pr on pr.person_id = p_person and pr.org_id = m.org_id
  join public.memberships ms on ms.org_id = m.org_id and ms.user_id = pr.user_id and ms.status = 'approved'
  where m.id = p_meeting and pr.approved_at is not null;
end $$;

-- Area state: Lista when every Necesaria is done (and there is at least one);
-- new work wakes a No interviene area (A36); undoing a required task drops Lista.
create function private.recompute_area_state(p_org uuid, p_meeting uuid, p_team uuid, p_new_work boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare cur text; req integer; req_done integer;
begin
  select state into cur from public.meeting_area_state where meeting_id = p_meeting and team_id = p_team;
  cur := coalesce(cur, 'pending');
  select count(*) filter (where required), count(*) filter (where required and done)
    into req, req_done from public.area_tasks where meeting_id = p_meeting and team_id = p_team;
  if p_new_work and cur = 'not_involved' then cur := 'pending'; end if;
  if cur = 'pending' and req > 0 and req = req_done then cur := 'ready';
  elsif cur = 'ready' and req > req_done then cur := 'pending';
  end if;
  insert into public.meeting_area_state(org_id, meeting_id, team_id, state, updated_by)
  values (p_org, p_meeting, p_team, cur, auth.uid())
  on conflict (meeting_id, team_id) do update
    set state = excluded.state, updated_by = excluded.updated_by, updated_at = now()
    where public.meeting_area_state.state is distinct from excluded.state;
end $$;

create function private.open_meeting(p_meeting uuid) returns public.meetings
language plpgsql security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting for update;
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden'; end if;
  if m.status in ('finished', 'cancelled') then raise exception 'Meeting closed'; end if;
  return m;
end $$;

-- ---- public RPCs ----
create function public.save_area_task(
  p_meeting uuid, p_team uuid, p_task uuid, p_title text, p_note text, p_required boolean,
  p_assignees jsonb, p_responsible uuid
) returns uuid language plpgsql security definer set search_path = '' as $$
declare m public.meetings; t public.area_tasks; tid uuid; item jsonb; person uuid;
  old_people uuid[]; new_people uuid[] := array[]::uuid[]; old_resp uuid; changed boolean := false; was_done boolean := false;
begin
  m := private.open_meeting(p_meeting);
  if not exists(select 1 from public.teams where id = p_team and org_id = m.org_id and active)
    or not private.can_manage_area(m.org_id, p_team) then raise exception 'Forbidden'; end if;
  if p_title is null or length(btrim(p_title)) not between 1 and 120 or length(coalesce(p_note, '')) > 1000
    or p_required is null or p_assignees is null or jsonb_typeof(p_assignees) <> 'array' or jsonb_array_length(p_assignees) > 20 then
    raise exception 'Invalid task'; end if;
  for item in select value from jsonb_array_elements(p_assignees) loop
    person := (item #>> '{}')::uuid;
    if person = any(new_people) then raise exception 'Invalid task'; end if;
    if not exists(select 1 from public.people where id = person and org_id = m.org_id) then raise exception 'Invalid task'; end if;
    new_people := new_people || person;
  end loop;
  if p_responsible is not null and not (p_responsible = any(new_people)) then raise exception 'Invalid task'; end if;
  if p_task is null then
    insert into public.area_tasks(org_id, meeting_id, team_id, title, note, required, created_by)
    values (m.org_id, m.id, p_team, btrim(p_title), nullif(btrim(coalesce(p_note, '')), ''), p_required, auth.uid()) returning id into tid;
    old_people := array[]::uuid[];
    changed := false;
  else
    select * into t from public.area_tasks where id = p_task and meeting_id = m.id and team_id = p_team for update;
    if t.id is null then raise exception 'Forbidden'; end if;
    tid := t.id; was_done := t.done;
    select coalesce(array_agg(person_id), array[]::uuid[]) into old_people from public.area_task_assignees where task_id = tid;
    select person_id into old_resp from public.area_task_assignees where task_id = tid and is_responsible;
    changed := t.title is distinct from btrim(p_title)
      or t.note is distinct from nullif(btrim(coalesce(p_note, '')), '')
      or not (old_people @> new_people and new_people @> old_people)
      or old_resp is distinct from p_responsible;
    update public.area_tasks set title = btrim(p_title), note = nullif(btrim(coalesce(p_note, '')), ''), required = p_required,
      updated_at = now() where id = tid;
    -- A22: editing description, material or people of a done task reopens it.
    if t.done and changed then
      update public.area_tasks set done = false, done_at = null, done_by = null, done_by_production = false where id = tid;
    end if;
  end if;
  delete from public.area_task_assignees where task_id = tid;
  foreach person in array new_people loop
    insert into public.area_task_assignees(task_id, org_id, person_id, is_responsible)
    values (tid, m.org_id, person, coalesce(person = p_responsible, false));
  end loop;
  foreach person in array new_people loop
    if not (person = any(old_people)) then
      perform private.notify_task(m.org_id, m.id, p_team, btrim(p_title), person, 'task_assigned');
    elsif was_done and changed then
      perform private.notify_task(m.org_id, m.id, p_team, btrim(p_title), person, 'task_reset');
    end if;
  end loop;
  foreach person in array old_people loop
    if not (person = any(new_people)) then
      perform private.notify_task(m.org_id, m.id, p_team, btrim(p_title), person, 'task_removed');
    end if;
  end loop;
  perform private.recompute_area_state(m.org_id, m.id, p_team, p_task is null);
  return tid;
end $$;

create function public.delete_area_task(p_task uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.area_tasks; m public.meetings; person uuid;
begin
  select * into t from public.area_tasks where id = p_task;
  if t.id is null then raise exception 'Forbidden'; end if;
  m := private.open_meeting(t.meeting_id);
  if not private.can_manage_area(t.org_id, t.team_id) then raise exception 'Forbidden'; end if;
  for person in select person_id from public.area_task_assignees where task_id = t.id loop
    perform private.notify_task(t.org_id, t.meeting_id, t.team_id, t.title, person, 'task_removed');
  end loop;
  delete from public.area_tasks where id = t.id;
  perform private.recompute_area_state(t.org_id, t.meeting_id, t.team_id, false);
end $$;

-- Closing: the responsible person; the area Responsable or Admin; Producción
-- only for «Listo · Producción» when the responsible has no account (A35).
create function public.set_area_task_done(p_task uuid, p_done boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.area_tasks; m public.meetings; resp uuid; resp_has_account boolean; by_prod boolean := false;
begin
  select * into t from public.area_tasks where id = p_task;
  if t.id is null or p_done is null then raise exception 'Forbidden'; end if;
  m := private.open_meeting(t.meeting_id);
  select person_id into resp from public.area_task_assignees where task_id = t.id and is_responsible;
  resp_has_account := resp is not null and exists(
    select 1 from public.profiles pr join public.memberships ms on ms.user_id = pr.user_id and ms.org_id = pr.org_id
    where pr.person_id = resp and pr.org_id = t.org_id and ms.status = 'approved');
  if private.can_manage_area(t.org_id, t.team_id) or (resp is not null and resp = private.my_person_id(t.org_id)) then
    by_prod := false;
  elsif private.is_production(t.org_id) and not resp_has_account then
    by_prod := true;
  else
    raise exception 'Forbidden';
  end if;
  update public.area_tasks set done = p_done, done_at = case when p_done then now() end,
    done_by = case when p_done then auth.uid() end, done_by_production = p_done and by_prod, updated_at = now()
  where id = t.id;
  perform private.recompute_area_state(t.org_id, t.meeting_id, t.team_id, false);
end $$;

create function public.set_area_state(p_meeting uuid, p_team uuid, p_state text) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.meetings;
begin
  m := private.open_meeting(p_meeting);
  if not exists(select 1 from public.teams where id = p_team and org_id = m.org_id)
    or not private.can_manage_area(m.org_id, p_team) then raise exception 'Forbidden'; end if;
  if p_state is null or p_state not in ('pending', 'ready', 'not_involved') then raise exception 'Invalid state'; end if;
  insert into public.meeting_area_state(org_id, meeting_id, team_id, state, updated_by)
  values (m.org_id, m.id, p_team, p_state, auth.uid())
  on conflict (meeting_id, team_id) do update set state = excluded.state, updated_by = excluded.updated_by, updated_at = now();
end $$;

create function public.list_area_prep(p_meeting uuid, p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; me uuid; manage boolean; prod boolean; st text;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.can_see_area(m.org_id, m.id, p_team) then raise exception 'Forbidden'; end if;
  me := private.my_person_id(m.org_id);
  manage := private.can_manage_area(m.org_id, p_team);
  prod := private.is_production(m.org_id);
  select state into st from public.meeting_area_state where meeting_id = m.id and team_id = p_team;
  return jsonb_build_object(
    'meetingId', m.id, 'teamId', p_team, 'state', coalesce(st, 'pending'), 'canManage', manage,
    'tasks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'title', t.title, 'note', t.note, 'required', t.required, 'done', t.done,
        'doneAt', t.done_at, 'doneByProduction', t.done_by_production,
        'canClose', manage or exists(select 1 from public.area_task_assignees a where a.task_id = t.id and a.is_responsible and a.person_id = me)
          or (prod and not exists(
            select 1 from public.area_task_assignees a
            join public.profiles pr on pr.person_id = a.person_id and pr.org_id = t.org_id
            join public.memberships ms on ms.user_id = pr.user_id and ms.org_id = pr.org_id and ms.status = 'approved'
            where a.task_id = t.id and a.is_responsible)),
        'assignees', coalesce((
          select jsonb_agg(jsonb_build_object('personId', a.person_id, 'name', p.first_name || ' ' || p.last_name,
            'responsible', a.is_responsible, 'hasAccount', exists(select 1 from public.profiles pr where pr.person_id = a.person_id and pr.org_id = t.org_id))
            order by a.is_responsible desc, p.first_name)
          from public.area_task_assignees a join public.people p on p.id = a.person_id where a.task_id = t.id), '[]'::jsonb))
        order by t.required desc, t.created_at)
      from public.area_tasks t where t.meeting_id = m.id and t.team_id = p_team), '[]'::jsonb));
end $$;

-- Producción / Admin: every active area with its state, apart from coverage.
create function public.area_overview(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not (private.can(m.org_id, 'administer') or private.is_production(m.org_id)) then raise exception 'Forbidden'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('teamId', t.id, 'name', t.name,
      'state', coalesce(s.state, 'pending'),
      'required', (select count(*) from public.area_tasks k where k.meeting_id = m.id and k.team_id = t.id and k.required),
      'requiredDone', (select count(*) from public.area_tasks k where k.meeting_id = m.id and k.team_id = t.id and k.required and k.done)) order by t.name)
    from public.teams t left join public.meeting_area_state s on s.team_id = t.id and s.meeting_id = m.id
    where t.org_id = m.org_id and t.active), '[]'::jsonb);
end $$;

-- A18: tasks come from the template empty; «Copiarlas» / «Empezar vacías» for
-- indications is handled by copy_template_area_indications (separate migration).
create function public.copy_template_area_prep(p_meeting uuid, p_template uuid, p_copy_indications boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.meetings;
begin
  m := private.open_meeting(p_meeting);
  if not private.can(m.org_id, 'plan') then raise exception 'Forbidden'; end if;
  if not exists(select 1 from public.meeting_templates where id = p_template and org_id = m.org_id) then raise exception 'Invalid template'; end if;
  if exists(select 1 from public.area_tasks where meeting_id = m.id) then raise exception 'Already prepared'; end if;
  insert into public.area_tasks(org_id, meeting_id, team_id, title, note, required, created_by)
  select m.org_id, m.id, x.team_id, x.title, x.note, x.required, auth.uid()
  from public.template_area_tasks x
  join public.teams t on t.id = x.team_id and t.org_id = m.org_id and t.active
  where x.template_id = p_template and x.org_id = m.org_id;
end $$;

revoke all on function private.is_production(uuid), private.area_level(uuid, uuid), private.can_manage_area(uuid, uuid),
  private.my_person_id(uuid), private.has_task_access(uuid, uuid, uuid), private.can_see_area(uuid, uuid, uuid),
  private.notify_task(uuid, uuid, uuid, text, uuid, public.assignment_notice_kind),
  private.recompute_area_state(uuid, uuid, uuid, boolean), private.open_meeting(uuid) from public, anon, authenticated;
-- Policies evaluate as the caller.
grant execute on function private.is_production(uuid), private.area_level(uuid, uuid), private.my_person_id(uuid),
  private.has_task_access(uuid, uuid, uuid), private.can_see_area(uuid, uuid, uuid) to authenticated;
revoke all on function public.save_area_task(uuid, uuid, uuid, text, text, boolean, jsonb, uuid), public.delete_area_task(uuid),
  public.set_area_task_done(uuid, boolean), public.set_area_state(uuid, uuid, text), public.list_area_prep(uuid, uuid),
  public.area_overview(uuid), public.copy_template_area_prep(uuid, uuid, boolean) from public, anon;
grant execute on function public.save_area_task(uuid, uuid, uuid, text, text, boolean, jsonb, uuid), public.delete_area_task(uuid),
  public.set_area_task_done(uuid, boolean), public.set_area_state(uuid, uuid, text), public.list_area_prep(uuid, uuid),
  public.area_overview(uuid), public.copy_template_area_prep(uuid, uuid, boolean) to authenticated;
