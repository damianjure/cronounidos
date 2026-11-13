-- V2 E17 T7: notice kinds for a suspended account (own file: a new enum value
-- cannot be used in the transaction that adds it).
alter type public.assignment_notice_kind add value if not exists 'suspension_review';
alter type public.assignment_notice_kind add value if not exists 'team_lead_suspended';
