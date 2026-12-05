-- Alabanza · recordatorio de letras: solo a quien armó el repertorio.
-- Reemplaza la función de 20261222100100 (la tabla y el cron no cambian).
-- Destinatario: quien guardó por última vez el repertorio
-- (meeting_repertoire.updated_by), si sigue siendo Responsable o Colaborador
-- aprobado de Música. Si no hay autor o ya no califica, se avisa a los
-- Responsables de Música para que el aviso nunca se pierda.
-- PREPARACIÓN LOCAL: no se aplica al Supabase real sin el OK del propietario.

create or replace function private.dispatch_lyrics_reminders(p_now timestamptz default clock_timestamp()) returns integer
language plpgsql security definer set search_path = '' as $$
declare sent integer := 0; g record;
begin
  for g in
    with due as (
      select m.id meeting_id, m.org_id, m.title, m.date, m.start_local_time,
        count(*) total,
        count(*) filter (where length(btrim(coalesce(private.item_lyrics(m.id, i.song_id, s.lyrics), ''))) = 0) missing
      from public.meetings m
      join public.repertoire_items i on i.meeting_id = m.id and i.org_id = m.org_id
      join public.songs s on s.org_id = m.org_id and s.id = i.song_id
      where m.status not in ('cancelled', 'finished')
        and not private.meeting_locked(m.id)
        and ((m.date + m.start_local_time) at time zone m.timezone) > p_now
        and ((m.date + m.start_local_time) at time zone m.timezone) <= p_now + interval '48 hours'
      group by m.id
    ), eligible as (
      select d.meeting_id, r.user_id, r.level
      from due d
      join public.area_roles r on r.org_id = d.org_id and r.team_id = private.area_team(d.org_id, 'music')
        and r.level in ('responsible', 'collaborator')
      join public.memberships ms on ms.org_id = r.org_id and ms.user_id = r.user_id and ms.status = 'approved'
      where d.missing > 0
    ), want as (
      select d.*, e.user_id
      from due d
      join eligible e on e.meeting_id = d.meeting_id
      left join public.meeting_repertoire mr on mr.meeting_id = d.meeting_id
      where d.missing > 0
        and (
          e.user_id = mr.updated_by
          or (e.level = 'responsible'
              and not exists (select 1 from eligible b where b.meeting_id = d.meeting_id and b.user_id = mr.updated_by))
        )
    ), fresh as (
      insert into private.worship_lyrics_reminders(org_id, meeting_id, user_id)
      select org_id, meeting_id, user_id from want
      on conflict do nothing
      returning meeting_id, user_id
    )
    select w.* from fresh f join want w on w.meeting_id = f.meeting_id and w.user_id = f.user_id
  loop
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    values (g.org_id, g.user_id, g.meeting_id, 'lyrics_missing_reminder',
      jsonb_build_object('title', g.title, 'date', to_char(g.date, 'YYYY-MM-DD'),
        'time', to_char(g.start_local_time, 'HH24:MI'),
        'songsCount', g.total, 'lyricsMissing', g.missing));
    sent := sent + 1;
  end loop;
  return sent;
end $$;
revoke all on function private.dispatch_lyrics_reminders(timestamptz) from public, anon, authenticated;
