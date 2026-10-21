-- Separate commit boundary: PostgreSQL cannot use new enum values before commit.
alter type public.permission_action add value 'manage_contacts';
alter type public.permission_action add value 'edit_schedule';
