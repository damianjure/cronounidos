-- Area preparation notices, in their own migration because a new enum value
-- cannot be used in the transaction that adds it.
alter type public.assignment_notice_kind add value if not exists 'task_assigned';
alter type public.assignment_notice_kind add value if not exists 'task_removed';
alter type public.assignment_notice_kind add value if not exists 'task_reset';
