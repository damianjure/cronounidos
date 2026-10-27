-- Mandatory reason when declining an assignment (plan 26/10/2026, step 5; the
-- Elvanto model). The reason lives in a private table so it is not exposed by
-- the assignments grants, and only travels to planners through the existing
-- "unavailable response" notice. The old 4-argument signature keeps working for
-- confirm/pending (the new parameter has a default) but "unavailable" without
-- a reason is rejected.
create table private.assignment_decline_reasons(
 assignment_id uuid primary key references public.assignments(id) on delete cascade,
 reason text not null check(char_length(reason) between 3 and 300),
 at timestamptz not null);
alter table private.assignment_decline_reasons enable row level security;
revoke all on private.assignment_decline_reasons from public,anon,authenticated;

drop function public.respond_assignments(uuid,uuid,public.confirmation_status,jsonb);
create function public.respond_assignments(
  p_meeting uuid,p_person uuid,p_status public.confirmation_status,p_expected jsonb,p_reason text default null
) returns integer language plpgsql security definer set search_path='' as $$
declare m public.meetings; a public.assignments; item jsonb; changed integer=0; reason text=nullif(btrim(p_reason),'');
begin
  select * into m from public.meetings where id=p_meeting for update;
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden'; end if;
  if m.status in ('finished','cancelled') then raise exception 'Meeting closed'; end if;
  if p_status is null or p_expected is null or jsonb_typeof(p_expected)<>'array'
    or jsonb_array_length(p_expected) not between 1 and 100 then raise exception 'Invalid confirmations'; end if;
  if exists(select 1 from jsonb_array_elements(p_expected) x where jsonb_typeof(x)<>'object'
      or x->>'id' is null or x->>'status' is null or not (x ? 'respondedAt')
      or x->>'status' not in ('pending','confirmed','unavailable')
      or jsonb_typeof(x->'respondedAt') not in ('string','null'))
    or (select count(distinct (x->>'id')::uuid) from jsonb_array_elements(p_expected) x)<>jsonb_array_length(p_expected) then
    raise exception 'Invalid confirmations';
  end if;
  -- Owner decision (plan 26/10, step 5): declining needs a reason the leader can read.
  if p_status='unavailable' and (reason is null or char_length(reason) not between 3 and 300) then
    raise exception 'Reason required';
  end if;
  -- Lock meeting first, then assignments in UUID order: all-or-nothing per person.
  for item in select value from jsonb_array_elements(p_expected) order by value->>'id' loop
    select * into a from public.assignments where id=(item->>'id')::uuid for update;
    if a.id is null or a.meeting_id<>m.id or a.person_id is distinct from p_person
      or not private.assignment_can(a.id,'confirm') or not private.confirmation_current(a.id) then
      raise exception 'Forbidden';
    end if;
    if a.status::text is distinct from item->>'status'
      or a.responded_at is distinct from (item->>'respondedAt')::timestamptz then
      raise exception 'Confirmation conflict';
    end if;
  end loop;
  for item in select value from jsonb_array_elements(p_expected) order by value->>'id' loop
    -- Written before the status change so the notice trigger can read it.
    if p_status='unavailable' then
      insert into private.assignment_decline_reasons(assignment_id,reason,at)
        values((item->>'id')::uuid,reason,clock_timestamp())
        on conflict(assignment_id) do update set reason=excluded.reason,at=excluded.at;
    else
      delete from private.assignment_decline_reasons where assignment_id=(item->>'id')::uuid;
    end if;
    update public.assignments set status=p_status,
      responded_at=case when p_status='pending' then null else now() end
      where id=(item->>'id')::uuid and status is distinct from p_status;
    if found then changed=changed+1; end if;
  end loop;
  return changed;
end
$$;

revoke all on function public.respond_assignments(uuid,uuid,public.confirmation_status,jsonb,text) from public,anon;
grant execute on function public.respond_assignments(uuid,uuid,public.confirmation_status,jsonb,text) to authenticated;

-- The planner notice carries the reason (read from the private table).
create or replace function private.notify_unavailable_response()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.assignment_notifications
    (org_id, user_id, meeting_id, assignment_id, kind, payload_json)
  select p.org_id, rcpt.user_id, p.meeting_id, new.id,
    'planner_unavailable_response',
    p.payload || coalesce((select jsonb_build_object('reason', d.reason)
      from private.assignment_decline_reasons d where d.assignment_id = new.id), '{}'::jsonb)
  from private.planner_notice_payload(new.id) p
  cross join lateral private.planner_recipients(p.org_id, p.team_id, auth.uid()) rcpt;
  return null;
end
$$;

-- Legacy single confirmation: same rule, so it cannot bypass the reason.
drop function public.confirm_assignment(uuid,public.confirmation_status);
create function public.confirm_assignment(p_assignment uuid,p_status public.confirmation_status,p_reason text default null)
returns void language plpgsql security definer set search_path='' as $$
declare a public.assignments;
begin
  select * into a from public.assignments where id=p_assignment;
  if a.id is null or not private.assignment_can(a.id,'confirm') then raise exception 'Forbidden'; end if;
  perform public.respond_assignments(a.meeting_id,a.person_id,p_status,
    jsonb_build_array(jsonb_build_object('id',a.id,'status',a.status,'respondedAt',a.responded_at)),p_reason);
end
$$;
revoke all on function public.confirm_assignment(uuid,public.confirmation_status,text) from public,anon;
grant execute on function public.confirm_assignment(uuid,public.confirmation_status,text) to authenticated;
