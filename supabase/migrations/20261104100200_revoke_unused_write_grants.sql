-- profiles and memberships have no write policies: every write goes through
-- SECURITY DEFINER functions. Drop the table-level write grants so RLS is not
-- the only barrier (defense in depth).
revoke insert, update, delete on public.profiles from authenticated;
revoke insert, update, delete on public.memberships from authenticated;
