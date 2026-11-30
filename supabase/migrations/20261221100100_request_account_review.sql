-- «Pedir que revisen mi caso»: a suspended person asks Admin to look at their
-- account again. It only leaves a notice for the administrators; it never
-- changes the membership (a suspension is lifted by Admin alone).
-- A suspended person is not a member (private.is_member needs approved), so
-- the only guard is auth.uid() plus «has a suspended membership».
-- One request per person per day: the answer says so instead of notifying again.

create function public.request_account_review() returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  m record;
  v_name text;
  v_sent boolean := false;
  v_rows int;
  v_asked boolean := false;
begin
  if uid is null then raise exception 'Forbidden'; end if;
  if not exists(select 1 from public.memberships where user_id = uid and status = 'suspended') then
    raise exception 'Forbidden';
  end if;
  -- A double tap must not notify twice: calls from the same person queue here.
  perform pg_advisory_xact_lock(hashtext('request_account_review:' || uid::text));
  for m in
    select ms.org_id, pr.person_id from public.memberships ms
      left join public.profiles pr on pr.user_id = ms.user_id
     where ms.user_id = uid and ms.status = 'suspended'
  loop
    if exists(select 1 from public.assignment_notifications n
               where n.org_id = m.org_id and n.kind = 'account_review_requested'
                 and n.payload_json->>'requested_by' = uid::text
                 and n.created_at > now() - interval '1 day') then
      v_asked := true;
      continue;
    end if;
    v_name := coalesce(private.person_name(m.org_id, m.person_id), 'Una cuenta suspendida');
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    select distinct m.org_id, g.subject_user_id, null::uuid, 'account_review_requested'::public.assignment_notice_kind,
           jsonb_build_object('title', v_name || ' pidió que revisen su cuenta', 'date', to_char(current_date, 'YYYY-MM-DD'),
                              'person', v_name, 'requested_by', uid::text,
                              'message', 'Su cuenta está suspendida. Si corresponde, reactivala desde Personas.')
      from public.permission_grants g
      join public.memberships am on am.org_id = g.org_id and am.user_id = g.subject_user_id and am.status = 'approved'
     where g.org_id = m.org_id and g.permission = 'administer' and g.team_id is null
       and g.subject_user_id <> uid;
    get diagnostics v_rows = row_count;
    if v_rows > 0 then v_sent := true; end if;
  end loop;
  -- 'nobody': no administrator to tell, so nothing was recorded and the person
  -- must not be told it was sent. 'already': asked within the last day.
  return case when v_sent then 'sent' when v_asked then 'already' else 'nobody' end;
end $$;
revoke all on function public.request_account_review() from public, anon;
grant execute on function public.request_account_review() to authenticated;
