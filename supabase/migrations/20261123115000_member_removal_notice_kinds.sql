-- V2 E17 T5: notice kinds for removing an Integrante from a team (own file: a new
-- enum value cannot be used in the transaction that adds it).
alter type public.assignment_notice_kind add value if not exists 'member_removed';
alter type public.assignment_notice_kind add value if not exists 'replacement_needed';
