-- R-15 · Inicio did not show the task assigned to the person. This read lists
-- only MY unfinished, active tasks (the person is an assignee) on meetings that
-- are still ahead of us (draft or published), overdue ones first. It exposes
-- nothing beyond what list_area_prep already shows the same person.
create or replace function public.my_open_tasks(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid; today date;
begin
  if auth.uid() is null or not private.is_member(p_org) then raise exception 'Forbidden'; end if;
  me := private.my_person_id(p_org);
  if me is null then return '[]'::jsonb; end if;
  today := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'taskId', t.id, 'title', t.title, 'required', t.required, 'dueDate', t.due_date,
        'overdue', t.due_date is not null and t.due_date < today,
        'meetingId', m.id, 'meetingTitle', m.title, 'meetingDate', m.date,
        'teamId', t.team_id, 'teamName', tm.name)
      order by (t.due_date is not null and t.due_date < today) desc, t.required desc, m.date, t.created_at)
    from public.area_tasks t
    join public.meetings m on m.id = t.meeting_id
    join public.teams tm on tm.id = t.team_id
    join public.area_task_assignees a on a.task_id = t.id and a.person_id = me
    where t.org_id = p_org and t.status = 'active' and not t.done
      and m.status in ('draft', 'published')
      and private.can_see_area(m.org_id, m.id, t.team_id)), '[]'::jsonb);
end $$;
revoke all on function public.my_open_tasks(uuid) from public, anon;
grant execute on function public.my_open_tasks(uuid) to authenticated;
