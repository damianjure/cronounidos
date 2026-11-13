-- E18 T2 · notice kinds for «No puedo hacerla» and the responsible proposal.
alter type public.assignment_notice_kind add value if not exists 'task_needs_responsible';
alter type public.assignment_notice_kind add value if not exists 'task_responsible_offer';
alter type public.assignment_notice_kind add value if not exists 'task_responsible_declined';
