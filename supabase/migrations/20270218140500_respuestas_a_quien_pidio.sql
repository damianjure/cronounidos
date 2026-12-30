-- «Quien pidió algo recibe la respuesta en Bandeja › Leer» (owner, 29/12/2026,
-- docs: ficha 3 of the walk by roles). Until now these answers were saved and
-- nobody who had asked was told:
--  * the invitation of a team to a rehearsal, yes or no;
--  * «Pedir para otro equipo», yes or no;
--  * a replacement proposed during the meeting, when the person says no;
--  * a task proposed to a person, when they accept (a «no» was already told to
--    who manages the team) or when it is withdrawn (told to that person);
--  * a task Coordinación proposes to a team, yes or no.
-- One notice per answer, only for who asked, never for who answered themselves.
-- Two notices that already existed («live_replacement_accepted» and
-- «task_responsible_declined») still reach who manages the team; who asked is
-- added when they do not manage it.
-- No mail: none of the mail triggers reads these kinds.
--
-- Each function is its last definition plus the notice: who may call it, what
-- it checks and what it saves do not change. No table, policy or grant changes.
--
-- Rollback: put back the definitions that were live before this file. Several
-- were patched after their last full text (error codes in 20270218120300, kinds
-- of expire_operational_notices), so take them from a database without this
-- migration with pg_get_functiondef, not from the older files. Then drop
-- private.notify_task_answer and private.notify_answer. The enum values stay.

-- The one place that writes an answer. `p_payload` carries only what the notice
-- shows; the title and date come from the meeting.
create or replace function private.notify_answer(
  p_org uuid, p_user uuid, p_meeting uuid, p_assignment uuid, p_kind public.assignment_notice_kind, p_payload jsonb
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_user is null or p_user = auth.uid() then return; end if;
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

create or replace function private.notify_task_answer(
  p_task public.area_tasks, p_user uuid, p_kind public.assignment_notice_kind, p_person text
) returns void language sql security definer set search_path = '' as $$
  select private.notify_answer(p_task.org_id, p_user, p_task.meeting_id, null, p_kind,
    jsonb_build_object('activity', p_task.title, 'person', p_person, 'teamId', p_task.team_id,
      'team', (select name from public.teams where id = p_task.team_id)))
$$;
revoke all on function private.notify_task_answer(public.area_tasks, uuid, public.assignment_notice_kind, text)
  from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.respond_rehearsal_invitation(p_invitation uuid, p_accept boolean, p_date date DEFAULT NULL::date)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare inv public.rehearsal_invitations; m public.meetings; v_payload jsonb;
begin
  select * into inv from public.rehearsal_invitations where id = p_invitation;
  if inv.id is null or auth.uid() is null or not private.is_responsible_of(inv.org_id, inv.team_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  -- Meeting first, then invitation: the order every other writer uses.
  select * into m from public.meetings where id = inv.meeting_id for update;
  select * into inv from public.rehearsal_invitations where id = p_invitation for update;
  if inv.status <> 'pending' and (inv.status <> 'accepted' or inv.reconfirm_from is null) then raise exception 'Not pending' using errcode = 'CU012'; end if;
  if m.status in ('finished', 'cancelled') then raise exception 'Meeting closed' using errcode = 'CU002'; end if;
  if p_date is not null and p_date <> m.date then raise exception 'Version conflict' using errcode = 'CU001'; end if;
  if inv.status = 'accepted' and m.date < current_date then raise exception 'Meeting closed' using errcode = 'CU002'; end if;
  v_payload := jsonb_build_object('time', to_char(m.start_local_time, 'HH24:MI'),
    'team', (select name from public.teams where id = inv.team_id));
  if inv.status = 'accepted' and not p_accept then
    if exists (select 1 from public.meeting_live_state s where s.meeting_id = m.id and s.status = 'running') then
      raise exception 'Meeting is live' using errcode = 'CU513';
    end if;
    -- Who answers is about to lose the rehearsal, and the assignment notices are
    -- worked out with their access when the transaction ends: everybody else
    -- would look removed. Work them out now and skip that second round.
    perform private.reconcile_assignment_notices(m.id);
    perform set_config('crono.notice_reconciled',
      coalesce(current_setting('crono.notice_reconciled', true), '') || m.id::text || ',', true);
    perform private.take_team_off_rehearsal(inv.id, true);
    -- That already told the Responsables of the team that invited, once each:
    -- mark theirs, so it opens the invitations and says what can be done.
    update public.assignment_notifications n set payload_json = n.payload_json || jsonb_build_object('reinvite', true)
     where n.meeting_id = m.id and n.kind = 'rehearsal_team_withdrawn' and n.created_at >= transaction_timestamp()
       and exists (select 1 from public.area_roles ar where ar.org_id = inv.org_id and ar.team_id = m.owner_team_id
                     and ar.user_id = n.user_id and ar.level = 'responsible');
    -- Who invited may not lead the team (Admin).
    if not exists (select 1 from public.assignment_notifications n where n.user_id = inv.invited_by and n.meeting_id = m.id
                    and n.kind = 'rehearsal_team_withdrawn' and n.created_at >= transaction_timestamp()) then
      perform private.notify_answer(inv.org_id, inv.invited_by, m.id, null, 'rehearsal_declined', v_payload);
    end if;
    return;
  end if;
  update public.rehearsal_invitations set status = case when p_accept then 'accepted' else 'rejected' end, reconfirm_from = null, responded_by = auth.uid(), responded_at = now() where id = inv.id;
  perform private.notify_answer(inv.org_id, inv.invited_by, m.id, null,
    case when p_accept then 'rehearsal_accepted' else 'rehearsal_declined' end::public.assignment_notice_kind, v_payload);
end $function$;

CREATE OR REPLACE FUNCTION public.resolve_team_request(p_request uuid, p_approve boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.team_join_requests; mem public.member_status;
begin
  select * into r from public.team_join_requests where id = p_request for update;
  if not found then raise exception 'Not allowed' using errcode = '42501'; end if;
  if r.requested_by is not null and r.requested_by = auth.uid() then raise exception 'Not allowed' using errcode = '42501'; end if;
  if not (private.can(r.org_id, 'administer')
          or private.leads_team(r.org_id, r.team_id)
          or (r.requested_by is not null and private.can_read_request_note(r.org_id, r.team_id))) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if r.status <> 'pending' then raise exception 'Request already decided'; end if;
  if p_approve and r.requested_by is not null then
    -- Asked by a Responsable: approving makes the person an offer to accept.
    if not exists(select 1 from public.teams where id = r.team_id and org_id = r.org_id and active) then
      raise exception 'Unknown team';
    end if;
    if exists (select 1 from public.memberships m where m.org_id = r.org_id and m.user_id = r.user_id and m.status = 'suspended') then
      raise exception 'Suspended account';
    end if;
    -- An offer nobody answered in time would keep the new one from being made.
    update public.invitation_team_offers set status = 'expired'
     where join_request_id = r.id and status = 'pending' and expires_at < now();
    insert into public.invitation_team_offers(org_id, join_request_id, person_id, user_id, team_id, level, expires_at, created_by)
    values (r.org_id, r.id, r.person_id, r.user_id, r.team_id, 'collaborator', now() + interval '30 days', auth.uid())
    on conflict do nothing;
  elsif p_approve then
    insert into public.team_memberships(org_id, team_id, person_id)
    values (r.org_id, r.team_id, r.person_id)
    on conflict (team_id, person_id) do nothing;
    select status into mem from public.memberships where org_id = r.org_id and user_id = r.user_id;
    if mem = 'approved'
       and exists(select 1 from public.teams where id = r.team_id and org_id = r.org_id and active)
       and not exists(
         select 1 from public.area_roles where org_id = r.org_id and user_id = r.user_id and team_id = r.team_id) then
      perform private.apply_access_additive(r.org_id, r.user_id, r.person_id, null,
        jsonb_build_array(jsonb_build_object('team', r.team_id, 'level', 'collaborator')), auth.uid());
    end if;
  end if;
  update public.team_join_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         decided_by = auth.uid(), decided_at = now()
   where id = p_request;
  if r.requested_by is not null then
    -- «Pedir para otro equipo»: `teamId` is the team it was asked from.
    perform private.notify_answer(r.org_id, r.requested_by, null, null,
      case when p_approve then 'join_request_accepted' else 'join_request_declined' end::public.assignment_notice_kind,
      jsonb_build_object('team', (select name from public.teams where id = r.team_id),
        'person', private.person_name(r.org_id, r.person_id),
        'teamId', (select tm.team_id from public.team_memberships tm
                     join public.area_roles ar on ar.org_id = tm.org_id and ar.team_id = tm.team_id
                      and ar.user_id = r.requested_by and ar.level = 'responsible'
                    where tm.org_id = r.org_id and tm.person_id = r.person_id order by tm.team_id limit 1)));
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.respond_live_replacement(p_request uuid, p_accept boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare rq public.live_replacements; succ uuid; u uuid;
begin
  if auth.uid() is null or p_accept is null then raise exception 'Forbidden' using errcode = '42501'; end if;
  rq := private.open_live_replacement(p_request);
  if rq.proposed_person_id is null or not private.my_person(rq.org_id, rq.proposed_person_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if rq.status <> 'proposed' then raise exception 'Replacement changed' using errcode = 'CU104'; end if;
  if p_accept then
    succ := private.apply_live_replacement(rq, rq.assignment_id, rq.proposed_person_id, 'confirmed', clock_timestamp());
    update public.live_replacements set status = 'accepted', replacement_assignment_id = succ, decided_at = clock_timestamp()
     where id = rq.id returning * into rq;
    for u in select private.team_managers(rq.org_id, rq.team_id) union select rq.proposed_by loop
      continue when u is null or u = auth.uid();
      perform private.notify_replacement(rq, u, 'live_replacement_accepted', private.person_name(rq.org_id, rq.proposed_person_id));
    end loop;
  else
    perform private.notify_answer(rq.org_id, rq.proposed_by, rq.meeting_id, rq.assignment_id, 'live_replacement_declined',
      jsonb_build_object('person', private.person_name(rq.org_id, rq.proposed_person_id),
        'team', (select name from public.teams where id = rq.team_id),
        'role', (select ro.name from public.meeting_required_positions pos join public.roles ro on ro.id = pos.role_id
                  where pos.id = rq.position_id)));
    update public.live_replacements set status = 'needed', proposed_person_id = null, proposed_by = null where id = rq.id;
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.respond_task_responsible(p_handoff uuid, p_accept boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h public.area_task_handoffs; t public.area_tasks; m public.meetings; me uuid; u uuid; want text;
begin
  if p_accept is null or auth.uid() is null then raise exception 'Forbidden' using errcode = '42501'; end if;
  select h0.* into h from public.area_task_handoffs h0 where h0.id = p_handoff;
  if h.id is null then raise exception 'Forbidden' using errcode = '42501'; end if;
  m := private.open_meeting((select meeting_id from public.area_tasks where id = h.task_id));
  select * into t from public.area_tasks where id = h.task_id for update;
  select * into h from public.area_task_handoffs where id = p_handoff for update;
  me := private.my_person_id(h.org_id);
  if me is null or me <> h.to_person then raise exception 'Forbidden' using errcode = '42501'; end if;
  want := case when p_accept then 'accepted' else 'declined' end;
  if h.status = want then return; end if;
  if h.status <> 'pending' or t.status <> 'active' then raise exception 'Proposal no longer pending'; end if;
  update public.area_task_handoffs set status = want, responded_at = now() where id = h.id;
  if p_accept then
    insert into public.area_task_assignees(task_id, org_id, person_id, is_responsible) values (t.id, t.org_id, me, true)
      on conflict (task_id, person_id) do update set is_responsible = true;
    perform private.log_task_event(t, 'accepted', null, jsonb_build_object('person', me));
    perform private.notify_task_answer(t, h.proposed_by, 'task_responsible_accepted', private.person_name(t.org_id, me));
  else
    perform private.log_task_event(t, 'declined', null, jsonb_build_object('person', me));
    for u in select private.team_managers(t.org_id, t.team_id) union select h.proposed_by loop
      continue when u is null or u = auth.uid();
      perform private.notify_task_user(t, u, 'task_responsible_declined', private.person_name(t.org_id, me), null);
    end loop;
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.cancel_task_responsible_proposal(p_handoff uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h public.area_task_handoffs; t public.area_tasks; m public.meetings;
begin
  select h0.* into h from public.area_task_handoffs h0 where h0.id = p_handoff;
  if h.id is null or auth.uid() is null then raise exception 'Forbidden' using errcode = '42501'; end if;
  m := private.open_meeting((select meeting_id from public.area_tasks where id = h.task_id));
  select * into t from public.area_tasks where id = h.task_id for update;
  select * into h from public.area_task_handoffs where id = p_handoff for update;
  if not private.can_manage_faculties(t.org_id, t.team_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if h.status = 'cancelled' then return; end if;
  if h.status <> 'pending' then raise exception 'Proposal no longer pending'; end if;
  update public.area_task_handoffs set status = 'cancelled', responded_at = now() where id = h.id;
  perform private.log_task_event(t, 'proposal_cancelled', null, jsonb_build_object('person', h.to_person));
  -- The other side of the rule: who had it to answer no longer has to.
  perform private.notify_task_answer(t, pr.user_id, 'task_responsible_withdrawn', null)
     from public.profiles pr where pr.org_id = t.org_id and pr.person_id = h.to_person;
end $function$;

CREATE OR REPLACE FUNCTION public.accept_area_task_proposal(p_task uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t public.area_tasks; m public.meetings;
begin
  select * into t from public.area_tasks where id = p_task for update;
  if t.id is null then raise exception 'Forbidden' using errcode = '42501'; end if;
  m := private.open_meeting(t.meeting_id);
  if not private.can_manage_area(t.org_id, t.team_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if t.status = 'active' then return; end if;
  update public.area_tasks set status = 'active', updated_at = now() where id = t.id;
  perform private.recompute_area_state(t.org_id, t.meeting_id, t.team_id, true);
  perform private.notify_task_answer(t, t.proposed_by, 'task_proposal_accepted', private.person_label(t.org_id, auth.uid()));
end $function$;

CREATE OR REPLACE FUNCTION public.reject_area_task_proposal(p_task uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t public.area_tasks; m public.meetings;
begin
  select * into t from public.area_tasks where id = p_task for update;
  if t.id is null then return; end if;
  m := private.open_meeting(t.meeting_id);
  if not private.can_manage_area(t.org_id, t.team_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if t.status <> 'proposed' then raise exception 'Not a proposal'; end if;
  delete from public.area_tasks where id = t.id;
  perform private.notify_task_answer(t, t.proposed_by, 'task_proposal_declined', private.person_label(t.org_id, auth.uid()));
end $function$;

-- Patched, not rewritten: later migrations keep adding to this function.
do $do$
declare v_def text := pg_get_functiondef('private.expire_operational_notices(timestamptz)'::regprocedure);
        v_anchor constant text := $a$'task_responsible_declined', 'task_responsible_offer',$a$;
begin
  if strpos(v_def, '''live_replacement_declined''') > 0 then return; end if;
  if (length(v_def) - length(replace(v_def, v_anchor, ''))) <> length(v_anchor) then
    raise exception 'expire_operational_notices changed: add the kinds by hand';
  end if;
  execute replace(v_def, v_anchor, v_anchor || $a$
       'live_replacement_declined', 'task_responsible_accepted', 'task_responsible_withdrawn',
       'task_proposal_accepted', 'task_proposal_declined',$a$);
end $do$;
