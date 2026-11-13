-- E18 T8 · notice kinds for live replacement.
alter type public.assignment_notice_kind add value if not exists 'live_replacement_needed';
alter type public.assignment_notice_kind add value if not exists 'live_replacement_proposed';
alter type public.assignment_notice_kind add value if not exists 'live_replacement_accepted';
