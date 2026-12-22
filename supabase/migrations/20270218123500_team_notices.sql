-- Avisos tanda 3 (S1-S7 of odd/tasks/avisos-tanda-3.md): nobody is left without
-- hearing. The two kinds of notice are added by 20270218123400.
--   * S1 private.team_notice_people: who hears about a team. Its Responsables
--     (approved account and membership, active team) except the person named;
--     if none is left, the Responsables of the Programa team (same conditions
--     and exclusion); if none is left either, private.review_recipients. A team
--     that does not exist in the organization, or is off, has nobody. Nobody
--     outside the organization, ever.
--   * S2 the mail of «no puedo» (planner_unavailable_response) keeps going to the
--     team's Responsable and goes to S1's stand-ins when the team has none, and
--     also when the only Responsable is the very person who said «no puedo».
--     The in-app notice keeps its audience: every stand-in is a planner
--     recipient (a Responsable of the team holds `assign` for it, one of Programa
--     holds `plan` and `assign` org-wide, who reviews holds `administer` or
--     `plan`), so each one has the notice that the mail is queued from.
--   * S3 private.send_team_pending_notices (the daily job, 09:00): for each
--     published meeting from today to two days ahead that starts in 24 hours or
--     more, one notice per team and recipient (S1), kind `team_pending`, with the
--     first names (at most 5) of the people with an account who have not
--     answered («no sé» counts as not answered), and one mail. A Responsable is
--     not listed their own pending answer. Once per meeting, date, team and
--     person: a meeting moved to another date is told again. Rehearsals follow
--     private.team_takes_part.
--   * S4 whoever gets that notice for a team does not also get
--     `planner_unsure_pending` for that team in that meeting. The job runs it
--     first (the expression order of a sum is not defined, so they are separate
--     statements).
--   * S5 when a published meeting that has not started or passed is cancelled
--     (a deferred trigger), each Responsable of a team with people or required
--     places in it gets one notice, kind `team_cancelled`, naming their teams,
--     and one mail. Not to whoever cancels, nor to someone who already hears
--     `meeting_cancelled` for a place of their own. A team without a
--     Responsable notifies nobody else here. The decision does not depend on
--     whether the own notices were written before or after: it reads both the
--     notices and the state they are made from.
--   * S6 both are mail kinds (class notice, through private.enqueue_mail):
--     `team_pending` obeys the switch topic_asks, `team_cancelled` topic_mine,
--     quiet hours and the mute list. At send time each is cancelled if it is no
--     longer true for that person (private.team_pending_mail_open and
--     private.team_cancelled_mail_open, read by claim_mail_emails).
--   * S7 a failure in any of this never blocks an answer, a cancellation or the
--     daily job: each body turns its errors into a warning. Both in-app kinds
--     expire with the other operational notices. No notes, reasons, emails or
--     phones in payloads.
-- Not applied anywhere yet. Re-runnable: every statement checks before it
-- changes.

insert into private.mail_kinds(kind,class) values('team_pending','notice'),('team_cancelled','notice')
on conflict(kind) do nothing;

-- A team's own Responsables: approved account and membership, active team.
create or replace function private.team_responsibles(p_org uuid,p_team uuid,p_except uuid) returns table(user_id uuid)
language sql stable security definer set search_path='' as $$
 select distinct ar.user_id
 from public.area_roles ar
 join public.teams t on t.org_id=ar.org_id and t.id=ar.team_id and t.active
 join public.memberships ms on ms.org_id=ar.org_id and ms.user_id=ar.user_id and ms.status='approved'
 join public.profiles pr on pr.user_id=ar.user_id and pr.approved_at is not null
 where ar.org_id=p_org and ar.team_id=p_team and ar.level='responsible'
  and ar.user_id is distinct from p_except
$$;
revoke all on function private.team_responsibles(uuid,uuid,uuid) from public,anon,authenticated;

-- «Si no hay a quién avisar, sube un nivel»: the team's Responsables, else
-- those of Programa, else who reviews. `p_except` is left out at every level.
create or replace function private.team_notice_people(p_org uuid,p_team uuid,p_except uuid) returns table(user_id uuid)
language sql stable security definer set search_path='' as $$
 with ok as (select 1 from public.teams t where t.id=p_team and t.org_id=p_org and t.active),
  own as (select r.user_id from private.team_responsibles(p_org,p_team,p_except) r where exists(select 1 from ok)),
  prog as (select distinct r.user_id from public.teams pt
    cross join lateral private.team_responsibles(p_org,pt.id,p_except) r
   where pt.org_id=p_org and pt.area_key='program' and pt.active
    and exists(select 1 from ok) and not exists(select 1 from own)),
  rev as (select r.user_id from private.review_recipients(p_org,p_except) r
   where exists(select 1 from ok) and not exists(select 1 from own) and not exists(select 1 from prog))
 select o.user_id from own o union select p.user_id from prog p union select v.user_id from rev v
$$;
revoke all on function private.team_notice_people(uuid,uuid,uuid) from public,anon,authenticated;

-- S2: the mail of «no puedo» reads S1 instead of the team's Responsables alone.
do $do$
declare d text; old_text text; new_text text;
begin
 old_text:=$a$exists(select 1 from public.area_roles ar join public.teams tm on tm.org_id=ar.org_id and tm.id=ar.team_id
        where ar.org_id=q.org_id and ar.team_id=coalesce(p.team_id,a.team_id,blk.team_id) and ar.user_id=q.user_id
          and ar.level='responsible' and tm.active)$a$;
 new_text:=$a$exists(select 1 from private.team_notice_people(q.org_id,coalesce(p.team_id,a.team_id,blk.team_id),
        (select pr.user_id from public.profiles pr where pr.person_id=a.person_id and pr.org_id=a.org_id limit 1)) x
        where x.user_id=q.user_id)$a$;
 d:=pg_get_functiondef('private.assignment_email_content(private.assignment_email_outbox)'::regprocedure);
 if position('team_notice_people' in d)>0 then return; end if;
 if (length(d)-length(replace(d,old_text,'')))<>length(old_text) then
  raise exception 'assignment_email_content patch did not apply';
 end if;
 execute replace(d,old_text,new_text);
end $do$;
revoke all on function private.assignment_email_content(private.assignment_email_outbox) from public,anon,authenticated;

-- People of a team in the published plan who have not answered (pending or «no
-- sé») and can: someone with no account cannot. One row per person.
create or replace function private.team_pending_people(p_meeting uuid,p_team uuid,p_except uuid) returns table(person_id uuid,first_name text)
language sql stable security definer set search_path='' as $$
 select distinct pe.id,pe.first_name::text
 from public.meetings m
 cross join lateral private.meeting_people_places(m.id) mp
 join public.people pe on pe.id=mp.person_id and pe.org_id=m.org_id and pe.active and btrim(pe.first_name)<>''
 where m.id=p_meeting and mp.team_id=p_team and mp.status in('pending','unsure')
  and mp.person_id is distinct from p_except
  and exists(select 1 from public.profiles pr
   join public.memberships ms on ms.org_id=pr.org_id and ms.user_id=pr.user_id and ms.status='approved'
   where pr.person_id=pe.id and pr.org_id=m.org_id and pr.approved_at is not null)
$$;
revoke all on function private.team_pending_people(uuid,uuid,uuid) from public,anon,authenticated;

-- S3: the notice two days before. `p_now` lets a test fix the clock; the job
-- calls it with the real one.
create or replace function private.send_team_pending_notices(p_now timestamptz default clock_timestamp()) returns integer
language plpgsql security definer set search_path='' as $$
declare today date:=(p_now at time zone 'America/Argentina/Buenos_Aires')::date;
 t record; r record; caller text; readable boolean; me uuid; names text[]; total integer; stand boolean;
 sent integer:=0; made integer;
begin
 caller:=coalesce(current_setting('request.jwt.claim.sub',true),'');
 begin
  for t in
   select m.id mid,m.org_id,coalesce(rv.title,m.title) title,coalesce(rv.local_date,m.date) d,
    to_char(coalesce(rv.start_local_time,m.start_local_time),'HH24:MI') tm,tm2.id tid,tm2.name tname
   from public.meetings m
   join public.meeting_revisions rv on rv.id=m.published_revision_id
   join public.teams tm2 on tm2.org_id=m.org_id and tm2.active
   where m.status='published'
    and coalesce(rv.local_date,m.date) between today and today+2
    and coalesce(rv.scheduled_start,((coalesce(rv.local_date,m.date)+coalesce(rv.start_local_time,m.start_local_time,time '00:00'))
     at time zone coalesce(m.timezone,'America/Argentina/Buenos_Aires')))>=p_now+interval '24 hours'
    and not exists(select 1 from public.meeting_live_state l where l.meeting_id=m.id)
    and private.team_takes_part(m.id,tm2.id)
    and exists(select 1 from private.meeting_people_places(m.id) mp where mp.team_id=tm2.id and mp.status in('pending','unsure'))
   order by coalesce(rv.local_date,m.date),m.id,tm2.name,tm2.id
  loop
   begin
    made:=0;
    for r in select x.user_id from private.team_notice_people(t.org_id,t.tid,null) x order by x.user_id
    loop
     continue when exists(select 1 from public.assignment_notifications n
      where n.user_id=r.user_id and n.meeting_id=t.mid and n.kind='team_pending'
       and n.payload_json->>'teamId'=t.tid::text and n.payload_json->>'date'=t.d::text);
     me:=(select pr.person_id from public.profiles pr where pr.user_id=r.user_id);
     select coalesce(array_agg(n.first_name order by n.first_name,n.person_id),'{}'),count(*)::integer into names,total
     from private.team_pending_people(t.mid,t.tid,me) n;
     continue when total=0;
     -- The visibility rules read auth.uid(): ask as the recipient, then put the
     -- caller back (as private.notify_team_published does).
     perform set_config('request.jwt.claim.sub',r.user_id::text,true);
     readable:=private.can_read_meeting(t.mid);
     perform set_config('request.jwt.claim.sub',caller,true);
     continue when not readable;
     stand:=not exists(select 1 from private.team_responsibles(t.org_id,t.tid,null) x where x.user_id=r.user_id);
     insert into public.assignment_notifications(org_id,user_id,meeting_id,assignment_id,kind,payload_json)
     values(t.org_id,r.user_id,t.mid,null,'team_pending',
      jsonb_strip_nulls(jsonb_build_object('title',t.title,'date',t.d::text,'time',t.tm,'team',t.tname,'teamId',t.tid,
       'people',to_jsonb(names[1:5]),'peopleTotal',total,'daysLeft',t.d-today,'standIn',case when stand then true end)));
     made:=made+1;
    end loop;
    sent:=sent+made;
   exception when others then raise warning 'send_team_pending_notices: %',sqlerrm;
   end;
  end loop;
 exception when others then raise warning 'send_team_pending_notices: %',sqlerrm;
 end;
 perform set_config('request.jwt.claim.sub',caller,true);
 return sent;
end $$;
revoke all on function private.send_team_pending_notices(timestamptz) from public,anon,authenticated;

-- The daily job: the team notice goes before the one to planning (S4), and each
-- as its own statement so the order is the written one.
do $do$
declare d text; old_text text; new_text text;
begin
 old_text:='sent := sent + private.send_unsure_reminders() + private.send_planner_unsure_notices();';
 new_text:='sent := sent + private.send_unsure_reminders();
  sent := sent + private.send_team_pending_notices(p_now);
  sent := sent + private.send_planner_unsure_notices();';
 d:=pg_get_functiondef('private.send_assignment_reminders(timestamptz)'::regprocedure);
 if position('send_team_pending_notices' in d)>0 then return; end if;
 if (length(d)-length(replace(d,old_text,'')))<>length(old_text) then
  raise exception 'send_assignment_reminders patch did not apply';
 end if;
 execute replace(d,old_text,new_text);
end $do$;
revoke all on function private.send_assignment_reminders(timestamptz) from public,anon,authenticated;

-- S4: whoever has the team notice for that meeting, date and team is not told
-- again about its people who said «no sé».
do $do$
declare d text; old_text text; new_text text;
begin
 old_text:='and n.kind = ''planner_unsure_pending'');';
 new_text:='and n.kind = ''planner_unsure_pending'')
    and not exists (
      select 1 from public.assignment_notifications t
      where t.user_id = rcpt.user_id and t.meeting_id = a.meeting_id
        and t.kind = ''team_pending''
        and t.payload_json ->> ''teamId'' = p.team_id::text
        and t.payload_json ->> ''date'' = coalesce(r.local_date, m.date)::text);';
 d:=pg_get_functiondef('private.send_planner_unsure_notices()'::regprocedure);
 if position('team_pending' in d)>0 then return; end if;
 if (length(d)-length(replace(d,old_text,'')))<>length(old_text) then
  raise exception 'send_planner_unsure_notices patch did not apply';
 end if;
 execute replace(d,old_text,new_text);
end $do$;
revoke all on function private.send_planner_unsure_notices() from public,anon,authenticated;

-- The teams of a meeting that have people or required places in its published
-- plan: someone placed (not replaced, not «no puedo»), or a required or critical
-- place. It is private.meeting_people_places without the check that the meeting
-- is still published, because a cancelled meeting is exactly what is asked about.
-- A team that is off, or that a rehearsal leaves out, does not count.
create or replace function private.meeting_notice_teams(p_meeting uuid) returns table(team_id uuid)
language sql stable security definer set search_path='' as $$
 select distinct x.team_id
 from (
  select coalesce(p.team_id,a.team_id,blk.team_id) team_id
  from public.meetings m
  join public.assignments a on a.meeting_id=m.id
  left join public.meeting_required_positions p on p.id=a.position_id
  left join lateral (select b.id,b.team_id from public.meeting_blocks b
    where b.revision_id=m.published_revision_id and (b.id=a.block_id or exists(
     select 1 from public.block_assignment_links l where l.block_id=b.id and l.assignment_id=a.id))
    order by b.sort_order limit 1) blk on a.position_id is null
  where m.id=p_meeting and a.replaced_by_id is null and a.status<>'unavailable'
   and (a.position_id is not null or blk.id is not null)
  union all
  select p.team_id from public.meeting_required_positions p
  where p.meeting_id=p_meeting and p.priority in('critical','required')) x
 join public.teams t on t.id=x.team_id and t.active
 join public.meetings mm on mm.id=p_meeting and mm.org_id=t.org_id
 where private.team_takes_part(p_meeting,x.team_id)
$$;
revoke all on function private.meeting_notice_teams(uuid) from public,anon,authenticated;

-- S5: the notice of a cancelled meeting, to the Responsable of each team.
create or replace function private.notify_team_cancelled(p_meeting uuid) returns void
language plpgsql security definer set search_path='' as $$
declare m public.meetings; rv public.meeting_revisions; r record;
 actor uuid:=auth.uid(); caller text; readable boolean; d date; tm text; starts timestamptz;
begin
 select * into m from public.meetings where id=p_meeting;
 if m.id is null or m.status<>'cancelled' or m.published_revision_id is null then return; end if;
 -- Started or passed: nothing to prepare any more.
 if exists(select 1 from public.meeting_live_state l where l.meeting_id=m.id) then return; end if;
 select * into rv from public.meeting_revisions where id=m.published_revision_id;
 d:=coalesce(rv.local_date,m.date);
 tm:=to_char(coalesce(rv.start_local_time,m.start_local_time),'HH24:MI');
 starts:=coalesce(rv.scheduled_start,((d+coalesce(rv.start_local_time,m.start_local_time,time '00:00'))
  at time zone coalesce(m.timezone,'America/Argentina/Buenos_Aires')));
 if starts<=clock_timestamp() then return; end if;
 caller:=coalesce(current_setting('request.jwt.claim.sub',true),'');
 for r in
  select x.user_id,array_agg(tm2.name order by tm2.name,tm2.id) names,array_agg(tm2.id::text order by tm2.id::text) ids
  from (select distinct nt.team_id from private.meeting_notice_teams(m.id) nt) nt
  join public.teams tm2 on tm2.id=nt.team_id
  cross join lateral private.team_responsibles(m.org_id,tm2.id,actor) x
  where not exists(select 1 from public.assignment_notifications n
    where n.user_id=x.user_id and n.meeting_id=m.id and n.kind in('team_cancelled','meeting_cancelled'))
   -- The own notices may not be written yet: the state they are made from is
   -- what says who is about to get «meeting_cancelled» for a place of their own.
   and not exists(select 1 from private.assignment_notice_state s
    join public.assignments a on a.id=s.assignment_id
    where s.user_id=x.user_id and s.meeting_id=m.id and s.visible and a.status<>'unavailable')
  group by x.user_id
  order by x.user_id
 loop
  perform set_config('request.jwt.claim.sub',r.user_id::text,true);
  readable:=private.can_read_meeting(m.id);
  perform set_config('request.jwt.claim.sub',caller,true);
  continue when not readable;
  insert into public.assignment_notifications(org_id,user_id,meeting_id,assignment_id,kind,payload_json)
  values(m.org_id,r.user_id,m.id,null,'team_cancelled',
   jsonb_strip_nulls(jsonb_build_object('title',coalesce(rv.title,m.title),'date',d::text,'time',tm,
    'teams',to_jsonb(r.names),'teamIds',to_jsonb(r.ids))));
 end loop;
 perform set_config('request.jwt.claim.sub',caller,true);
end $$;
revoke all on function private.notify_team_cancelled(uuid) from public,anon,authenticated;

create or replace function private.queue_team_cancelled_notices() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 begin
  perform private.notify_team_cancelled(new.id);
 exception when others then raise warning 'queue_team_cancelled_notices: %',sqlerrm;
 end;
 return null;
end $$;
revoke all on function private.queue_team_cancelled_notices() from public,anon,authenticated;

-- Deferred to commit, like the own notices: it runs after them when both fire
-- (the name sorts after notify_meeting_assignments), and it gives the same
-- answer if it ever runs before.
drop trigger if exists notify_team_cancelled on public.meetings;
create constraint trigger notify_team_cancelled
 after update of status on public.meetings
 deferrable initially deferred
 for each row when (new.status='cancelled' and old.status='published')
 execute function private.queue_team_cancelled_notices();

-- S6: the mail, from the notice. A pending notice is one mail per meeting, date
-- and team; a cancelled one is one per meeting (its fact names its teams).
create or replace function private.queue_team_notice_mail() returns trigger
language plpgsql security definer set search_path='' as $$
declare v_fact text; pl jsonb;
begin
 begin
  if new.kind='team_pending' then
   v_fact:=new.meeting_id||':'||(new.payload_json->>'teamId')||':'||(new.payload_json->>'date');
   pl:=jsonb_build_object('meetingId',new.meeting_id)||(new.payload_json-'daysLeft');
   perform private.enqueue_mail(new.user_id,'team_pending',v_fact,jsonb_strip_nulls(pl));
  elsif new.kind='team_cancelled' then
   v_fact:=new.meeting_id||':'||(select string_agg(v,',' order by v) from jsonb_array_elements_text(new.payload_json->'teamIds') v);
   pl:=jsonb_build_object('meetingId',new.meeting_id)||(new.payload_json-'teamIds');
   perform private.enqueue_mail(new.user_id,'team_cancelled',v_fact,jsonb_strip_nulls(pl));
  end if;
 exception when others then raise warning 'queue_team_notice_mail: %',sqlerrm;
 end;
 return null;
end $$;
revoke all on function private.queue_team_notice_mail() from public,anon,authenticated;

drop trigger if exists queue_team_notice_mail on public.assignment_notifications;
create trigger queue_team_notice_mail after insert on public.assignment_notifications
 for each row when (new.kind in('team_pending','team_cancelled'))
 execute function private.queue_team_notice_mail();

-- Is the «faltan responder» behind a queued mail still true for that person?
-- Read by the worker at send time. The fact is «meeting:team:date».
create or replace function private.team_pending_mail_open(p_user uuid,p_fact text) returns boolean
language plpgsql volatile security definer set search_path='' as $$
declare mid uuid; tid uuid; d date; m public.meetings; rv public.meeting_revisions; me uuid; caller text; readable boolean;
begin
 -- Any error means «not open»: that one mail is cancelled and the worker goes on.
 begin
  mid:=split_part(p_fact,':',1)::uuid;
  tid:=split_part(p_fact,':',2)::uuid;
  d:=split_part(p_fact,':',3)::date;
  -- Published, ahead, not started or closed.
  if not private.team_published_window_open(mid) then return false; end if;
  select * into m from public.meetings where id=mid;
  select * into rv from public.meeting_revisions where id=m.published_revision_id;
  -- Another date is another notice: this one told the old day.
  if coalesce(rv.local_date,m.date) is distinct from d then return false; end if;
  if not private.team_takes_part(mid,tid) then return false; end if;
  if not exists(select 1 from private.team_notice_people(m.org_id,tid,null) x where x.user_id=p_user) then return false; end if;
  me:=(select pr.person_id from public.profiles pr where pr.user_id=p_user);
  if not exists(select 1 from private.team_pending_people(mid,tid,me)) then return false; end if;
  -- The visibility rules read auth.uid(): ask as the recipient, then put the
  -- caller back. An error rolls the setting back with this block.
  caller:=coalesce(current_setting('request.jwt.claim.sub',true),'');
  perform set_config('request.jwt.claim.sub',p_user::text,true);
  readable:=private.can_read_meeting(mid);
  perform set_config('request.jwt.claim.sub',caller,true);
  return coalesce(readable,false);
 exception when others then return false;
 end;
end $$;
revoke all on function private.team_pending_mail_open(uuid,text) from public,anon,authenticated;

-- Is the cancellation behind a queued mail still true for that person? The fact
-- is «meeting:team,team».
create or replace function private.team_cancelled_mail_open(p_user uuid,p_fact text) returns boolean
language plpgsql volatile security definer set search_path='' as $$
declare mid uuid; ids uuid[]; m public.meetings; rv public.meeting_revisions; caller text; readable boolean;
begin
 begin
  mid:=split_part(p_fact,':',1)::uuid;
  ids:=string_to_array(split_part(p_fact,':',2),',')::uuid[];
  select * into m from public.meetings where id=mid;
  if m.id is null or m.status<>'cancelled' then return false; end if;
  select * into rv from public.meeting_revisions where id=m.published_revision_id;
  if coalesce(rv.local_date,m.date)<(clock_timestamp() at time zone 'America/Argentina/Buenos_Aires')::date then return false; end if;
  if not exists(select 1 from unnest(ids) t(tid)
   where exists(select 1 from private.team_responsibles(m.org_id,t.tid,null) x where x.user_id=p_user)) then return false; end if;
  caller:=coalesce(current_setting('request.jwt.claim.sub',true),'');
  perform set_config('request.jwt.claim.sub',p_user::text,true);
  readable:=private.can_read_meeting(mid);
  perform set_config('request.jwt.claim.sub',caller,true);
  return coalesce(readable,false);
 exception when others then return false;
 end;
end $$;
revoke all on function private.team_cancelled_mail_open(uuid,text) from public,anon,authenticated;

-- claim_mail_emails (20270218122200, patched since): same body, two checks
-- added before the review one. A notice that is no longer true is cancelled as
-- «no_longer_valid» (or left for review if a send already began).
do $do$
declare d text; n text;
begin
 d:=pg_get_functiondef('public.claim_mail_emails(text,text,integer,text[])'::regprocedure);
 if position('team_pending_mail_open' in d)>0 then return; end if;
 n:=replace(d,
  $a$if job.kind='review' and not private.review_mail_open(job.user_id,job.fact) then$a$,
  $a$if job.kind='team_pending' and not private.team_pending_mail_open(job.user_id,job.fact) then
   update private.mail_outbox set status=case when attempts=0 then 'cancelled' else 'review' end,last_error='no_longer_valid',lease_until=null where id=job.id;continue;
  end if;
  if job.kind='team_cancelled' and not private.team_cancelled_mail_open(job.user_id,job.fact) then
   update private.mail_outbox set status=case when attempts=0 then 'cancelled' else 'review' end,last_error='no_longer_valid',lease_until=null where id=job.id;continue;
  end if;
  if job.kind='review' and not private.review_mail_open(job.user_id,job.fact) then$a$);
 if n=d then raise exception 'claim_mail_emails patch did not apply'; end if;
 execute n;
end $do$;
revoke all on function public.claim_mail_emails(text,text,integer,text[]) from public,anon,authenticated;
do $$begin
 if exists(select 1 from pg_roles where rolname='service_role') then
  grant execute on function public.claim_mail_emails(text,text,integer,text[]) to service_role;
 end if;
end $$;

-- The switch of each kind: 20270218123300 plus the two new ones. «Faltan
-- responder» is a pending answer (Pedidos y respuestas); a cancellation is what
-- touches the person's own place (Lo que me toca).
create or replace function private.mail_topic(p_kind text) returns text
language sql immutable set search_path='' as $$
 select case
  when p_kind in('assigned','schedule_changed','removed','meeting_cancelled','meeting_reminder','team_published',
   'team_cancelled') then 'topic_mine'
  when p_kind in('availability_asked','assignment_no_answer','days','request','feedback_requested',
   'planner_unavailable_response','invitation_expired','review','team_pending') then 'topic_asks'
  when p_kind in('week') then 'topic_summary' end
$$;
revoke all on function private.mail_topic(text) from public,anon,authenticated;

-- S7: both in-app kinds leave 48 hours after the meeting is closed or cancelled,
-- like the other operational notices.
do $do$
declare d text; n text;
begin
 d:=pg_get_functiondef('private.expire_operational_notices(timestamptz)'::regprocedure);
 if position('team_pending' in d)>0 then return; end if;
 n:=replace(d,$a$'team_published', 'assigned',$a$,$a$'team_published', 'team_pending', 'team_cancelled', 'assigned',$a$);
 if n=d then raise exception 'expire_operational_notices patch did not apply'; end if;
 execute n;
end $do$;
revoke all on function private.expire_operational_notices(timestamptz) from public,anon,authenticated;
