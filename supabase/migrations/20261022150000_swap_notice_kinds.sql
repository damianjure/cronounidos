-- Ola 3 · P5: notice kinds for shift swaps (own migration: a new enum value
-- cannot be used in the transaction that adds it).
alter type public.assignment_notice_kind add value if not exists 'planner_swap_request';
alter type public.assignment_notice_kind add value if not exists 'swap_rejected';
