-- V2 stage 8 · team notes: notice kinds (own file: a new enum value cannot be
-- used in the transaction that adds it) and notices that need no meeting.
alter type public.assignment_notice_kind add value if not exists 'note_received';
alter type public.assignment_notice_kind add value if not exists 'note_reply';
-- A note may be linked to no meeting. The composite foreign key stays: with a
-- null meeting_id it is not checked (MATCH SIMPLE).
alter table public.assignment_notifications alter column meeting_id drop not null;
