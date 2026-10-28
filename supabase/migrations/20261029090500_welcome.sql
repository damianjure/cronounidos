-- U14 · First entry: a summary of how the account was set up (special role and
-- areas, from U1) and the person's next assignment. Strictly about the caller;
-- a pending account gets nothing (it only sees the public agenda).
alter table public.profiles add column welcomed_at timestamptz;

create function public.my_welcome() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare pr public.profiles; org uuid; today date; nxt jsonb;
begin
  select * into pr from public.profiles where user_id = auth.uid();
  -- The profile's organization, or the account's approved membership.
  org := coalesce(pr.org_id, (select ms.org_id from public.memberships ms where ms.user_id = auth.uid() and ms.status = 'approved' order by ms.org_id limit 1));
  if auth.uid() is null or org is null or not private.is_member(org) then raise exception 'Forbidden'; end if;
  select (now() at time zone o.timezone)::date into today from public.organizations o where o.id = org;
  if pr.person_id is not null then
    select to_jsonb(x) - 'sort_day' into nxt from (
      select m.id as "meetingId", r.title as title, r.local_date::text as date, coalesce(ro.name, '') as detail, r.local_date as sort_day
      from public.assignments a
      join public.meetings m on m.id = a.meeting_id and m.status = 'published'
      join public.meeting_revisions r on r.id = m.published_revision_id
      left join public.meeting_required_positions pos on pos.id = a.position_id
      left join public.roles ro on ro.id = coalesce(a.role_id, pos.role_id)
      where a.org_id = org and a.person_id = pr.person_id and a.replaced_by_id is null and a.status <> 'unavailable' and r.local_date >= today
      union all
      select m.id, r.title, r.local_date::text, case when x.group_id is null then x.function else g.name end, r.local_date
      from public.block_participants x
      join public.meetings m on m.id = x.meeting_id and m.status = 'published'
      join public.meeting_revisions r on r.id = m.published_revision_id
      left join public.meeting_groups g on g.id = x.group_id
      where x.org_id = org and r.local_date >= today and x.status <> 'unavailable'
        and ((x.person_id is not null and x.person_id = pr.person_id) or (g.referent_person_id is not null and g.referent_person_id = pr.person_id))
      order by sort_day limit 1) x;
  end if;
  return jsonb_build_object('seen', pr.welcomed_at is not null,
    'special', (select s.role from public.special_roles s where s.org_id = org and s.user_id = auth.uid()),
    'areas', coalesce((select jsonb_agg(jsonb_build_object('team', t.name, 'level', ar.level) order by t.name)
      from public.area_roles ar join public.teams t on t.id = ar.team_id and t.org_id = ar.org_id where ar.org_id = org and ar.user_id = auth.uid()), '[]'::jsonb),
    'next', nxt);
end $$;

create function public.acknowledge_welcome() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Forbidden'; end if;
  update public.profiles set welcomed_at = coalesce(welcomed_at, now()) where user_id = auth.uid();
end $$;
revoke all on function public.my_welcome(), public.acknowledge_welcome() from public, anon;
grant execute on function public.my_welcome(), public.acknowledge_welcome() to authenticated;
