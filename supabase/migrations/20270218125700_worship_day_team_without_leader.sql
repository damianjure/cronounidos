-- The day team could not be saved without a leader (24/12/2026): `person = p_leader`
-- is null when p_leader is null, and meeting_worship_team.leads is not null, so
-- the whole save was refused. The leader is optional: nobody is marked instead.
--
-- Only that comparison changes; permissions, checks and error codes stay as they
-- were. No tables or data change. Reverse: the same function with
-- `person = p_leader` (20270218120300_codigos_error_estables.sql).
CREATE OR REPLACE FUNCTION public.save_worship_day_team(p_meeting uuid, p_people uuid[], p_leader uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  m public.meetings;
  person uuid;
  idx smallint := 0;
  seen uuid[] := array[]::uuid[];
begin
  select * into m from public.meetings where id = p_meeting for update;
  if m.id is null or not private.is_music_writer(m.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if private.meeting_locked(m.id) then raise exception 'Live started' using errcode = 'CU407'; end if;
  if p_people is null or array_length(p_people, 1) > 20 then raise exception 'Invalid worship team' using errcode = 'CU414'; end if;
  foreach person in array p_people loop
    if person is null or person = any(seen) then raise exception 'Invalid worship team' using errcode = 'CU414'; end if;
    if not exists(select 1 from public.people where id = person and org_id = m.org_id and active) then
      raise exception 'Invalid person';
    end if;
    seen := seen || person;
  end loop;
  -- El líder se marca entre los elegidos: sin equipo no hay a quién marcar.
  if p_leader is not null and not (p_leader = any(seen)) then raise exception 'Invalid leader' using errcode = 'CU411'; end if;
  delete from public.meeting_worship_team where meeting_id = m.id;
  foreach person in array p_people loop
    insert into public.meeting_worship_team(org_id, meeting_id, person_id, position, leads, created_by)
    values (m.org_id, m.id, person, idx, coalesce(person = p_leader, false), auth.uid());
    idx := idx + 1;
  end loop;
  return public.get_worship_day(m.id);
end $function$;
