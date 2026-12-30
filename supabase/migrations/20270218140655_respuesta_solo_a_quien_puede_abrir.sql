-- An answer carries the title and date of the meeting (private.notify_answer,
-- 20270218140500). Whoever asked and since then lost access to that meeting
-- would still read them: they are not told. An answer without a meeting (a
-- request to join a team) stays as it was.
--
-- Rollback: private.notify_answer as 20270218140500 defines it.
create or replace function private.notify_answer(
  p_org uuid, p_user uuid, p_meeting uuid, p_assignment uuid, p_kind public.assignment_notice_kind, p_payload jsonb
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_user is null or p_user = auth.uid() then return; end if;
  if p_meeting is not null and not private.rehearsal_ok_as(p_user, p_meeting) then return; end if;
  insert into public.assignment_notifications(org_id, user_id, meeting_id, assignment_id, kind, payload_json)
  select p_org, p_user, p_meeting, p_assignment, p_kind,
         jsonb_build_object('title', coalesce(m.title, ''), 'date', to_char(coalesce(m.date, current_date), 'YYYY-MM-DD'))
           || jsonb_strip_nulls(p_payload)
    from public.memberships ms
    left join public.meetings m on m.id = p_meeting and m.org_id = p_org
   where ms.org_id = p_org and ms.user_id = p_user and ms.status in ('approved', 'pending');
end $$;
revoke all on function private.notify_answer(uuid, uuid, uuid, uuid, public.assignment_notice_kind, jsonb)
  from public, anon, authenticated;
