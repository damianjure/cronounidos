-- A team Responsable adds a person to their OWN team's list.
-- create_directory_person needs the organization-wide 'assign' permission, which a
-- Responsable does not hold. This function needs 'assign' ON THE TEAM and does
-- two things only: a person (active, no contacts, no private data) and that
-- person's membership in that team. No access, no account, no functions: the
-- invitation is a separate step under private.user_may_invite, unchanged.
--  * Never Programa unless the caller is Administración (a Programa person
--    derives global permissions elsewhere; Responsable de Programa uses Personas).
--  * A duplicate (same full name ignoring case/accents, or same contact email
--    in the organization) is refused with 'Duplicate' unless p_allow_duplicate.
--    Only that fact is revealed, never who or where.
create or replace function public.create_team_person(
  p_org uuid, p_team uuid, p_first text, p_last text,
  p_email text default null, p_allow_duplicate boolean default false
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  f text := btrim(coalesce(p_first, '')); l text := btrim(coalesce(p_last, ''));
  e text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v uuid; key text; area text;
begin
  if auth.uid() is null or not private.can(p_org, 'assign', p_team) then raise exception 'Forbidden'; end if;
  select area_key into area from public.teams where org_id = p_org and id = p_team and active;
  if not found then raise exception 'Invalid team'; end if;
  if area = 'program' and not private.user_is_admin(p_org, auth.uid()) then raise exception 'Forbidden'; end if;
  if length(f) not between 1 and 100 or length(l) not between 1 and 100 then raise exception 'Invalid person'; end if;
  if e is not null and (length(e) > 254 or e !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') then raise exception 'Invalid email'; end if;
  if not coalesce(p_allow_duplicate, false) then
    key := regexp_replace(translate(lower(f || ' ' || l), 'áéíóúüñ', 'aeiouun'), '\s+', ' ', 'g');
    if exists(
      select 1 from public.people p
      where p.org_id = p_org
        and regexp_replace(translate(lower(p.first_name || ' ' || p.last_name), 'áéíóúüñ', 'aeiouun'), '\s+', ' ', 'g') = key
    ) or (e is not null and exists(
      select 1 from public.person_contacts c where c.org_id = p_org and lower(c.email) = e
    )) then raise exception 'Duplicate'; end if;
  end if;
  insert into public.people(org_id, first_name, last_name) values (p_org, f, l) returning id into v;
  insert into public.team_memberships(org_id, team_id, person_id) values (p_org, p_team, v);
  return v;
end $$;
revoke all on function public.create_team_person(uuid, uuid, text, text, text, boolean) from public, anon;
grant execute on function public.create_team_person(uuid, uuid, text, text, text, boolean) to authenticated;
