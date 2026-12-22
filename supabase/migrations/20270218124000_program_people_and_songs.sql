-- Consultation view, decided by the owner on 22/12/2026
-- (docs/DECISIONS.md, «Cinco decisiones antes de los testers»).
--
-- 1. get_program_people: on the PUBLISHED version, whoever may open the meeting
--    reads the name and the function of who is in charge of each activity.
--    Never whether they confirmed, a reason or a contact. Who said they cannot
--    come is left out, and so is a preacher marked as hidden when the caller may
--    not know who preaches; hidden without a person yet, nobody of that activity
--    is named to them. Drafts and editors stay exactly as they were.
-- 2. get_program_songs: the titles, in order, of the songs Música shared for
--    each activity. An activity with none shared only says that there are songs
--    prepared, never which ones. No key, no lyrics, no artist.

create or replace function public.get_program_people(p_revision uuid)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select coalesce(jsonb_agg(x.block), '[]'::jsonb)
  from (
    select jsonb_build_object(
      'blockKey', b.client_key,
      'people', jsonb_agg(jsonb_build_object(
        'personId', p.id,
        'name', p.first_name || ' ' || p.last_name,
        'role', r.name,
        'teamId', t.id,
        'teamName', t.name
      ) order by p.first_name, p.last_name, a.id)
    ) as block
    from public.meeting_blocks b
    join public.meeting_revisions v on v.id = b.revision_id
    join public.assignments a on a.org_id = b.org_id and a.meeting_id = v.meeting_id
      and a.replaced_by_id is null
      and (a.block_id = b.id or exists (
        select 1 from public.block_assignment_links l
        where l.assignment_id = a.id and l.block_id = b.id))
    join public.people p on p.id = a.person_id and p.org_id = a.org_id
    left join public.teams t on t.id = a.team_id and t.org_id = a.org_id
    left join public.roles r on r.id = a.role_id and r.org_id = a.org_id
    join public.meetings m on m.id = v.meeting_id
    where b.revision_id = p_revision
      -- Only the current draft or published version, like the editor.
      and b.revision_id in (m.draft_revision_id, m.published_revision_id)
      and private.revision_visible(b.revision_id)
      and (private.editor_allowed(b.org_id) or (
        b.revision_id = m.published_revision_id
        and a.status <> 'unavailable'
        and (private.can_see_preacher(b.org_id) or not exists (
          select 1 from public.block_messages bm
          join public.message_preachers mp on mp.message_id = bm.message_id
            and mp.org_id = bm.org_id
          where bm.block_id = b.id and mp.hidden and coalesce(mp.person_id, a.person_id) = a.person_id))))
    group by b.id, b.client_key
  ) x;
$function$;
revoke all on function public.get_program_people(uuid) from public, anon;
grant execute on function public.get_program_people(uuid) to authenticated;

create or replace function public.get_program_songs(p_revision uuid)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select coalesce(jsonb_agg(jsonb_build_object(
    'blockKey', x.client_key, 'shared', jsonb_array_length(x.songs) > 0, 'songs', x.songs)), '[]'::jsonb)
  from (
    select b.client_key,
      coalesce((
        select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
          'title', o ->> 'title',
          'youtubeUrl', s.youtube_url,
          'spotifyUrl', s.spotify_url)) order by (o ->> 'position')::int, o ->> 'title')
        from jsonb_array_elements(sh.items) o
        left join public.songs s on s.org_id = b.org_id and s.id = (o ->> 'songId')::uuid
        where o ->> 'blockKey' = b.client_key::text), '[]'::jsonb) as songs,
      exists (select 1 from public.block_songs bs where bs.block_id = b.id)
        or exists (select 1 from public.repertoire_items ri
          where ri.meeting_id = m.id and ri.block_key = b.client_key) as prepared
    from public.meeting_blocks b
    join public.meeting_revisions v on v.id = b.revision_id
    join public.meetings m on m.id = v.meeting_id
    left join public.repertoire_shared sh on sh.meeting_id = m.id
    where b.revision_id = p_revision
      and b.revision_id in (m.draft_revision_id, m.published_revision_id)
      and private.revision_visible(b.revision_id)
  ) x
  where jsonb_array_length(x.songs) > 0 or x.prepared;
$function$;
revoke all on function public.get_program_songs(uuid) from public, anon;
grant execute on function public.get_program_songs(uuid) to authenticated;
