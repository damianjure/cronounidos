-- «Quien pidió algo recibe la respuesta» (owner, 29/12/2026): notice kinds of the
-- answers. Own file: a new enum value cannot be used in the transaction that
-- adds it.
alter type public.assignment_notice_kind add value if not exists 'rehearsal_accepted';
alter type public.assignment_notice_kind add value if not exists 'rehearsal_declined';
alter type public.assignment_notice_kind add value if not exists 'join_request_accepted';
alter type public.assignment_notice_kind add value if not exists 'join_request_declined';
alter type public.assignment_notice_kind add value if not exists 'live_replacement_declined';
alter type public.assignment_notice_kind add value if not exists 'task_responsible_accepted';
alter type public.assignment_notice_kind add value if not exists 'task_responsible_withdrawn';
alter type public.assignment_notice_kind add value if not exists 'task_proposal_accepted';
alter type public.assignment_notice_kind add value if not exists 'task_proposal_declined';
