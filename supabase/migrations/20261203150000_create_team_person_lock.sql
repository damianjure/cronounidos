-- DB-7: create_team_person checked for a duplicate and then inserted without any
-- lock, so a double tap (two concurrent calls) created two people with the same
-- name. A transaction-scoped advisory lock on (organization, normalized name)
-- makes the second call wait for the first and then refuse it as 'Duplicate'.
-- Only this lock is added; the body, grants and every other rule are unchanged.
-- (The contact-email match still only sees people the caller can see: that is
-- the documented privacy rule, not a defect.)
create or replace function public.create_team_person(
  p_org uuid, p_team uuid, p_first text, p_last text,
  p_email text default null, p_allow_duplicate boolean default false
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  f text := btrim(coalesce(p_first, '')); l text := btrim(coalesce(p_last, ''));
  e text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v uuid; key text; area text;
begin
  -- «assign» on the team is not enough (an Integrante can be given it): only the
  -- team's Responsable or Administración adds people here.
  if auth.uid() is null or not private.can(p_org, 'assign', p_team) or not private.can_manage_area(p_org, p_team) then raise exception 'Forbidden'; end if;
  select area_key into area from public.teams where org_id = p_org and id = p_team and active;
  if not found then raise exception 'Invalid team'; end if;
  if area = 'program' and not private.user_is_admin(p_org, auth.uid()) then raise exception 'Forbidden'; end if;
  if length(f) not between 1 and 100 or length(l) not between 1 and 100 then raise exception 'Invalid person'; end if;
  if e is not null and (length(e) > 254 or e !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') then raise exception 'Invalid email'; end if;
  if not coalesce(p_allow_duplicate, false) then
    key := regexp_replace(translate(lower(f || ' ' || l), 'áéíóúüñ', 'aeiouun'), '\s+', ' ', 'g');
    -- DB-7: serialize creations of the same name in the organization, so a
    -- double tap waits for the first insert and then sees it as a duplicate.
    perform pg_advisory_xact_lock(hashtextextended(p_org::text || ':person:' || key, 0));
    if exists(
      select 1 from public.people p
      where p.org_id = p_org
        and regexp_replace(translate(lower(p.first_name || ' ' || p.last_name), 'áéíóúüñ', 'aeiouun'), '\s+', ' ', 'g') = key
    ) or (e is not null and exists(
      select 1 from public.person_contacts c where c.org_id = p_org and lower(c.email) = e and private.can_view_directory_person(p_org, c.person_id)
    )) then raise exception 'Duplicate'; end if;
  end if;
  insert into public.people(org_id, first_name, last_name) values (p_org, f, l) returning id into v;
  insert into public.team_memberships(org_id, team_id, person_id) values (p_org, p_team, v);
  return v;
end $$;
revoke all on function public.create_team_person(uuid, uuid, text, text, text, boolean) from public, anon;
grant execute on function public.create_team_person(uuid, uuid, text, text, text, boolean) to authenticated;
