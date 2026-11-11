-- V2 etapa 7: endurecimiento de «Me encargo» tras la revisión de seguridad.
-- 1) claim/release toman primero la reunión y después la tarea, como
--    save_area_task, para no entrar en deadlock con un guardado del Responsable.
-- 2) «claimable» solo en reuniones publicadas (las terminadas se leen, no se toman).
-- 3) responsible_name es null si nadie se encarga.
create or replace function public.meeting_tasks_for_me(p_meeting uuid)
returns table (
  task_id uuid, team_id uuid, team_name text, title text, required boolean,
  done boolean, responsible_name text, mine boolean, claimable boolean
) language sql stable security definer set search_path = '' as $$
  select k.id, k.team_id, t.name, k.title, k.required, k.done,
    nullif(btrim(concat(pe.first_name, ' ', pe.last_name)), ''),
    coalesce(r.person_id = private.my_person_id(k.org_id), false),
    r.person_id is null and not k.done and m.status = 'published'
  from public.area_tasks k
  join public.meetings m on m.id = k.meeting_id and m.org_id = k.org_id
  join public.teams t on t.id = k.team_id and t.org_id = k.org_id
  left join public.area_task_assignees r on r.task_id = k.id and r.is_responsible
  left join public.people pe on pe.id = r.person_id and pe.org_id = r.org_id
  where k.meeting_id = p_meeting and k.status = 'active'
    and m.status in ('published', 'finished')
    and auth.uid() is not null and private.is_member(k.org_id)
    and exists (
      select 1 from public.team_memberships tm
      where tm.org_id = k.org_id and tm.team_id = k.team_id
        and tm.person_id = private.my_person_id(k.org_id))
  order by k.required desc, k.title, k.id
$$;

create or replace function public.claim_area_task(p_task uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  t public.area_tasks;
  m public.meetings;
  me uuid;
  mid uuid;
begin
  select meeting_id into mid from public.area_tasks where id = p_task;
  if mid is null or auth.uid() is null then raise exception 'Forbidden'; end if;
  m := private.open_meeting(mid);
  select * into t from public.area_tasks where id = p_task for update;
  if t.id is null or t.status <> 'active' then raise exception 'Forbidden'; end if;
  me := private.my_person_id(t.org_id);
  if m.status <> 'published' or me is null or not exists (
    select 1 from public.team_memberships tm
    where tm.org_id = t.org_id and tm.team_id = t.team_id and tm.person_id = me) then
    raise exception 'Forbidden';
  end if;
  if t.done or exists (
    select 1 from public.area_task_assignees a
    where a.task_id = t.id and a.is_responsible) then
    raise exception 'Already taken';
  end if;
  insert into public.area_task_assignees (task_id, org_id, person_id, is_responsible, claimed)
  values (t.id, t.org_id, me, true, true)
  on conflict (task_id, person_id)
    do update set is_responsible = true, claimed = true;
end
$$;

create or replace function public.release_area_task(p_task uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  t public.area_tasks;
  me uuid;
  mid uuid;
begin
  select meeting_id into mid from public.area_tasks where id = p_task;
  if mid is null or auth.uid() is null then raise exception 'Forbidden'; end if;
  perform private.open_meeting(mid);
  select * into t from public.area_tasks where id = p_task for update;
  if t.id is null then raise exception 'Forbidden'; end if;
  me := private.my_person_id(t.org_id);
  if me is null or not exists (
    select 1 from public.area_task_assignees a
    where a.task_id = t.id and a.person_id = me and a.is_responsible and a.claimed) then
    raise exception 'Forbidden';
  end if;
  delete from public.area_task_assignees where task_id = t.id and person_id = me;
  update public.area_tasks
     set done = false, done_at = null, done_by = null,
         done_by_production = false, updated_at = now()
   where id = t.id and done;
end
$$;
