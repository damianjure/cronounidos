-- E15 T5 · notice kind for a resumed live meeting (own file: a new enum value
-- cannot be used in the transaction that adds it).
alter type public.assignment_notice_kind add value if not exists 'live_resumed';
