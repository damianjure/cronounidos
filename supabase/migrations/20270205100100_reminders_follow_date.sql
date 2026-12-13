-- A reminder is about one date. Publishing the meeting on another date drops the
-- old ones, so the daily job (which never repeats an existing reminder) sends the
-- reminder of the new date.
create function private.drop_reminders_of_old_date() returns trigger
language plpgsql security definer set search_path='' as $$
declare day text;
begin
 select coalesce(r.local_date,new.date)::text into day
 from public.meeting_revisions r where r.id=new.published_revision_id;
 delete from public.assignment_notifications n
 where n.org_id=new.org_id and n.meeting_id=new.id
   and n.kind::text in('reminder_pending','planner_unsure_pending')
   and n.payload_json->>'date' is distinct from day;
 return null;
end $$;
revoke all on function private.drop_reminders_of_old_date() from public,anon,authenticated;
create trigger drop_reminders_of_old_date after update of published_revision_id on public.meetings
 for each row when (new.published_revision_id is not null and old.published_revision_id is distinct from new.published_revision_id)
 execute function private.drop_reminders_of_old_date();
