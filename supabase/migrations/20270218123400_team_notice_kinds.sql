-- Avisos tanda 3: «Faltan responder» (team_pending) and «Se canceló» for the
-- Responsable of a team (team_cancelled). Alone in its file because a new enum
-- value cannot be used in the transaction that adds it; the notices themselves
-- are created by 20270218123500.
alter type public.assignment_notice_kind add value if not exists 'team_pending';
alter type public.assignment_notice_kind add value if not exists 'team_cancelled';
