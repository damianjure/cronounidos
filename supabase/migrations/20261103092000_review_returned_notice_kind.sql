-- roles-programa slice 13 (S6) · In-app notice kind for «your draft came back».
-- Own file: a new enum value cannot be used in the transaction that adds it.
alter type public.assignment_notice_kind add value if not exists 'review_returned';
