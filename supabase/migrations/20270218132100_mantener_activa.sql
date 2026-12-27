-- Keep the published app awake (27/12/2026).
--
-- After a while without visitors the server goes to sleep and the next person
-- waits for it to start: the front page took 2.9 to 3.6 s instead of 0.4 to
-- 0.9 s. This asks for the public front page on a schedule, as any visitor
-- without an account would. It reads nothing private and changes no app data;
-- pg_net keeps each public answer for a few hours and then clears it.
--
-- The address comes from the one already kept in Vault for the mail worker, so
-- there is no new key to set up and a local or test database visits nothing.
-- The worker secret and the deployment bypass are never sent here.
--
-- Reverse: select cron.unschedule('crono-unidos-keep-awake');
--          drop function private.keep_app_awake();

create or replace function private.keep_app_awake() returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_worker text; v_app text;
begin
 if to_regclass('vault.decrypted_secrets') is null
  or to_regprocedure('net.http_get(text,jsonb,jsonb,integer)') is null then return null; end if;
 select decrypted_secret into v_worker from vault.decrypted_secrets
  where name = 'crono_unidos_feedback_worker_url';
 if v_worker is null then return null; end if;
 -- Same addresses kick_feedback_email_worker accepts: HTTPS, exact path, no
 -- credentials, port, query, fragment or header injection.
 v_app := substring(v_worker from '^(https://[a-zA-Z0-9.-]+(?:/crono)?)/api/internal/feedback-email$');
 if v_app is null then raise exception 'Invalid app address'; end if;
 return net.http_get(url := v_app || '/', timeout_milliseconds := 10000);
end $$;
revoke all on function private.keep_app_awake() from public, anon, authenticated;

-- Like the other schedulers: embedded engines ship no pg_cron.
do $$
begin
 if exists(select 1 from pg_catalog.pg_available_extensions where name = 'pg_cron') then
  create extension if not exists pg_cron with schema pg_catalog;
  perform cron.schedule('crono-unidos-keep-awake', '*/5 * * * *', 'select private.keep_app_awake()');
 else
  raise notice 'pg_cron unavailable: the app is NOT kept awake.';
 end if;
end $$;
