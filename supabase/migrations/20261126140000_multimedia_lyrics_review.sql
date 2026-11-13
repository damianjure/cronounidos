-- V2 E20 T7 (S6) · revisión de Multimedia tras corregir una letra.
-- Cada corrección deja la letra «pendiente» de revisión en las reuniones no
-- terminadas que la usan y avisa (un aviso agrupado por persona y reunión mientras
-- siga sin leer, sin el texto) a los Responsables de Multimedia y a las personas
-- de Multimedia asignadas a la reunión. Multimedia marca «Revisé la letra» o
-- «Actualicé en ProPresenter» (esta última también la da por revisada). Una nueva
-- corrección vuelve a pendiente. No hay opción «no requiere actualización».
create table private.lyrics_reviews (
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  song_id uuid not null references public.songs(id),
  org_id uuid not null references public.organizations(id),
  status text not null default 'pending' check (status in ('pending', 'reviewed')),
  via text check (via in ('reviewed', 'propresenter')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  changed_at timestamptz not null default clock_timestamp(),
  primary key (meeting_id, song_id),
  check ((status = 'reviewed') = (via is not null and reviewed_by is not null and reviewed_at is not null))
);
create index lyrics_reviews_song on private.lyrics_reviews(song_id);
create index lyrics_reviews_org on private.lyrics_reviews(org_id);
create index lyrics_reviews_author on private.lyrics_reviews(reviewed_by);
alter table private.lyrics_reviews enable row level security;
revoke all on private.lyrics_reviews from public, anon, authenticated;

create function private.song_lyrics_review() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if new.lyrics is not distinct from old.lyrics then return null; end if;
  for r in select distinct i.meeting_id from public.repertoire_items i where i.song_id = new.id and i.org_id = new.org_id loop
    if private.meeting_closed(r.meeting_id) then continue; end if;
    insert into private.lyrics_reviews(meeting_id, song_id, org_id, status) values (r.meeting_id, new.id, new.org_id, 'pending')
    on conflict (meeting_id, song_id) do update set status = 'pending', via = null, reviewed_by = null, reviewed_at = null, changed_at = clock_timestamp();
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    select new.org_id, u.user_id, r.meeting_id, 'lyrics_review_pending', jsonb_build_object('title', m.title, 'date', m.date::text)
    from public.meetings m, (
      select ar.user_id from public.area_roles ar join public.teams t on t.id = ar.team_id and t.org_id = ar.org_id
        where ar.org_id = new.org_id and t.area_key = 'multimedia' and ar.level = 'responsible'
      union select pr.user_id from public.assignments a
        join public.meeting_required_positions mp on mp.id = a.position_id
        join public.teams t on t.id = mp.team_id and t.area_key = 'multimedia'
        join public.profiles pr on pr.person_id = a.person_id and pr.org_id = a.org_id
        where a.meeting_id = r.meeting_id and a.replaced_by_id is null and a.status <> 'unavailable') u
    join public.memberships ms on ms.org_id = new.org_id and ms.user_id = u.user_id and ms.status = 'approved'
    where m.id = r.meeting_id and u.user_id is distinct from auth.uid()
      and not exists (select 1 from public.assignment_notifications n where n.user_id = u.user_id and n.meeting_id = r.meeting_id
        and n.kind = 'lyrics_review_pending' and n.read_at is null);
  end loop;
  return null;
end $$;
revoke all on function private.song_lyrics_review() from public, anon, authenticated;
create trigger song_lyrics_review after update of lyrics on public.songs
for each row execute function private.song_lyrics_review();

create function public.mark_lyrics_reviewed(p_meeting uuid, p_song uuid, p_via text) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting for update;
  if m.id is null or not private.is_multimedia_writer(m.org_id) then raise exception 'Forbidden'; end if;
  if p_via is null or p_via not in ('reviewed', 'propresenter') then raise exception 'Invalid review'; end if;
  if private.meeting_closed(m.id) then raise exception 'Meeting closed'; end if;
  update private.lyrics_reviews set status = 'reviewed', via = p_via, reviewed_by = auth.uid(), reviewed_at = clock_timestamp()
  where meeting_id = m.id and song_id = p_song;
  if not found then raise exception 'No pending review'; end if;
end $$;

create function public.lyrics_review_status(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.is_member(m.org_id)
    or not (private.can(m.org_id, 'administer') or private.is_production(m.org_id) or private.is_multimedia_member(m.org_id)) then
    raise exception 'Forbidden';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('songId', l.song_id, 'title', s.title, 'status', l.status, 'via', l.via,
      'by', (select p.display_name from public.profiles p where p.user_id = l.reviewed_by), 'at', l.reviewed_at, 'changedAt', l.changed_at)
      order by l.changed_at desc)
    from private.lyrics_reviews l join public.songs s on s.id = l.song_id
    where l.meeting_id = m.id and exists (select 1 from public.repertoire_items i where i.meeting_id = m.id and i.song_id = l.song_id)), '[]'::jsonb);
end $$;
revoke all on function public.mark_lyrics_reviewed(uuid, uuid, text), public.lyrics_review_status(uuid) from public, anon;
grant execute on function public.mark_lyrics_reviewed(uuid, uuid, text), public.lyrics_review_status(uuid) to authenticated;
