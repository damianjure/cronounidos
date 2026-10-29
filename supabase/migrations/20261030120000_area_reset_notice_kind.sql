-- QA fix · In-app notice kind for «an area went back to Pendiente» (A11). Own
-- file: a new enum value cannot be used in the transaction that adds it.
alter type public.assignment_notice_kind add value if not exists 'area_reset';
