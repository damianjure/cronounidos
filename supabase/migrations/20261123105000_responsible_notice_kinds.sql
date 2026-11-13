-- V2 E17 T3: notice kinds for the Responsable proposals and the manager changes
-- (own file: a new enum value cannot be used in the transaction that adds it).
alter type public.assignment_notice_kind add value if not exists 'responsible_proposed';
alter type public.assignment_notice_kind add value if not exists 'responsible_accepted';
alter type public.assignment_notice_kind add value if not exists 'responsible_declined';
alter type public.assignment_notice_kind add value if not exists 'team_manager_changed';
alter type public.assignment_notice_kind add value if not exists 'faculties_summary';
alter type public.assignment_notice_kind add value if not exists 'program_teams_managed';
