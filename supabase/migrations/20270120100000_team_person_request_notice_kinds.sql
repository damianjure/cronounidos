-- Alta con aprobación: notice kinds for the requests to add a new person to a team
-- with a Responsable (own file: a new enum value cannot be used in the
-- transaction that adds it).
alter type public.assignment_notice_kind add value if not exists 'team_person_requested';
alter type public.assignment_notice_kind add value if not exists 'team_person_accepted';
alter type public.assignment_notice_kind add value if not exists 'team_person_rejected';
alter type public.assignment_notice_kind add value if not exists 'team_person_expired';
alter type public.assignment_notice_kind add value if not exists 'team_person_void';
