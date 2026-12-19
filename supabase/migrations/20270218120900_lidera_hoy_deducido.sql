-- Asignar por rol (S6): «Lidera hoy» is deduced, not asked.
--
-- participation_leads used to say who leads a team only when someone had picked a
-- person (meeting_participation_leads). Now, with nobody picked (or the picked one no
-- longer a candidate), the lead of the team is its Responsable, when that person
-- answered «puedo» for the day and is not absent (private.participation_candidate,
-- the same rule that fills the choices). A pick made by hand always wins.
--
-- Computed on read: nothing is stored, nobody is backfilled, set_participation_lead
-- is untouched, and so is the table. `chosen` is true for a deduced lead too, so the
-- summary stops asking «Falta elegir responsable» for a team that already has one.
-- A new key `deduced` says which case it is. Several Responsables: the first by name.
--
-- Reversion: create or replace the function again with the body of
-- 20261123180000_participation_lead.sql.

create or replace function public.participation_leads(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; v_any boolean := false; t record; v_out jsonb := '[]'::jsonb; v_can boolean;
        v_lead uuid; v_deduced boolean; v_name text;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or auth.uid() is null or not private.is_member(m.org_id) or not private.rehearsal_ok(m.id) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  for t in
    select distinct tm.id, tm.name from public.teams tm
     where tm.org_id = m.org_id and tm.active and private.meeting_has_team(m.id, tm.id)
     order by tm.name
  loop
    v_can := private.can_ask_availability(m.org_id, t.id);
    v_any := v_any or v_can;
    -- The pick made by hand, if its person is still a candidate.
    select l.person_id into v_lead from public.meeting_participation_leads l
     where l.meeting_id = m.id and l.team_id = t.id
       and private.participation_candidate(m.org_id, m.id, t.id, l.person_id);
    v_deduced := false;
    if v_lead is null then
      select pr.person_id into v_lead
        from public.area_roles a
        join public.profiles pr on pr.user_id = a.user_id and pr.org_id = a.org_id
        join public.people pe on pe.id = pr.person_id and pe.org_id = pr.org_id
       where a.org_id = m.org_id and a.team_id = t.id and a.level = 'responsible'
         and private.participation_candidate(m.org_id, m.id, t.id, pr.person_id)
       order by pe.first_name, pe.last_name, pe.id
       limit 1;
      v_deduced := v_lead is not null;
    end if;
    select btrim(pe.first_name || ' ' || coalesce(pe.last_name, '')) into v_name
      from public.people pe where pe.id = v_lead and pe.org_id = m.org_id;
    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'teamId', t.id, 'teamName', t.name, 'canSet', v_can,
      'chosen', v_lead is not null,
      'deduced', v_deduced,
      'personId', case when v_can then v_lead end,
      'personName', case when v_can then v_name end,
      'candidates', case when v_can then coalesce((
          select jsonb_agg(jsonb_build_object('id', pe.id, 'name', btrim(pe.first_name || ' ' || coalesce(pe.last_name, ''))) order by pe.first_name, pe.last_name, pe.id)
            from public.people pe
           where pe.org_id = m.org_id and private.participation_candidate(m.org_id, m.id, t.id, pe.id)), '[]'::jsonb)
        else '[]'::jsonb end));
  end loop;
  if not v_any then raise exception 'Forbidden' using errcode = '42501'; end if;
  return v_out;
end $$;
