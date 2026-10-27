-- «Mío / Mi equipo» on the consultation view (pending list 27/10/2026).
-- A plain member cannot read block_assignment_links (they need "assign"), so
-- the consultation query cannot tell which activities are theirs. This returns
-- only facts about the caller, per block of the consulted revision: whether
-- they hold current work there, and which teams are involved. Nobody else's
-- person, status or reason is exposed.
create function public.get_agenda_relevance(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare m public.meetings; me uuid; rev uuid;
begin
 select * into m from public.meetings where id=p_meeting;
 -- Same visibility as the consultation itself (meetings read policy).
 if not found or not (private.can(m.org_id,'plan') or (m.published_revision_id is not null and private.can(m.org_id,'read_agenda'))) then raise exception 'Forbidden';end if;
 select person_id into me from public.profiles where user_id=auth.uid() and org_id=m.org_id;
 rev=coalesce(m.published_revision_id,m.draft_revision_id);
 return coalesce((
  select jsonb_agg(jsonb_build_object(
   'blockKey',b.client_key,
   'mine',me is not null and (
     exists(select 1 from public.assignments a where a.meeting_id=m.id and a.person_id=me and a.replaced_by_id is null and a.status<>'unavailable'
       and (a.block_id=b.id or exists(select 1 from public.block_assignment_links l where l.assignment_id=a.id and l.block_id=b.id)))
     or exists(select 1 from public.block_subactivities s where s.block_id=b.id and s.person_id=me)),
   'teamIds',coalesce((
     select jsonb_agg(distinct t.team_id) from (
       select b.team_id
       union
       select a.team_id from public.assignments a
        where a.meeting_id=m.id and a.replaced_by_id is null and a.status<>'unavailable'
          and (a.block_id=b.id or exists(select 1 from public.block_assignment_links l where l.assignment_id=a.id and l.block_id=b.id))
     ) t where t.team_id is not null),'[]'::jsonb)
  ) order by b.sort_order)
  from public.meeting_blocks b where b.revision_id=rev),'[]'::jsonb);
end $$;
revoke all on function public.get_agenda_relevance(uuid) from public,anon;
grant execute on function public.get_agenda_relevance(uuid) to authenticated;
