-- Keep every decline reason (owner decision 27/10/2026). Until now the table held
-- one row per assignment and the row was deleted when the person confirmed again,
-- so the history showed the status but not why. Now each decline is its own row,
-- stamped with the transaction time so it lines up with the assignment event.
alter table private.assignment_decline_reasons drop constraint assignment_decline_reasons_pkey;
alter table private.assignment_decline_reasons add column id uuid not null default gen_random_uuid();
alter table private.assignment_decline_reasons add primary key(id);
create index assignment_decline_reasons_assignment_at on private.assignment_decline_reasons(assignment_id,at);
-- Rows written before this migration used clock_timestamp(): line them up with
-- the event of the decline they belong to.
update private.assignment_decline_reasons r set at=e.at
  from (select assignment_id,max(at) at from public.assignment_events
        where details_json->>'status'='unavailable' group by assignment_id) e
  where e.assignment_id=r.assignment_id;

create or replace function public.respond_assignments(
  p_meeting uuid,p_person uuid,p_status public.confirmation_status,p_expected jsonb,p_reason text default null
) returns integer language plpgsql security definer set search_path='' as $$
declare m public.meetings; a public.assignments; item jsonb; changed integer=0; reason text=nullif(btrim(p_reason),''); prev public.confirmation_status; edited_reason text=nullif(btrim(p_reason),''); edited boolean;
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
    -- Written before the status change so the notice trigger can read it. Every
    -- decline keeps its own row (stamped with the transaction time, like the
    -- assignment event it belongs to); answering "unavailable" again without a
    -- status change only corrects the current reason.
    if p_status='unavailable' then
      select status into prev from public.assignments where id=(item->>'id')::uuid;
      edited=false;
      if prev='unavailable' then
        update private.assignment_decline_reasons set reason=edited_reason
          where id=(select d.id from private.assignment_decline_reasons d
            where d.assignment_id=(item->>'id')::uuid order by d.at desc,d.id desc limit 1);
        edited=found;
      end if;
      -- Also covers an assignment that was already unavailable but never had a
      -- reason row (declined before the reason was required): the reason is kept.
      if not edited then
        insert into private.assignment_decline_reasons(assignment_id,reason,at)
          values((item->>'id')::uuid,reason,now());
      end if;
    end if;
    update public.assignments set status=p_status,
      responded_at=case when p_status='pending' then null else now() end
      where id=(item->>'id')::uuid and status is distinct from p_status;
    if found then changed=changed+1; end if;
  end loop;
  return changed;
end
$$;


create or replace function private.notify_unavailable_response()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.assignment_notifications
    (org_id, user_id, meeting_id, assignment_id, kind, payload_json)
  select p.org_id, rcpt.user_id, p.meeting_id, new.id,
    'planner_unavailable_response',
    p.payload || coalesce((select jsonb_build_object('reason', d.reason)
      from private.assignment_decline_reasons d where d.assignment_id = new.id
      order by d.at desc, d.id desc limit 1), '{}'::jsonb)
  from private.planner_notice_payload(new.id) p
  cross join lateral private.planner_recipients(p.org_id, p.team_id, auth.uid()) rcpt;
  return null;
end
$$;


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
    'declineReason',(select d.reason from private.assignment_decline_reasons d where d.assignment_id=a.id and a.status='unavailable'
      order by d.at desc,d.id desc limit 1),
    'history',coalesce((select jsonb_agg(jsonb_build_object('event',e.event,'at',e.at,
      'status',e.details_json->>'status','previousStatus',e.details_json->>'previous_status',
      'reason',(select d.reason from private.assignment_decline_reasons d where d.assignment_id=e.assignment_id and d.at=e.at
        and e.details_json->>'status'='unavailable' limit 1)) order by e.at,e.id)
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
