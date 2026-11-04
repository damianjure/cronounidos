-- Slice 1 follow-up · Audit lock. stamp_team_membership only runs on INSERT, so
-- anyone allowed to UPDATE a team_memberships row (assign) could rewrite
-- added_by / added_at and erase who added whom. For API callers an UPDATE now
-- keeps the stored values, whatever the statement sends (same "force the value"
-- approach as the insert stamp). Other columns update as before.
-- auth.uid() is null in system context (migrations, service role): nothing is
-- blocked there.

create function private.keep_team_membership_audit() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null then
    new.added_by := old.added_by;
    new.added_at := old.added_at;
  end if;
  return new;
end $$;
revoke all on function private.keep_team_membership_audit() from public, anon;
create trigger keep_team_membership_audit before update on public.team_memberships
  for each row execute function private.keep_team_membership_audit();
