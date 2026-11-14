-- R-20 · «Mencionar con @» offered every team of the organization. This read
-- returns only the teams whose people worked in the meeting of THIS request (the
-- same rule `@Equipo` applies when the feedback is sent). Only the person who
-- owns the request can ask. feedback_mention_options(org) stays as it was.
create function public.feedback_request_mention_options(p_request uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r private.feedback_requests;
begin
  select * into r from private.feedback_requests where id = p_request;
  if not found or r.user_id is distinct from auth.uid() or not private.is_member(r.org_id) then
    raise exception 'Forbidden';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name) order by t.name)
    from public.teams t
    where t.org_id = r.org_id
      and exists (select 1 from private.team_worked_in_meeting(r.meeting_id, t.id))), '[]'::jsonb);
end $$;
revoke all on function public.feedback_request_mention_options(uuid) from public, anon;
grant execute on function public.feedback_request_mention_options(uuid) to authenticated;
