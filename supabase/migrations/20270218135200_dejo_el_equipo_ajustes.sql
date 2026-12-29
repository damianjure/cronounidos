-- «Dejó el equipo», second permissions review (29/12/2026). Same functions as
-- 20270218135100, with two changes:
--   * private.expire_team_left_notices: a notice whose assignments were all
--     deleted never expired.
--   * private.notify_team_left: out, in and out again cancelled the mail that was
--     waiting for everybody, also for whoever gets no new one (the Responsable who
--     takes the person out the second time). Now it is cancelled only for whoever
--     gets the mail that replaces it, which carries its posts.
-- Additive: no row is changed or deleted. Re-runnable.
--
-- Reverse:
--   * only this file: run 20270218135100 again, which writes both functions as
--     they were;
--   * the whole delivery: the «reverse>» lines of 20270218135100, and then the one
--     below. Without list_left_posts the app cannot read the notices of this kind,
--     so they are deleted: the posts they named stay as they are, uncovered.
-- reverse> delete from public.assignment_notifications where kind = 'team_left_posts';

create or replace function private.notify_team_left(p_org uuid, p_team uuid, p_person uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.teams; v_name text; v_ids uuid[]; v_mail jsonb; v_removal uuid; r record;
        v_old uuid[]; v_waiting jsonb; v_send boolean;
begin
  select * into t from public.teams where id = p_team and org_id = p_org;
  select btrim(first_name || ' ' || coalesce(last_name, '')) into v_name from public.people where id = p_person and org_id = p_org;
  select array_agg(distinct a.id) into v_ids
    from public.assignment_events e join public.assignments a on a.id = e.assignment_id and a.org_id = e.org_id
   where e.org_id = p_org and e.event = 'removed_from_team' and e.at = now()
     and e.details_json->>'team_id' = p_team::text and a.person_id = p_person and private.left_with_team(a.id);
  if v_ids is null then return; end if;
  select x.id into v_removal from public.team_member_removals x
   where x.org_id = p_org and x.team_id = p_team and x.person_id = p_person and x.at = now() limit 1;

  for r in
    with freed as (
      select i.id, n.team_id, n.meeting_id from unnest(v_ids) i(id) cross join lateral private.planner_notice_payload(i.id) n
    ), leads as (
      select distinct ar.user_id from public.area_roles ar
        join public.teams pt on pt.org_id = ar.org_id and pt.id = ar.team_id
       where ar.org_id = p_org and ar.level = 'responsible' and (ar.team_id = p_team or pt.area_key = 'program')
    )
    -- The Responsables know how many there are, readable or not, as before. The
    -- others never heard of a rehearsal that is private to them.
    select x.user_id, v_ids as ids from leads x where x.user_id is distinct from auth.uid()
    union all
    select d.user_id, array_agg(distinct f.id) from freed f
      cross join lateral private.decline_recipients(p_org, f.team_id, f.id) d
     where d.user_id not in (select x.user_id from leads x) and d.user_id is distinct from auth.uid()
       and private.rehearsal_ok_as(d.user_id, f.meeting_id)
     group by d.user_id
     order by 1
  loop
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    values (p_org, r.user_id, null, 'team_left_posts', jsonb_build_object(
      'date', to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD'),
      'person', v_name, 'team', t.name, 'teamId', p_team, 'count', cardinality(r.ids), 'assignmentIds', to_jsonb(r.ids)));
    continue when v_removal is null;
    -- They had already left and that mail is still waiting: one mail says it all.
    select array_agg(w.id), coalesce(jsonb_agg(w.ids), '[]') into v_old, v_waiting
      from (select o.id, o.payload->'assignmentIds' as ids from private.mail_outbox o
             where o.user_id = r.user_id and o.kind = 'team_left_posts' and o.status in ('pending', 'retry')
               and o.payload->>'teamId' = p_team::text and o.payload->>'personId' = p_person::text
             for update) w;
    v_mail := jsonb_build_object('orgId', p_org, 'teamId', p_team, 'personId', p_person, 'assignmentIds',
      (select jsonb_agg(distinct i) from (select unnest(v_ids)::text union
        select e.id from jsonb_array_elements(v_waiting) l(ids) cross join lateral jsonb_array_elements_text(l.ids) e(id)) x(i)));
    -- The mail never blocks taking someone out of a team. If its text fails here
    -- it is queued all the same: private.mail_outbox keeps what happened to it.
    begin
      v_send := private.team_left_mail(r.user_id, v_mail) is not null;
    exception when others then
      raise warning 'notify_team_left: %', sqlerrm;
      v_send := true;
    end;
    begin
      -- The one waiting is cancelled only with the one that takes its place.
      if v_send and private.enqueue_mail(r.user_id, 'team_left_posts', v_removal::text, v_mail) is not null then
        update private.mail_outbox o set status = case when o.attempts = 0 then 'cancelled' else 'review' end,
            last_error = 'superseded', lease_until = null
         where o.id = any(v_old);
      end if;
    exception when others then raise warning 'notify_team_left: %', sqlerrm;
    end;
  end loop;
end $$;
revoke all on function private.notify_team_left(uuid, uuid, uuid) from public, anon, authenticated;

create or replace function private.expire_team_left_notices(p_now timestamptz) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_removed integer;
begin
  delete from public.assignment_notifications n
   where n.kind = 'team_left_posts'
     -- With every post deleted there is nothing left to cover: it goes too.
     and (select coalesce(bool_and(coalesce((m.status = 'finished' and m.closed_at <= p_now - interval '48 hours')
            or (m.status = 'cancelled' and m.cancelled_at <= p_now - interval '48 hours'), false)), true)
       from jsonb_array_elements_text(n.payload_json->'assignmentIds') i(id)
       join public.assignments a on a.id = i.id::uuid and a.org_id = n.org_id
       join public.meetings m on m.id = a.meeting_id);
  get diagnostics v_removed = row_count;
  return v_removed;
end $$;
revoke all on function private.expire_team_left_notices(timestamptz) from public, anon, authenticated;
