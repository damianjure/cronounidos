-- «Retirar la propuesta» called set_team_responsible(false), which also lowers
-- a current Responsable: from a screen opened before the person accepted, it
-- demoted them. This only cancels a pending proposal and says what it found:
-- 'withdrawn', 'accepted' (the person is already Responsable) or 'gone'
-- (declined or cancelled meanwhile). Same authority as set_team_responsible,
-- which is not redefined: «Quitar como Responsable» keeps using it.
--
-- Rollback: drop function public.withdraw_team_responsible_proposal(uuid, uuid);
create or replace function public.withdraw_team_responsible_proposal(p_team uuid, p_user uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare t public.teams;
begin
  select * into t from public.teams where id = p_team;
  if auth.uid() is null or t.id is null or p_user is null then raise exception 'Forbidden' using errcode = '42501'; end if;
  if not (private.can(t.org_id, 'administer')
          or (t.area_key is null and private.program_runs_team(t.org_id, p_team))) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  if t.area_key = 'program' then raise exception 'Forbidden' using errcode = '42501'; end if;
  -- Same lock order as respond_team_responsible: the account row, then the proposal.
  perform 1 from public.memberships where org_id = t.org_id and user_id = p_user for update;
  update public.team_responsible_proposals set status = 'cancelled', responded_at = now()
    where team_id = p_team and user_id = p_user and status = 'pending';
  if found then return 'withdrawn'; end if;
  if exists(select 1 from public.area_roles a
             where a.org_id = t.org_id and a.team_id = p_team and a.user_id = p_user and a.level = 'responsible') then
    return 'accepted';
  end if;
  return 'gone';
end $$;
revoke all on function public.withdraw_team_responsible_proposal(uuid, uuid) from public, anon;
grant execute on function public.withdraw_team_responsible_proposal(uuid, uuid) to authenticated;
