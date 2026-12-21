-- Tanda 4 of docs/PLAN-CORREOS.md: mail 07, «Pedido».
-- One kind, `request` (class notice, so one switch in Mi cuenta ›
-- Notificaciones), with a `type` in the payload. It is queued from the in-app
-- notice that each request that waits for an answer already leaves:
--   * responsible: «Te proponen de responsable»  (notice responsible_proposed;
--     answered from the Bandeja, request team_responsible_proposals)
--   * task:        «Te ofrecen una tarea»        (notice task_responsible_offer;
--     answered in Mi área, request area_task_handoffs)
--   * account:     «Pidieron revisar una cuenta» (notice account_review_requested;
--     answered in Personas). Only to whoever can approve accounts.
--   * lyrics:      «Letras para revisar»         (notice lyrics_review_pending;
--     answered in the meeting's material page)
-- No date swap and no new screen: S1 of odd/tasks/correos-tanda-4.md.
-- Fact: «<type>:<request id>» (the notice id for the two requests that have no
-- row of their own, and the meeting id for lyrics), so each request and person
-- gets one mail. The payload
-- carries names, titles and dates; never an address or a note.
--
-- A mail is only worth sending while the request is open. private.request_mail_open
-- says so, and claim_mail_emails (20270218122200, patched by 20270218122500)
-- cancels a `request` job that is no longer open instead of serving it.
-- Queued only through private.enqueue_mail; a mail problem never blocks the
-- notice: the trigger turns its errors into a warning.
-- Not applied anywhere yet. Re-runnable: every statement checks before it
-- changes.

insert into private.mail_kinds(kind,class) values('request','notice')
on conflict(kind) do nothing;

create or replace function private.queue_request_mail() returns trigger
language plpgsql security definer set search_path='' as $$
declare rid uuid; typ text; pl jsonb; n jsonb:=new.payload_json;
begin
 begin
  if new.kind='responsible_proposed' then
   typ:='responsible';
   select p.id into rid from public.team_responsible_proposals p
   join public.teams t on t.id=p.team_id and t.org_id=p.org_id
   where p.org_id=new.org_id and p.user_id=new.user_id and p.status='pending' and t.name=n->>'team'
   order by p.created_at desc,p.id limit 1;
   pl:=jsonb_build_object('person',n->>'person','team',n->>'team');
  elsif new.kind='task_responsible_offer' then
   typ:='task';
   select h.id into rid from public.area_task_handoffs h
   join public.area_tasks t on t.id=h.task_id and t.org_id=h.org_id
   join public.profiles pr on pr.person_id=h.to_person and pr.org_id=h.org_id
   where h.org_id=new.org_id and pr.user_id=new.user_id and h.status='pending'
    and t.meeting_id=new.meeting_id and t.title=n->>'activity'
   order by h.created_at desc,h.id limit 1;
   -- Mi área does not show who proposed, so the mail does not either.
   pl:=jsonb_build_object('activity',n->>'activity','team',n->>'team','meetingId',new.meeting_id,'title',n->>'title','date',n->>'date',
    'teamId',(select t.team_id from public.area_task_handoffs h join public.area_tasks t on t.id=h.task_id and t.org_id=h.org_id where h.id=rid));
  elsif new.kind='account_review_requested' then
   typ:='account';
   -- Only whoever can approve accounts, whatever the notice was sent to.
   if private.user_is_admin(new.org_id,new.user_id) then rid:=new.id; end if;
   pl:=jsonb_build_object('person',n->>'person');
  elsif new.kind='lyrics_review_pending' then
   -- One mail per person and meeting, ever: a later correction after the
   -- notice was read leaves a new notice but no second mail.
   typ:='lyrics';
   rid:=new.meeting_id;
   pl:=jsonb_build_object('meetingId',new.meeting_id,'title',n->>'title','date',n->>'date',
    'songs',(select count(*) from private.lyrics_reviews l where l.meeting_id=new.meeting_id and l.status='pending'));
  end if;
  if rid is not null then
   perform private.enqueue_mail(new.user_id,'request',typ||':'||rid,
    jsonb_strip_nulls(jsonb_build_object('type',typ)||pl));
  end if;
 exception when others then raise warning 'queue_request_mail: %',sqlerrm;
 end;
 return null;
end $$;
revoke all on function private.queue_request_mail() from public,anon,authenticated;

drop trigger if exists queue_request_mail on public.assignment_notifications;
create trigger queue_request_mail after insert on public.assignment_notifications
 for each row when (new.kind in('responsible_proposed','task_responsible_offer','account_review_requested','lyrics_review_pending'))
 execute function private.queue_request_mail();

-- Is the request behind a queued mail still waiting for an answer from that
-- person? Read by the worker at send time.
create or replace function private.request_mail_open(p_user uuid,p_fact text) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare typ text:=split_part(p_fact,':',1); rid uuid;
begin
 -- Any error means «not open»: that one mail is cancelled and the worker goes on
 -- with the others.
 begin
  rid:=split_part(p_fact,':',2)::uuid;
  return case typ
   when 'responsible' then exists(select 1 from public.team_responsible_proposals p
    where p.id=rid and p.user_id=p_user and p.status='pending'
     and exists(select 1 from public.memberships m where m.org_id=p.org_id and m.user_id=p_user and m.status='approved'))
   when 'task' then exists(select 1 from public.area_task_handoffs h
    join public.area_tasks t on t.id=h.task_id and t.org_id=h.org_id
    join public.profiles pr on pr.person_id=h.to_person and pr.org_id=h.org_id
    where h.id=rid and pr.user_id=p_user and h.status='pending' and t.status='active' and not t.done
     and exists(select 1 from public.memberships m where m.org_id=h.org_id and m.user_id=p_user and m.status='approved'))
   when 'account' then exists(select 1 from public.assignment_notifications n
    where n.id=rid and n.user_id=p_user and n.kind='account_review_requested'
     and private.user_is_admin(n.org_id,p_user)
     and exists(select 1 from public.memberships m where m.org_id=n.org_id and m.status='suspended'
      and m.user_id::text=n.payload_json->>'requested_by'))
   -- rid is the meeting. The person must still be in the area the review was
   -- addressed to: Multimedia responsible, or assigned to a Multimedia post.
   when 'lyrics' then exists(select 1 from private.lyrics_reviews l
    where l.meeting_id=rid and l.status='pending' and not private.meeting_closed(l.meeting_id)
     and exists(select 1 from public.memberships m where m.org_id=l.org_id and m.user_id=p_user and m.status='approved')
     and (exists(select 1 from public.area_roles ar join public.teams t on t.id=ar.team_id and t.org_id=ar.org_id
       where ar.org_id=l.org_id and ar.user_id=p_user and t.area_key='multimedia' and ar.level='responsible')
      or exists(select 1 from public.assignments a
       join public.meeting_required_positions mp on mp.id=a.position_id
       join public.teams t on t.id=mp.team_id and t.area_key='multimedia'
       join public.profiles pr on pr.person_id=a.person_id and pr.org_id=a.org_id
       where a.meeting_id=l.meeting_id and a.replaced_by_id is null and a.status<>'unavailable' and pr.user_id=p_user)))
   else false end;
 exception when others then return false;
 end;
end $$;
revoke all on function private.request_mail_open(uuid,text) from public,anon,authenticated;

-- claim_mail_emails (20270218122200, patched by 20270218122500): same body, one
-- check added after the mute check. A request that is no longer open is
-- cancelled as «no_longer_valid» (or left for review if a send already began).
do $do$
declare d text; n text;
begin
 d:=pg_get_functiondef('public.claim_mail_emails(text,text,integer,text[])'::regprocedure);
 if position('request_mail_open' in d)>0 then return; end if;
 n:=replace(d,
  $a$select lower(btrim(u.email)) into recipient from auth.users u where u.id=job.user_id$a$,
  $a$if job.kind='request' and not private.request_mail_open(job.user_id,job.fact) then
   update private.mail_outbox set status=case when attempts=0 then 'cancelled' else 'review' end,last_error='no_longer_valid',lease_until=null where id=job.id;continue;
  end if;
  select lower(btrim(u.email)) into recipient from auth.users u where u.id=job.user_id$a$);
 if n=d then raise exception 'claim_mail_emails patch did not apply'; end if;
 execute n;
end $do$;
revoke all on function public.claim_mail_emails(text,text,integer,text[]) from public,anon,authenticated;
do $$begin
 if exists(select 1 from pg_roles where rolname='service_role') then
  grant execute on function public.claim_mail_emails(text,text,integer,text[]) to service_role;
 end if;
end $$;
