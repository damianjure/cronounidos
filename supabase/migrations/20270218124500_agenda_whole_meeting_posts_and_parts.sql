-- «Lo mío» said «No tenés actividades asignadas» to who holds a post of the whole
-- meeting, or a sequential part of an activity. Same function as 20270102100100
-- (and the stable error code of 20270218120300) plus those two readings. Read only: no row changes.
create or replace function public.get_agenda_relevance(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare m public.meetings; me uuid; rev uuid; whole boolean;
begin
 select * into m from public.meetings where id=p_meeting and private.rehearsal_ok(p_meeting);
 if not found or not (private.can(m.org_id,'plan') or (m.published_revision_id is not null and private.can(m.org_id,'read_agenda'))) then raise exception 'Forbidden' using errcode = '42501';end if;
 select person_id into me from public.profiles where user_id=auth.uid() and org_id=m.org_id;
 -- Reunión cancelada: nada es «mío» ni de «mi equipo».
 if m.status='cancelled' then me=null; end if;
 -- A post of the meeting itself has no activity: the person serves in all of it.
 whole=me is not null and exists(select 1 from public.assignments a where a.meeting_id=m.id and a.person_id=me
   and a.position_id is not null and a.replaced_by_id is null and a.status<>'unavailable');
 rev=coalesce(m.published_revision_id,m.draft_revision_id);
 return coalesce((
  select jsonb_agg(jsonb_build_object(
   'blockKey',b.client_key,
   'mine',me is not null and (
     exists(select 1 from public.assignments a where a.meeting_id=m.id and a.person_id=me and a.replaced_by_id is null and a.status<>'unavailable'
       and (a.block_id=b.id or exists(select 1 from public.block_assignment_links l where l.assignment_id=a.id and l.block_id=b.id)))
     or exists(select 1 from public.block_subactivities s where s.block_id=b.id and s.person_id=me)
     or exists(select 1 from public.block_parts p where p.block_id=b.id and p.person_id=me)),
   'wholeMeeting',whole,
   'teamIds',case when m.status='cancelled' then '[]'::jsonb else coalesce((
     select jsonb_agg(distinct t.team_id) from (
       select b.team_id
       union
       select a.team_id from public.assignments a
        where a.meeting_id=m.id and a.replaced_by_id is null and a.status<>'unavailable'
          and (a.block_id=b.id or exists(select 1 from public.block_assignment_links l where l.assignment_id=a.id and l.block_id=b.id))
     ) t where t.team_id is not null),'[]'::jsonb) end
  ) order by b.sort_order)
  from public.meeting_blocks b where b.revision_id=rev),'[]'::jsonb);
end $$;
