-- Whoever loses the access to the private meeting of a team (owner_team_id) also
-- loses the notices of the answers to their own requests about it: they carry its
-- title, date and answer. Until now only «te hizo un pedido» was deleted. The
-- request and its answer are kept. Decided by the owner on 30/12/2026.
--   * private.prune_request_notices looks at both kinds, so every case that
--     already ran it (a level, a permission or a team that ends, coming back from
--     a suspension) covers the answers too. Only those of private meetings: no
--     notice of a church meeting or of a parallel program is deleted;
--   * private.take_team_off_rehearsal also runs it for whoever only had answers.
-- Not covered yet, same as «te hizo un pedido» (docs/PENDIENTES.md): losing the
-- access because an assignment, a participation or the team list changed.
-- Same bodies as 20270218132600 and 20270218141200 plus that; grants stay as they
-- were.
--
-- DELETES STORED DATA, once, at the end: the request_answered notices of private
-- meetings that their owner can no longer open. A suspended account keeps them
-- until it comes back. Old request_received notices are not touched here.
--
-- To go back: run private.prune_request_notices again from 20270218132600 and
-- private.take_team_off_rehearsal from 20270218141200. Deleted notices do not
-- come back.

-- Deletes the notices of requests, received and answered, that their owner no
-- longer reads (one person's, or the whole church's). Never of a suspended
-- account: that is undone, and a deleted notice is not.
create or replace function private.prune_request_notices(p_org uuid, p_user uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare n record; v_removed integer := 0;
begin
  for n in
    select x.id, x.user_id, r as req from public.assignment_notifications x
      join public.memberships ms on ms.org_id = x.org_id and ms.user_id = x.user_id and ms.status = 'approved'
      join public.meeting_requests r on r.org_id = x.org_id and r.meeting_id = x.meeting_id and r.id::text = x.payload_json ->> 'requestId'
     where x.kind = 'request_received' and x.org_id = p_org and (p_user is null or x.user_id = p_user)
  loop
    if not private.request_user_reads(n.req, n.user_id) then
      delete from public.assignment_notifications where id = n.id;
      v_removed := v_removed + 1;
    end if;
  end loop;
  -- An answer is only told to whoever asked, who always reads their own request
  -- unless the meeting is private and they cannot open it. Looked at by meeting
  -- and not by request: the oldest notices do not say which request they are of.
  for n in
    select x.id, x.user_id, x.meeting_id from public.assignment_notifications x
      join public.memberships ms on ms.org_id = x.org_id and ms.user_id = x.user_id and ms.status = 'approved'
      join public.meetings m on m.id = x.meeting_id and m.owner_team_id is not null
     where x.kind = 'request_answered' and x.org_id = p_org and (p_user is null or x.user_id = p_user)
  loop
    if not private.rehearsal_ok_as(n.user_id, n.meeting_id) then
      delete from public.assignment_notifications where id = n.id;
      v_removed := v_removed + 1;
    end if;
  end loop;
  return v_removed;
end $$;
revoke all on function private.prune_request_notices(uuid, uuid) from public, anon, authenticated;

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
  -- Whoever stopped seeing the rehearsal loses the notices about its requests,
  -- received and answered: they carry its title, date and text. Last, once the access is really gone.
  perform private.prune_request_notices(m.org_id, x.user_id)
     from (select distinct n.user_id from public.assignment_notifications n
            where n.meeting_id = m.id and n.kind in ('request_received', 'request_answered')) x
    where not private.rehearsal_ok_as(x.user_id, m.id);
end $function$;
revoke all on function private.take_team_off_rehearsal(uuid, boolean) from public, anon, authenticated;

-- The ones already stored, by the same rule.
do $$
declare n record;
begin
  for n in
    select x.id, x.user_id, x.meeting_id from public.assignment_notifications x
      join public.memberships ms on ms.org_id = x.org_id and ms.user_id = x.user_id and ms.status = 'approved'
      join public.meetings m on m.id = x.meeting_id and m.owner_team_id is not null
     where x.kind = 'request_answered'
  loop
    if not private.rehearsal_ok_as(n.user_id, n.meeting_id) then
      delete from public.assignment_notifications where id = n.id;
    end if;
  end loop;
end $$;
