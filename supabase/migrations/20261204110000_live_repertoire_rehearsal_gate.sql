-- Functions created after 20261117110000 (the rehearsal readers patch) read
-- `public.meetings` by id without `private.rehearsal_ok`, so anyone with a
-- general read/plan/operate permission could read the live relay, the live
-- candidates, the repertoire, observations, participation or lyrics status,
-- or start a handover on another team's private rehearsal just by knowing its
-- id. Additive: the same mechanical patch, applied to the live definitions;
-- ordinary meetings are unaffected (rehearsal_ok is true when owner_team_id
-- is null). Idempotent, and loud if a function no longer has a known shape.
do $$
declare f record; definition text; patched text;
begin
  for f in
    select p.oid, p.proname
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in (
        'get_live_relay', 'claim_live_control', 'accept_live_offer',
        'get_repertoire', 'hand_over_live_control', 'accept_live_handover',
        'decline_live_handover', 'live_control_candidates', 'live_substitute_candidates',
        'live_can_take_control', 'list_meeting_observations', 'send_meeting_observation',
        'list_participation', 'set_participation', 'live_lyrics_updates',
        'lyrics_review_status', 'mark_lyrics_reviewed', 'justify_staffing_conflict',
        'can_staff_meeting', 'list_task_suggestions', 'list_area_prep',
        'availability_link_status', 'retry_availability_link',
        'my_live_replacement_proposals')
  loop
    definition = pg_catalog.pg_get_functiondef(f.oid);
    -- Already gated on every lookup it has: nothing to do.
    if (select count(*) from regexp_matches(definition, 'rehearsal_ok', 'g'))
       >= (select count(*) from regexp_matches(definition, '(from|join)\s+public\.meetings', 'gi')) then
      continue;
    end if;
    patched = definition;
    -- select ... from public.meetings where id = p_meeting [for update]
    patched = regexp_replace(patched,
      '(from\s+public\.meetings\s+where\s+id\s*=\s*p_meeting)(?!\s+and\s+private\.rehearsal_ok)',
      '\1 and private.rehearsal_ok(p_meeting)', 'gi');
    -- ... from public.meetings m where m.id = p_meeting
    patched = regexp_replace(patched,
      '(from\s+public\.meetings\s+m\s+where\s+m\.id\s*=\s*p_meeting)(?!\s+and\s+private\.rehearsal_ok)',
      '\1 and private.rehearsal_ok(p_meeting)', 'gi');
    -- ... join public.meetings m on m.id = r.meeting_id
    patched = regexp_replace(patched,
      '(join\s+public\.meetings\s+m\s+on\s+m\.id\s*=\s*r\.meeting_id)(?!\s+and\s+private\.rehearsal_ok)',
      '\1 and private.rehearsal_ok(m.id)', 'gi');
    if (select count(*) from regexp_matches(patched, 'rehearsal_ok', 'g'))
       < (select count(*) from regexp_matches(patched, '(from|join)\s+public\.meetings', 'gi')) then
      raise exception 'Unknown meetings lookup shape in %', f.proname;
    end if;
    execute patched;
  end loop;
end $$;
