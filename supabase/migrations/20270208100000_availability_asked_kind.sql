-- A new notice fact: «¿Podés el dom 20/12?». Alone in its file because a new
-- enum value cannot be used in the transaction that adds it.
alter type public.assignment_notice_kind add value if not exists 'availability_asked';
