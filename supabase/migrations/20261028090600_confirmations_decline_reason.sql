-- Show the current decline reason next to the answer (pending list 27/10/2026).
-- Same audience as the rest of the list (the person and whoever may confirm for
-- them); the reason is kept only while the answer is "unavailable".
create or replace function public.get_meeting_confirmations(p_meeting uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.meetings; result jsonb;
begin
  select * into m from public.meetings where id=p_meeting;
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',a.id,'personId',a.person_id,
    'personName',case when private.my_person(a.org_id,a.person_id) or private.can(a.org_id,'read_people',coalesce(p.team_id,a.team_id,b.team_id))
      then concat(pe.first_name,' ',pe.last_name) else 'Persona asignada' end,
    'teamName',t.name,'roleName',r.name,
    'activity',case when a.position_id is not null then 'Puesto de la reunión' else (
      select current_block.name from public.meeting_blocks current_block
      where current_block.revision_id=coalesce(m.published_revision_id,m.draft_revision_id)
        and (current_block.id=a.block_id or exists(select 1 from public.block_assignment_links l where l.block_id=current_block.id and l.assignment_id=a.id))
      order by current_block.sort_order limit 1) end,
    'status',a.status,'respondedAt',a.responded_at,
    'declineReason',(select d.reason from private.assignment_decline_reasons d where d.assignment_id=a.id and a.status='unavailable'),
    'history',coalesce((select jsonb_agg(jsonb_build_object('event',e.event,'at',e.at,
      'status',e.details_json->>'status','previousStatus',e.details_json->>'previous_status') order by e.at,e.id)
      from public.assignment_events e where e.assignment_id=a.id),'[]'::jsonb)
  ) order by pe.last_name,pe.first_name,a.id),'[]'::jsonb) into result
  from public.assignments a
  join public.people pe on pe.id=a.person_id
  left join public.meeting_required_positions p on p.id=a.position_id
  left join public.meeting_blocks b on b.id=a.block_id
  left join public.teams t on t.id=coalesce(p.team_id,a.team_id,b.team_id)
  left join public.roles r on r.id=coalesce(p.role_id,a.role_id)
  where a.meeting_id=m.id and private.assignment_can(a.id,'confirm') and private.confirmation_current(a.id);
  if jsonb_array_length(result)=0 then raise exception 'Forbidden'; end if;
  return jsonb_build_object('meetingId',m.id,'title',m.title,'date',m.date,'assignments',result);
end
$$;
