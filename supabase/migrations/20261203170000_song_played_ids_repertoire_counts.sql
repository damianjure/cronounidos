-- MC-10: song_last_played aggregated the whole history of the organization on
-- every load of /canciones to show at most 50 songs. It now accepts the ids of
-- those songs. The old one-argument call keeps working (p_ids defaults to null =
-- every song), so the version of the app that is still deployed is not broken
-- while the new one rolls out. Effective body (pg_get_functiondef after
-- replaying every migration) plus the id filter.
--
-- MC-7: /repertorio called get_repertoire (lyrics up to 20000 characters,
-- chords, notes) up to 12 times only to count songs. repertoire_song_counts
-- calls the very same get_repertoire for each meeting, as the same caller, so
-- the audience and the scope are exactly the ones of that function, and returns
-- only the count. A meeting the caller cannot read is left out of the result,
-- as before.

drop function public.song_last_played(uuid);
create function public.song_last_played(p_org uuid, p_ids uuid[] default null)
returns table (song_id uuid, last_played date)
language sql stable security definer set search_path = '' as $$
  select bs.song_id, max(coalesce(r.local_date, m.date))
  from (select * from public.meetings where (parent_meeting_id is null and (owner_team_id is null or private.rehearsal_ok(id)))) m
  join public.meeting_revisions r on r.id = m.published_revision_id
  join public.meeting_blocks b on b.revision_id = r.id
  join public.block_songs bs on bs.block_id = b.id
  where m.org_id = p_org and private.is_member(p_org)
    and m.status in ('published', 'finished')
    and coalesce(r.local_date, m.date) <= current_date
    and (p_ids is null or bs.song_id = any(p_ids))
  group by bs.song_id
$$;
revoke all on function public.song_last_played(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.song_last_played(uuid, uuid[]) to authenticated;

-- scope 'shared' with no shared repertoire yet: shared = false, songs = null.
create function public.repertoire_song_counts(p_meetings uuid[])
returns table (meeting_id uuid, scope text, shared boolean, songs integer)
language plpgsql stable security definer set search_path = '' as $$
declare m uuid; v jsonb; msg text;
begin
  if auth.uid() is null then raise exception 'Forbidden'; end if;
  if p_meetings is null then return; end if;
  foreach m in array p_meetings[1:50] loop
    begin
      v := public.get_repertoire(m);
    exception when raise_exception then
      -- Only a refusal leaves the meeting out; any other error is not hidden.
      get stacked diagnostics msg = message_text;
      if msg <> 'Forbidden' then raise; end if;
      continue;
    end;
    meeting_id := m; scope := v->>'scope';
    if scope = 'shared' then
      shared := (v->'shared') is not null and v->'shared' <> 'null'::jsonb;
      songs := case when shared then jsonb_array_length(v->'shared'->'items') end;
    else
      shared := null; songs := jsonb_array_length(v->'items');
    end if;
    return next;
  end loop;
end $$;
revoke all on function public.repertoire_song_counts(uuid[]) from public, anon, authenticated;
grant execute on function public.repertoire_song_counts(uuid[]) to authenticated;
