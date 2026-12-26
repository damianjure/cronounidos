-- A meeting that changes day asks again, decided by the owner on 22/12/2026
-- (docs/DECISIONS.md, «Cinco decisiones antes de los testers»).
--
-- 1. Rehearsals: a team that had accepted keeps its access, but its Responsable
--    has to answer for the new day. `reconfirm_from` holds the day they had said
--    yes to; while it is set the invitation is open again. The status stays
--    'accepted', so every rule that reads it (who sees the rehearsal, who can be
--    assigned) goes on as before until they answer.
-- 2. Saying no at that point is leaving the rehearsal: same effects as «Retirar
--    equipo» (people freed and told, tasks cancelled).
-- 3. Parallel programs of the same day move with their main meeting. The normal
--    rule for a new date then puts their confirmed people back to «pendiente».
-- A new time on the same day asks nothing.

alter table public.rehearsal_invitations add column if not exists reconfirm_from date;
comment on column public.rehearsal_invitations.reconfirm_from is
  'Day the team had accepted, set when the rehearsal moved to another day and the answer is needed again.';

create or replace function private.reopen_rehearsal_invitations()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if exists (select 1 from public.meeting_live_state
              where meeting_id = new.id and status in ('running', 'interrupted')) then
    return null;
  end if;
  -- Back to the day they had accepted: there is nothing left to ask.
  update public.rehearsal_invitations
     set reconfirm_from = nullif(coalesce(reconfirm_from, old.date), new.date)
   where meeting_id = new.id and status = 'accepted';
  return null;
end $function$;
revoke all on function private.reopen_rehearsal_invitations() from public, anon, authenticated;
create or replace trigger reopen_rehearsal_invitations after update of date on public.meetings
for each row when (old.date is distinct from new.date and new.owner_team_id is not null
  and new.status not in ('finished', 'cancelled'))
execute function private.reopen_rehearsal_invitations();

-- What leaving a rehearsal does, shared by the owner («Retirar equipo») and by
-- the invited team when it says no to the new day. The callers check who asks,
-- lock the meeting and the invitation, and check that the meeting is open.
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
end $function$;
revoke all on function private.take_team_off_rehearsal(uuid, boolean) from public, anon, authenticated;

create or replace function public.withdraw_rehearsal_team(p_invitation uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  inv public.rehearsal_invitations; m public.meetings; u uuid;
begin
  select meeting_id into strict u from public.rehearsal_invitations where id = p_invitation;
  if auth.uid() is null or not private.rehearsal_owner_manager(u) then raise exception 'Forbidden' using errcode = '42501'; end if;
  select * into m from public.meetings where id = u for update;
  select * into inv from public.rehearsal_invitations where id = p_invitation for update;
  if inv.status <> 'accepted' then raise exception 'Only accepted' using errcode = 'CU514'; end if;
  if m.status in ('finished', 'cancelled') or m.date < current_date then raise exception 'Meeting closed' using errcode = 'CU002'; end if;
  if exists (select 1 from public.meeting_live_state s where s.meeting_id = m.id and s.status = 'running') then
    raise exception 'Meeting is live' using errcode = 'CU513';
  end if;
  perform private.take_team_off_rehearsal(inv.id, false);
end $function$;

-- `p_date` is the day the person was looking at: an answer never counts for a
-- day they did not see. Optional, so the version already published keeps working.
drop function if exists public.respond_rehearsal_invitation(uuid, boolean);
create or replace function public.respond_rehearsal_invitation(p_invitation uuid, p_accept boolean, p_date date default null)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare inv public.rehearsal_invitations; m public.meetings;
begin
  select * into inv from public.rehearsal_invitations where id = p_invitation;
  if inv.id is null or auth.uid() is null or not private.is_responsible_of(inv.org_id, inv.team_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  -- Meeting first, then invitation: the order every other writer uses.
  select * into m from public.meetings where id = inv.meeting_id for update;
  select * into inv from public.rehearsal_invitations where id = p_invitation for update;
  if inv.status <> 'pending' and (inv.status <> 'accepted' or inv.reconfirm_from is null) then raise exception 'Not pending' using errcode = 'CU012'; end if;
  if m.status in ('finished', 'cancelled') then raise exception 'Meeting closed' using errcode = 'CU002'; end if;
  if p_date is not null and p_date <> m.date then raise exception 'Version conflict' using errcode = 'CU001'; end if;
  if inv.status = 'accepted' and m.date < current_date then raise exception 'Meeting closed' using errcode = 'CU002'; end if;
  if inv.status = 'accepted' and not p_accept then
    if exists (select 1 from public.meeting_live_state s where s.meeting_id = m.id and s.status = 'running') then
      raise exception 'Meeting is live' using errcode = 'CU513';
    end if;
    -- Who answers is about to lose the rehearsal, and the assignment notices are
    -- worked out with their access when the transaction ends: everybody else
    -- would look removed. Work them out now and skip that second round.
    perform private.reconcile_assignment_notices(m.id);
    perform set_config('crono.notice_reconciled',
      coalesce(current_setting('crono.notice_reconciled', true), '') || m.id::text || ',', true);
    perform private.take_team_off_rehearsal(inv.id, true);
    return;
  end if;
  update public.rehearsal_invitations set status = case when p_accept then 'accepted' else 'rejected' end, reconfirm_from = null, responded_by = auth.uid(), responded_at = now() where id = inv.id;
end $function$;

revoke all on function public.respond_rehearsal_invitation(uuid, boolean, date) from public, anon;
grant execute on function public.respond_rehearsal_invitation(uuid, boolean, date) to authenticated;

-- New last column in both readers; a changed result type needs a drop.
drop function if exists public.my_rehearsal_invitations();
create function public.my_rehearsal_invitations()
returns table(invitation_id uuid, meeting_id uuid, title text, date date, start_local_time time without time zone, owner_team_name text, team_name text, previous_date date)
language sql
stable security definer
set search_path to ''
as $function$
  select i.id, m.id, m.title, m.date, m.start_local_time, ot.name, t.name, i.reconfirm_from
  from public.rehearsal_invitations i join public.meetings m on m.id = i.meeting_id
  join public.teams t on t.id = i.team_id join public.teams ot on ot.id = m.owner_team_id
  where auth.uid() is not null and (i.status = 'pending' or (i.status = 'accepted' and i.reconfirm_from is not null))
    and m.status not in ('finished', 'cancelled') and m.date >= current_date
    and private.is_responsible_of(i.org_id, i.team_id)
  order by m.date, m.start_local_time
$function$;
revoke all on function public.my_rehearsal_invitations() from public, anon;
grant execute on function public.my_rehearsal_invitations() to authenticated;

drop function if exists public.rehearsal_invitations_for(uuid);
create function public.rehearsal_invitations_for(p_meeting uuid)
returns table(invitation_id uuid, team_id uuid, team_name text, status text, invited_at timestamp with time zone, responded_at timestamp with time zone, responded_by_name text, previous_date date)
language plpgsql
stable security definer
set search_path to ''
as $function$
begin
  if auth.uid() is null or not (private.rehearsal_owner_manager(p_meeting) or exists(select 1 from public.meetings m where m.id = p_meeting and private.in_team(m.org_id, m.owner_team_id))) then raise exception 'Forbidden' using errcode = '42501'; end if;
  return query select i.id, i.team_id, t.name, i.status, i.invited_at, i.responded_at, (select pr.display_name from public.profiles pr where pr.user_id = i.responded_by), i.reconfirm_from
    from public.rehearsal_invitations i join public.teams t on t.id = i.team_id where i.meeting_id = p_meeting order by i.invited_at;
end $function$;
revoke all on function public.rehearsal_invitations_for(uuid) from public, anon;
grant execute on function public.rehearsal_invitations_for(uuid) to authenticated;

-- A published version stays frozen, except for the day of a parallel program
-- that follows its main meeting: only the day may change, only to the main
-- meeting's day, and the start is the same time on it.
create or replace function private.freeze_revision()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  if old.published_at is null then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'UPDATE'
    and to_jsonb(new) - 'local_date' - 'scheduled_start' = to_jsonb(old) - 'local_date' - 'scheduled_start'
    and exists (
      select 1 from public.meetings m join public.meetings p on p.id = m.parent_meeting_id
      where m.id = old.meeting_id and m.published_revision_id = old.id and p.date = new.local_date
        and new.scheduled_start = (new.local_date + coalesce(new.start_local_time, m.start_local_time)) at time zone new.timezone)
  then
    return new;
  end if;
  raise exception 'Published revision is immutable';
end $function$;

create or replace function private.move_parallel_programs()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare c public.meetings;
begin
  if exists (select 1 from public.meeting_live_state
              where meeting_id = new.id and status in ('running', 'interrupted')) then
    return null;
  end if;
  for c in
    select * from public.meetings k
    where k.parent_meeting_id = new.id and k.date = old.date
      and k.status not in ('finished', 'cancelled')
      and not exists (select 1 from public.meeting_live_state s where s.meeting_id = k.id)
    order by k.id for update
  loop
    update public.meeting_revisions r
       set local_date = new.date,
           scheduled_start = (new.date + coalesce(r.start_local_time, c.start_local_time)) at time zone r.timezone
     where r.id in (c.published_revision_id, c.draft_revision_id)
       and coalesce(r.local_date, old.date) = old.date;
    -- The content sent to review is the same: the version moves with it.
    update private.meeting_reviews set submitted_version = submitted_version + 1
     where meeting_id = c.id and status = 'pending' and submitted_version = c.version;
    -- `status = status` makes the assignment notices look at the new day.
    update public.meetings set date = new.date, version = version + 1, status = status
     where id = c.id;
    -- Reminders already queued carried the old day.
    delete from public.assignment_notifications n
     where n.org_id = c.org_id and n.meeting_id = c.id
       and n.kind::text in ('reminder_pending', 'planner_unsure_pending')
       and n.payload_json ->> 'date' is distinct from new.date::text;
  end loop;
  return null;
end $function$;
revoke all on function private.move_parallel_programs() from public, anon, authenticated;
create or replace trigger move_parallel_programs after update of date on public.meetings
for each row when (old.date is distinct from new.date and new.parent_meeting_id is null
  and new.owner_team_id is null and new.status not in ('finished', 'cancelled'))
execute function private.move_parallel_programs();
