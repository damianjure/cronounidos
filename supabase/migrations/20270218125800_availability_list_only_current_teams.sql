-- Whoever left a team was still asked «¿Podés el dom 27/12?» for it (24/12/2026):
-- the question outlives the membership. The leader's board (team_availability)
-- already reads only current members, so the person's own list does the same.
-- The row stays: coming back to the team brings the question back.
--
-- No tables, permissions or data change. Same patch as 20270208100200. Reverse:
-- the same function without the team_memberships condition.
do $do$
declare d text; anchor text := 'and r.date >= current_date';
begin
  d := pg_get_functiondef('public.list_my_availability_requests()'::regprocedure);
  if position('public.team_memberships tm' in d) > 0 then return; end if; -- already patched
  if (length(d) - length(replace(d, anchor, ''))) <> length(anchor) then
    raise exception 'list_my_availability_requests patch did not apply';
  end if;
  execute replace(d, anchor, anchor || $a$
    and exists (
      select 1 from public.team_memberships tm
      where tm.org_id = r.org_id and tm.team_id = r.team_id
        and tm.person_id = r.person_id)$a$);
end $do$;
