-- Alabanza · recordatorio de letras faltantes.
-- Desde 48 h antes del inicio de una reunión, si su repertorio tiene canciones
-- sin letra, Música (Responsables y Colaboradores aprobados) recibe un aviso
-- con cuántas faltan. Una sola vez por persona y reunión: se reclama la fila
-- antes de enviar, así que reintentos o ejecuciones solapadas no lo repiten.
-- Vale también para reuniones en borrador (decidido por el propietario). No
-- envía nada si la reunión terminó, se canceló o ya empezó el vivo, ni si el
-- repertorio está vacío o todas las canciones tienen letra. La letra no viaja:
-- solo los dos números. Aditiva: no cambia avisos ni funciones existentes.
-- PREPARACIÓN LOCAL: no se aplica al Supabase real sin el OK puntual del
-- propietario.
-- Reversa: cron.unschedule('crono-unidos-lyrics-reminders'), luego
-- drop function private.dispatch_lyrics_reminders(timestamptz) y
-- drop table private.worship_lyrics_reminders.

create table private.worship_lyrics_reminders (
  org_id uuid not null,
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  user_id uuid not null,
  sent_at timestamptz not null default clock_timestamp(),
  primary key (meeting_id, user_id)
);
alter table private.worship_lyrics_reminders enable row level security;
revoke all on private.worship_lyrics_reminders from public, anon, authenticated;

create function private.dispatch_lyrics_reminders(p_now timestamptz default clock_timestamp()) returns integer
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
    ), want as (
      select d.*, r.user_id
      from due d
      join public.area_roles r on r.org_id = d.org_id and r.team_id = private.area_team(d.org_id, 'music')
        and r.level in ('responsible', 'collaborator')
      join public.memberships ms on ms.org_id = r.org_id and ms.user_id = r.user_id and ms.status = 'approved'
      where d.missing > 0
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

-- Embedded SQL test engines do not ship pg_cron. Real Supabase environments
-- must expose this extension and must be checked for an active job after push.
do $$
begin
  if exists (select 1 from pg_catalog.pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('crono-unidos-lyrics-reminders', '*/15 * * * *', 'select private.dispatch_lyrics_reminders()');
  else
    raise notice 'pg_cron unavailable: lyrics reminders are NOT scheduled. Verify deployment gate before production.';
  end if;
end $$;
