-- E19 review fixes for T7/T8 (rls-reviewer + independent verifier).
-- 1. public.series is no longer written directly by clients (foundation granted
--    insert/update/delete under `plan`, which bypassed rename_series and its
--    «sees every meeting» rule and allowed duplicate names). Everything goes
--    through find_or_create_series / rename_series / set_series_archived /
--    delete_empty_series.
revoke insert, update, delete on public.series from authenticated;

create function public.delete_empty_series(p_series uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.series;
begin
  select * into s from public.series where id = p_series for update;
  if s.id is null or auth.uid() is null or not private.can(s.org_id, 'plan') then raise exception 'Forbidden'; end if;
  -- Foreign keys refuse it while meetings or messages still point at it.
  delete from public.series where id = s.id;
end $$;
revoke all on function public.delete_empty_series(uuid) from public, anon;
grant execute on function public.delete_empty_series(uuid) to authenticated;

-- 2. rename_series serialises with find_or_create_series on the target name.
--    Effective definition: 20261125130000.
create or replace function public.rename_series(p_series uuid, p_name text, p_expected_count integer) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.series; clean text := btrim(coalesce(p_name, '')); total integer; seen integer;
begin
  select * into s from public.series where id = p_series for update;
  if s.id is null or auth.uid() is null or not private.can(s.org_id, 'plan') then raise exception 'Forbidden'; end if;
  if length(clean) not between 1 and 120 then raise exception 'Invalid series name'; end if;
  perform pg_advisory_xact_lock(hashtextextended(s.org_id::text || lower(clean), 1));
  select count(*)::int, count(*) filter (where private.can_read_meeting(m.id))::int into total, seen
  from public.meetings m where m.series_id = s.id;
  if total <> seen then raise exception 'Series has private meetings'; end if;
  if seen is distinct from p_expected_count then raise exception 'Series changed'; end if;
  if exists(select 1 from public.series o where o.org_id = s.org_id and o.id <> s.id and lower(btrim(o.title)) = lower(clean)) then
    raise exception 'Series name taken';
  end if;
  update public.series set title = clean where id = s.id;
end $$;

-- 3. Numbering ignores team meetings (rehearsals) and child programs, so the
--    numbers a reader sees never have gaps that reveal hidden meetings, and it
--    takes a per-series lock. Effective definition: 20261125140000.
create or replace function private.renumber_series(p_series uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare last_date date; last_time time; last_num integer;
begin
  if p_series is null then return; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_series::text, 2));
  update public.meetings m set series_number = u.base + u.rn
  from (select id, row_number() over (order by date, start_local_time, id) rn,
          coalesce((select max(f.series_number) from public.meetings f where f.series_id = p_series and f.status = 'finished'), 0) base
        from public.meetings where series_id = p_series and status = 'finished' and series_number is null
          and owner_team_id is null and parent_meeting_id is null) u
  where m.id = u.id;
  select date, start_local_time, series_number into last_date, last_time, last_num
  from public.meetings where series_id = p_series and status = 'finished' and series_number is not null
  order by date desc, start_local_time desc, id desc limit 1;
  update public.meetings m set series_number = x.n
  from (select id,
          case when status = 'cancelled' or owner_team_id is not null or parent_meeting_id is not null
                 or (last_date is not null and (date, start_local_time) <= (last_date, last_time)) then null
               else coalesce(last_num, 0) + (count(*) filter (where status <> 'cancelled' and owner_team_id is null and parent_meeting_id is null
                 and (last_date is null or (date, start_local_time) > (last_date, last_time)))
                 over (order by date, start_local_time, id rows between unbounded preceding and current row)) end n
        from public.meetings where series_id = p_series and status <> 'finished') x
  where m.id = x.id and m.series_number is distinct from x.n;
end $$;

-- 4. The preview counts only meetings the caller sees.
--    Effective definition: 20261125140000.
create or replace function public.series_renumber_preview(p_series uuid, p_date date, p_time time, p_remove uuid)
returns integer language plpgsql stable security definer set search_path = '' as $$
declare s public.series; last_date date; last_time time; last_num integer; changed integer;
begin
  select * into s from public.series where id = p_series;
  if s.id is null or auth.uid() is null or not private.can(s.org_id, 'plan') then raise exception 'Forbidden'; end if;
  select date, start_local_time, series_number into last_date, last_time, last_num
  from public.meetings where series_id = p_series and status = 'finished' and series_number is not null
  order by date desc, start_local_time desc, id desc limit 1;
  select count(*)::int into changed from (
    select id, series_number old_n, coalesce(last_num, 0) + row_number() over (order by d, t, id) new_n
    from (select id, date d, start_local_time t, series_number from public.meetings
          where series_id = p_series and status not in ('finished', 'cancelled') and id is distinct from p_remove
            and owner_team_id is null and parent_meeting_id is null and private.can_read_meeting(id)
            and (last_date is null or (date, start_local_time) > (last_date, last_time))
          union all
          select '00000000-0000-0000-0000-000000000000'::uuid, p_date, p_time, null
          where p_date is not null and (last_date is null or (p_date, p_time) > (last_date, last_time))) all_rows
  ) r where r.id <> '00000000-0000-0000-0000-000000000000'::uuid and r.old_n is distinct from r.new_n;
  return changed;
end $$;

-- 5. Renumber when a meeting becomes (or stops being) a team meeting or child program.
drop trigger renumber_series on public.meetings;
create trigger renumber_series after insert or delete or update of date, start_local_time, series_id, status, owner_team_id, parent_meeting_id on public.meetings
  for each row execute function private.renumber_on_change();
