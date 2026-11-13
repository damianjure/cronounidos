-- E18 T11 · notice kind for withdrawing an invited team.
alter type public.assignment_notice_kind add value if not exists 'rehearsal_team_withdrawn';
