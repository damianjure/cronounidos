-- Slice 11 · Task proposals (S7). A task Programa sends to another area stays
-- «Propuesta» until that area's Responsable (or Admin) approves it. A proposal
-- is not a real task: it does not count for the area state, coverage or the
-- overview, gives no task access, sends no notice and cannot be edited, closed
-- or deleted as a normal task (it is accepted or rejected).
--
-- Model: area_tasks.status ('active' default | 'proposed') and proposed_by.
-- Existing rows stay 'active', so every current behavior is unchanged.
-- Who proposes: Responsable or Colabora of the Programa team (any level of
-- Programa below Solo ve), to an active team that is not Programa itself.
-- Who accepts or rejects: private.can_manage_area (Admin or the Responsable of
-- the target area), the fixed «aprobar tareas propuestas» power of S4. A
-- proposer without that power cannot approve their own proposal.
-- private.notify_task is keyed by person, not by task, and is unchanged: no
-- proposal path calls it, and save_area_task refuses a proposal id.

alter table public.area_tasks add column if not exists status text not null default 'active' check (status in ('active', 'proposed'));
alter table public.area_tasks add column if not exists proposed_by uuid references auth.users(id);
alter table public.area_tasks drop constraint if exists area_tasks_proposal_author;
alter table public.area_tasks add constraint area_tasks_proposal_author check (status = 'active' or proposed_by is not null);

-- Proposals are visible to who approves them (area Responsable, Admin, Programa
-- responsible) and to their proposer; a member holding only task access never sees them.
-- The policy runs as the caller, so it needs the helper (it only answers about the caller).
grant execute on function private.can_manage_area(uuid, uuid) to authenticated;
drop policy if exists read_rows on public.area_tasks;
create policy read_rows on public.area_tasks for select to authenticated using (
  (private.can_see_area(org_id, meeting_id, team_id)
    and (status = 'active' or private.can_manage_area(org_id, team_id) or private.is_production(org_id)))
  or (status = 'proposed' and proposed_by = auth.uid() and private.is_member(org_id)));

-- A27: a proposal does not open the area to its assignees.
create or replace function private.has_task_access(p_org uuid, p_meeting uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_person_id(p_org) is not null, false) and exists(
    select 1 from public.area_tasks t
    join public.area_task_assignees a on a.task_id = t.id
    where t.org_id = p_org and t.meeting_id = p_meeting and t.team_id = p_team and t.status = 'active'
      and a.person_id = private.my_person_id(p_org))
$$;

create or replace function private.recompute_area_state(p_org uuid, p_meeting uuid, p_team uuid, p_new_work boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare cur text; held boolean; req integer; req_done integer;
begin
  select state, review_pending into cur, held from public.meeting_area_state where meeting_id = p_meeting and team_id = p_team;
  cur := coalesce(cur, 'pending'); held := coalesce(held, false);
  select count(*) filter (where required), count(*) filter (where required and done)
    into req, req_done from public.area_tasks where meeting_id = p_meeting and team_id = p_team and status = 'active';
  if p_new_work and cur = 'not_involved' then cur := 'pending'; end if;
  -- A reset area waits for its Responsable (A11): no automatic promotion.
  if cur = 'pending' and req > 0 and req = req_done and not held then cur := 'ready';
  elsif cur = 'ready' and req > req_done then cur := 'pending';
  end if;
  insert into public.meeting_area_state(org_id, meeting_id, team_id, state, updated_by)
  values (p_org, p_meeting, p_team, cur, auth.uid())
  on conflict (meeting_id, team_id) do update
    set state = excluded.state, updated_by = excluded.updated_by, updated_at = now()
    where public.meeting_area_state.state is distinct from excluded.state;
end $$;

create or replace function public.save_area_task(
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
    if t.id is null or t.status <> 'active' then raise exception 'Forbidden'; end if;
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

create or replace function public.delete_area_task(p_task uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.area_tasks; m public.meetings; person uuid;
begin
  select * into t from public.area_tasks where id = p_task;
  if t.id is null or t.status <> 'active' then raise exception 'Forbidden'; end if;
  m := private.open_meeting(t.meeting_id);
  if not private.can_manage_area(t.org_id, t.team_id) then raise exception 'Forbidden'; end if;
  for person in select person_id from public.area_task_assignees where task_id = t.id loop
    perform private.notify_task(t.org_id, t.meeting_id, t.team_id, t.title, person, 'task_removed');
  end loop;
  delete from public.area_tasks where id = t.id;
  perform private.recompute_area_state(t.org_id, t.meeting_id, t.team_id, false);
end $$;

create or replace function public.set_area_task_done(p_task uuid, p_done boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.area_tasks; m public.meetings; resp uuid; resp_has_account boolean; by_prod boolean := false;
begin
  select * into t from public.area_tasks where id = p_task;
  if t.id is null or t.status <> 'active' or p_done is null then raise exception 'Forbidden'; end if;
  m := private.open_meeting(t.meeting_id);
  select person_id into resp from public.area_task_assignees where task_id = t.id and is_responsible;
  resp_has_account := resp is not null and exists(
    select 1 from public.profiles pr join public.memberships ms on ms.user_id = pr.user_id and ms.org_id = pr.org_id
    where pr.person_id = resp and pr.org_id = t.org_id and ms.status = 'approved');
  if private.can_manage_area(t.org_id, t.team_id) or (resp is not null and resp = private.my_person_id(t.org_id)) then
    by_prod := false;
  elsif private.is_production(t.org_id) and resp is not null and not resp_has_account then
    by_prod := true;
  else
    raise exception 'Forbidden';
  end if;
  update public.area_tasks set done = p_done, done_at = case when p_done then now() end,
    done_by = case when p_done then auth.uid() end, done_by_production = p_done and by_prod, updated_at = now()
  where id = t.id;
  perform private.recompute_area_state(t.org_id, t.meeting_id, t.team_id, false);
end $$;


create or replace function public.list_area_prep(p_meeting uuid, p_team uuid) returns jsonb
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
      from public.area_tasks t where t.meeting_id = m.id and t.team_id = p_team and t.status = 'active'), '[]'::jsonb),
    -- Proposals live apart from tasks so nothing that renders `tasks` shows them as real work.
    'proposals', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'note', t.note, 'required', t.required,
        'mine', t.proposed_by = auth.uid(), 'canDecide', manage) order by t.created_at)
      from public.area_tasks t where t.meeting_id = m.id and t.team_id = p_team and t.status = 'proposed'
        and (manage or prod or t.proposed_by = auth.uid())), '[]'::jsonb));
end $$;

create or replace function public.area_overview(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not (private.can(m.org_id, 'administer') or private.is_production(m.org_id)) then raise exception 'Forbidden'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('teamId', t.id, 'name', t.name,
      'state', coalesce(s.state, 'pending'),
      'required', (select count(*) from public.area_tasks k where k.meeting_id = m.id and k.team_id = t.id and k.required and k.status = 'active'),
      'requiredDone', (select count(*) from public.area_tasks k where k.meeting_id = m.id and k.team_id = t.id and k.required and k.done and k.status = 'active')) order by t.name)
    from public.teams t left join public.meeting_area_state s on s.team_id = t.id and s.meeting_id = m.id
    where t.org_id = m.org_id and t.active), '[]'::jsonb);
end $$;

create or replace function public.propose_area_task(p_meeting uuid, p_team uuid, p_title text, p_note text, p_required boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare m public.meetings; tid uuid;
begin
  m := private.open_meeting(p_meeting);
  if not coalesce(private.area_level(m.org_id, private.area_team(m.org_id, 'program')) in ('responsible', 'collaborator'), false)
    or not exists(select 1 from public.teams where id = p_team and org_id = m.org_id and active and area_key is distinct from 'program')
  then raise exception 'Forbidden'; end if;
  if p_title is null or length(btrim(p_title)) not between 1 and 120 or length(coalesce(p_note, '')) > 1000 or p_required is null then
    raise exception 'Invalid task'; end if;
  insert into public.area_tasks(org_id, meeting_id, team_id, title, note, required, created_by, status, proposed_by)
  values (m.org_id, m.id, p_team, btrim(p_title), nullif(btrim(coalesce(p_note, '')), ''), p_required, auth.uid(), 'proposed', auth.uid())
  returning id into tid;
  return tid;
end $$;

-- Idempotent: accepting an already accepted task changes nothing.
create or replace function public.accept_area_task_proposal(p_task uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.area_tasks; m public.meetings;
begin
  select * into t from public.area_tasks where id = p_task for update;
  if t.id is null then raise exception 'Forbidden'; end if;
  m := private.open_meeting(t.meeting_id);
  if not private.can_manage_area(t.org_id, t.team_id) then raise exception 'Forbidden'; end if;
  if t.status = 'active' then return; end if;
  update public.area_tasks set status = 'active', updated_at = now() where id = t.id;
  perform private.recompute_area_state(t.org_id, t.meeting_id, t.team_id, true);
end $$;

-- Idempotent on a task that is already gone; a real task is refused.
create or replace function public.reject_area_task_proposal(p_task uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.area_tasks; m public.meetings;
begin
  select * into t from public.area_tasks where id = p_task for update;
  if t.id is null then return; end if;
  m := private.open_meeting(t.meeting_id);
  if not private.can_manage_area(t.org_id, t.team_id) then raise exception 'Forbidden'; end if;
  if t.status <> 'proposed' then raise exception 'Not a proposal'; end if;
  delete from public.area_tasks where id = t.id;
end $$;

revoke all on function public.propose_area_task(uuid, uuid, text, text, boolean), public.accept_area_task_proposal(uuid),
  public.reject_area_task_proposal(uuid) from public, anon;
grant execute on function public.propose_area_task(uuid, uuid, text, text, boolean), public.accept_area_task_proposal(uuid),
  public.reject_area_task_proposal(uuid) to authenticated;
