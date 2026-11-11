-- V2 etapa 3: an invitation to someone who already has an account. The Auth
-- provider refuses to invite a registered email; the server then needs the id of
-- that account to attach the invitation to it. Only the service role can ask
-- (never anon or authenticated: it would be an email-to-account directory).
create function public.auth_user_id_by_email(p_email text) returns uuid
language sql stable security definer set search_path = '' as $$
  select u.id from auth.users u where lower(u.email) = lower(btrim(p_email)) limit 1
$$;
revoke all on function public.auth_user_id_by_email(text) from public, anon, authenticated;
do $$ begin
  if exists(select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.auth_user_id_by_email(text) to service_role;
  end if;
end $$;
