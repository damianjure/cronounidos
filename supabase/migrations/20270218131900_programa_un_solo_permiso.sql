-- Speed only: the same answer, asking for the permissions once (26/12/2026).
--
-- Who is in charge of each activity asked for the four permissions once per
-- person on the program. They depend only on the version being read, so they are
-- now worked out once. Measured on a program with invented data: 54 to 3 ms.
--
-- `create or replace` keeps the owner and the grants.
-- Reverse: recreate the function as it was in program_people_and_songs.

create or replace function public.get_program_people(p_revision uuid)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  with gate as materialized (
    select v.id, v.org_id, v.meeting_id,
      private.editor_allowed(v.org_id) as edits,
      v.id = m.published_revision_id as published,
      private.can_see_preacher(v.org_id) as sees_preacher
    from public.meeting_revisions v
    join public.meetings m on m.id = v.meeting_id
    where v.id = p_revision
      and v.id in (m.draft_revision_id, m.published_revision_id)
      and private.revision_visible(v.id)
  )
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
    from gate g
    join public.meeting_blocks b on b.revision_id = g.id
    join public.assignments a on a.org_id = b.org_id and a.meeting_id = g.meeting_id
      and a.replaced_by_id is null
      and (a.block_id = b.id or exists (
        select 1 from public.block_assignment_links l
        where l.assignment_id = a.id and l.block_id = b.id))
    join public.people p on p.id = a.person_id and p.org_id = a.org_id
    left join public.teams t on t.id = a.team_id and t.org_id = a.org_id
    left join public.roles r on r.id = a.role_id and r.org_id = a.org_id
    where g.edits or (
        g.published
        and a.status <> 'unavailable'
        and (g.sees_preacher or not exists (
          select 1 from public.block_messages bm
          join public.message_preachers mp on mp.message_id = bm.message_id
            and mp.org_id = bm.org_id
          where bm.block_id = b.id and mp.hidden and coalesce(mp.person_id, a.person_id) = a.person_id)))
    group by b.id, b.client_key
  ) x;
$function$;
