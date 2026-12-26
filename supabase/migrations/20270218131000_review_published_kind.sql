-- «Se publicó tu borrador»: the enum value goes in its own migration, because a
-- new value cannot be used in the transaction that adds it.
alter type public.assignment_notice_kind add value if not exists 'review_published';
