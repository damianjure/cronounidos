-- «¿Podés el dom 27/12?» stayed forever for who already holds a place in that
-- team that day: respond_availability rejects it («Already assigned»), so it is
-- not listed either. Same condition as there.
do $do$
declare d text; anchor text := 'and r.date >= current_date';
begin
  d := pg_get_functiondef('public.list_my_availability_requests()'::regprocedure);
  if (length(d) - length(replace(d, anchor, ''))) <> length(anchor) then
    raise exception 'list_my_availability_requests patch did not apply';
  end if;
  execute replace(d, anchor, anchor || $a$
    and not exists (
      select 1 from public.assignments a
      left join public.meeting_required_positions pos on pos.id = a.position_id
      left join public.meeting_blocks b on b.id = a.block_id
      where a.org_id = r.org_id and a.person_id = r.person_id
        and a.replaced_by_id is null and a.status <> 'unavailable'
        and coalesce(pos.team_id, b.team_id) = r.team_id
        and private.meeting_day(a.meeting_id) = r.date)$a$);
end $do$;
