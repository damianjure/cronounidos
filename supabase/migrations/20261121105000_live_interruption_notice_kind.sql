-- E15 T3 · notice kind for an interrupted live meeting (own file: a new enum
-- value cannot be used in the transaction that adds it).
alter type public.assignment_notice_kind add value if not exists 'live_interrupted';
