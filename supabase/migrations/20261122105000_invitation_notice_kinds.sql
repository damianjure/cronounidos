-- V2 E16: notice kinds for the invitation offers (own file: a new enum value
-- cannot be used in the transaction that adds it). Notices carry no meeting.
alter type public.assignment_notice_kind add value if not exists 'invitation_accepted';
alter type public.assignment_notice_kind add value if not exists 'invitation_rejected';
alter type public.assignment_notice_kind add value if not exists 'invitation_cancelled';
alter type public.assignment_notice_kind add value if not exists 'invitation_activated';
