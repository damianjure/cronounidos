-- Stepping down from Responsable to Integrante never listed anybody. Since
-- 20270218124900 the trigger also runs on a level change, so a Responsable who
-- was not listed (suspended when it was applied, then approved again) would get
-- an ordinary row on stepping down, with the access that brings.
-- Reverse: put back the function from 20270206100200.
create or replace function private.team_list_follows_role() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.level = 'responsible' and new.level = 'collaborator' then
    return null;
  end if;
  perform private.sync_member_team_list(new.org_id, new.user_id, new.team_id);
  return null;
end $$;
