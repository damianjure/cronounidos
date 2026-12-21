-- Avisos tanda 1 (S6-S10 of odd/tasks/avisos-tanda-1.md): when a meeting is
-- published, each Responsable (area_roles.level='responsible', approved account,
-- active team) of each team with people or required places in the published
-- plan gets ONE in-app notice, kind `team_published`: who is placed and which
-- places are open. It is also mailed (mail kind `team_published`, class notice,
-- through private.enqueue_mail).
--   * Deferred to commit, like notify_meeting_assignments: a publish that goes
--     through intermediate states leaves only the final plan's notices.
--   * Republish: it notifies again only if date, time, people or open places of
--     that team changed since the person's last notice for it. The notice is
--     marked `update`; `teamChanged` says people or places changed, and
--     `previousDate` / `previousTime` say what moved. A title change alone is
--     not a change of the team.
--   * Who does not get it: whoever publishes, a team withdrawn from a rehearsal
--     (or neither the owner nor an accepted guest), a Responsable who cannot
--     read the meeting, a meeting that already started, is closed or is past.
--     «Sin cubrir» is the week mail's rule (20270218122800): a required or
--     critical place with nobody, or only a «no puedo».
--   * People and places are compared by a fingerprint of their ids, not by the
--     shown names: two people called Ana are two people, and the lists are cut.
--     It stays in the notice and never travels in the mail.
--   * The mail replaces the person's still unsent older mail of the same
--     meeting and team, and is worded against what that person last got by mail.
--     The worker cancels it at send time if the meeting is no longer published
--     or is past, the team no longer takes part, or the person is no longer
--     Responsable of the team or can no longer read the meeting
--     (private.team_published_mail_open).
--   * A failure in the notice or the mail never blocks publishing: each body
--     turns its errors into a warning. No notes, reasons, emails or phones.
-- Not applied anywhere yet. Re-runnable: every statement checks before it
-- changes.

insert into private.mail_kinds(kind,class) values('team_published','notice')
on conflict(kind) do nothing;

-- Is the meeting still ahead and published? Not closed, not started, not live.
create or replace function private.team_published_window_open(p_meeting uuid) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare m public.meetings; rv public.meeting_revisions;
begin
 select * into m from public.meetings where id=p_meeting;
 if m.id is null or m.status<>'published' or m.published_revision_id is null then return false; end if;
 if private.meeting_closed(m.id) or exists(select 1 from public.meeting_live_state l where l.meeting_id=m.id) then return false; end if;
 select * into rv from public.meeting_revisions where id=m.published_revision_id;
 return coalesce(((coalesce(rv.local_date,m.date)+coalesce(rv.start_local_time,m.start_local_time,time '00:00'))
  at time zone coalesce(m.timezone,'America/Argentina/Buenos_Aires'))>clock_timestamp(),false);
end $$;
revoke all on function private.team_published_window_open(uuid) from public,anon,authenticated;

-- Does the team take part in the meeting? Only a team rehearsal restricts it:
-- its owner and the accepted guests that did not withdraw (the week mail's rule).
create or replace function private.team_takes_part(p_meeting uuid,p_team uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.meetings m where m.id=p_meeting
  and (m.owner_team_id is null or m.owner_team_id=p_team or exists(select 1 from public.rehearsal_invitations i
   where i.meeting_id=m.id and i.team_id=p_team and i.status='accepted'))
  and not exists(select 1 from public.rehearsal_invitations i
   where i.meeting_id=m.id and i.team_id=p_team and i.status='withdrawn'))
$$;
revoke all on function private.team_takes_part(uuid,uuid) from public,anon,authenticated;

create or replace function private.notify_team_published(p_meeting uuid) returns void
language plpgsql security definer set search_path='' as $$
declare m public.meetings; rv public.meeting_revisions; t record; r record;
 actor uuid:=auth.uid(); caller text; readable boolean; title text; d date; tm text;
 names text[]; people_total integer; roles text[]; open_total integer; people_ids text; role_ids text; pl jsonb; prev jsonb; changed boolean;
begin
 select * into m from public.meetings where id=p_meeting;
 if m.id is null or not private.team_published_window_open(m.id) then return; end if;
 select * into rv from public.meeting_revisions where id=m.published_revision_id;
 title:=coalesce(rv.title,m.title);
 d:=coalesce(rv.local_date,m.date);
 tm:=to_char(coalesce(rv.start_local_time,m.start_local_time),'HH24:MI');
 caller:=coalesce(current_setting('request.jwt.claim.sub',true),'');
 for t in
  select tm2.id,tm2.name from public.teams tm2
  where tm2.org_id=m.org_id and tm2.active
   and private.team_takes_part(m.id,tm2.id)
   and (exists(select 1 from private.meeting_people_places(m.id) mp where mp.team_id=tm2.id and mp.status<>'unavailable')
    or exists(select 1 from public.meeting_required_positions p
     where p.meeting_id=m.id and p.team_id=tm2.id and p.priority in('critical','required'))
    -- A team left with nobody and no place hears that change once.
    or exists(select 1 from public.assignment_notifications n
     where n.meeting_id=m.id and n.kind='team_published' and n.payload_json->>'teamId'=tm2.id::text))
  order by tm2.name,tm2.id
 loop
  -- Who is placed (a «no puedo» is not), by first name, once per person.
  select coalesce(array_agg(n.first_name order by n.first_name,n.pid),'{}'),count(*)::integer,
   string_agg(n.pid::text,',' order by n.pid) into names,people_total,people_ids
  from (select distinct pe.id pid,pe.first_name
   from private.meeting_people_places(m.id) mp
   join public.people pe on pe.id=mp.person_id and pe.org_id=m.org_id and pe.active and btrim(pe.first_name)<>''
   where mp.team_id=t.id and mp.status<>'unavailable') n;
  -- Open places: the week mail's rule, one entry per place.
  select coalesce(array_agg(x.role order by x.role,x.pid),'{}'),count(*)::integer,
   string_agg(x.rid::text,',' order by x.rid) into roles,open_total,role_ids
  from (select ro.name role,ro.id rid,p.id pid
   from public.meeting_required_positions p
   join public.roles ro on ro.id=p.role_id and ro.org_id=p.org_id
   where p.meeting_id=m.id and p.team_id=t.id and p.priority in('critical','required')
    and not exists(select 1 from public.assignments a
     where a.position_id=p.id and a.replaced_by_id is null and a.status<>'unavailable')) x;
  pl:=jsonb_strip_nulls(jsonb_build_object('title',title,'date',d::text,'time',tm,'team',t.name,'teamId',t.id,
   'people',to_jsonb(names[1:8]),'peopleTotal',people_total,'open',to_jsonb(roles[1:5]),'openTotal',open_total,
   'fingerprint',md5(coalesce(people_ids,'')||'|'||coalesce(role_ids,''))));
  for r in
   select ar.user_id from public.area_roles ar
   join public.memberships ms on ms.org_id=ar.org_id and ms.user_id=ar.user_id and ms.status='approved'
   where ar.org_id=m.org_id and ar.team_id=t.id and ar.level='responsible'
    and ar.user_id is distinct from actor
   order by ar.user_id
  loop
   -- The visibility rules read auth.uid(): ask as the recipient, then put the
   -- caller back (as private.assignment_email_message does).
   perform set_config('request.jwt.claim.sub',r.user_id::text,true);
   readable:=private.can_read_meeting(m.id);
   perform set_config('request.jwt.claim.sub',caller,true);
   continue when not readable;
   select n.payload_json into prev from public.assignment_notifications n
   where n.user_id=r.user_id and n.meeting_id=m.id and n.kind='team_published' and n.payload_json->>'teamId'=t.id::text
   order by n.created_at desc,n.id desc limit 1;
   -- Nothing to say of a team that has nothing and never had.
   continue when prev is null and people_total=0 and open_total=0;
   if prev is not null then
    -- Same day, hour, people and places: silent. The title alone is no change.
    continue when (prev->>'date',prev->>'time',prev->>'fingerprint')
     is not distinct from (pl->>'date',pl->>'time',pl->>'fingerprint');
    changed:=prev->>'fingerprint' is distinct from pl->>'fingerprint';
    pl:=pl||jsonb_strip_nulls(jsonb_build_object('update',true,
     'teamChanged',case when changed then true end,
     'previousDate',case when prev->>'date' is distinct from pl->>'date' then prev->>'date' end,
     'previousTime',case when prev->>'time' is distinct from pl->>'time' then prev->>'time' end));
   end if;
   insert into public.assignment_notifications(org_id,user_id,meeting_id,assignment_id,kind,payload_json)
   values(m.org_id,r.user_id,m.id,null,'team_published',pl);
   -- The next recipient of this team gets the content without the update marks.
   pl:=pl-array['update','teamChanged','previousDate','previousTime'];
  end loop;
 end loop;
 perform set_config('request.jwt.claim.sub',caller,true);
end $$;
revoke all on function private.notify_team_published(uuid) from public,anon,authenticated;

create or replace function private.queue_team_published_notices() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 begin
  perform private.notify_team_published(new.id);
 exception when others then raise warning 'queue_team_published_notices: %',sqlerrm;
 end;
 return null;
end $$;
revoke all on function private.queue_team_published_notices() from public,anon,authenticated;

drop trigger if exists notify_team_published on public.meetings;
create constraint trigger notify_team_published
 after update of published_revision_id on public.meetings
 deferrable initially deferred
 for each row when (new.published_revision_id is not null and new.published_revision_id is distinct from old.published_revision_id)
 execute function private.queue_team_published_notices();

-- An operational notice of one meeting: it leaves 48 hours after the meeting is
-- closed or cancelled, like the others (20261129090500, retention policy A).
do $do$
declare d text; n text;
begin
 d:=pg_get_functiondef('private.expire_operational_notices(timestamptz)'::regprocedure);
 if position('team_published' in d)>0 then return; end if;
 n:=replace(d,$a$'assigned', 'removed', 'meeting_cancelled',$a$,$a$'team_published', 'assigned', 'removed', 'meeting_cancelled',$a$);
 if n=d then raise exception 'expire_operational_notices patch did not apply'; end if;
 execute n;
end $do$;
revoke all on function private.expire_operational_notices(timestamptz) from public,anon,authenticated;

-- The mail, from the notice. The fact carries the notice id, so each notice is
-- one mail; the person's older unsent mail for the same meeting and team goes.
create or replace function private.queue_team_published_mail() returns trigger
language plpgsql security definer set search_path='' as $$
declare v_prefix text; held jsonb; pl jsonb;
begin
 begin
  v_prefix:=new.meeting_id||':'||(new.payload_json->>'teamId')||':';
  pl:=jsonb_build_object('meetingId',new.meeting_id)||(new.payload_json-'fingerprint');
  select q.payload into held from private.mail_outbox q
  where q.user_id=new.user_id and q.kind='team_published' and q.status='pending' and q.attempts=0
   and left(q.fact,length(v_prefix))=v_prefix order by q.created_at desc,q.id limit 1 for update;
  if found then
   update private.mail_outbox set status='cancelled',last_error='replaced'
   where user_id=new.user_id and kind='team_published' and status='pending' and attempts=0
    and left(fact,length(v_prefix))=v_prefix;
   if not held?'update' then
    -- The first mail never left: this one is the first they get.
    pl:=pl-array['update','teamChanged','previousDate','previousTime'];
   else
    -- Word it against the last mail that left, not the one that did not.
    pl:=pl||jsonb_strip_nulls(jsonb_build_object('teamChanged',coalesce(held->'teamChanged',pl->'teamChanged'),
     'previousDate',coalesce(held->'previousDate',pl->'previousDate'),
     'previousTime',coalesce(held->'previousTime',pl->'previousTime')));
    if pl->>'previousDate'=pl->>'date' then pl:=pl-'previousDate'; end if;
    if pl->>'previousTime'=pl->>'time' then pl:=pl-'previousTime'; end if;
    -- Back to what they already know: nothing to send.
    if not pl?|array['teamChanged','previousDate','previousTime'] then return null; end if;
   end if;
  end if;
  perform private.enqueue_mail(new.user_id,'team_published',v_prefix||new.id,jsonb_strip_nulls(pl));
 exception when others then raise warning 'queue_team_published_mail: %',sqlerrm;
 end;
 return null;
end $$;
revoke all on function private.queue_team_published_mail() from public,anon,authenticated;

drop trigger if exists queue_team_published_mail on public.assignment_notifications;
create trigger queue_team_published_mail after insert on public.assignment_notifications
 for each row when (new.kind='team_published')
 execute function private.queue_team_published_mail();

-- Is the notice behind a queued mail still worth sending to that person? Read
-- by the worker at send time. The fact is «meeting:team:notice».
create or replace function private.team_published_mail_open(p_user uuid,p_fact text) returns boolean
language plpgsql volatile security definer set search_path='' as $$
declare mid uuid; tid uuid; caller text; readable boolean;
begin
 -- Any error means «not open»: that one mail is cancelled and the worker goes on.
 begin
  mid:=split_part(p_fact,':',1)::uuid;
  tid:=split_part(p_fact,':',2)::uuid;
  -- The visibility rules read auth.uid(): ask as the recipient, then put the
  -- caller back. An error rolls the setting back with this block.
  caller:=coalesce(current_setting('request.jwt.claim.sub',true),'');
  perform set_config('request.jwt.claim.sub',p_user::text,true);
  readable:=private.can_read_meeting(mid);
  perform set_config('request.jwt.claim.sub',caller,true);
  return readable and private.team_published_window_open(mid) and private.team_takes_part(mid,tid)
   and exists(select 1 from public.area_roles ar
    join public.teams t on t.org_id=ar.org_id and t.id=ar.team_id and t.active
    join public.memberships ms on ms.org_id=ar.org_id and ms.user_id=ar.user_id and ms.status='approved'
    join public.meetings m on m.id=mid and m.org_id=ar.org_id
    where ar.user_id=p_user and ar.team_id=tid and ar.level='responsible');
 exception when others then return false;
 end;
end $$;
revoke all on function private.team_published_mail_open(uuid,text) from public,anon,authenticated;

-- claim_mail_emails (20270218122200, patched since): same body, one check added
-- next to the request check. A notice that is no longer open is cancelled as
-- «no_longer_valid» (or left for review if a send already began).
do $do$
declare d text; n text;
begin
 d:=pg_get_functiondef('public.claim_mail_emails(text,text,integer,text[])'::regprocedure);
 if position('team_published_mail_open' in d)>0 then return; end if;
 n:=replace(d,
  $a$if job.kind='request' and not private.request_mail_open(job.user_id,job.fact) then$a$,
  $a$if job.kind='team_published' and not private.team_published_mail_open(job.user_id,job.fact) then
   update private.mail_outbox set status=case when attempts=0 then 'cancelled' else 'review' end,last_error='no_longer_valid',lease_until=null where id=job.id;continue;
  end if;
  if job.kind='request' and not private.request_mail_open(job.user_id,job.fact) then$a$);
 if n=d then raise exception 'claim_mail_emails patch did not apply'; end if;
 execute n;
end $do$;
revoke all on function public.claim_mail_emails(text,text,integer,text[]) from public,anon,authenticated;
do $$begin
 if exists(select 1 from pg_roles where rolname='service_role') then
  grant execute on function public.claim_mail_emails(text,text,integer,text[]) to service_role;
 end if;
end $$;
