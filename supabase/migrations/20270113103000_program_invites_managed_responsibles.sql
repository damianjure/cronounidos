-- Owner decision 10/12/2026 (DECISIONS.md, «Documentos sin contradicciones»):
-- the Responsable de Programa invites Responsables only where they may name
-- them (set_team_responsible): teams with program_managed, never base teams nor
-- Programa. Until now user_may_invite allowed any active team but Programa.
-- Everything else in the function is unchanged. Invitations already sent are
-- checked again when redeemed, so a pending one outside this scope is refused.
--
-- Nobody is backfilled and no data changes.
--
-- Reversion: re-create private.user_may_invite from
-- 20261114090000_invitaciones_autoridad.sql.

create or replace function private.user_may_invite(p_org uuid, p_user uuid, p_special text, p_areas jsonb, p_person uuid)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare prog uuid; n integer; ok_prog boolean := false; ok_team boolean := false; team uuid;
begin
  if p_user is null or p_areas is null or jsonb_typeof(p_areas) <> 'array' then return false; end if;
  if not exists(select 1 from public.memberships where org_id = p_org and user_id = p_user and status = 'approved') then return false; end if;
  if private.user_is_admin(p_org, p_user) then return true; end if;
  if p_special is not null and p_special <> 'consulta' then return false; end if;
  if not private.valid_area_levels(p_areas) then return false; end if;
  n := jsonb_array_length(p_areas);
  if exists(select 1 from jsonb_array_elements(p_areas) e where e ->> 'level' not in ('responsible', 'collaborator')) then return false; end if;
  if (select count(*) from jsonb_array_elements(p_areas) e join public.teams t on t.id = (e ->> 'team')::uuid and t.org_id = p_org and t.active) <> n then return false; end if;
  select id into prog from public.teams where org_id = p_org and area_key = 'program';
  if prog is not null and exists(select 1 from public.area_roles where org_id = p_org and user_id = p_user and team_id = prog and level = 'responsible') then
    ok_prog := not exists(select 1 from jsonb_array_elements(p_areas) e
                           where e ->> 'level' = 'responsible'
                             and not exists(select 1 from public.teams t
                                             where t.org_id = p_org and t.id = (e ->> 'team')::uuid
                                               and t.program_managed and t.area_key is null));
  end if;
  if p_special is null and n = 1 and p_areas -> 0 ->> 'level' = 'collaborator' then
    team := (p_areas -> 0 ->> 'team')::uuid;
    ok_team := team is distinct from prog
      and exists(select 1 from public.area_roles where org_id = p_org and user_id = p_user and team_id = team and level = 'responsible')
      and (p_person is null or exists(select 1 from public.team_memberships where org_id = p_org and team_id = team and person_id = p_person));
  end if;
  return ok_prog or ok_team;
end $$;
