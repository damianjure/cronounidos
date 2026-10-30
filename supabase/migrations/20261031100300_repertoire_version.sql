-- H4: a meeting lock alone cannot detect a list read before another save.
alter table public.meeting_repertoire add column version integer not null default 1 check (version>0);

-- Keep the previously verified write rules as a private implementation. Do
-- not leave the old public signature callable as a version-check bypass.
alter function public.save_repertoire(uuid,jsonb,text) set schema private;
revoke all on function private.save_repertoire(uuid,jsonb,text) from public,anon,authenticated;
create function public.save_repertoire(p_meeting uuid,p_items jsonb,p_playlist text,p_expected_version integer)
returns void language plpgsql security definer set search_path='' as $$
declare m public.meetings; current_version integer;
begin
  select * into m from public.meetings where id=p_meeting for update;
  if m.id is null or not private.is_music_writer(m.org_id) then raise exception 'Forbidden'; end if;
  select version into current_version from public.meeting_repertoire where meeting_id=m.id;
  current_version := coalesce(current_version,0);
  if p_expected_version is null or current_version<>p_expected_version then
    raise exception 'Repertoire version conflict' using errcode='40001';
  end if;
  perform private.save_repertoire(p_meeting,p_items,p_playlist);
  update public.meeting_repertoire set version=current_version+1 where meeting_id=m.id;
end $$;
revoke all on function public.save_repertoire(uuid,jsonb,text,integer) from public,anon;
grant execute on function public.save_repertoire(uuid,jsonb,text,integer) to authenticated;

do $migration$
declare definition text; patched text;
begin
  definition := pg_get_functiondef('public.get_repertoire(uuid)'::regprocedure);
  patched := replace(definition,'''scope'', ''music'', ''playlist'', rep.playlist_url',
    '''scope'', ''music'', ''version'', coalesce(rep.version,0), ''playlist'', rep.playlist_url');
  if patched=definition then raise exception 'Expected music scope not found'; end if;
  execute patched;
end $migration$;
