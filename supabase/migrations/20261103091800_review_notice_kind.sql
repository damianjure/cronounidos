-- roles-programa slice 12 (S6) · In-app notice kind for «a draft waits for
-- approval». Own file: a new enum value cannot be used in the transaction that
-- adds it.
alter type public.assignment_notice_kind add value if not exists 'review_pending';
