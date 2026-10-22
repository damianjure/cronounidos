-- Live mode v2 · T3: notice kind for live messages, in its own migration
-- because a new enum value cannot be used in the transaction that adds it.
alter type public.assignment_notice_kind add value if not exists 'live_message';
