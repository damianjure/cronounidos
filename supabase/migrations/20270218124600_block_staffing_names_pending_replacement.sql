-- Replacing who does an activity stays in the draft until it is published, and no
-- screen said so. get_block_staffing now also names whom each person replaces.
-- Patched from its current definition, so every earlier clause is kept. Read
-- only, same permissions: no row changes.
do $migration$
declare definition text; patched text; status_key text := '''status'',a.status';
begin
  definition = pg_catalog.pg_get_functiondef('public.get_block_staffing(uuid)'::regprocedure);
  -- Already applied: running it again changes nothing.
  if position('''replaces'',coalesce' in definition) > 0 then return; end if;
  if (length(definition) - length(replace(definition, status_key, ''))) <> length(status_key) then
    raise exception 'get_block_staffing status key not found exactly once';
  end if;
  patched = replace(definition, status_key, $part$'status',a.status,'replaces',coalesce((
    select jsonb_agg(jsonb_build_object('id',o.id,'personName',op.first_name||' '||op.last_name) order by o.id)
    from private.block_replacements x join public.assignments o on o.id=x.old_assignment join public.people op on op.id=o.person_id
    where x.new_assignment=a.id and o.replaced_by_id is null
      -- Only who is still named by the published version: an earlier proposal is not.
      and exists(select 1 from public.block_assignment_links ol join public.meeting_blocks ob on ob.id=ol.block_id
        where ol.assignment_id=o.id and ob.revision_id=m.published_revision_id)),'[]'::jsonb)$part$);
  execute patched;
end
$migration$;
