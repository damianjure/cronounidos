-- Tanda 4 (gestión de personas): whoever asked for a change also hears when it
-- is approved. A new enum value cannot be used in the transaction that creates
-- it, so this migration only adds it; 20270128100100 uses it.
alter type public.assignment_notice_kind add value if not exists 'swap_approved';
