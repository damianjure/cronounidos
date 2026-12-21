-- Tanda 6 of docs/PLAN-CORREOS.md: mail 04, «Tu semana», kind 'week' of
-- private.mail_outbox (class 'bulk': it counts for the day's cap and stops at
-- the bulk limit, 250). A job queues it on Monday at 9:00 in Buenos Aires
-- (12:00 UTC), one mail per person per week (the fact is the Monday date), and
-- only for a person who has something that week:
--   * a pending or confirmed place in a PUBLISHED meeting of the week
--     (private.meeting_people_places: a draft block names nobody);
--   * an open area task of theirs due that week;
--   * if they are Responsable of a team: a required or critical place of that
--     team with nobody in it, or a person with an account who has not answered,
--     in a published meeting of the week.
-- A week with nothing sends nothing. Only active, approved people. Meetings of
-- every program count (a child program is a meeting of its own, with its own
-- published plan). The payload freezes names, titles and dates only. A mail
-- problem never stops the job: every body turns its errors into a warning.
-- Nothing existing changes. Not applied anywhere yet. Re-runnable: every
-- statement checks before it changes.

insert into private.mail_kinds(kind,class) values('week','bulk')
on conflict(kind) do nothing;

-- «Tu semana» is Monday to Sunday in Buenos Aires, from today on: a run late in
-- the week leaves out what already happened.
create or replace function private.dispatch_week_mails(p_now timestamptz default clock_timestamp()) returns integer
language plpgsql security definer set search_path='' as $$
declare g record; local_now timestamp; monday date; sunday date; first_day date;
 turns jsonb; tasks jsonb; open_places jsonb; names text[]; sent integer:=0;
begin
 local_now:=p_now at time zone 'America/Argentina/Buenos_Aires';
 monday:=date_trunc('week',local_now)::date;
 sunday:=monday+6;
 first_day:=greatest(monday,local_now::date);
 for g in
  select pr.user_id,pr.org_id,pr.person_id,
   coalesce((select array_agg(ar.team_id) from public.area_roles ar
    where ar.org_id=pr.org_id and ar.user_id=pr.user_id and ar.level='responsible'),'{}') teams
  from public.profiles pr
  join public.memberships ms on ms.org_id=pr.org_id and ms.user_id=pr.user_id and ms.status='approved'
  left join public.people pe on pe.id=pr.person_id and pe.org_id=pr.org_id
  where pr.approved_at is not null and pr.org_id is not null and (pr.person_id is null or pe.active)
 loop
  begin
   -- «Te toca»: one line per meeting, with the person's places.
   select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('meetingId',x.mid,'title',x.title,'date',x.d::text,
     'time',x.t,'place',case when x.places is not null then to_jsonb(x.places) end,'state',x.state))
    order by x.d,x.t,x.title,x.mid),'[]') into turns
   from (select m.id mid,coalesce(rv.title,m.title) title,coalesce(rv.local_date,m.date) d,
     to_char(coalesce(rv.start_local_time,m.start_local_time),'HH24:MI') t,
     (array_agg(distinct mp.place) filter (where mp.place<>'')) places,
     case when bool_or(mp.status='pending') then 'pending' else 'confirmed' end state
    from public.meetings m
    join public.meeting_revisions rv on rv.id=m.published_revision_id
    cross join lateral private.meeting_people_places(m.id) mp
    where g.person_id is not null and m.org_id=g.org_id and m.status='published'
     and coalesce(rv.local_date,m.date) between first_day and sunday
     and mp.person_id=g.person_id and mp.status in('pending','confirmed')
    group by m.id,rv.title,m.title,rv.local_date,m.date,rv.start_local_time,m.start_local_time
    order by coalesce(rv.local_date,m.date),coalesce(rv.start_local_time,m.start_local_time),coalesce(rv.title,m.title),m.id
    limit 10) x;

   -- Their own open tasks due this week.
   select coalesce(jsonb_agg(jsonb_build_object('title',x.title,'date',x.due_date::text) order by x.due_date,x.title),'[]') into tasks
   from (select t.title,t.due_date
    from public.area_tasks t
    join public.area_task_assignees a on a.task_id=t.id and a.org_id=t.org_id and not a.review_pending
    where g.person_id is not null and t.org_id=g.org_id and a.person_id=g.person_id
     and t.status='active' and not t.done and t.due_date between first_day and sunday
    order by t.due_date,t.title limit 5) x;

   -- «En tu equipo»: only for a Responsable, only their own teams.
   open_places:='[]'; names:='{}';
   if cardinality(g.teams)>0 then
    select coalesce(jsonb_agg(jsonb_build_object('meetingId',x.mid,'role',x.role,'date',x.d::text) order by x.d,x.role,x.mid),'[]') into open_places
    from (select m.id mid,ro.name role,coalesce(rv.local_date,m.date) d
     from public.meetings m
     join public.meeting_revisions rv on rv.id=m.published_revision_id
     join public.meeting_required_positions p on p.meeting_id=m.id and p.org_id=m.org_id and p.team_id=any(g.teams)
      and p.priority in('critical','required')
     join public.roles ro on ro.id=p.role_id and ro.org_id=p.org_id
     where m.org_id=g.org_id and m.status='published' and coalesce(rv.local_date,m.date) between first_day and sunday
      and not exists(select 1 from public.assignments a
       where a.position_id=p.id and a.replaced_by_id is null and a.status<>'unavailable')
     order by coalesce(rv.local_date,m.date),ro.name,m.id limit 5) x;

    -- People who can answer and have not: someone with no account cannot.
    select coalesce(array_agg(n.first_name order by n.first_name),'{}') into names
    from (select distinct pe.first_name
     from public.meetings m
     join public.meeting_revisions rv on rv.id=m.published_revision_id
     cross join lateral private.meeting_people_places(m.id) mp
     join public.people pe on pe.id=mp.person_id and pe.org_id=m.org_id and pe.active and btrim(pe.first_name)<>''
     where m.org_id=g.org_id and m.status='published' and coalesce(rv.local_date,m.date) between first_day and sunday
      and mp.status='pending' and mp.team_id=any(g.teams) and mp.person_id is distinct from g.person_id
      and exists(select 1 from public.profiles p2 where p2.person_id=pe.id and p2.org_id=m.org_id and p2.approved_at is not null)) n;
   end if;

   continue when jsonb_array_length(turns)=0 and jsonb_array_length(tasks)=0
    and jsonb_array_length(open_places)=0 and cardinality(names)=0;

   if private.enqueue_mail(g.user_id,'week',monday::text,
    jsonb_strip_nulls(jsonb_build_object('from',monday::text,
     'turns',nullif(turns,'[]'::jsonb),'tasks',nullif(tasks,'[]'::jsonb),'open',nullif(open_places,'[]'::jsonb),
     'waiting',case when cardinality(names)>0 then jsonb_build_object('names',to_jsonb(names[1:3]),'more',greatest(cardinality(names)-3,0)) end))) is not null then
    sent:=sent+1;
   end if;
  exception when others then raise warning 'dispatch_week_mails: %',sqlerrm;
  end;
 end loop;
 return sent;
end $$;
revoke all on function private.dispatch_week_mails(timestamptz) from public,anon,authenticated;

-- Like the other schedulers: embedded engines ship no pg_cron. Monday 12:00 UTC
-- is 09:00 in Buenos Aires.
do $$
begin
 if exists(select 1 from pg_catalog.pg_available_extensions where name='pg_cron') then
  create extension if not exists pg_cron with schema pg_catalog;
  perform cron.schedule('crono-unidos-week-mails','0 12 * * 1','select private.dispatch_week_mails()');
 else
  raise notice 'pg_cron unavailable: the weekly summary mail is NOT scheduled. Verify deployment gate before production.';
 end if;
end $$;
