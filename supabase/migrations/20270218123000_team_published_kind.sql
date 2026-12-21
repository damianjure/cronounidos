-- Avisos tanda 1: «Se publicó una reunión con tu equipo». Alone in its file
-- because a new enum value cannot be used in the transaction that adds it; the
-- notice itself is created by 20270218123100.
alter type public.assignment_notice_kind add value if not exists 'team_published';
