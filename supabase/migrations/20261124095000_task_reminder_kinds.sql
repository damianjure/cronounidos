-- E18 T3 · notice kinds for task reminders.
alter type public.assignment_notice_kind add value if not exists 'task_reminder';
alter type public.assignment_notice_kind add value if not exists 'task_overdue';
