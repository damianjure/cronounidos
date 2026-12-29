-- Someone taken out of a team (owner, 29/12/2026): the same people hear about it
-- as before, once each. It was one notice and one mail per post, and one more
-- notice («Buscá reemplazo») to the Responsables.
--   * private.notify_team_left writes one `team_left_posts` per person. Its
--     audience is the union of the two of before: private.decline_recipients of
--     each post, and the Responsables of the team and of Coordinación. Never
--     whoever did it. Whoever left is in it only if they can still cover a post
--     (an Admin, a Responsable of Coordinación): it is worked out once their
--     access to the team is gone.
--   * The row keeps who left, the team, how many posts and their ids: no title,
--     date or function. public.list_left_posts gives them when the person reads,
--     post by post, by what they may read at that moment: a private rehearsal
--     goes away with the access, a draft shows only to who plans, and the others
--     read the published revision. A post they may not read is only in the number.
--   * One mail, kind `team_left_posts`, to whoever got the ones per post: the
--     Responsable of the team, or the stand-ins of private.team_notice_people.
--     private.team_left_mail asks private.assignment_email_content post by post,
--     so the audience and what may be said are that function's (published plan,
--     still open, readable). It is worked out again when the mail is sent: a post
--     already covered drops out, and with none left the mail is cancelled. A post
--     that fails is left out with a warning; if none could be read the mail stays
--     in `review` as content_error, never as «nothing to say».
--   * Out, in and out again before the mail leaves: the new mail takes the posts
--     of the one that was waiting, which is cancelled.
--   * No reason travels: before, the notice kept an old «No puedo» reason in its
--     payload although no screen showed it.
--   * private.notify_unavailable_response keeps telling every «No puedo»; it only
--     skips the posts freed by leaving (private.left_with_team).
-- Covers public.remove_team_member and public.remove_area_member, which calls it.
-- Suspending or deleting an account does not go through here: it already sends
-- one notice («Revisá las asignaciones de…») and no mail.
-- Additive: no row is changed or deleted. Notices and mails already written stay
-- as they are. Re-runnable: each patch checks before it changes.
--
-- Reverse: the lines marked «reverse>», in one transaction. It stops, changing
-- nothing, if a function no longer has the text it takes out. The notices already
-- written stay, with the number of posts and no list; the row of
-- private.mail_kinds and the value of the enum stay too.
-- reverse> do $reverse$
-- reverse> declare r record; definition text; times integer;
-- reverse> begin
-- reverse>   for r in select * from (values
-- reverse>     ('public.remove_team_member(uuid,uuid,uuid)',
-- reverse>       $a$    perform private.notify_team_left(p_org, p_team, p_person);
-- reverse> $a$,
-- reverse>       $a$    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
-- reverse>     select distinct p_org, r.user_id, null::uuid, 'replacement_needed'::public.assignment_notice_kind,
-- reverse>            jsonb_build_object('title', 'Buscá reemplazo en ' || t.name, 'date', to_char(v_today, 'YYYY-MM-DD'),
-- reverse>                               'team', t.name, 'person', v_name,
-- reverse>                               'message', v_name || ' dejó el equipo y quedaron ' || v_n || ' asignaciones futuras por cubrir.')
-- reverse>       from public.area_roles r
-- reverse>       join public.teams pt on pt.org_id = r.org_id and pt.id = r.team_id
-- reverse>      where r.org_id = p_org and r.level = 'responsible'
-- reverse>        and (r.team_id = p_team or pt.area_key = 'program')
-- reverse>        and r.user_id is distinct from auth.uid();
-- reverse> $a$),
-- reverse>     ('private.notify_unavailable_response()',
-- reverse>       $a$begin
-- reverse>   -- Freed by leaving the team: private.notify_team_left tells them all at once.
-- reverse>   if private.left_with_team(new.id) then return null; end if;
-- reverse>   insert into public.assignment_notifications$a$,
-- reverse>       $a$begin
-- reverse>   insert into public.assignment_notifications$a$),
-- reverse>     ('public.claim_mail_emails(text,text,integer,text[])',
-- reverse>       $a$  if job.kind='team_left_posts' then
-- reverse>    -- Whoever had switched off the mail per post keeps it off.
-- reverse>    if private.mail_muted(job.user_id,'planner_unavailable_response') then
-- reverse>     update private.mail_outbox set status=case when attempts=0 then 'cancelled' else 'review' end,last_error='muted_by_user',lease_until=null where id=job.id;continue;
-- reverse>    end if;
-- reverse>    begin
-- reverse>     job.payload:=private.team_left_mail(job.user_id,job.payload);
-- reverse>    exception when others then
-- reverse>     raise warning 'claim_mail_emails, %: %',job.id,sqlerrm;
-- reverse>     update private.mail_outbox set status='review',last_error='content_error',lease_until=null where id=job.id;continue;
-- reverse>    end;
-- reverse>    if job.payload is null then
-- reverse>     update private.mail_outbox set status=case when attempts=0 then 'cancelled' else 'review' end,last_error='no_longer_valid',lease_until=null where id=job.id;continue;
-- reverse>    end if;
-- reverse>   end if;
-- reverse>   if job.kind='team_pending' and not private.team_pending_mail_open(job.user_id,job.fact) then$a$,
-- reverse>       $a$  if job.kind='team_pending' and not private.team_pending_mail_open(job.user_id,job.fact) then$a$),
-- reverse>     ('private.mail_topic(text)',
-- reverse>       $a$'planner_unavailable_response','team_left_posts','invitation_expired'$a$,
-- reverse>       $a$'planner_unavailable_response','invitation_expired'$a$),
-- reverse>     ('private.expire_operational_notices(timestamptz)',
-- reverse>       $a$  get diagnostics v_removed = row_count;
-- reverse>   v_removed := v_removed + private.expire_team_left_notices(p_now);
-- reverse> $a$,
-- reverse>       $a$  get diagnostics v_removed = row_count;
-- reverse> $a$)
-- reverse>   ) as v(fn, added, before)
-- reverse>   loop
-- reverse>     definition := pg_catalog.pg_get_functiondef(r.fn::regprocedure);
-- reverse>     times := (length(definition) - length(replace(definition, r.added, ''))) / length(r.added);
-- reverse>     if times <> 1 then
-- reverse>       raise exception 'reverse, %: expected the text once, found %', r.fn, times;
-- reverse>     end if;
-- reverse>     execute replace(definition, r.added, r.before);
-- reverse>   end loop;
-- reverse> end
-- reverse> $reverse$;
-- reverse> update private.mail_outbox set status = 'cancelled', last_error = 'no_longer_valid', lease_until = null
-- reverse>  where kind = 'team_left_posts' and status in ('pending', 'retry', 'processing');
-- reverse> drop function public.list_left_posts(), private.notify_team_left(uuid, uuid, uuid),
-- reverse>   private.team_left_mail(uuid, jsonb), private.expire_team_left_notices(timestamptz);

insert into private.mail_kinds(kind,class) values('team_left_posts','notice') on conflict(kind) do nothing;

-- What the mail says to that person right now; null when there is nothing (any
-- more) to say. The queue holds ids only: {orgId, teamId, personId, assignmentIds}.
create or replace function private.team_left_mail(p_user uuid, p_payload jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare q private.assignment_email_outbox; a record; content jsonb; posts jsonb := '[]'; caller text;
        v_team public.teams; v_person text; v_role text; v_own boolean; v_error text;
begin
  select * into v_team from public.teams where id = (p_payload->>'teamId')::uuid and org_id = (p_payload->>'orgId')::uuid;
  if v_team.id is null then return null; end if;
  q.user_id := p_user;
  q.org_id := v_team.org_id;
  q.kind := 'planner_unavailable_response';
  caller := coalesce(current_setting('request.jwt.claim.sub', true), '');
  -- The visibility rules read auth.uid(): ask as the recipient, then put the
  -- caller back. Callers run this in a block, which puts it back on an error.
  perform set_config('request.jwt.claim.sub', p_user::text, true);
  for a in
    select x.id, x.meeting_id from public.assignments x
     where x.org_id = v_team.org_id
       and x.id in (select v::uuid from jsonb_array_elements_text(p_payload->'assignmentIds') v)
       and private.left_with_team(x.id)
  loop
    -- One post that fails does not take the others with it.
    begin
      q.meeting_id := a.meeting_id;
      q.items := jsonb_build_array(jsonb_build_object('assignmentId', a.id));
      content := private.assignment_email_content(q);
    exception when others then
      v_error := sqlerrm;
      raise warning 'team_left_mail, assignment %: %', a.id, v_error;
      content := null;
    end;
    continue when content is null;
    v_person := content->>'person';
    -- «Música · Guitarra»: the team is already in the heading.
    v_role := content->'roles'->>0;
    if v_role = v_team.name then v_role := null;
    elsif starts_with(v_role, v_team.name || ' · ') then v_role := substr(v_role, length(v_team.name) + 4);
    end if;
    posts := posts || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'assignmentId', a.id, 'meetingId', a.meeting_id, 'title', content->'title',
      'date', content->'date', 'time', content->'time', 'role', nullif(v_role, ''))));
  end loop;
  perform set_config('request.jwt.claim.sub', caller, true);
  if posts = '[]' then
    if v_error is not null then raise exception 'team_left_mail: %', v_error; end if;
    return null;
  end if;
  v_own := exists(select 1 from private.team_responsibles(v_team.org_id, v_team.id, null) x where x.user_id = p_user);
  return jsonb_strip_nulls(jsonb_build_object('person', v_person, 'team', v_team.name,
    'posts', (select jsonb_agg(p order by p->>'date', p->>'time', p->>'role', p->>'assignmentId') from jsonb_array_elements(posts) p),
    'standIn', case when not v_own then true end));
end $$;
revoke all on function private.team_left_mail(uuid, jsonb) from public, anon, authenticated;

-- One notice per person, and the mail. Called by remove_team_member at its end:
-- the posts it freed are the ones whose event carries this transaction's instant.
create or replace function private.notify_team_left(p_org uuid, p_team uuid, p_person uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.teams; v_name text; v_ids uuid[]; v_mail jsonb; v_removal uuid; r record; old record;
        v_waiting jsonb := '{}'; v_send boolean;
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

  -- They had already left and the mail is still waiting: one mail says it all.
  for old in
    update private.mail_outbox o set status = case when o.attempts = 0 then 'cancelled' else 'review' end,
        last_error = 'superseded', lease_until = null
     where o.kind = 'team_left_posts' and o.status in ('pending', 'retry')
       and o.payload->>'teamId' = p_team::text and o.payload->>'personId' = p_person::text
    returning o.user_id, o.payload->'assignmentIds' as ids
  loop
    v_waiting := v_waiting || jsonb_build_object(old.user_id::text, coalesce(v_waiting->(old.user_id::text), '[]') || old.ids);
  end loop;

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
    v_mail := jsonb_build_object('orgId', p_org, 'teamId', p_team, 'personId', p_person, 'assignmentIds',
      (select jsonb_agg(distinct i) from jsonb_array_elements(to_jsonb(v_ids) || coalesce(v_waiting->(r.user_id::text), '[]')) i));
    -- The mail never blocks taking someone out of a team. If its text fails here
    -- it is queued all the same: private.mail_outbox keeps what happened to it.
    begin
      v_send := private.team_left_mail(r.user_id, v_mail) is not null;
    exception when others then
      raise warning 'notify_team_left: %', sqlerrm;
      v_send := true;
    end;
    begin
      if v_send then perform private.enqueue_mail(r.user_id, 'team_left_posts', v_removal::text, v_mail); end if;
    exception when others then raise warning 'notify_team_left: %', sqlerrm;
    end;
  end loop;
end $$;
revoke all on function private.notify_team_left(uuid, uuid, uuid) from public, anon, authenticated;

-- The posts of my own «dejó el equipo» notices that I may read now, with the
-- revision that I may read: private.revision_visible is the rule of the tables.
create or replace function public.list_left_posts() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('noticeId', x.notice_id, 'posts', x.posts)), '[]')
  from (
    select n.id as notice_id, jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'assignmentId', a.id, 'meetingId', m.id, 'title', coalesce(r.title, m.title), 'date', coalesce(r.local_date, m.date)::text,
        'time', to_char(coalesce(r.start_local_time, m.start_local_time), 'HH24:MI'), 'role', ro.name))
      order by coalesce(r.local_date, m.date), coalesce(r.start_local_time, m.start_local_time), ro.name, a.id) as posts
    from public.assignment_notifications n
    cross join lateral jsonb_array_elements_text(n.payload_json->'assignmentIds') i(id)
    join public.assignments a on a.id = i.id::uuid and a.org_id = n.org_id
    join public.meetings m on m.id = a.meeting_id and m.org_id = n.org_id
    join lateral (
      select v.* from public.meeting_revisions v
       where v.meeting_id = m.id and v.id in (m.draft_revision_id, m.published_revision_id) and private.revision_visible(v.id)
       order by v.id is not distinct from m.draft_revision_id desc limit 1) r on true
    left join public.meeting_required_positions p on p.id = a.position_id
    left join public.roles ro on ro.id = coalesce(p.role_id, a.role_id)
    where n.user_id = auth.uid() and n.kind = 'team_left_posts' and private.is_member(n.org_id)
      -- A post of a block that only the draft has says nothing to who reads the
      -- published revision.
      and (r.id is not distinct from m.draft_revision_id or a.position_id is not null
        or exists (select 1 from public.meeting_blocks b where b.revision_id = r.id and (b.id = a.block_id
          or exists (select 1 from public.block_assignment_links l where l.block_id = b.id and l.assignment_id = a.id))))
    group by n.id
  ) x
$$;
revoke all on function public.list_left_posts() from public, anon, authenticated;
grant execute on function public.list_left_posts() to authenticated;

-- The notice points at no single meeting: it goes 48 hours after the last of its
-- meetings was closed or cancelled, as the ones per post did.
create or replace function private.expire_team_left_notices(p_now timestamptz) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_removed integer;
begin
  delete from public.assignment_notifications n
   where n.kind = 'team_left_posts'
     and (select bool_and(coalesce((m.status = 'finished' and m.closed_at <= p_now - interval '48 hours')
            or (m.status = 'cancelled' and m.cancelled_at <= p_now - interval '48 hours'), false))
       from jsonb_array_elements_text(n.payload_json->'assignmentIds') i(id)
       join public.assignments a on a.id = i.id::uuid and a.org_id = n.org_id
       join public.meetings m on m.id = a.meeting_id);
  get diagnostics v_removed = row_count;
  return v_removed;
end $$;
revoke all on function private.expire_team_left_notices(timestamptz) from public, anon, authenticated;

-- patch: the functions that exist, from their current definition.
do $migration$
declare r record; definition text; times integer;
begin
  for r in select * from (values
    ('public.remove_team_member(uuid,uuid,uuid)',
      $a$    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    select distinct p_org, r.user_id, null::uuid, 'replacement_needed'::public.assignment_notice_kind,
           jsonb_build_object('title', 'Buscá reemplazo en ' || t.name, 'date', to_char(v_today, 'YYYY-MM-DD'),
                              'team', t.name, 'person', v_name,
                              'message', v_name || ' dejó el equipo y quedaron ' || v_n || ' asignaciones futuras por cubrir.')
      from public.area_roles r
      join public.teams pt on pt.org_id = r.org_id and pt.id = r.team_id
     where r.org_id = p_org and r.level = 'responsible'
       and (r.team_id = p_team or pt.area_key = 'program')
       and r.user_id is distinct from auth.uid();
$a$,
      $a$    perform private.notify_team_left(p_org, p_team, p_person);
$a$),
    ('private.notify_unavailable_response()',
      $a$begin
  insert into public.assignment_notifications$a$,
      $a$begin
  -- Freed by leaving the team: private.notify_team_left tells them all at once.
  if private.left_with_team(new.id) then return null; end if;
  insert into public.assignment_notifications$a$),
    ('public.claim_mail_emails(text,text,integer,text[])',
      $a$  if job.kind='team_pending' and not private.team_pending_mail_open(job.user_id,job.fact) then$a$,
      $a$  if job.kind='team_left_posts' then
   -- Whoever had switched off the mail per post keeps it off.
   if private.mail_muted(job.user_id,'planner_unavailable_response') then
    update private.mail_outbox set status=case when attempts=0 then 'cancelled' else 'review' end,last_error='muted_by_user',lease_until=null where id=job.id;continue;
   end if;
   begin
    job.payload:=private.team_left_mail(job.user_id,job.payload);
   exception when others then
    raise warning 'claim_mail_emails, %: %',job.id,sqlerrm;
    update private.mail_outbox set status='review',last_error='content_error',lease_until=null where id=job.id;continue;
   end;
   if job.payload is null then
    update private.mail_outbox set status=case when attempts=0 then 'cancelled' else 'review' end,last_error='no_longer_valid',lease_until=null where id=job.id;continue;
   end if;
  end if;
  if job.kind='team_pending' and not private.team_pending_mail_open(job.user_id,job.fact) then$a$),
    ('private.mail_topic(text)',
      $a$'planner_unavailable_response','invitation_expired'$a$,
      $a$'planner_unavailable_response','team_left_posts','invitation_expired'$a$),
    ('private.expire_operational_notices(timestamptz)',
      $a$  get diagnostics v_removed = row_count;
$a$,
      $a$  get diagnostics v_removed = row_count;
  v_removed := v_removed + private.expire_team_left_notices(p_now);
$a$)
  ) as v(fn, old_text, new_text)
  loop
    definition := pg_catalog.pg_get_functiondef(r.fn::regprocedure);
    -- Already applied: running it again changes nothing.
    if position(r.new_text in definition) > 0 then continue; end if;
    times := (length(definition) - length(replace(definition, r.old_text, ''))) / length(r.old_text);
    if times <> 1 then
      raise exception '%: expected the text once, found %', r.fn, times;
    end if;
    execute replace(definition, r.old_text, r.new_text);
  end loop;
end
$migration$;
