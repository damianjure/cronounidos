-- A11/A36/A39 · A relevant Música change (sharing or re-sharing the repertoire)
-- sends the affected areas back to Pendiente. Música (A39) and Multimedia, whose
-- lyrics and songs depend on it (A11), are affected; Sonido and Stream are not
-- (A36). A «No interviene» area wakes up because new work appeared (A36). Work
-- already done is kept: only meeting_area_state changes, tasks are untouched.
-- Replaces the no-op body from 20261030110100; additive, same signature.
create or replace function private.on_music_relevant_change(p_org uuid, p_meeting uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.meeting_area_state s
  set state = 'pending', updated_by = auth.uid(), updated_at = now()
  from public.teams t
  where s.meeting_id = p_meeting and s.org_id = p_org
    and t.id = s.team_id and t.org_id = s.org_id
    and t.area_key in ('music', 'multimedia')
    and s.state in ('ready', 'not_involved');
end $$;
