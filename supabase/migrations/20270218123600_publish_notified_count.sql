-- Avisos tanda 3 (S8 of odd/tasks/avisos-tanda-3.md): how many people were told
-- by the last publish of a meeting, for «Se avisó a N personas». Counted from
-- the in-app notices written since that revision was published, so it is what
-- happened and not a forecast; a person counts once. Only a number and whether
-- the mails wait for 8:00: never who. Only for whoever can publish that meeting
-- (the rule of public.publish_revision). Not applied anywhere yet. Safe to run
-- again.
create or replace function public.publish_notified_count(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare m public.meetings; published timestamptz; people integer;
begin
 select * into m from public.meetings where id=p_meeting and private.rehearsal_ok(p_meeting);
 if auth.uid() is null or m.id is null
  or not ((private.can(m.org_id,'plan') and private.can(m.org_id,'publish')) or private.rehearsal_editor_allowed(m.id)) then
  raise exception 'Forbidden' using errcode='42501';
 end if;
 select r.published_at into published from public.meeting_revisions r where r.id=m.published_revision_id;
 if published is null then return null; end if;
 select count(distinct n.user_id)::integer into people from public.assignment_notifications n
 where n.org_id=m.org_id and n.meeting_id=m.id and n.created_at>=published
  and n.kind::text in('assigned','schedule_changed','removed','team_published');
 return jsonb_build_object('people',people,'mailFrom8',people>0 and private.mail_quiet_now());
end $$;
revoke all on function public.publish_notified_count(uuid) from public,anon;
grant execute on function public.publish_notified_count(uuid) to authenticated;
