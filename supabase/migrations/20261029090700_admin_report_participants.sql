-- U5 follow-up · Admin report: participants and groups count in coverage.
-- Additive: admin_report is rewritten from its current definition and the
-- `teams` list gains one «Participantes» row (required = participants and
-- groups of the period, a group being one; confirmed = those confirmed).
-- Participants have no team, so they are not folded into a real team; the
-- per-person load keeps counting assignments only. Orphans (block removed
-- from the published revision) are ignored, as in participant_coverage.
do $migration$
declare definition text; patched text;
begin
  definition = pg_catalog.pg_get_functiondef('public.admin_report(uuid,date,date)'::regprocedure);
  patched = replace(definition, $old$    'teams', coalesce((
      select jsonb_agg(jsonb_build_object('team', t.name, 'required', x.required,
        'confirmed', x.confirmed) order by t.name)$old$, $new$    'teams', coalesce((
      select jsonb_agg(row order by sort_key, name) from (
        select jsonb_build_object('team', t.name, 'required', x.required,
          'confirmed', x.confirmed) as row, 0 as sort_key, t.name as name$new$);
  if patched = definition then raise exception 'Expected report teams block not found'; end if;
  definition = patched;
  patched = replace(definition, $old$      join public.teams t on t.id = x.team_id), '[]'::jsonb),$old$, $new$      join public.teams t on t.id = x.team_id
        union all
        select jsonb_build_object('team', 'Participantes', 'required', q.required,
          'confirmed', q.confirmed), 1, 'Participantes'
        from (select count(*)::int as required,
            count(*) filter (where bp.status = 'confirmed')::int as confirmed
          from public.block_participants bp
          join public.meetings m on m.id = bp.meeting_id and m.id in (select id from meetings)
          where exists (select 1 from public.meeting_blocks b
            where b.revision_id = m.published_revision_id and b.client_key = bp.block_key)) q
        where q.required > 0) y), '[]'::jsonb),$new$);
  if patched = definition then raise exception 'Expected report teams end not found'; end if;
  execute patched;
end
$migration$;
revoke all on function public.admin_report(uuid, date, date) from public, anon, authenticated;
grant execute on function public.admin_report(uuid, date, date) to authenticated;
