-- Multimedia lyrics review · fewer taps.
--   · lyrics_review_changes(meeting): for each song of the meeting still pending
--     review, the text before the latest correction, the current text, who
--     corrected it and when, and in how many other open meetings the same song is
--     also pending. Same readers as lyrics_review_status.
--   · mark_lyrics_reviewed_everywhere(song, via): the same «Revisé la letra» /
--     «Actualicé en ProPresenter» mark, applied to every open meeting where the
--     song is pending. Same writers as mark_lyrics_reviewed; closed meetings are
--     left alone.
-- Additive: no existing function or table changes.
create function public.lyrics_review_changes(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.is_member(m.org_id)
    or not (private.can(m.org_id, 'administer') or private.is_production(m.org_id) or private.is_multimedia_member(m.org_id)) then
    raise exception 'Forbidden';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'songId', l.song_id,
      'previous', h.previous_lyrics,
      'current', s.lyrics,
      'by', (select p.display_name from public.profiles p where p.user_id = h.changed_by),
      'at', h.changed_at,
      'otherMeetings', (select count(*) from private.lyrics_reviews o
          where o.song_id = l.song_id and o.org_id = l.org_id and o.status = 'pending' and o.meeting_id <> l.meeting_id
            and not private.meeting_closed(o.meeting_id)
            and exists (select 1 from public.repertoire_items i where i.meeting_id = o.meeting_id and i.song_id = o.song_id))
    ) order by l.changed_at desc)
    from private.lyrics_reviews l
    join public.songs s on s.id = l.song_id
    left join lateral (select x.previous_lyrics, x.changed_by, x.changed_at from private.song_lyrics_history x
      where x.song_id = l.song_id order by x.changed_at desc limit 1) h on true
    where l.meeting_id = m.id and l.status = 'pending' and not private.meeting_closed(m.id)
      and exists (select 1 from public.repertoire_items i where i.meeting_id = m.id and i.song_id = l.song_id)), '[]'::jsonb);
end $$;

create function public.mark_lyrics_reviewed_everywhere(p_song uuid, p_via text) returns integer
language plpgsql security definer set search_path = '' as $$
declare s public.songs; n integer;
begin
  select * into s from public.songs where id = p_song;
  if s.id is null or not private.is_multimedia_writer(s.org_id) then raise exception 'Forbidden'; end if;
  if p_via is null or p_via not in ('reviewed', 'propresenter') then raise exception 'Invalid review'; end if;
  update private.lyrics_reviews l set status = 'reviewed', via = p_via, reviewed_by = auth.uid(), reviewed_at = clock_timestamp()
  where l.song_id = s.id and l.org_id = s.org_id and l.status = 'pending'
    and not private.meeting_closed(l.meeting_id)
    and exists (select 1 from public.repertoire_items i where i.meeting_id = l.meeting_id and i.song_id = l.song_id);
  get diagnostics n = row_count;
  if n = 0 then raise exception 'No pending review'; end if;
  return n;
end $$;

revoke all on function public.lyrics_review_changes(uuid), public.mark_lyrics_reviewed_everywhere(uuid, text) from public, anon;
grant execute on function public.lyrics_review_changes(uuid), public.mark_lyrics_reviewed_everywhere(uuid, text) to authenticated;
