-- E18 T2 · rls-reviewer fixes.
-- (1) The accounts told about «necesita responsable» are the ones who can act:
--     the team Responsable; without one, Administración and, only when Programa
--     runs the team (program_managed), the Responsable de Programa (aligned with
--     private.can_manage_faculties).
-- (2) A finished task cannot be given up or offered.

create or replace function private.team_managers(p_org uuid, p_team uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  with resp as (
    select a.user_id from public.area_roles a where a.org_id = p_org and a.team_id = p_team and a.level = 'responsible')
  select user_id from resp
  union
  select g.subject_user_id from public.permission_grants g
    where g.org_id = p_org and g.permission = 'administer' and g.team_id is null and g.subject_user_id is not null
      and not exists(select 1 from resp)
  union
  select a.user_id from public.area_roles a join public.teams pt on pt.id = a.team_id and pt.org_id = a.org_id
    where a.org_id = p_org and a.level = 'responsible' and pt.area_key = 'program' and pt.active
      and not exists(select 1 from resp)
      and exists(select 1 from public.teams t where t.id = p_team and t.org_id = p_org and t.active and t.program_managed and t.area_key is distinct from 'program')
$$;

create or replace function public.task_cant_do(p_task uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.area_tasks; m public.meetings; mid uuid; me uuid; r text := nullif(btrim(coalesce(p_reason, '')), ''); u uuid;
begin
  select meeting_id into mid from public.area_tasks where id = p_task;
  if mid is null or auth.uid() is null then raise exception 'Forbidden'; end if;
  m := private.open_meeting(mid);
  select * into t from public.area_tasks where id = p_task for update;
  if t.id is null or t.status <> 'active' or t.done then raise exception 'Forbidden'; end if;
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

create or replace function public.propose_task_responsible(p_task uuid, p_person uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare t public.area_tasks; m public.meetings; mid uuid; hid uuid; target uuid;
begin
  select meeting_id into mid from public.area_tasks where id = p_task;
  if mid is null or auth.uid() is null then raise exception 'Forbidden'; end if;
  m := private.open_meeting(mid);
  select * into t from public.area_tasks where id = p_task for update;
  if t.id is null or t.status <> 'active' or t.done then raise exception 'Forbidden'; end if;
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
