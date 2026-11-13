-- E18 T5 · notice kind for a changed primary function.
alter type public.assignment_notice_kind add value if not exists 'primary_function_changed';
