-- Avisos tanda 3 (S1 of odd/tasks/avisos-tanda-3.md), rehearsals: «si no hay a
-- quién avisar, sube un nivel» also counts who can read the meeting. In a private
-- rehearsal of a team without a Responsable the stand-in was Programa, who
-- cannot read it, so nobody heard. private.meeting_team_notice_people keeps, of
-- private.team_notice_people (20270218123500), who the rehearsal is open to, and
-- goes up to private.review_recipients when none is left. In any other meeting it
-- gives the same people as before. It never opens a rehearsal to anybody: who
-- cannot read it is only left out.
-- Not applied anywhere yet. Re-runnable: every statement checks before it
-- changes.

-- The visibility rule reads auth.uid(): ask as that person, then put the caller
-- back. An error rolls the setting back with the block that catches it.
create or replace function private.rehearsal_ok_as(p_user uuid,p_meeting uuid) returns boolean
language plpgsql volatile security definer set search_path='' as $$
declare caller text:=coalesce(current_setting('request.jwt.claim.sub',true),''); ok boolean;
begin
 perform set_config('request.jwt.claim.sub',p_user::text,true);
 ok:=private.rehearsal_ok(p_meeting);
 perform set_config('request.jwt.claim.sub',caller,true);
 return coalesce(ok,false);
end $$;
revoke all on function private.rehearsal_ok_as(uuid,uuid) from public,anon,authenticated;

create or replace function private.meeting_team_notice_people(p_meeting uuid,p_team uuid,p_except uuid) returns table(user_id uuid)
language plpgsql volatile security definer set search_path='' as $$
declare v_org uuid; found_one boolean:=false; r record;
begin
 select t.org_id into v_org from public.meetings m
 join public.teams t on t.org_id=m.org_id and t.id=p_team and t.active where m.id=p_meeting;
 if v_org is null then return; end if;
 for r in select x.user_id from private.team_notice_people(v_org,p_team,p_except) x loop
  if private.rehearsal_ok_as(r.user_id,p_meeting) then
   found_one:=true; user_id:=r.user_id; return next;
  end if;
 end loop;
 if found_one then return; end if;
 for r in select x.user_id from private.review_recipients(v_org,p_except) x loop
  if private.rehearsal_ok_as(r.user_id,p_meeting) then user_id:=r.user_id; return next; end if;
 end loop;
end $$;
revoke all on function private.meeting_team_notice_people(uuid,uuid,uuid) from public,anon,authenticated;

-- Its three readers: the «no puedo» mail, the notice two days before and the
-- check of that notice's mail at send time.
do $do$
declare p record; d text;
begin
 for p in select * from (values
  ('private.assignment_email_content(private.assignment_email_outbox)',
   'private.team_notice_people(q.org_id,','private.meeting_team_notice_people(a.meeting_id,'),
  ('private.send_team_pending_notices(timestamptz)',
   'private.team_notice_people(t.org_id,','private.meeting_team_notice_people(t.mid,'),
  ('private.team_pending_mail_open(uuid,text)',
   'private.team_notice_people(m.org_id,','private.meeting_team_notice_people(mid,')) v(fn,old_text,new_text)
 loop
  d:=pg_get_functiondef(p.fn::regprocedure);
  continue when position(p.new_text in d)>0;
  if (length(d)-length(replace(d,p.old_text,'')))<>length(p.old_text) then
   raise exception '% patch did not apply',p.fn;
  end if;
  execute replace(d,p.old_text,p.new_text);
 end loop;
end $do$;
revoke all on function private.assignment_email_content(private.assignment_email_outbox) from public,anon,authenticated;
revoke all on function private.send_team_pending_notices(timestamptz) from public,anon,authenticated;
revoke all on function private.team_pending_mail_open(uuid,text) from public,anon,authenticated;
