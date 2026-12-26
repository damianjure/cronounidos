-- Cancelling a published meeting told whoever had two posts in it twice, with
-- the same text: one `meeting_cancelled` per assignment (20261028090400).
--
-- The mail is built from those rows, one per meeting, naming every post, so
-- they are still written. A trigger that runs after the mail one
-- (enqueue_assignment_email sorts first) then drops the repeated row. It only
-- ever deletes the row just inserted, in the same transaction: notices already
-- stored are not touched.
--
-- Additive: one new function and trigger. Reverse:
--   drop trigger single_cancel_notice on public.assignment_notifications;
--   drop function private.single_cancel_notice();

create or replace function private.single_cancel_notice() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- created_at is the insert clock: at or after the transaction start means it
  -- was told by this same cancellation, not by an earlier one.
  if exists (
    select 1 from public.assignment_notifications n
    where n.user_id = new.user_id and n.meeting_id = new.meeting_id
      and n.kind = new.kind and n.id <> new.id
      and n.created_at >= transaction_timestamp()) then
    delete from public.assignment_notifications where id = new.id;
  end if;
  return null;
end $$;
revoke all on function private.single_cancel_notice() from public, anon, authenticated;

drop trigger if exists single_cancel_notice on public.assignment_notifications;
create trigger single_cancel_notice after insert on public.assignment_notifications
  for each row when (new.kind::text = 'meeting_cancelled')
  execute function private.single_cancel_notice();
