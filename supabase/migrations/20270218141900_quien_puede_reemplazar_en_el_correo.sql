-- «Alguien se bajó» by mail also says who could cover that post (mock 10,
-- approved by the owner on 21/12/2026; asked for on 30/12/2026).
--   * private.assignment_email_message adds `replacement` only to that kind:
--     the assignment to replace, up to three people and how many more there are.
--   * Asked as the recipient, with the gates of the app's «Elegir quién»: who
--     may not assign in that team, or read its answers, gets the mail as before.
--   * «Free» is: active in the team, no absence, has not said no, no other post
--     that day and an account that is not blocked. The reason somebody is left
--     out never travels.
--   * The list is a help: if it fails, the mail goes out without it.
-- Order: publish the app first. A worker that does not know `replacement`
-- rejects the whole batch.
-- Additive and re-runnable. Undo: restore assignment_email_message from
-- 20270205100000 and drop private.replacement_choices(uuid,date).

create or replace function private.replacement_choices(p_assignment uuid,p_day date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_org uuid; v_team uuid; v_meeting uuid; v_person uuid; result jsonb;
begin
 select a.org_id,p.team_id,a.meeting_id,a.person_id into v_org,v_team,v_meeting,v_person
 from public.assignments a join public.meeting_required_positions p on p.id=a.position_id
 where a.id=p_assignment;
 if v_team is null or auth.uid() is null
   or not coalesce(private.can_assign_in_team(v_org,v_team),false)
   or not coalesce(private.can(v_org,'read_people',v_team),false)
   or not coalesce(private.can_ask_availability(v_org,v_team),false) then return null; end if;

 with answers as (
  select r.person_id,r.answer from public.team_availability(v_team,array[p_day]) r
 ), offered as (
  select o.person_id from public.team_offered_days(v_team) o where o.day=p_day
 ), blocked as (
  select u.person_id from public.unreachable_people(v_org) u where u.reason='blocked'
 ), free as (
  select pe.id,concat(pe.first_name,' ',pe.last_name) name,ro.name role,
   case when l.serves or exists(select 1 from answers x where x.person_id=pe.id and x.answer='can') then 'can'
    when exists(select 1 from answers x where x.person_id=pe.id and x.answer='unsure') then 'unsure'
    when exists(select 1 from offered o where o.person_id=pe.id) then 'offered'
    else 'none' end answer,
   -- Same count as «N veces este mes» in the app: 30 days, confirmed, this team.
   (select count(distinct m.id)::int from public.assignments s
     join public.meeting_required_positions sp on sp.id=s.position_id and sp.team_id=v_team
     join public.meetings m on m.id=s.meeting_id
     where s.org_id=v_org and s.person_id=pe.id and s.status='confirmed' and s.replaced_by_id is null
      and m.date>=p_day-30 and m.date<p_day and private.rehearsal_ok(m.id)) times
  from public.team_memberships tm
  join public.people pe on pe.id=tm.person_id and pe.org_id=tm.org_id and pe.active
  left join public.team_primary_functions pf on pf.org_id=tm.org_id and pf.team_id=tm.team_id and pf.person_id=pe.id
  left join public.roles ro on ro.org_id=tm.org_id and ro.id=pf.role_id
  -- «¿Vos también vas a servir?»: a Responsable who said no is left out, and a
  -- yes counts as «puedo» over any other answer of the day, as in the app.
  cross join lateral (select private.lead_serves(v_meeting,v_team,pe.id) serves) l
  where tm.org_id=v_org and tm.team_id=v_team and pe.id<>v_person
   and l.serves is not false
   and not exists(select 1 from public.person_unavailability u
     where u.org_id=v_org and u.person_id=pe.id and p_day between u.starts_on and u.ends_on)
   and (l.serves is true or not (private.declined_in_meeting(v_meeting,v_team,pe.id,p_day)
     or exists(select 1 from answers x where x.person_id=pe.id and x.answer='cannot')))
   and not exists(select 1 from blocked b where b.person_id=pe.id)
   and not exists(select 1 from public.assignments o join public.meetings om on om.id=o.meeting_id
     where o.org_id=v_org and o.person_id=pe.id and o.replaced_by_id is null and o.status<>'unavailable'
      and om.status in('draft','published') and (om.id=v_meeting or om.date=p_day or private.meeting_day(om.id)=p_day))
 ), ranked as (
  select f.*,row_number() over(order by case when f.answer in('can','offered') then 0 else 1 end,f.times,f.name,f.id) n from free f
 )
 select jsonb_build_object('assignmentId',p_assignment,
  'people',coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('name',r.name,'role',r.role,'answer',r.answer,'times',r.times)) order by r.n) filter(where r.n<=3),'[]'::jsonb),
  'more',greatest(count(*)-3,0)) into result
 from ranked r;
 return result;
end $$;
revoke all on function private.replacement_choices(uuid,date) from public,anon,authenticated;

-- Latest definition: 20270205100000.
create or replace function private.assignment_email_message(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare q private.assignment_email_outbox; caller text; content jsonb; choices jsonb;
begin
 select * into q from private.assignment_email_outbox where id=p_id;
 caller:=coalesce(current_setting('request.jwt.claim.sub',true),'');
 perform set_config('request.jwt.claim.sub',q.user_id::text,true);
 content:=private.assignment_email_content(q);
 if content is not null and q.kind='planner_unavailable_response' then
  begin
   choices:=private.replacement_choices((q.items->0->>'assignmentId')::uuid,(content->>'date')::date);
  exception when others then
   raise warning 'replacement_choices, mail %: %',q.id,sqlerrm;
   choices:=null;
  end;
  if choices is not null then content:=content||jsonb_build_object('replacement',choices); end if;
 end if;
 perform set_config('request.jwt.claim.sub',caller,true);
 return content;
end $$;
revoke all on function private.assignment_email_message(uuid) from public,anon,authenticated;
