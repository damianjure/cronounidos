-- Ola 3 · P6: aggregate report for administrators. Coverage per team counts
-- critical + required positions (optional excluded, as in the coverage rule);
-- load per person counts current assignments and declines. Published or
-- finished meetings in the period; at most two years.
create function public.admin_report(p_org uuid, p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  result jsonb;
begin
  if not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 730 then
    raise exception 'Invalid range';
  end if;
  with meetings as (
    select m.id
    from public.meetings m
    left join public.meeting_revisions r on r.id = m.published_revision_id
    where m.org_id = p_org and m.status in ('published', 'finished')
      and coalesce(r.local_date, m.date) between p_from and p_to
  ), positions as (
    select p.team_id, p.id,
      exists (select 1 from public.assignments a where a.position_id = p.id
        and a.replaced_by_id is null and a.status = 'confirmed') as confirmed
    from public.meeting_required_positions p
    where p.meeting_id in (select id from meetings)
      and p.priority in ('critical', 'required')
  ), load as (
    select a.person_id,
      count(*) filter (where a.status <> 'unavailable') as assignments,
      count(*) filter (where a.status = 'unavailable') as declined
    from public.assignments a
    where a.meeting_id in (select id from meetings) and a.replaced_by_id is null
    group by a.person_id
  )
  select jsonb_build_object(
    'teams', coalesce((
      select jsonb_agg(jsonb_build_object('team', t.name, 'required', x.required,
        'confirmed', x.confirmed) order by t.name)
      from (select team_id, count(*)::int as required,
          count(*) filter (where confirmed)::int as confirmed
        from positions group by team_id) x
      join public.teams t on t.id = x.team_id), '[]'::jsonb),
    'people', coalesce((
      select jsonb_agg(jsonb_build_object('person', concat(pe.first_name, ' ', pe.last_name),
        'assignments', l.assignments::int, 'declined', l.declined::int)
        order by l.assignments desc, pe.first_name, pe.last_name)
      from load l join public.people pe on pe.id = l.person_id), '[]'::jsonb))
  into result;
  return result;
end
$$;
revoke all on function public.admin_report(uuid, date, date) from public, anon, authenticated;
grant execute on function public.admin_report(uuid, date, date) to authenticated;

-- Ola 3 · P7: what an organization has set up so far, for the first-use
-- checklist. Counts only, administrators only.
create function public.onboarding_counts(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
  return jsonb_build_object(
    'teams', (select count(*) from public.teams where org_id = p_org and active),
    'people', (select count(*) from public.people where org_id = p_org and active),
    'roles', (select count(*) from public.roles where org_id = p_org and active),
    'meetings', (select count(*) from public.meetings where org_id = p_org),
    'members', (select count(*) from public.memberships
      where org_id = p_org and status = 'approved'));
end
$$;
revoke all on function public.onboarding_counts(uuid) from public, anon, authenticated;
grant execute on function public.onboarding_counts(uuid) to authenticated;
