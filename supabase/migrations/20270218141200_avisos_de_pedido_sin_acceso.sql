-- Two ways somebody without access to the private meeting of a team
-- (owner_team_id) kept or got a notice about a request, with its title, date and
-- text:
--   * taking an invited team off the rehearsal left its Responsable the
--     «te hizo un pedido» notices, although list_requests already hid the
--     request. Now private.prune_request_notices runs for whoever had one of that
--     meeting and can no longer open it. A suspended account keeps them until it
--     comes back, as in the other cases (request_notices_on_return);
--   * answer_request told the answer to the sender without looking at whether they
--     may still open the private meeting. Now it does, by the same rule as
--     private.request_user_reads.
-- Same bodies as 20270218124100 and 20270218132600 plus that; grants stay as they
-- were. Additive: this migration deletes no stored notice.
--
-- To go back: run private.take_team_off_rehearsal again from 20270218124100 and
-- public.answer_request from 20270218132600. Notices already deleted do not
-- come back.

create or replace function private.take_team_off_rehearsal(p_invitation uuid, p_declined boolean)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  inv public.rehearsal_invitations; m public.meetings; t public.area_tasks; a record;
  v_reason text := case when p_declined then 'El equipo no va en la fecha nueva' else 'Equipo retirado del ensayo' end;
begin
  select * into strict inv from public.rehearsal_invitations where id = p_invitation;
  select * into strict m from public.meetings where id = inv.meeting_id;
  update public.rehearsal_invitations set status = 'withdrawn', withdrawn_by = auth.uid(), withdrawn_at = clock_timestamp(), reconfirm_from = null
   where id = inv.id;
  insert into public.rehearsal_invitation_events(org_id, meeting_id, invitation_id, team_id, event, actor_user_id, details)
  values (inv.org_id, inv.meeting_id, inv.id, inv.team_id, 'withdrawn', auth.uid(),
    jsonb_build_object('invitedAt', inv.invited_at, 'acceptedAt', inv.responded_at, 'acceptedBy', inv.responded_by));
  -- Notices first, while the assignments still name their people.
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select distinct m.org_id, x.user_id, m.id, 'rehearsal_team_withdrawn'::public.assignment_notice_kind,
    jsonb_build_object('title', m.title, 'date', m.date::text, 'team', (select name from public.teams where id = inv.team_id))
      || case when p_declined then jsonb_build_object('declined', true) else '{}'::jsonb end
  from (
    select ar.user_id from public.area_roles ar where ar.org_id = inv.org_id and ar.team_id = inv.team_id and ar.level = 'responsible'
    union
    -- The team that invited has to know that the other one is not coming.
    select ar.user_id from public.area_roles ar where p_declined and ar.org_id = inv.org_id and ar.team_id = m.owner_team_id and ar.level = 'responsible'
    union
    select pr.user_id from public.assignments asg
      join public.profiles pr on pr.person_id = asg.person_id and pr.org_id = asg.org_id
      left join public.meeting_required_positions pos on pos.id = asg.position_id
      where asg.meeting_id = m.id and coalesce(asg.team_id, pos.team_id) = inv.team_id and asg.replaced_by_id is null and asg.status <> 'unavailable'
  ) x
  -- Whoever does it already knows.
  where x.user_id is distinct from auth.uid()
    and exists (select 1 from public.memberships ms where ms.org_id = m.org_id and ms.user_id = x.user_id and ms.status = 'approved');
  for a in
    select asg.id from public.assignments asg
    left join public.meeting_required_positions pos on pos.id = asg.position_id
    where asg.meeting_id = m.id and asg.replaced_by_id is null and asg.status <> 'unavailable'
      and coalesce(asg.team_id, pos.team_id) = inv.team_id
  loop
    update public.assignments set status = 'unavailable', responded_at = clock_timestamp() where id = a.id;
  end loop;
  for t in
    select * from public.area_tasks k where k.meeting_id = m.id and k.team_id = inv.team_id
      and k.status in ('active', 'proposed') for update
  loop
    update public.area_tasks set status = 'cancelled', cancel_reason = v_reason,
      cancelled_at = clock_timestamp(), cancelled_by = auth.uid() where id = t.id;
    perform private.log_task_event(t, 'cancelled', v_reason);
  end loop;
  update public.meetings set version = version + 1 where id = m.id;
  -- Whoever stopped seeing the rehearsal loses the requests about it in Bandeja:
  -- they carry its title, date and text. Last, once the access is really gone.
  perform private.prune_request_notices(m.org_id, x.user_id)
     from (select distinct n.user_id from public.assignment_notifications n
            where n.meeting_id = m.id and n.kind = 'request_received') x
    where not private.rehearsal_ok_as(x.user_id, m.id);
end $function$;
revoke all on function private.take_team_off_rehearsal(uuid, boolean) from public, anon, authenticated;

create or replace function public.answer_request(p_request uuid, p_text text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.meeting_requests;
begin
  select * into r from public.meeting_requests where id = p_request for update;
  if r.id is null or not private.is_member(r.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  -- Admin answers for a team, but the request of a post is only for whoever it
  -- was addressed to. The meeting, as in list_requests: only if they may open it.
  if not coalesce((exists(select 1 from private.request_audience(r) a where a.user_id = auth.uid())
        or (r.to_team is not null and not r.about_post and private.can(r.org_id, 'administer')))
      and exists(select 1 from public.meetings m where m.id = r.meeting_id
                  and (m.owner_team_id is null or private.rehearsal_ok(m.id))), false) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  if private.request_outcome(r) <> 'pending' then raise exception 'Already answered' using errcode = 'CU406'; end if;
  if length(btrim(coalesce(p_text, ''))) not between 1 and 2000 then raise exception 'Invalid text'; end if;
  update public.meeting_requests set state = 'answered', answer = btrim(p_text), answered_by = auth.uid(), answered_at = now() where id = r.id returning * into r;
  -- The answer is stored either way; its notice tells the title, the date and the
  -- answer, so about a private meeting only to a sender who may still open it.
  -- The others, parallel programs included, stay as in list_requests.
  if exists(select 1 from public.meetings m where m.id = r.meeting_id
             and (m.owner_team_id is null or private.rehearsal_ok_as(r.sender_user, m.id))) then
    perform private.request_notice(r, 'request_answered', array[r.sender_user], private.person_label(r.org_id, auth.uid()));
  end if;
end $$;
revoke all on function public.answer_request(uuid, text) from public, anon;
grant execute on function public.answer_request(uuid, text) to authenticated;
