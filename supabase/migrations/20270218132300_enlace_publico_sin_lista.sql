-- The app shows no list of meetings without an account (owner, 27/12/2026).
--
-- Until now anyone could ask for every published meeting by leaving the id
-- empty, even without opening the front page. From here on a meeting is read
-- without an account only by its exact id, which travels in the shared link.
--
-- 1. public_agenda and public_now answer nothing without an id. With an id they
--    answer the same as before.
-- 2. public_meeting_card(id): what the shared link shows about the meeting
--    itself, also once it finished or was cancelled. Never names, notes,
--    drafts, rehearsals nor parallel programs. The start is that of the first
--    PUBLIC activity, so an internal call time is not given away; a meeting
--    with only internal activities answers nothing, as until now.
-- 3. The visit that keeps the app awake asks for the sign-in page: the front
--    page is now only a redirect.
--
-- It works with the code published today (its front page says there are no
-- meetings), so it goes before the code. No stored data changes.
--
-- Reverse: public_agenda from 20261107090000 and public_now from 20261029090400,
--          both with the filters 20261117090000 and 20261118150000 added
--          (without them rehearsals and parallel programs become public);
--          private.keep_app_awake from 20270218132100, and
--          drop function public.public_meeting_card(uuid);

create or replace function public.public_agenda(p_meeting uuid default null)
returns table(meeting_id uuid, activity text, starts_at timestamptz, duration_seconds integer, timezone text, sort_order integer, is_free boolean)
language sql stable security definer set search_path = '' as $$
  with timed as (
    select m.id, r.timezone, b.name, b.kind, b.visibility, b.sort_order, b.duration_seconds,
           r.scheduled_start + coalesce(sum(b.duration_seconds) over (order by b.sort_order
             rows between unbounded preceding and 1 preceding), 0) * interval '1 second' s
      from public.meetings m
      join public.meeting_revisions r on r.id = m.published_revision_id and r.meeting_id = m.id
      join public.meeting_blocks b on b.revision_id = r.id
     where m.id = p_meeting and m.owner_team_id is null and m.parent_meeting_id is null
       and m.status = 'published' and r.published_at is not null
  )
  select id, case when kind = 'free' then 'Libre' else name end, s, duration_seconds,
         timezone, sort_order, kind = 'free'
    from timed where visibility = 'public' and kind <> 'header' order by s, sort_order
$$;

create or replace function public.public_now(p_meeting uuid default null)
returns table(meeting_id uuid, activity text, sort_order integer, is_free boolean)
language sql stable security definer set search_path = '' as $$
  select s.meeting_id, case when b.kind = 'free' then 'Libre' else b.name end, b.sort_order, b.kind = 'free'
    from public.meeting_live_state s
    join public.meetings m on m.id = s.meeting_id and m.owner_team_id is null
     and m.parent_meeting_id is null and m.status = 'published'
    join lateral (
      select x.* from public.meeting_blocks x
        join private.block_executions e on e.block_id = x.id
       where x.revision_id = s.revision_id and x.visibility = 'public'
       order by e.actual_started_at desc, x.sort_order desc limit 1
    ) b on true
   where s.status = 'running' and s.meeting_id = p_meeting
$$;

create or replace function public.public_meeting_card(p_meeting uuid)
returns table(status text, church text, title text, series text, address text, starts_at timestamptz, timezone text, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.status::text, o.name, r.title,
         case when m.status = 'published' then s.title end,
         case when m.status = 'published' then o.address end,
         r.scheduled_start + coalesce((
           select sum(b.duration_seconds) from public.meeting_blocks b
            where b.revision_id = r.id and b.sort_order < f.sort_order
         ), 0) * interval '1 second',
         r.timezone,
         case when m.status = 'published' then r.published_at end
    from public.meetings m
    join public.meeting_revisions r on r.id = m.published_revision_id and r.meeting_id = m.id
    join public.organizations o on o.id = m.org_id
    join lateral (
      select x.sort_order from public.meeting_blocks x
       where x.revision_id = r.id and x.visibility = 'public' and x.kind <> 'header'
       order by x.sort_order limit 1
    ) f on true
    left join public.series s on s.id = r.series_id and s.org_id = r.org_id
   where m.id = p_meeting and m.owner_team_id is null and m.parent_meeting_id is null
     and m.status in ('published', 'finished', 'cancelled') and r.published_at is not null
$$;
revoke all on function public.public_meeting_card(uuid) from public;
grant execute on function public.public_meeting_card(uuid) to anon, authenticated;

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
 return net.http_get(url := v_app || '/ingresar', timeout_milliseconds := 10000);
end $$;
revoke all on function private.keep_app_awake() from public, anon, authenticated;
