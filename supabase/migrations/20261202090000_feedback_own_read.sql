-- D2: quien escribió un feedback lo ve de vuelta, solo lectura. La función ya
-- filtra por auth.uid() (la solicitud es suya); el comentario sale de la
-- respuesta de esa misma solicitud enviada por esa misma persona.
create or replace function public.my_feedback_requests(p_org uuid) returns jsonb language sql stable security definer set search_path = '' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'meetingId',r.meeting_id,'title',m.title,'dueAt',r.due_at,'submittedAt',r.submitted_at,'category',f.category,'comment',f.comment) order by r.due_at desc),'[]'::jsonb)
 from private.feedback_requests r join public.meetings m on m.id=r.meeting_id
 left join private.meeting_feedback f on f.request_id=r.id and f.submitted_by=auth.uid()
 where r.org_id=p_org and r.user_id=auth.uid() and r.withdrawn_at is null and private.is_member(p_org)
$$;
