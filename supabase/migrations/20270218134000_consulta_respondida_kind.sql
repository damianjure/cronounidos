-- «Respondieron 3 de 5»: the enum value goes in its own migration, because a new
-- value cannot be used in the transaction that adds it. Additive, re-runnable.
-- Reverse: none for the value itself (Postgres cannot drop one); with the
-- trigger of 20270218134100 dropped nothing writes it.
alter type public.assignment_notice_kind add value if not exists 'availability_answered';
