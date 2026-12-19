-- Una nota de equipo ligada a una reunión llega a quien tiene una asignación
-- vigente y no rechazada con ese equipo, no solo a quien ya confirmó
-- (recorrido por equipo 19/12/2026, hallazgo 9; misma regla que
-- private.serves_in_live): pendiente, «Aún no lo sé» y confirmada leen; «No
-- puedo» y reemplazada no.
--
-- Solo cambia la condición de estado en las dos funciones que la aplican:
-- private.note_readers (quién lee) y private.note_access_on_confirmation (cuándo
-- se pierde o se recupera el acceso). Los nombres de los eventos
-- (lost_confirmation / regained_confirmation) quedan: ahora significan «rechazó o
-- la reemplazaron» y «volvió a tener asignación vigente». Permisos y firmas
-- iguales. Reversión: volver las dos condiciones a `status = 'confirmed'`.

create or replace function private.note_readers(p_note uuid) returns table(user_id uuid)
language sql stable security definer set search_path = '' as $$
  select u.user_id from public.team_notes n
  join public.memberships u on u.org_id = n.org_id and u.status = 'approved'
  where n.id = p_note
    and not exists(select 1 from public.team_note_access_events e
                   where e.note_id = n.id and e.user_id = u.user_id and e.kind = 'lost_team')
    and (
    case when exists(select 1 from public.team_note_mentions x where x.note_id = n.id)
      then exists(select 1 from public.team_note_mentions x where x.note_id = n.id and x.user_id = u.user_id)
        and exists(select 1 from public.team_note_teams t where t.note_id = n.id and private.note_user_in_team(n.org_id, u.user_id, t.team_id))
      else exists(select 1 from public.team_note_teams t where t.note_id = n.id and private.note_user_in_team(n.org_id, u.user_id, t.team_id)
        and (n.meeting_id is null or exists(
          select 1 from public.assignments a join public.profiles pr on pr.person_id = a.person_id and pr.org_id = a.org_id
          where a.meeting_id = n.meeting_id and a.team_id = t.team_id and a.status <> 'unavailable' and a.replaced_by_id is null
            and pr.user_id = u.user_id)))
    end)
$$;

create or replace function private.note_access_on_confirmation() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_new boolean; v_old boolean; v_kind text; r record;
begin
  v_new := new.status <> 'unavailable' and new.replaced_by_id is null;
  v_old := tg_op = 'UPDATE' and old.status <> 'unavailable' and old.replaced_by_id is null;
  if v_new = v_old or new.team_id is null then return null; end if;
  -- otra asignación vigente (no rechazada ni reemplazada) de la persona en la misma reunión y equipo: sigue leyendo
  if not v_new and exists(select 1 from public.assignments a where a.id <> new.id and a.org_id = new.org_id
       and a.meeting_id = new.meeting_id and a.team_id = new.team_id and a.person_id = new.person_id
       and a.status <> 'unavailable' and a.replaced_by_id is null) then return null; end if;
  v_kind := case when v_new then 'regained_confirmation' else 'lost_confirmation' end;
  for r in
    insert into public.team_note_access_events(org_id, note_id, user_id, kind, reason)
    select n.org_id, n.id, pr.user_id, v_kind, 'confirmation'
      from public.team_notes n
      join public.team_note_teams nt on nt.note_id = n.id and nt.team_id = new.team_id
      join public.profiles pr on pr.person_id = new.person_id and pr.org_id = new.org_id
     where n.org_id = new.org_id and n.meeting_id = new.meeting_id
       and (not exists(select 1 from public.team_note_mentions x where x.note_id = n.id)
            or exists(select 1 from public.team_note_mentions x where x.note_id = n.id and x.user_id = pr.user_id))
       and not exists(select 1 from public.team_note_access_events e
                       where e.note_id = n.id and e.user_id = pr.user_id and e.kind = 'lost_team')
       and private.note_user_in_team(n.org_id, pr.user_id, nt.team_id)
       and (v_kind = 'lost_confirmation'
            or exists(select 1 from public.team_note_access_events e
                       where e.note_id = n.id and e.user_id = pr.user_id and e.kind = 'lost_confirmation'))
    returning note_id, user_id
  loop
    if v_kind = 'lost_confirmation' then
      perform private.note_notice_drop(r.note_id, r.user_id);
    elsif not exists(select 1 from public.assignment_notifications x
                      where x.user_id = r.user_id and x.kind = 'note_received' and x.payload_json ->> 'noteId' = r.note_id::text) then
      -- directo (no note_notice): quien confirma su propia asignación también recibe el aviso
      insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
      select t.org_id, r.user_id, null, 'note_received',
             jsonb_build_object('title', 'Nota entre equipos', 'date', to_char(current_date, 'YYYY-MM-DD'),
                                'person', private.person_label(t.org_id, t.author_user), 'noteId', t.id)
        from public.team_notes t where t.id = r.note_id;
    end if;
  end loop;
  return null;
end $$;
revoke all on function private.note_access_on_confirmation() from public, anon, authenticated;
