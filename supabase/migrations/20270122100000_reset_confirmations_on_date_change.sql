-- A confirmation is given for one date ("puedo" is a commitment for that day).
-- Moving a meeting or copying it must not carry it over. Owner decision of
-- 12/12/2026: every confirmed assignment goes back to pending.

-- In the database, not in each screen: every path that moves a meeting ends in
-- an update of meetings.date. Assignments and block participants each keep
-- their own "yes". A suspended account remembers what to restore
-- (review_prev_status); that "confirmed" belongs to the old date too.
-- Declined and replaced assignments are history and stay as they are.
-- A date corrected while the meeting is live is not a move: people are there,
-- and dropping their confirmation would also take live control away.
create function private.reset_confirmations_on_date_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.meeting_live_state
              where meeting_id = new.id and status in ('running', 'interrupted')) then
    return null;
  end if;
  update public.assignments
     set status = case when status = 'confirmed' then 'pending' else status end,
         responded_at = case when status = 'confirmed' then null else responded_at end,
         review_prev_status = case when review_prev_status = 'confirmed' then 'pending' else review_prev_status end
   where meeting_id = new.id and replaced_by_id is null
     and (status = 'confirmed' or review_prev_status = 'confirmed');
  update public.block_participants
     set status = 'pending', responded_at = null, confirmed_by = null,
         confirmed_by_kind = null, version = version + 1
   where meeting_id = new.id and status = 'confirmed';
  return null;
end $$;
revoke all on function private.reset_confirmations_on_date_change() from public, anon, authenticated;

create trigger reset_confirmations_on_date_change after update of date on public.meetings
  for each row
  when (old.date is distinct from new.date and new.status not in ('finished', 'cancelled'))
  execute function private.reset_confirmations_on_date_change();

-- A copy is inserted as pending, but confirm_if_available turns it into
-- confirmed when the person answered "can" for that date. A copy always starts
-- pending (AGENTS.md).
do $$
declare
  d text;
  n text;
begin
  d := pg_get_functiondef('public.duplicate_editor_meeting(uuid,jsonb,jsonb)'::regprocedure);
  n := replace(d,
    'update public.meetings set draft_revision_id=revision where id=target;',
    'update public.assignments set status=''pending'',responded_at=null where meeting_id=target and status=''confirmed'';
 update public.meetings set draft_revision_id=revision where id=target;');
  if n = d then raise exception 'duplicate_editor_meeting patch did not apply'; end if;
  execute n;
end $$;

-- Going back to pending occupies nobody new. Without this, one participant with
-- an absence on the new date would block publishing the move.
do $$
declare
  d text;
  n text;
begin
  d := pg_get_functiondef('private.guard_participant_availability()'::regprocedure);
  n := replace(d,
    'if new.status=''unavailable'' then return new; end if;',
    'if new.status=''unavailable'' then return new; end if;
  if tg_op=''UPDATE'' and new.person_id is not distinct from old.person_id and old.status=''confirmed'' and new.status=''pending'' then return new; end if;');
  if n = d then raise exception 'guard_participant_availability patch did not apply'; end if;
  execute n;
end $$;
