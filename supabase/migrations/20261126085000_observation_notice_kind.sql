-- V2 E20 T1: notice kind for «Enviar una observación» (own file: a new enum value
-- cannot be used in the transaction that adds it).
alter type public.assignment_notice_kind add value if not exists 'meeting_observation';
