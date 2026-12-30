-- Whoever stops being part of the private meeting of a team (owner_team_id) also
-- loses the notices about its requests, received and answered: they carry its
-- title, date and text. private.prune_request_notices already did it when a team
-- was taken off, and when a level, a permission or an account changed. Now also
-- when the person leaves:
--   * a post (assignments) or a part of the program (block_participants), on
--     their own or speaking for a group (meeting_groups);
--   * the list of a team (team_memberships);
--   * the account, because it is linked to somebody else (profiles).
-- Deferred: saving the program deletes the parts and writes them again, and only
-- the access left at the end counts. A suspended account keeps them until it
-- comes back, as in the other cases. The requests and their answers are kept.
-- Additive: this migration deletes no stored notice.
--
-- To go back: drop the five request_notices_on_leave triggers and then
-- private.request_notices_on_leave().

create or replace function private.request_notices_on_leave() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_person uuid;
begin
  if tg_table_name = 'profiles' then
    perform private.prune_request_notices(old.org_id, old.user_id);
    return null;
  elsif tg_table_name = 'meeting_groups' then v_person := old.referent_person_id;
  elsif tg_table_name = 'team_memberships' then v_person := old.person_id;
  else
    -- Only a private meeting can be lost: the others end here, on every save.
    if not exists(select 1 from public.meetings m where m.id = old.meeting_id and m.owner_team_id is not null) then return null; end if;
    v_person := old.person_id;
    if tg_table_name = 'block_participants' and v_person is null then
      select g.referent_person_id into v_person from public.meeting_groups g where g.id = old.group_id;
    end if;
  end if;
  perform private.prune_request_notices(old.org_id, p.user_id)
     from public.profiles p where p.org_id = old.org_id and p.person_id = v_person;
  return null;
end $$;
revoke all on function private.request_notices_on_leave() from public, anon, authenticated;

drop trigger if exists request_notices_on_leave on public.assignments;
create constraint trigger request_notices_on_leave after delete or update of person_id, replaced_by_id on public.assignments
  deferrable initially deferred for each row execute function private.request_notices_on_leave();
drop trigger if exists request_notices_on_leave on public.block_participants;
create constraint trigger request_notices_on_leave after delete or update of person_id, group_id on public.block_participants
  deferrable initially deferred for each row execute function private.request_notices_on_leave();
drop trigger if exists request_notices_on_leave on public.meeting_groups;
create constraint trigger request_notices_on_leave after delete or update of referent_person_id on public.meeting_groups
  deferrable initially deferred for each row execute function private.request_notices_on_leave();
drop trigger if exists request_notices_on_leave on public.team_memberships;
create constraint trigger request_notices_on_leave after delete or update of team_id, person_id on public.team_memberships
  deferrable initially deferred for each row execute function private.request_notices_on_leave();
drop trigger if exists request_notices_on_leave on public.profiles;
create constraint trigger request_notices_on_leave after update of person_id on public.profiles
  deferrable initially deferred for each row when (old.person_id is not null and new.person_id is distinct from old.person_id)
  execute function private.request_notices_on_leave();
