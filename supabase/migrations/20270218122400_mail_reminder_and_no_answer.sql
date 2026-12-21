-- Tanda 3 of docs/PLAN-CORREOS.md: two notice kinds for private.mail_outbox.
--   * meeting_reminder (mail 02): a job every 15 minutes queues it on the eve
--     of the meeting, at the hour each person chose, once per person and meeting.
--   * assignment_no_answer (mail 11): a daily job queues it once per assignment
--     still unanswered 3 days after the 'assigned' notice (up to 6 days, so a
--     missed run is made up), unless the meeting is past or starts within 24
--     hours (the reminder covers the day before).
-- Both are class 'notice', so the person can mute them (the database list
-- private.mutable_mail_kinds() reads the registered kinds). Queued only through
-- private.enqueue_mail; a mail problem never blocks the in-app notice or the
-- job: every body turns its errors into a warning. Nothing existing changes. Not applied anywhere yet. Re-runnable: every statement checks before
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

-- What the PUBLISHED plan says about each assignment of a meeting, with or
-- without an account: the same filter as private.notice_visible_assignments
-- (published meeting, not replaced, a position or a block of the published
-- revision), so a draft block names nobody and no team.
create or replace function private.meeting_people_places(p_meeting uuid)
returns table(person_id uuid,status public.confirmation_status,team_id uuid,place text)
language sql stable security definer set search_path='' as $$
 select a.person_id,a.status,t.id,concat_ws(' · ',t.name,coalesce(ro.name,blk.name))
 from public.meetings m
 join public.assignments a on a.meeting_id=m.id
 left join public.meeting_required_positions p on p.id=a.position_id
 left join lateral (select b.name,b.team_id from public.meeting_blocks b
   where b.revision_id=m.published_revision_id and (b.id=a.block_id or exists(
    select 1 from public.block_assignment_links l where l.block_id=b.id and l.assignment_id=a.id))
   order by b.sort_order limit 1) blk on a.position_id is null
 left join public.teams t on t.id=coalesce(p.team_id,a.team_id,blk.team_id)
 left join public.roles ro on ro.id=coalesce(p.role_id,a.role_id)
 where m.id=p_meeting and m.status='published' and a.replaced_by_id is null
  and (a.position_id is not null or blk.name is not null)
$$;
revoke all on function private.meeting_people_places(uuid) from public,anon,authenticated;

-- Mail 02: the eve of the MEETING, at the hour the person chose (Buenos Aires
-- by default: the meeting's own time zone), for every active, approved person
-- with a pending or confirmed place in a published meeting the next day. A
-- person who said «no puedo» (unavailable) gets nothing. One mail per person
-- and meeting; two meetings the same day give two. «Te falta» is the person's
-- own open tasks for the meeting, whatever their due date; with none, the
-- block is left out. The payload freezes names and titles only.
create or replace function private.dispatch_meeting_reminders(p_now timestamptz default clock_timestamp()) returns integer
language plpgsql security definer set search_path='' as $$
declare g record; place text[]; teams uuid[]; persons uuid[]; mates text[]; todo text[]; sent integer:=0;
begin
 for g in
  select distinct on (m.id,pr.user_id) m.id meeting_id,m.org_id,pr.user_id,
   coalesce(rv.title,m.title) title,coalesce(rv.local_date,m.date) d,
   to_char(coalesce(rv.start_local_time,m.start_local_time),'HH24:MI') t,rv.created_by planner
  from public.meetings m
  join public.meeting_revisions rv on rv.id=m.published_revision_id
  cross join lateral private.meeting_people_places(m.id) mp
  join public.people pe on pe.id=mp.person_id and pe.org_id=m.org_id and pe.active
  join public.profiles pr on pr.person_id=pe.id and pr.org_id=m.org_id and pr.approved_at is not null
  join public.memberships ms on ms.org_id=m.org_id and ms.user_id=pr.user_id and ms.status='approved'
  where m.status='published' and mp.status in('pending','confirmed')
   and coalesce(rv.local_date,m.date)=(p_now at time zone m.timezone)::date+1
   and (p_now at time zone m.timezone)>=(coalesce(rv.local_date,m.date)-1)::timestamp+make_interval(hours=>private.task_reminder_hour(pr.user_id))
 loop
  begin
   -- The person's own places and teams, and who they are in the plan.
   select coalesce(array_agg(distinct mp.place) filter (where mp.place<>''),'{}'),
    coalesce(array_agg(distinct mp.team_id) filter (where mp.team_id is not null),'{}'),
    coalesce(array_agg(distinct mp.person_id),'{}') into place,teams,persons
   from private.meeting_people_places(g.meeting_id) mp
   join public.profiles pr on pr.person_id=mp.person_id and pr.org_id=g.org_id and pr.user_id=g.user_id
   where mp.status in('pending','confirmed');

   -- «Con vos»: the others CONFIRMED in the same teams, active, by first name.
   select coalesce((array_agg(n.first_name order by n.first_name))[1:4],'{}') into mates
   from (select distinct pe.first_name
    from private.meeting_people_places(g.meeting_id) mp
    join public.people pe on pe.id=mp.person_id and pe.org_id=g.org_id and pe.active and btrim(pe.first_name)<>''
    where mp.status='confirmed' and mp.person_id<>all(persons) and mp.team_id=any(teams)) n;

   select coalesce((array_agg(t.title order by t.title))[1:5],'{}') into todo
   from public.area_tasks t
   join public.area_task_assignees a on a.task_id=t.id and a.org_id=t.org_id and not a.review_pending
   join public.profiles pr on pr.person_id=a.person_id and pr.org_id=t.org_id and pr.user_id=g.user_id
   where t.org_id=g.org_id and t.meeting_id=g.meeting_id and t.status='active' and not t.done;

   if private.enqueue_mail(g.user_id,'meeting_reminder','meeting:'||g.meeting_id,
    jsonb_strip_nulls(jsonb_build_object('meetingId',g.meeting_id,'title',g.title,'date',g.d::text,'time',g.t,
     'place',case when cardinality(place)>0 then to_jsonb(place) end,
     'with',case when cardinality(mates)>0 then to_jsonb(mates) end,
     'missing',case when cardinality(todo)>0 then to_jsonb(todo) end,
     'hour',private.task_reminder_hour(g.user_id),
     'planner',private.mail_first_name(g.planner)))) is not null then
    sent:=sent+1;
   end if;
  exception when others then raise warning 'dispatch_meeting_reminders: %',sqlerrm;
  end;
 end loop;
 return sent;
end $$;
revoke all on function private.dispatch_meeting_reminders(timestamptz) from public,anon,authenticated;

-- The first draft of this tanda hung mail 02 from the task notice.
drop trigger if exists queue_reminder_mail on public.assignment_notifications;
drop function if exists private.queue_meeting_reminder_mail();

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
  join public.people pe on pe.id=a.person_id and pe.active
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
  exception when others then raise warning 'dispatch_no_answer_mails: %',sqlerrm;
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
  perform cron.schedule('crono-unidos-meeting-reminder-mails','*/15 * * * *','select private.dispatch_meeting_reminders()');
 else
  raise notice 'pg_cron unavailable: the no-answer mail is NOT scheduled. Verify deployment gate before production.';
 end if;
end $$;
