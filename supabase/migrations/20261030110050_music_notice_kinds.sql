-- U10 · In-app notice kinds for the repertoire, requests and Multimedia material.
-- Own file: a new enum value cannot be used in the transaction that adds it.
alter type public.assignment_notice_kind add value if not exists 'repertoire_shared';
alter type public.assignment_notice_kind add value if not exists 'request_received';
alter type public.assignment_notice_kind add value if not exists 'request_answered';
alter type public.assignment_notice_kind add value if not exists 'material_new';
