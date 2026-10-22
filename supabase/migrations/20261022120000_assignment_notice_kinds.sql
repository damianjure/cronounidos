-- Ola 2 · T5: new notice kinds, in their own migration because a new enum
-- value cannot be used in the transaction that adds it.
alter type public.assignment_notice_kind add value if not exists 'reminder_pending';
alter type public.assignment_notice_kind add value if not exists 'planner_unavailable_response';
alter type public.assignment_notice_kind add value if not exists 'planner_unavailability_conflict';
