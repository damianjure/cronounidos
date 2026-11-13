-- E18 T2 (S1) · «No puedo hacerla» y «Necesita responsable».
-- The responsible of a task (the person who closes it) can say they cannot do it,
-- even after accepting it. The task then «Necesita responsable» until another
-- person accepts; who runs the team proposes one person at a time, the person
-- accepts or declines and the proposal can be cancelled. Whoever answers first
-- wins (row lock on the proposal). The Responsable of the team is told; without
-- one, Programa and Administración.

alter table public.area_tasks add column if not exists needs_responsible boolean not null default false;

create table public.area_task_handoffs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id),
  task_id uuid not null,
  to_person uuid not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  proposed_by uuid references auth.users(id),
  created_at timestamptz not null default clock_timestamp(),
  responded_at timestamptz,
  foreign key (org_id, task_id) references public.area_tasks(org_id, id) on delete cascade,
  foreign key (org_id, to_person) references public.people(org_id, id)
);
-- One pending proposal per task.
create unique index area_task_handoffs_one_pending on public.area_task_handoffs(task_id) where status = 'pending';
alter table public.area_task_handoffs enable row level security;
revoke all on public.area_task_handoffs from public, anon, authenticated;
grant select on public.area_task_handoffs to authenticated;
create policy read_rows on public.area_task_handoffs for select to authenticated
  using ((select private.is_member(org_id))
    and (to_person = (select private.my_person_id(org_id))
      or exists(select 1 from public.area_tasks t where t.id = task_id and (select private.can_manage_faculties(t.org_id, t.team_id)))));

-- Accounts that run a team: its Responsable; without one, the Responsable de Programa and Administración.
create function private.team_managers(p_org uuid, p_team uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  with resp as (
    select a.user_id from public.area_roles a where a.org_id = p_org and a.team_id = p_team and a.level = 'responsible')
  select user_id from resp
  union
  select g.subject_user_id from public.permission_grants g
    where g.org_id = p_org and g.permission = 'administer' and g.team_id is null and g.subject_user_id is not null
      and not exists(select 1 from resp)
  union
  select a.user_id from public.area_roles a join public.teams t on t.id = a.team_id and t.org_id = a.org_id
    where a.org_id = p_org and a.level = 'responsible' and t.area_key = 'program' and t.active
      and not exists(select 1 from resp)
$$;
revoke all on function private.team_managers(uuid, uuid) from public, anon, authenticated;

-- One in-app notice about a task to one account.
create function private.notify_task_user(p_task public.area_tasks, p_user uuid, p_kind public.assignment_notice_kind, p_person text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select m.org_id, p_user, m.id, p_kind,
    jsonb_strip_nulls(jsonb_build_object('title', m.title, 'date', m.date::text, 'team', t.name,
      'activity', p_task.title, 'person', p_person, 'reason', p_reason))
  from public.meetings m join public.teams t on t.id = p_task.team_id
  where m.id = p_task.meeting_id
    and exists(select 1 from public.memberships ms where ms.org_id = m.org_id and ms.user_id = p_user and ms.status = 'approved');
end $$;
revoke all on function private.notify_task_user(public.area_tasks, uuid, public.assignment_notice_kind, text, text) from public, anon, authenticated;

create function private.person_name(p_org uuid, p_person uuid) returns text
language sql stable security definer set search_path = '' as $$
  select first_name || ' ' || last_name from public.people where org_id = p_org and id = p_person
$$;
revoke all on function private.person_name(uuid, uuid) from public, anon, authenticated;

-- Whoever becomes the responsible (claiming, an edit, an accepted proposal) ends
-- the need and any pending proposal.
create function private.task_responsible_set() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.is_responsible then
    update public.area_tasks set needs_responsible = false where id = new.task_id and needs_responsible;
    update public.area_task_handoffs set status = 'cancelled', responded_at = now() where task_id = new.task_id and status = 'pending';
  end if;
  return new;
end $$;
revoke all on function private.task_responsible_set() from public, anon, authenticated;
create trigger task_responsible_set after insert or update of is_responsible on public.area_task_assignees
  for each row execute function private.task_responsible_set();

create function public.task_cant_do(p_task uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.area_tasks; m public.meetings; mid uuid; me uuid; r text := nullif(btrim(coalesce(p_reason, '')), ''); u uuid;
begin
  select meeting_id into mid from public.area_tasks where id = p_task;
  if mid is null or auth.uid() is null then raise exception 'Forbidden'; end if;
  m := private.open_meeting(mid);
  select * into t from public.area_tasks where id = p_task for update;
  if t.id is null or t.status <> 'active' then raise exception 'Forbidden'; end if;
  me := private.my_person_id(t.org_id);
  if me is null or not exists(select 1 from public.area_task_assignees a where a.task_id = t.id and a.person_id = me and a.is_responsible) then
    raise exception 'Forbidden';
  end if;
  if r is not null and length(r) > 300 then raise exception 'Invalid reason'; end if;
  delete from public.area_task_assignees where task_id = t.id and person_id = me;
  update public.area_tasks set needs_responsible = true, updated_at = now() where id = t.id;
  perform private.log_task_event(t, 'cant_do', r, jsonb_build_object('person', me));
  for u in select * from private.team_managers(t.org_id, t.team_id) loop
    if u is distinct from auth.uid() then
      perform private.notify_task_user(t, u, 'task_needs_responsible', private.person_name(t.org_id, me), r);
    end if;
  end loop;
end $$;

create function public.propose_task_responsible(p_task uuid, p_person uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare t public.area_tasks; m public.meetings; mid uuid; hid uuid; target uuid;
begin
  select meeting_id into mid from public.area_tasks where id = p_task;
  if mid is null or auth.uid() is null then raise exception 'Forbidden'; end if;
  m := private.open_meeting(mid);
  select * into t from public.area_tasks where id = p_task for update;
  if t.id is null or t.status <> 'active' then raise exception 'Forbidden'; end if;
  if not private.can_manage_faculties(t.org_id, t.team_id) then raise exception 'Forbidden'; end if;
  if not t.needs_responsible then raise exception 'Forbidden'; end if;
  if not exists(select 1 from public.team_memberships tm join public.people p on p.id = tm.person_id and p.org_id = tm.org_id
      where tm.org_id = t.org_id and tm.team_id = t.team_id and tm.person_id = p_person and p.active) then
    raise exception 'Invalid person';
  end if;
  if exists(select 1 from public.area_task_handoffs where task_id = t.id and status = 'pending') then
    raise exception 'A proposal is pending';
  end if;
  insert into public.area_task_handoffs(org_id, task_id, to_person, proposed_by) values (t.org_id, t.id, p_person, auth.uid())
    returning id into hid;
  perform private.log_task_event(t, 'proposed', null, jsonb_build_object('person', p_person));
  for target in select pr.user_id from public.profiles pr where pr.person_id = p_person and pr.org_id = t.org_id and pr.approved_at is not null loop
    perform private.notify_task_user(t, target, 'task_responsible_offer', null, null);
  end loop;
  return hid;
end $$;

-- Idempotent when answering the same way again; a proposal already cancelled or
-- answered the other way is refused.
create function public.respond_task_responsible(p_handoff uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare h public.area_task_handoffs; t public.area_tasks; m public.meetings; me uuid; u uuid; want text;
begin
  if p_accept is null or auth.uid() is null then raise exception 'Forbidden'; end if;
  select h0.* into h from public.area_task_handoffs h0 where h0.id = p_handoff;
  if h.id is null then raise exception 'Forbidden'; end if;
  m := private.open_meeting((select meeting_id from public.area_tasks where id = h.task_id));
  select * into t from public.area_tasks where id = h.task_id for update;
  select * into h from public.area_task_handoffs where id = p_handoff for update;
  me := private.my_person_id(h.org_id);
  if me is null or me <> h.to_person then raise exception 'Forbidden'; end if;
  want := case when p_accept then 'accepted' else 'declined' end;
  if h.status = want then return; end if;
  if h.status <> 'pending' or t.status <> 'active' then raise exception 'Proposal no longer pending'; end if;
  update public.area_task_handoffs set status = want, responded_at = now() where id = h.id;
  if p_accept then
    insert into public.area_task_assignees(task_id, org_id, person_id, is_responsible) values (t.id, t.org_id, me, true)
      on conflict (task_id, person_id) do update set is_responsible = true;
    perform private.log_task_event(t, 'accepted', null, jsonb_build_object('person', me));
  else
    perform private.log_task_event(t, 'declined', null, jsonb_build_object('person', me));
    for u in select * from private.team_managers(t.org_id, t.team_id) loop
      perform private.notify_task_user(t, u, 'task_responsible_declined', private.person_name(t.org_id, me), null);
    end loop;
  end if;
end $$;

create function public.cancel_task_responsible_proposal(p_handoff uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare h public.area_task_handoffs; t public.area_tasks; m public.meetings;
begin
  select h0.* into h from public.area_task_handoffs h0 where h0.id = p_handoff;
  if h.id is null or auth.uid() is null then raise exception 'Forbidden'; end if;
  m := private.open_meeting((select meeting_id from public.area_tasks where id = h.task_id));
  select * into t from public.area_tasks where id = h.task_id for update;
  select * into h from public.area_task_handoffs where id = p_handoff for update;
  if not private.can_manage_faculties(t.org_id, t.team_id) then raise exception 'Forbidden'; end if;
  if h.status = 'cancelled' then return; end if;
  if h.status <> 'pending' then raise exception 'Proposal no longer pending'; end if;
  update public.area_task_handoffs set status = 'cancelled', responded_at = now() where id = h.id;
  perform private.log_task_event(t, 'proposal_cancelled', null, jsonb_build_object('person', h.to_person));
end $$;

revoke all on function public.task_cant_do(uuid, text), public.propose_task_responsible(uuid, uuid),
  public.respond_task_responsible(uuid, boolean), public.cancel_task_responsible_proposal(uuid) from public, anon;
grant execute on function public.task_cant_do(uuid, text), public.propose_task_responsible(uuid, uuid),
  public.respond_task_responsible(uuid, boolean), public.cancel_task_responsible_proposal(uuid) to authenticated;

-- list_area_prep (definition of 20261124084000) plus «Necesita responsable» and the pending offer.
create or replace function public.list_area_prep(p_meeting uuid, p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; me uuid; manage boolean; prod boolean; st text; today date;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.can_see_area(m.org_id, m.id, p_team) then raise exception 'Forbidden'; end if;
  me := private.my_person_id(m.org_id);
  manage := private.can_manage_area(m.org_id, p_team);
  prod := private.is_production(m.org_id);
  today := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  select state into st from public.meeting_area_state where meeting_id = m.id and team_id = p_team;
  return jsonb_build_object(
    'meetingId', m.id, 'teamId', p_team, 'state', coalesce(st, 'pending'), 'canManage', manage,
    'canCancel', private.can_manage_faculties(m.org_id, p_team),
    'tasks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'title', t.title, 'note', t.note, 'required', t.required, 'done', t.done,
        'doneAt', t.done_at, 'doneByProduction', t.done_by_production,
        'dueDate', t.due_date, 'overdue', t.due_date is not null and t.due_date < today and not t.done,
        'needsResponsible', t.needs_responsible,
        'offer', (select jsonb_build_object('id', h.id, 'personName', private.person_name(t.org_id, h.to_person),
            'mine', h.to_person = me, 'canCancel', private.can_manage_faculties(t.org_id, t.team_id))
          from public.area_task_handoffs h where h.task_id = t.id and h.status = 'pending'),
        'canClose', manage or exists(select 1 from public.area_task_assignees a where a.task_id = t.id and a.is_responsible and a.person_id = me)
          or (prod and not exists(
            select 1 from public.area_task_assignees a
            join public.profiles pr on pr.person_id = a.person_id and pr.org_id = t.org_id
            join public.memberships ms on ms.user_id = pr.user_id and ms.org_id = pr.org_id and ms.status = 'approved'
            where a.task_id = t.id and a.is_responsible)),
        'canSayCantDo', exists(select 1 from public.area_task_assignees a where a.task_id = t.id and a.is_responsible and a.person_id = me),
        'assignees', coalesce((
          select jsonb_agg(jsonb_build_object('personId', a.person_id, 'name', p.first_name || ' ' || p.last_name,
            'responsible', a.is_responsible, 'hasAccount', exists(select 1 from public.profiles pr where pr.person_id = a.person_id and pr.org_id = t.org_id))
            order by a.is_responsible desc, p.first_name)
          from public.area_task_assignees a join public.people p on p.id = a.person_id where a.task_id = t.id), '[]'::jsonb))
        order by t.required desc, t.created_at)
      from public.area_tasks t where t.meeting_id = m.id and t.team_id = p_team and t.status = 'active'), '[]'::jsonb),
    'proposals', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'note', t.note, 'required', t.required,
        'mine', t.proposed_by = auth.uid(), 'canDecide', manage) order by t.created_at)
      from public.area_tasks t where t.meeting_id = m.id and t.team_id = p_team and t.status = 'proposed'
        and (manage or prod or t.proposed_by = auth.uid())), '[]'::jsonb),
    'cancelled', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'reason', t.cancel_reason, 'cancelledAt', t.cancelled_at)
        order by t.cancelled_at)
      from public.area_tasks t where t.meeting_id = m.id and t.team_id = p_team and t.status = 'cancelled'
        and (manage or prod or private.can_manage_faculties(m.org_id, p_team))), '[]'::jsonb));
end $$;
