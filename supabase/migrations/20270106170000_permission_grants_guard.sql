-- Permissions plan 10/12, stage 1: two rules that only the administration
-- screen enforced are now enforced by the database for API callers
-- (authenticated / anon):
--   1. The organization is never left without an approved org-wide administrator.
--   2. Grants derived from an area role (source = 'area_role') belong to the
--      access sync: nobody creates, edits or deletes them by hand.
-- Security-definer sync functions, cascades and service_role are not API
-- callers, so they are untouched.

-- Another approved org-wide administrator remains if the given grant goes away.
-- Security definer so the answer does not depend on what RLS lets the caller read.
-- Volatile on purpose: it must take a fresh snapshot after the advisory lock in
-- the guard below, otherwise two concurrent deletions both see the other admin.
create or replace function private.org_keeps_other_admin(p_org uuid, p_except uuid)
returns boolean language sql volatile security definer set search_path = '' as $$
  select exists(
    select 1
    from public.permission_grants g
    join public.memberships m
      on m.org_id = g.org_id and m.user_id = g.subject_user_id and m.status = 'approved'
    where g.org_id = p_org and g.permission = 'administer' and g.team_id is null and g.id <> p_except
  )
$$;
revoke all on function private.org_keeps_other_admin(uuid, uuid) from public, anon;
grant execute on function private.org_keeps_other_admin(uuid, uuid) to authenticated;

create or replace function private.guard_permission_grants()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return case tg_op when 'DELETE' then old else new end;
  end if;
  if tg_op = 'INSERT' then
    if new.source is not null then
      raise exception 'Derived grants are managed by the access sync';
    end if;
    return new;
  end if;
  if old.source is not null or (tg_op = 'UPDATE' and new.source is not null) then
    raise exception 'Derived grants are managed by the access sync';
  end if;
  if old.permission = 'administer' and old.team_id is null
     and (tg_op = 'DELETE'
          or new.permission <> 'administer' or new.team_id is not null
          or new.org_id <> old.org_id or new.subject_user_id <> old.subject_user_id)
     and not (
       -- Serialize admin removals per organization (see the helper's note).
       pg_advisory_xact_lock(hashtext('permission_grants_admin:' || old.org_id::text)) is not null
       and private.org_keeps_other_admin(old.org_id, old.id)
     ) then
    raise exception 'Cannot remove the last administrator';
  end if;
  return case tg_op when 'DELETE' then old else new end;
end $$;
revoke all on function private.guard_permission_grants() from public, anon, authenticated;

create trigger guard_permission_grants_write before insert or update or delete on public.permission_grants
  for each row execute function private.guard_permission_grants();
