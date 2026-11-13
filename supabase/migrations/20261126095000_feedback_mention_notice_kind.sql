-- V2 E20 T2: notice kind for feedback mentions (own file: enum value rule).
alter type public.assignment_notice_kind add value if not exists 'feedback_mention';
