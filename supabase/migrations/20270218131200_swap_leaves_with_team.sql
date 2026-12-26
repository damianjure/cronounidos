-- A pending swap request stops being pending when a person in it leaves the
-- team (owner decision 26/12/2026): decide_swap could only answer «Swap is
-- stale». It becomes `cancelled` when
--   * the proposed person is no longer on the team, or
--   * the post was left as «No puedo» and whoever had it can no longer hand it
--     over: off the team, or the team off that rehearsal.
-- A request that can still be approved is not touched (a person who is off the
-- list but still holds the post can be replaced).
-- The checks run at the end of the transaction, so a row deleted and written
-- again in one save cancels nothing. The last statement cleans up, once, the
-- rows already in that state.
-- Reverse: drop the three triggers and both functions. Re-runnable.
create or replace function private.cancel_left_swaps(target_org uuid default null) returns void
language sql security definer set search_path = '' as $$
  update public.swap_requests r set status = 'cancelled', decided_at = clock_timestamp()
  from public.assignments a
  where r.status = 'pending' and a.id = r.assignment_id
    and (target_org is null or r.org_id = target_org)
    and (not exists (
        select 1 from public.team_memberships tm
        where tm.org_id = r.org_id and tm.team_id = r.team_id
          and tm.person_id = r.proposed_person_id)
      or (a.status = 'unavailable' and (
        not exists (
          select 1 from public.team_memberships tm
          where tm.org_id = r.org_id and tm.team_id = r.team_id
            and tm.person_id = a.person_id)
        or exists (
          select 1 from public.rehearsal_invitations i
          where i.meeting_id = r.meeting_id and i.team_id = r.team_id
            and i.status = 'withdrawn'))))
$$;
revoke all on function private.cancel_left_swaps(uuid) from public, anon, authenticated;

create or replace function private.swaps_follow_team() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.cancel_left_swaps(coalesce(new.org_id, old.org_id));
  return null;
end $$;
revoke all on function private.swaps_follow_team() from public, anon, authenticated;

drop trigger if exists swap_leaves_with_team on public.team_memberships;
create constraint trigger swap_leaves_with_team
  after delete or update of team_id, person_id on public.team_memberships
  deferrable initially deferred
  for each row execute function private.swaps_follow_team();

drop trigger if exists swap_leaves_with_rehearsal on public.rehearsal_invitations;
create constraint trigger swap_leaves_with_rehearsal
  after update of status on public.rehearsal_invitations
  deferrable initially deferred
  for each row when (new.status = 'withdrawn' and old.status is distinct from 'withdrawn')
  execute function private.swaps_follow_team();

-- Somebody already off the list who still held the post and now answers
-- «No puedo».
drop trigger if exists swap_leaves_with_answer on public.assignments;
create constraint trigger swap_leaves_with_answer
  after update of status on public.assignments
  deferrable initially deferred
  for each row when (new.status = 'unavailable' and old.status is distinct from 'unavailable')
  execute function private.swaps_follow_team();

select private.cancel_left_swaps();
