-- People management, tanda 1: a copy leaves some posts free on purpose (absence,
-- "no", not sure yet, busy at that time) and said nothing. This only reads: it
-- names, for a source and its copy, who did not come along and why.
create function public.copy_left_free(p_source uuid, p_target uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  m public.meetings;
  day date;
  starts timestamptz;
  ends timestamptz;
  result jsonb;
begin
  select * into m from public.meetings where id = p_target;
  if m.id is null or not private.can(m.org_id, 'plan')
     or not exists (select 1 from public.meetings s where s.id = p_source and s.org_id = m.org_id) then
    raise exception 'Forbidden';
  end if;
  day := private.meeting_day(p_target);
  -- The span a post takes in the new meeting, as private.staffing_slots counts it.
  select r.scheduled_start,
         r.scheduled_start + coalesce((select sum(b.duration_seconds) from public.meeting_blocks b
                                        where b.revision_id = r.id), 0) * interval '1 second'
    into starts, ends
    from public.meeting_revisions r
   where r.id = coalesce(m.draft_revision_id, m.published_revision_id);

  select coalesce(jsonb_agg(jsonb_build_object(
           'role', x.role, 'index', x.quantity_index, 'person', x.person, 'reason', x.reason)
           order by x.role, x.quantity_index), '[]'::jsonb)
    into result
    from (
      select ro.name role, t.quantity_index, concat(pe.first_name, ' ', pe.last_name) person,
        case
          when exists (select 1 from public.person_unavailability u
                        where u.org_id = m.org_id and u.person_id = a.person_id
                          and day between u.starts_on and u.ends_on) then 'away'
          when q.response in ('cannot', 'unsure') then q.response
          when day is distinct from private.meeting_day(p_source)
               and ends > starts
               and exists (select 1 from private.staffing_slots(m.org_id, p_target) o
                            where o.person_id = a.person_id and o.meeting_id <> p_target
                              and o.starts_at < ends and starts < o.ends_at) then 'busy'
        end reason
      from public.meeting_required_positions s
      join lateral (
        select h.person_id, h.team_id from public.assignments h
         where h.position_id = s.id and h.replaced_by_id is null
         order by (h.status <> 'unavailable') desc, h.responded_at desc nulls last, h.id
         limit 1) a on true
      join public.meeting_required_positions t
        on t.meeting_id = p_target and t.team_id = s.team_id
       and t.role_id = s.role_id and t.quantity_index = s.quantity_index
      join public.roles ro on ro.id = s.role_id
      join public.people pe on pe.id = a.person_id
      left join private.availability_requests q
        on q.org_id = m.org_id and q.team_id = a.team_id and q.person_id = a.person_id and q.date = day
      where s.meeting_id = p_source
        and private.can(m.org_id, 'read_people', s.team_id)
        and not exists (select 1 from public.assignments n
                         where n.position_id = t.id and n.replaced_by_id is null)
    ) x
   where x.reason is not null;
  return result;
end $$;

revoke all on function public.copy_left_free(uuid, uuid) from public, anon;
grant execute on function public.copy_left_free(uuid, uuid) to authenticated;
