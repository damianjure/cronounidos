-- Keep Supabase's entrance awake and its run history small (30/12/2026).
--
-- 1. After a couple of minutes without requests, checking a session takes about
--    0.75 s instead of 0.1: the gateway in front of Supabase goes to sleep. The
--    visit of 20270218132100 wakes up the app's server, not that gateway. This
--    asks for Auth's public health check once a minute. It reads no data.
--    The address and the PUBLIC key come from Vault. Until both are set, as in
--    a local or test database, it asks for nothing.
-- 2. pg_cron never clears cron.job_run_details: 39 of the database's 68 MB. A
--    daily job keeps seven days. Deleting rows does not give the space back, so
--    the table is also rewritten once, here, with those same seven days.
--
-- Reverse: select cron.unschedule('crono-unidos-keep-supabase-awake');
--          select cron.unschedule('crono-unidos-cron-history');
--          drop function private.keep_supabase_awake();
--          drop function private.purge_cron_history(timestamptz);
--          (the run history older than seven days does not come back)

create or replace function private.keep_supabase_awake() returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_url text; v_key text;
begin
 if to_regclass('vault.decrypted_secrets') is null
  or to_regprocedure('net.http_get(text,jsonb,jsonb,integer)') is null then return null; end if;
 select decrypted_secret into v_url from vault.decrypted_secrets
  where name = 'crono_unidos_supabase_url';
 select decrypted_secret into v_key from vault.decrypted_secrets
  where name = 'crono_unidos_supabase_publishable_key';
 if v_url is null or v_key is null then return null; end if;
 if v_url !~ '^https://[a-z0-9]+\.supabase\.co$' then raise exception 'Invalid Supabase address'; end if;
 -- Only the public key. A secret one must never travel in this request.
 if v_key !~ '^sb_publishable_[A-Za-z0-9_-]+$' then raise exception 'Invalid Supabase public key'; end if;
 return net.http_get(url := v_url || '/auth/v1/health',
  headers := jsonb_build_object('apikey', v_key), timeout_milliseconds := 10000);
end $$;
revoke all on function private.keep_supabase_awake() from public, anon, authenticated;

create or replace function private.purge_cron_history(p_now timestamptz default clock_timestamp()) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_rows integer;
begin
 if to_regclass('cron.job_run_details') is null then return 0; end if;
 delete from cron.job_run_details d
  where coalesce(d.end_time, d.start_time) < p_now - interval '7 days';
 get diagnostics v_rows = row_count;
 return v_rows;
end $$;
revoke all on function private.purge_cron_history(timestamptz) from public, anon, authenticated;

-- Once: give the space back. The lock comes first, so that no run is written
-- between the copy and the rewrite; if the table is busy, the migration stops
-- without changing anything.
do $$
begin
 if to_regclass('cron.job_run_details') is null then return; end if;
 set local lock_timeout = '5s';
 lock table cron.job_run_details in access exclusive mode;
 create temp table kept_cron_runs on commit drop as
  select * from cron.job_run_details d
   where coalesce(d.end_time, d.start_time, now()) >= now() - interval '7 days';
 truncate cron.job_run_details;
 insert into cron.job_run_details select * from kept_cron_runs;
 drop table kept_cron_runs;
 set local lock_timeout to default;
end $$;

-- Like the other schedulers: embedded engines ship no pg_cron.
do $$
begin
 if exists(select 1 from pg_catalog.pg_available_extensions where name = 'pg_cron') then
  create extension if not exists pg_cron with schema pg_catalog;
  perform cron.schedule('crono-unidos-keep-supabase-awake', '* * * * *', 'select private.keep_supabase_awake()');
  perform cron.schedule('crono-unidos-cron-history', '45 6 * * *', 'select private.purge_cron_history()');
 else
  raise notice 'pg_cron unavailable: Supabase is NOT kept awake and the run history is NOT cleared.';
 end if;
end $$;
