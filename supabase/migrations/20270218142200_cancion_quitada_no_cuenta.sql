-- «Última vez» and the history of a song stop counting the ones taken out of the
-- Setlist (PENDIENTES C88; approved by the owner on 31/12/2026).
--   * Once the Setlist is settled (joined with the programme and shared) it is
--     the only list, as private.setlist_settled already says for
--     get_program_songs. The programme keeps its old rows, and
--     song_last_played was still reading them.
--   * settled_setlists tells the screen which of those meetings are settled, so
--     the history can skip the same rows. Only for meetings the caller may read.
-- Additive and re-runnable: no data is changed. Undo: restore song_last_played
-- from 20270218135700 with the time zone of 20270218141400 and drop
-- public.settled_setlists(uuid[]).

-- Latest definition: 20270218135700; the time zone, 20270218141400.
create or replace function public.song_last_played(p_org uuid, p_ids uuid[] default null)
returns table(song_id uuid, last_played date)
language sql stable security definer set search_path = '' set timezone = 'America/Argentina/Buenos_Aires' as $$
  select bs.song_id, max(coalesce(r.local_date, m.date))
  from (select * from public.meetings where (parent_meeting_id is null and (owner_team_id is null or private.rehearsal_ok(id)))) m
  join public.meeting_revisions r on r.id = m.published_revision_id
  join lateral (
    select x.song_id from public.meeting_blocks b join public.block_songs x on x.block_id = b.id
     where b.revision_id = r.id and not private.setlist_settled(m.id)
    union
    select i.song_id from public.repertoire_items i where i.meeting_id = m.id) bs on true
  where m.org_id = p_org and private.is_member(p_org)
    and m.status in ('published', 'finished')
    and coalesce(r.local_date, m.date) <= current_date
    and (p_ids is null or bs.song_id = any(p_ids))
  group by bs.song_id
$$;
revoke all on function public.song_last_played(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.song_last_played(uuid, uuid[]) to authenticated;

create or replace function public.settled_setlists(p_meetings uuid[]) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.id from public.meetings m
   where auth.uid() is not null and m.id = any(p_meetings)
     and private.can_read_meeting(m.id) and private.setlist_settled(m.id)
$$;
revoke all on function public.settled_setlists(uuid[]) from public, anon, authenticated;
grant execute on function public.settled_setlists(uuid[]) to authenticated;
