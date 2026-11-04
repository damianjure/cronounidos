-- Slice 1 · Team protection. A base team (one with an area_key) cannot be
-- renamed, archived, re-keyed or deleted, and area_key is assigned only by
-- Admin, once. team_memberships records who added each person.
-- auth.uid() is null in system context (migrations, service role): the guards
-- do not block anything there. Anonymous API calls never reach these triggers
-- because anon has no grants on the tables.

alter table public.team_memberships
  add column added_by uuid references auth.users(id) on delete set null,
  add column added_at timestamptz;

-- Existing rows stay null (no retroactive default). For API callers added_by is
-- always the caller, whatever the insert says; system inserts keep what they send.
create function private.stamp_team_membership() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null then new.added_by := auth.uid(); end if;
  new.added_at := now();
  return new;
end $$;
revoke all on function private.stamp_team_membership() from public, anon;
create trigger stamp_team_membership before insert on public.team_memberships
  for each row execute function private.stamp_team_membership();

-- Fires after default_area_key (triggers run by name), so a standard name has
-- already received its key when the INSERT check runs.
create function private.guard_base_team() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    if old.area_key is not null then
      raise exception 'Base team is locked' using errcode = '42501';
    end if;
    return old;
  end if;

  if tg_op = 'INSERT' then
    if new.area_key is distinct from private.area_key_for(new.name)
       and new.area_key is not null
       and not private.can(new.org_id, 'administer') then
      raise exception 'Base team is locked' using errcode = '42501';
    end if;
    return new;
  end if;

  -- UPDATE
  if new.area_key is distinct from old.area_key then
    if old.area_key is not null or new.area_key is null
       or not private.can(old.org_id, 'administer') then
      raise exception 'Base team is locked' using errcode = '42501';
    end if;
  elsif old.area_key is not null
        and (new.name is distinct from old.name or new.active is distinct from old.active) then
    raise exception 'Base team is locked' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function private.guard_base_team() from public, anon;
create trigger guard_base_team before insert or update or delete on public.teams
  for each row execute function private.guard_base_team();
