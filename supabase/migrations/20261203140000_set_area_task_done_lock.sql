-- set_area_task_done read the task without a lock, so a task cancelled in
-- parallel could still be marked done (it was fixed only on reactivation).
-- Lock the task row before the status is checked: a concurrent cancel commits
-- first and the check then sees «cancelled» and refuses.
-- Lock order is meeting first, then the task (the same as cancel_area_task and
-- reactivate_area_task), so the two cannot deadlock: the meeting id is read
-- without a lock, the meeting is locked by private.open_meeting, and only then
-- is the task row locked.
create or replace function public.set_area_task_done(p_task uuid, p_done boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.area_tasks; m public.meetings; mid uuid; resp uuid; resp_has_account boolean; by_prod boolean := false;
begin
  select meeting_id into mid from public.area_tasks where id = p_task;
  if mid is null or p_done is null then raise exception 'Forbidden'; end if;
  m := private.open_meeting(mid);
  select * into t from public.area_tasks where id = p_task for update;
  if t.id is null or t.status <> 'active' then raise exception 'Forbidden'; end if;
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
