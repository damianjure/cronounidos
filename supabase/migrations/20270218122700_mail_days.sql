-- Tanda 6a of docs/PLAN-CORREOS.md: mail 12, «Días».
-- One kind, `days` (class bulk: it counts for the day's cap, stops first when
-- the cap nears, and the person can mute it). It asks the positive question,
-- «¿Qué días de enero podés servir?», and never which days a person cannot.
--   * private.dispatch_days_mails: a job on the 20th of each month (13:00 UTC,
--     10:00 in Buenos Aires) asks about NEXT month. It goes to every active,
--     approved person on a team that has a published meeting next month, once
--     per person and month (fact «month:YYYY-MM»); a person already asked for
--     that month by their Responsable is not asked again. Nobody gets it when
--     next month has no published meeting.
--   * public.request_team_days(team, month): whoever can already ask that team
--     for availability (private.can_ask_availability: Administración,
--     Coordinación or the team's Responsable) sends the same request to that
--     team's active, approved members, for this month or one of the next 5. A team
--     can be asked for a given month only once (fact «team:<team>:YYYY-MM»): a
--     second press raises «Request already exists» (CU005), even a concurrent
--     one. Someone who already has a days mail for that month created in the
--     last 7 days (from any team, or the monthly one) is not mailed again. A
--     month that is not the first of a month, a past month or one over 5 months
--     ahead raises «Invalid dates» (CU107).
-- The payload carries the month, the meeting dates of the person's own teams
-- and the deadline (the last day before the month starts, when it is still
-- ahead); never a name, an address or a note.
-- A meeting counts when it is published and is not a parallel program (a child
-- of another meeting is listed through its parent) nor a team rehearsal.
-- Queued only through private.enqueue_mail; a mail problem never blocks the
-- job: its body turns the error into a warning.
-- Not applied anywhere yet. Re-runnable: every statement checks before it
-- changes.

insert into private.mail_kinds(kind,class) values('days','bulk')
on conflict(kind) do nothing;

-- Active, approved people of a team (or of every team), with the dates of the
-- published meetings of their own teams in a month. Without a meeting the dates
-- are empty. Parallel programs (parent_meeting_id) and team rehearsals
-- (owner_team_id) are not listed.
create or replace function private.days_mail_people(p_month date,p_team uuid default null)
returns table(user_id uuid,days date[])
language sql stable security definer set search_path='' as $$
 select s.user_id,coalesce(array_agg(distinct d order by d) filter (where d is not null),'{}')
 from (
 select pr.user_id,coalesce((
   select array_agg(distinct coalesce(rv.local_date,mt.date) order by coalesce(rv.local_date,mt.date))
   from public.team_memberships tm2
   join public.meeting_required_positions mp on mp.team_id=tm2.team_id and mp.org_id=tm2.org_id
   join public.meetings mt on mt.id=mp.meeting_id and mt.org_id=mp.org_id
   join public.meeting_revisions rv on rv.id=mt.published_revision_id
   where tm2.person_id=pe.id and tm2.org_id=pe.org_id and (p_team is null or tm2.team_id=p_team)
    and mt.status='published' and mt.parent_meeting_id is null and mt.owner_team_id is null
    and coalesce(rv.local_date,mt.date)>=p_month and coalesce(rv.local_date,mt.date)<(p_month+interval '1 month')::date),'{}') days
 from (select distinct tm.person_id,tm.org_id from public.team_memberships tm where p_team is null or tm.team_id=p_team) x
 join public.people pe on pe.id=x.person_id and pe.org_id=x.org_id and pe.active
 join public.profiles pr on pr.person_id=pe.id and pr.org_id=x.org_id and pr.approved_at is not null
 join public.memberships ms on ms.org_id=x.org_id and ms.user_id=pr.user_id and ms.status='approved') s
 left join lateral unnest(s.days) d on true
 group by s.user_id
$$;
revoke all on function private.days_mail_people(date,uuid) from public,anon,authenticated;

create or replace function private.dispatch_days_mails(p_now timestamptz default clock_timestamp()) returns integer
language plpgsql security definer set search_path='' as $$
declare g record; sent integer:=0;
 m date:=(date_trunc('month',(p_now at time zone 'America/Argentina/Buenos_Aires')::date)+interval '1 month')::date;
begin
 for g in select d.user_id,d.days from private.days_mail_people(m) d where cardinality(d.days)>0
  and not exists(select 1 from private.mail_outbox q where q.user_id=d.user_id and q.kind='days'
   and q.payload->>'month'=m::text and q.status in('pending','processing','retry','accepted'))
 loop
  begin
   if private.enqueue_mail(g.user_id,'days','month:'||to_char(m,'YYYY-MM'),
    jsonb_build_object('month',m::text,'days',to_jsonb(g.days),'deadline',(m-1)::text)) is not null then
    sent:=sent+1;
   end if;
  exception when others then raise warning 'dispatch_days_mails: %',sqlerrm;
  end;
 end loop;
 return sent;
end $$;
revoke all on function private.dispatch_days_mails(timestamptz) from public,anon,authenticated;

create or replace function public.request_team_days(p_team uuid,p_month date) returns integer
language plpgsql security definer set search_path='' as $$
declare t public.teams; g record; sent integer:=0; f text;
 today date:=(clock_timestamp() at time zone 'America/Argentina/Buenos_Aires')::date;
 cur date:=date_trunc('month',(clock_timestamp() at time zone 'America/Argentina/Buenos_Aires')::date)::date;
begin
 select * into t from public.teams where id=p_team;
 if t.id is null or auth.uid() is null or not private.can_ask_availability(t.org_id,t.id) then
  raise exception 'Forbidden' using errcode='42501';
 end if;
 if p_month is null or p_month<>date_trunc('month',p_month)::date or p_month<cur or p_month>(cur+interval '5 months')::date then
  raise exception 'Invalid dates' using errcode='CU107';
 end if;
 f:='team:'||t.id||':'||to_char(p_month,'YYYY-MM');
 -- Two presses at once: the second waits here, then finds the first one's mail.
 perform pg_advisory_xact_lock(hashtextextended('days:'||f,0));
 if exists(select 1 from private.mail_outbox q where q.kind='days' and q.fact=f) then
  raise exception 'Request already exists' using errcode='CU005';
 end if;
 for g in select d.user_id,d.days from private.days_mail_people(p_month,t.id) d
  where not exists(select 1 from private.mail_outbox q where q.user_id=d.user_id and q.kind='days'
   and q.payload->>'month'=p_month::text and q.status in('pending','processing','retry','accepted')
   and q.created_at>clock_timestamp()-interval '7 days')
 loop
  begin
   if private.enqueue_mail(g.user_id,'days',f,
    jsonb_strip_nulls(jsonb_build_object('month',p_month::text,
     'days',case when cardinality(g.days)>0 then to_jsonb(g.days) end,
     'deadline',case when p_month-1>=today then (p_month-1)::text end))) is not null then
    sent:=sent+1;
   end if;
  exception when others then raise warning 'request_team_days: %',sqlerrm;
  end;
 end loop;
 return sent;
end $$;
revoke all on function public.request_team_days(uuid,date) from public,anon;
grant execute on function public.request_team_days(uuid,date) to authenticated;

-- Like the other schedulers: embedded engines ship no pg_cron. 13:00 UTC is
-- 10:00 in Buenos Aires.
do $$
begin
 if exists(select 1 from pg_catalog.pg_available_extensions where name='pg_cron') then
  create extension if not exists pg_cron with schema pg_catalog;
  perform cron.schedule('crono-unidos-days-mails','0 13 20 * *','select private.dispatch_days_mails()');
 else
  raise notice 'pg_cron unavailable: the monthly days mail is NOT scheduled. Verify deployment gate before production.';
 end if;
end $$;
