-- Only Admin deactivates or deletes a team that has a Responsable, or an offer
-- to be one still waiting for an answer (owner decision, 30/12/2026). Until now
-- anybody who may edit the team could: the person kept the role, without effect.
-- A team that nobody leads keeps working as before, and so do reactivating and
-- renaming. Base teams stay locked for everybody by private.guard_base_team.
--
-- No data is touched. Same shape as private.guard_person_lifecycle.
-- Reverse: drop trigger teams_guard_led on public.teams;
--          drop function private.guard_led_team();

create or replace function private.guard_led_team()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if auth.uid() is not null
    and (tg_op = 'DELETE' or (old.active and not new.active))
    and not private.can(old.org_id, 'administer')
    and (
      exists (select 1 from public.area_roles r
               where r.org_id = old.org_id and r.team_id = old.id and r.level = 'responsible')
      or exists (select 1 from public.team_responsible_proposals p
                  where p.org_id = old.org_id and p.team_id = old.id and p.status = 'pending')
      or exists (select 1 from public.invitation_team_offers o
                  where o.org_id = old.org_id and o.team_id = old.id and o.level = 'responsible'
                    and o.status = 'pending' and (o.expires_at is null or o.expires_at > now()))
    ) then
    raise exception 'Led team is locked' using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $function$;

revoke all on function private.guard_led_team() from public, anon, authenticated;

drop trigger if exists teams_guard_led on public.teams;
create trigger teams_guard_led
  before delete or update of active on public.teams
  for each row execute function private.guard_led_team();
