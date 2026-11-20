-- T6 / F1-18 · A notice kind for «your offer was closed because the person
-- answered an identical one». Its own migration: an enum value cannot be used
-- in the transaction that adds it (same pattern as 20261122105000).
alter type public.assignment_notice_kind add value if not exists 'invitation_superseded';
