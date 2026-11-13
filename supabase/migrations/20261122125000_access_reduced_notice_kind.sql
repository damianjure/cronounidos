-- V2 E16 T7: notice kind for a lowered level or a team left (own file: a new
-- enum value cannot be used in the transaction that adds it).
alter type public.assignment_notice_kind add value if not exists 'access_reduced';
