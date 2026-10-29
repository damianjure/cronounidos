-- U5 follow-up · Participants and groups in the live «Quiénes intervienen».
-- Additive: get_live_snapshot is rewritten from its current definition and
-- gains a per-block `participants` key; every existing key is untouched.
-- Names follow the live rule: only Producción, read_people or the person
-- themself see a person's name; a group is shown by its name (never its
-- members or referent). Participants who marked themselves unavailable are
-- left out, like unavailable assignments. Orphans (block removed) are ignored
-- because they are joined through the block's client_key.
do $migration$
declare definition text; patched text;
begin
  definition = pg_catalog.pg_get_functiondef('public.get_live_snapshot(uuid)'::regprocedure);
  patched = replace(definition, '''files'',coalesce(', $part$'participants',coalesce((select jsonb_agg(jsonb_build_object(
     'kind',case when bp.group_id is null then 'person' else 'group' end,
     'name',case when bp.person_id is not null and (private.is_production(m.org_id) or private.can(m.org_id,'read_people') or private.my_person(bp.org_id,bp.person_id)) then concat(pp.first_name,' ',pp.last_name) end,
     'role',case when bp.group_id is null then bp.function else g.name end) order by bp.created_at,bp.id)
   from public.block_participants bp
   left join public.people pp on pp.id=bp.person_id
   left join public.meeting_groups g on g.id=bp.group_id
   where bp.meeting_id=m.id and bp.block_key=b.client_key and bp.status<>'unavailable'),'[]'::jsonb),
 'files',coalesce($part$);
  if patched = definition then raise exception 'Expected live snapshot files key not found'; end if;
  execute patched;
end
$migration$;
revoke all on function public.get_live_snapshot(uuid) from public, anon;
grant execute on function public.get_live_snapshot(uuid) to authenticated;
