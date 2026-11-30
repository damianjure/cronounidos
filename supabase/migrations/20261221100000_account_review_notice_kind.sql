-- «Pedir que revisen mi caso»: notice kind for the request a suspended person
-- sends to Admin (own file: a new enum value cannot be used in the
-- transaction that adds it).
alter type public.assignment_notice_kind add value if not exists 'account_review_requested';
