-- E15 T2 · notice kind for the close of a live meeting (own file: a new enum
-- value cannot be used in the transaction that adds it).
alter type public.assignment_notice_kind add value if not exists 'meeting_closed';
