-- H5: Prepared certifies the content that was displayed, not any newer input.
-- This is a change detector, not an authentication token or a secret.
create function private.material_fingerprint(p_meeting uuid,p_block uuid) returns text
language sql stable security definer set search_path='' as $$
  select md5(jsonb_build_object(
    'songs',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'title',s.title,'lyrics',s.lyrics) order by i.position,i.song_id)
      from public.repertoire_items i join public.songs s on s.id=i.song_id and s.org_id=i.org_id
      where i.meeting_id=p_meeting and i.block_key=p_block),'[]'::jsonb),
    'notes',coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'title',n.title,'lyrics',n.lyrics) order by n.created_at,n.id)
      from public.material_notes n where n.meeting_id=p_meeting and n.block_key=p_block),'[]'::jsonb),
    'links',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'label',l.label,'url',l.url) order by l.id)
      from public.block_links l where l.meeting_id=p_meeting and l.block_key=p_block and l.area in ('multimedia','production')),'[]'::jsonb)
  )::text)
$$;
revoke all on function private.material_fingerprint(uuid,uuid) from public,anon,authenticated;

alter function public.mark_material_prepared(uuid,uuid) set schema private;
revoke all on function private.mark_material_prepared(uuid,uuid) from public,anon,authenticated;
create function public.mark_material_prepared(p_meeting uuid,p_block uuid,p_expected_content text) returns void
language plpgsql security definer set search_path='' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id=p_meeting for update;
  if m.id is null or not private.is_multimedia_writer(m.org_id) then raise exception 'Forbidden'; end if;
  if private.meeting_locked(m.id) then raise exception 'Live started'; end if;
  -- Input invalidation takes this same row lock (including lyrics triggers).
  -- Compare after obtaining it so a change committed while waiting is seen.
  perform 1 from public.material_state where meeting_id=m.id and block_key=p_block for update;
  if not found then raise exception 'No material'; end if;
  if p_expected_content is null or p_expected_content is distinct from private.material_fingerprint(m.id,p_block) then
    raise exception 'Material version conflict' using errcode='40001';
  end if;
  perform private.mark_material_prepared(p_meeting,p_block);
end $$;
revoke all on function public.mark_material_prepared(uuid,uuid,text) from public,anon;
grant execute on function public.mark_material_prepared(uuid,uuid,text) to authenticated;

do $migration$
declare definition text; patched text;
begin
  definition := pg_get_functiondef('public.get_material(uuid)'::regprocedure);
  patched := replace(definition,'''state'', coalesce(st.state, ''new''),',
    '''contentVersion'', private.material_fingerprint(m.id,b.client_key), ''state'', coalesce(st.state, ''new''),');
  if patched=definition then raise exception 'Expected material state field not found'; end if;
  execute patched;
end $migration$;

-- Visual links are inputs too. Private Música links do not invalidate MM.
create function private.material_link_changed() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if coalesce(new.area,old.area) in ('multimedia','production') then
    perform private.on_material_input_changed(coalesce(new.org_id,old.org_id),coalesce(new.meeting_id,old.meeting_id),
      array[coalesce(new.block_key,old.block_key)]);
  end if;
  return null;
end $$;
revoke all on function private.material_link_changed() from public,anon,authenticated;
create trigger material_link_changed after insert or delete on public.block_links
for each row execute function private.material_link_changed();
