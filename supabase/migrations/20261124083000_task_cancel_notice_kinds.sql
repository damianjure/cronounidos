-- E18 T12 · notice kinds for cancelling and reactivating tasks. Kept apart from
-- the functions that use them (a new enum value cannot be used in the
-- transaction that adds it).
alter type public.assignment_notice_kind add value if not exists 'task_cancelled';
alter type public.assignment_notice_kind add value if not exists 'task_reactivated';
