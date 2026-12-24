-- Closes the paths 20270218124850 left open: a row that exists only because the
-- person led the team must not outlive that reason nor become an ordinary one.
--
-- * Stepping down from Responsable to Integrante keeps the mark. Before this
--   batch that person was not listed at all, so nobody gains their private data
--   or their days, and the row still leaves with the role. Saving the person as
--   Integrante (a new role, or adding them to the team) makes it ordinary, as
--   it always did.
-- * When an account changes its linked person, or loses it, the row of the
--   previous person leaves too.
-- * The API cannot move a marked row to another person or team.
-- Reverse: put back both functions from 20270218124850 and drop
-- drop_stale_lead_rows, lead_row_follows_link and its two triggers.

-- Marked rows of one person in teams where no account linked to them has a role.
create or replace function private.drop_stale_lead_rows(p_org uuid, p_person uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.team_memberships tm
   where tm.org_id = p_org and tm.person_id = p_person and tm.by_lead_role
     and not exists (
       select 1 from public.profiles pr
         join public.area_roles ar on ar.org_id = pr.org_id and ar.user_id = pr.user_id
        where pr.org_id = tm.org_id and pr.person_id = tm.person_id and ar.team_id = tm.team_id)
$$;
revoke all on function private.drop_stale_lead_rows(uuid, uuid) from public, anon, authenticated;

create or replace function private.lead_row_follows_role() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  r public.area_roles := case when tg_op = 'DELETE' then old else new end;
  v_person uuid;
begin
  select pr.person_id into v_person from public.profiles pr
   where pr.org_id = r.org_id and pr.user_id = r.user_id;
  if v_person is null then return null; end if;
  perform private.drop_stale_lead_rows(r.org_id, v_person);
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and old.level = 'responsible') then return null; end if;
  -- Only the final role counts: a save rewrites every one.
  if exists (select 1 from public.area_roles ar
              where ar.org_id = r.org_id and ar.user_id = r.user_id
                and ar.team_id = r.team_id and ar.level = 'collaborator') then
    update public.team_memberships tm set by_lead_role = false
     where tm.org_id = r.org_id and tm.team_id = r.team_id and tm.person_id = v_person and tm.by_lead_role;
  end if;
  return null;
end $$;

create or replace function private.lead_row_follows_link() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.drop_stale_lead_rows(old.org_id, old.person_id);
  return null;
end $$;
revoke all on function private.lead_row_follows_link() from public, anon, authenticated;
drop trigger if exists lead_row_follows_link on public.profiles;
create constraint trigger lead_row_follows_link after update of person_id on public.profiles
  deferrable initially deferred
  for each row when (old.person_id is not null and new.person_id is distinct from old.person_id)
  execute function private.lead_row_follows_link();
drop trigger if exists lead_row_follows_profile on public.profiles;
create constraint trigger lead_row_follows_profile after delete on public.profiles
  deferrable initially deferred
  for each row when (old.person_id is not null)
  execute function private.lead_row_follows_link();

create or replace function private.keep_lead_mark() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') then
    if old.by_lead_role and (new.person_id, new.team_id, new.org_id)
        is distinct from (old.person_id, old.team_id, old.org_id) then
      raise exception 'Forbidden' using errcode = '42501';
    end if;
    new.by_lead_role := old.by_lead_role;
  end if;
  return new;
end $$;
