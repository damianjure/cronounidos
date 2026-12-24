-- Owner decision 24/12/2026: the functions a Responsable has in the team they
-- lead (the habitual ones and the main one) are changed only by that person or
-- by Administración. Since 20270218124900 every Responsable is in their team's
-- list, so whoever assigns there could change them.
--
-- Not touched: whoever assigns keeps seeing the days a Responsable cannot, keeps
-- assigning them, and keeps changing the functions of everybody else.
--
-- No tables or data change. Reverse: put `private.can(org,'assign',team)` back in
-- the three policies (20261021165319), public.set_person_team_functions
-- (20261021171458) and public.set_primary_function (20261221090000), and drop
-- private.can_set_team_functions.

create or replace function private.can_set_team_functions(p_org uuid, p_team uuid, p_person uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(
    private.can(p_org, 'assign', p_team)
    and (
      private.can(p_org, 'administer')
      or private.my_person(p_org, p_person)
      or not exists (
        select 1 from public.area_roles ar
          join public.profiles pr on pr.org_id = ar.org_id and pr.user_id = ar.user_id
         where ar.org_id = p_org and ar.team_id = p_team
           and ar.level = 'responsible' and pr.person_id = p_person)
    ), false)
$$;
revoke all on function private.can_set_team_functions(uuid, uuid, uuid) from public, anon, authenticated;
-- The policies and set_person_team_functions run as the caller, like private.can.
grant execute on function private.can_set_team_functions(uuid, uuid, uuid) to authenticated;

alter policy team_functions_insert on public.team_member_roles
  with check (private.can_set_team_functions(org_id, team_id, person_id));
alter policy team_functions_update on public.team_member_roles
  using (private.can_set_team_functions(org_id, team_id, person_id))
  with check (private.can_set_team_functions(org_id, team_id, person_id));
alter policy team_functions_delete on public.team_member_roles
  using (private.can_set_team_functions(org_id, team_id, person_id));

-- Both functions keep their body; only the permission check changes. Running it
-- again leaves them as they are.
do $$
declare
  r record;
  def text;
begin
  for r in select * from (values
    ('public.set_person_team_functions(uuid,uuid,uuid,uuid[],uuid[])',
     $q$private.can(p_org,'assign',p_team)$q$,
     $q$private.can_set_team_functions(p_org,p_team,p_person)$q$),
    ('public.set_primary_function(uuid,uuid,uuid)',
     $q$private.can(t.org_id, 'assign', p_team)$q$,
     $q$private.can_set_team_functions(t.org_id, p_team, p_person)$q$)
  ) as v(fn, needle, replacement)
  loop
    def := pg_catalog.pg_get_functiondef(r.fn::regprocedure);
    if position(r.replacement in def) > 0 then continue; end if;
    if (length(def) - length(replace(def, r.needle, ''))) <> length(r.needle) then
      raise exception '%: the assign check must appear exactly once', r.fn;
    end if;
    execute replace(def, r.needle, r.replacement);
  end loop;
end $$;
