-- Tanda 3 of docs/PLAN-CORREOS.md: two notice kinds for private.mail_outbox.
--   * meeting_reminder (mail 02): queued from the same place the in-app
--     'task_reminder' notice is created (private.dispatch_task_reminders), so
--     it goes out at the hour the person chose, once per person and meeting.
--   * assignment_no_answer (mail 11): a daily job queues it once per assignment
--     still unanswered 3 days after the 'assigned' notice (up to 6 days, so a
--     missed run is made up), unless the meeting is past or starts within 24
--     hours (the reminder covers the day before).
-- Both are class 'notice', so the person can mute them (the database list
-- private.mutable_mail_kinds() reads the registered kinds). Queued only through
-- private.enqueue_mail; a mail problem never blocks the in-app notice or the
-- job: every body swallows its errors. Nothing existing changes: the reminder
-- job and its notice are untouched (the mail hangs from a trigger on the
-- notice). Not applied anywhere yet. Re-runnable: every statement checks before
-- it changes.

insert into private.mail_kinds(kind,class)
values('meeting_reminder','notice'),('assignment_no_answer','notice')
on conflict(kind) do nothing;

-- The first word of a person's display name: «Laura Pérez» is «Laura».
create or replace function private.mail_first_name(p_user uuid) returns text
language sql stable security definer set search_path='' as $$
 select nullif(split_part(btrim(p.display_name),' ',1),'') from public.profiles p where p.user_id=p_user
$$;
revoke all on function private.mail_first_name(uuid) from public,anon,authenticated;

-- Mail 02. The meeting must be published (a mail names its date). The payload
-- freezes names and titles only: no address, note or id of a person.
create or replace function private.queue_meeting_reminder_mail() returns trigger
language plpgsql security definer set search_path='' as $$
declare m record; place text[]; teams uuid[]; persons uuid[]; mates text[]; todo text[];
begin
 begin
  select coalesce(r.title,mt.title) title,coalesce(r.local_date,mt.date) d,
   to_char(coalesce(r.start_local_time,mt.start_local_time),'HH24:MI') t,r.created_by planner into m
  from public.meetings mt join public.meeting_revisions r on r.id=mt.published_revision_id
  where mt.id=new.meeting_id and mt.org_id=new.org_id and mt.status='published';
  if not found then return null; end if;

  -- The person's own places in the meeting («Música · Guitarra») and their teams.
  select coalesce(array_agg(distinct concat_ws(' · ',t.name,coalesce(ro.name,b.name))) filter (where concat_ws(' · ',t.name,coalesce(ro.name,b.name))<>''),'{}'),
   coalesce(array_agg(distinct coalesce(p.team_id,a.team_id,b.team_id)) filter (where coalesce(p.team_id,a.team_id,b.team_id) is not null),'{}'),
   coalesce(array_agg(distinct a.person_id),'{}') into place,teams,persons
  from public.assignments a
  join public.profiles pr on pr.person_id=a.person_id and pr.org_id=new.org_id and pr.user_id=new.user_id
  left join public.meeting_required_positions p on p.id=a.position_id
  left join public.meeting_blocks b on b.id=a.block_id
  left join public.teams t on t.id=coalesce(p.team_id,a.team_id,b.team_id)
  left join public.roles ro on ro.id=coalesce(p.role_id,a.role_id)
  where a.meeting_id=new.meeting_id and a.status<>'unavailable' and a.replaced_by_id is null;

  -- «Con vos»: the others placed in the same teams, by first name.
  select coalesce((array_agg(n.first_name order by n.first_name))[1:4],'{}') into mates
  from (select distinct pe.first_name
   from public.assignments a
   join public.people pe on pe.id=a.person_id and pe.org_id=new.org_id and btrim(pe.first_name)<>''
   left join public.meeting_required_positions p on p.id=a.position_id
   left join public.meeting_blocks b on b.id=a.block_id
   where a.meeting_id=new.meeting_id and a.status<>'unavailable' and a.replaced_by_id is null
    and a.person_id<>all(persons) and coalesce(p.team_id,a.team_id,b.team_id)=any(teams)) n;

  -- «Te falta»: the person's own open tasks for this meeting, as the job read them.
  select coalesce((array_agg(t.title order by t.title))[1:5],'{}') into todo
  from public.area_tasks t
  join public.area_task_assignees a on a.task_id=t.id and a.org_id=t.org_id and not a.review_pending
  join public.profiles pr on pr.person_id=a.person_id and pr.org_id=t.org_id and pr.user_id=new.user_id
  where t.org_id=new.org_id and t.meeting_id=new.meeting_id and t.status='active' and not t.done;

  perform private.enqueue_mail(new.user_id,'meeting_reminder','meeting:'||new.meeting_id,
   jsonb_strip_nulls(jsonb_build_object('meetingId',new.meeting_id,'title',m.title,'date',m.d::text,'time',m.t,
    'place',case when cardinality(place)>0 then to_jsonb(place) end,
    'with',case when cardinality(mates)>0 then to_jsonb(mates) end,
    'missing',case when cardinality(todo)>0 then to_jsonb(todo) end,
    'hour',private.task_reminder_hour(new.user_id),
    'planner',private.mail_first_name(m.planner))));
 exception when others then null;
 end;
 return null;
end $$;
revoke all on function private.queue_meeting_reminder_mail() from public,anon,authenticated;

drop trigger if exists queue_reminder_mail on public.assignment_notifications;
create trigger queue_reminder_mail after insert on public.assignment_notifications
 for each row when (new.kind::text='task_reminder' and new.meeting_id is not null)
 execute function private.queue_meeting_reminder_mail();

-- Mail 11. The latest 'assigned' notice of each assignment is the moment the
-- person was told. The fact is the assignment, so it goes out once for it.
-- «Laura» is whoever created the published plan, the closest record of who
-- assigned; with no name the mail says «Esperan tu respuesta».
create or replace function private.dispatch_no_answer_mails(p_now timestamptz default clock_timestamp()) returns integer
language plpgsql security definer set search_path='' as $$
declare g record; sent integer:=0;
begin
 for g in
  select a.id assignment_id,nt.user_id,m.id meeting_id,v.payload,rv.created_by planner,
   floor(extract(epoch from p_now-nt.created_at)/86400)::integer days
  from (select n.assignment_id,n.user_id,n.meeting_id,max(n.created_at) created_at
   from public.assignment_notifications n
   where n.kind='assigned' and n.assignment_id is not null and n.created_at>p_now-interval '6 days'
   group by n.assignment_id,n.user_id,n.meeting_id
   having max(n.created_at)<=p_now-interval '3 days') nt
  join public.assignments a on a.id=nt.assignment_id and a.status='pending' and a.replaced_by_id is null
  join public.meetings m on m.id=nt.meeting_id and m.status='published'
  join public.meeting_revisions rv on rv.id=m.published_revision_id
  cross join lateral private.notice_visible_assignments(m.id) v
  where v.assignment_id=a.id and v.user_id=nt.user_id and v.approved
   and ((coalesce(rv.local_date,m.date)+coalesce(rv.start_local_time,m.start_local_time)) at time zone m.timezone)>=p_now+interval '24 hours'
 loop
  begin
   if private.enqueue_mail(g.user_id,'assignment_no_answer',g.assignment_id::text,
    jsonb_strip_nulls(jsonb_build_object('meetingId',g.meeting_id,'title',g.payload->>'title','date',g.payload->>'date',
     'time',g.payload->>'time','place',nullif(private.mail_role(g.payload),''),
     'planner',private.mail_first_name(g.planner),'days',g.days))) is not null then
    sent:=sent+1;
   end if;
  exception when others then null;
  end;
 end loop;
 return sent;
end $$;
revoke all on function private.dispatch_no_answer_mails(timestamptz) from public,anon,authenticated;

-- Like the other schedulers: embedded engines ship no pg_cron. 13:00 UTC is
-- 10:00 in Buenos Aires.
do $$
begin
 if exists(select 1 from pg_catalog.pg_available_extensions where name='pg_cron') then
  create extension if not exists pg_cron with schema pg_catalog;
  perform cron.schedule('crono-unidos-no-answer-mails','0 13 * * *','select private.dispatch_no_answer_mails()');
 else
  raise notice 'pg_cron unavailable: the no-answer mail is NOT scheduled. Verify deployment gate before production.';
 end if;
end $$;
