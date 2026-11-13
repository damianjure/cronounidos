-- V2 E17 T8: the «eliminada» state of a membership (own file: a new enum value
-- cannot be used in the transaction that adds it).
alter type public.member_status add value if not exists 'deleted';
