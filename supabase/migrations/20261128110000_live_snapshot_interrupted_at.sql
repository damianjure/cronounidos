-- R-6 · the console needs to know when the live was interrupted so the clock of
-- the activity in progress stands still during the interruption.
-- Additive: patches get_live_snapshot to add `interruptedAt` (null when the
-- live is not interrupted).
-- R-9 · who closed the meeting: `closedBy` in the live snapshot (only for who
-- operates or plans, like other names there) and in meeting_summary (plan or
-- administer only). Same source as the timing report: the close event.
do $$
declare definition text; old_text text;
begin
  definition = pg_catalog.pg_get_functiondef('public.get_live_snapshot(uuid)'::regprocedure);
  old_text = '''canLead'',private.can_lead_live(m.org_id),';
  if position(old_text in definition) = 0 then raise exception 'Expected canLead not found in get_live_snapshot'; end if;
  execute replace(definition, old_text, old_text || '''interruptedAt'',(select e.interrupted_at from private.block_executions e where e.meeting_id=m.id and e.block_id=live.active_block_id and e.interrupted_at is not null and e.actual_ended_at is null and live.status=''interrupted'' limit 1),');

  -- Live snapshot: who closed (operators only).
  definition = pg_catalog.pg_get_functiondef('public.get_live_snapshot(uuid)'::regprocedure);
  old_text = '''canLead'',private.can_lead_live(m.org_id),';
  execute replace(definition, old_text, old_text || '''closedBy'',case when operator and live.status=''finished'' then (select coalesce(private.person_label(m.org_id, ev.actor_user_id), (select nullif(btrim(pr.display_name), '''') from public.profiles pr where pr.user_id = ev.actor_user_id)) from private.meeting_live_events ev where ev.meeting_id = m.id and ev.command = ''close'' order by ev.at desc limit 1) end,');

  -- Meeting summary.
  definition = pg_catalog.pg_get_functiondef('public.meeting_summary(uuid)'::regprocedure);
  old_text = '''onPublicAgenda'', (m.owner_team_id is null and m.parent_meeting_id is null)';
  if position(old_text in definition) = 0 then raise exception 'Expected onPublicAgenda not found in meeting_summary'; end if;
  execute replace(definition, old_text, old_text || ',
    ''closedBy'', (select coalesce(private.person_label(m.org_id, ev.actor_user_id), (select nullif(btrim(pr.display_name), '''') from public.profiles pr where pr.user_id = ev.actor_user_id)) from private.meeting_live_events ev where ev.meeting_id = m.id and ev.command = ''close'' order by ev.at desc limit 1)');
end $$;
