-- E19 T8 (S7, reduced by P13): series numbering, internal only. The public
-- agenda is NOT touched: public_agenda, its summary and its screen keep
-- showing neither the series name nor the number.
-- Rule (acta L1784): finished meetings keep their number; the later ones are
-- numbered chronologically from the last finished number + 1, published or
-- not; cancelled meetings and ones dated before the last finished one (the
-- exceptional historical case) have no number. Finished meetings that never
-- had a number are numbered once, chronologically.
alter table public.meetings add column series_number integer check (series_number is null or series_number > 0);

create function private.renumber_series(p_series uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare last_date date; last_time time; last_num integer;
begin
  if p_series is null then return; end if;
  update public.meetings m set series_number = u.base + u.rn
  from (select id, row_number() over (order by date, start_local_time, id) rn,
          coalesce((select max(f.series_number) from public.meetings f where f.series_id = p_series and f.status = 'finished'), 0) base
        from public.meetings where series_id = p_series and status = 'finished' and series_number is null) u
  where m.id = u.id;
  select date, start_local_time, series_number into last_date, last_time, last_num
  from public.meetings where series_id = p_series and status = 'finished'
  order by date desc, start_local_time desc, id desc limit 1;
  update public.meetings m set series_number = x.n
  from (select id,
          case when status = 'cancelled' or (last_date is not null and (date, start_local_time) <= (last_date, last_time)) then null
               else coalesce(last_num, 0) + (count(*) filter (where status <> 'cancelled' and (last_date is null or (date, start_local_time) > (last_date, last_time)))
                 over (order by date, start_local_time, id rows between unbounded preceding and current row)) end n
        from public.meetings where series_id = p_series and status <> 'finished') x
  where m.id = x.id and m.series_number is distinct from x.n;
end $$;
revoke all on function private.renumber_series(uuid) from public, anon, authenticated;

create function private.renumber_on_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op <> 'INSERT' then perform private.renumber_series(old.series_id); end if;
  if tg_op <> 'DELETE' and (tg_op = 'INSERT' or new.series_id is distinct from old.series_id) then
    perform private.renumber_series(new.series_id);
  end if;
  return null;
end $$;
revoke all on function private.renumber_on_change() from public, anon, authenticated;
create trigger renumber_series after insert or delete or update of date, start_local_time, series_id, status on public.meetings
  for each row execute function private.renumber_on_change();

-- Existing series get their numbers once.
do $$
declare s uuid;
begin
  for s in select distinct series_id from public.meetings where series_id is not null loop
    perform private.renumber_series(s);
  end loop;
end $$;

-- How many already numbered meetings change number if one is added at
-- (date, time) or one is removed: shown before confirming.
create function public.series_renumber_preview(p_series uuid, p_date date, p_time time, p_remove uuid)
returns integer language plpgsql stable security definer set search_path = '' as $$
declare s public.series; last_date date; last_time time; last_num integer; changed integer;
begin
  select * into s from public.series where id = p_series;
  if s.id is null or auth.uid() is null or not private.can(s.org_id, 'plan') then raise exception 'Forbidden'; end if;
  select date, start_local_time, series_number into last_date, last_time, last_num
  from public.meetings where series_id = p_series and status = 'finished'
  order by date desc, start_local_time desc, id desc limit 1;
  select count(*)::int into changed from (
    select id, series_number old_n, coalesce(last_num, 0) + row_number() over (order by d, t, id) new_n
    from (select id, date d, start_local_time t, series_number from public.meetings
          where series_id = p_series and status not in ('finished', 'cancelled') and id is distinct from p_remove
            and (last_date is null or (date, start_local_time) > (last_date, last_time))
          union all
          select '00000000-0000-0000-0000-000000000000'::uuid, p_date, p_time, null
          where p_date is not null and (last_date is null or (p_date, p_time) > (last_date, last_time))) all_rows
  ) r where r.id <> '00000000-0000-0000-0000-000000000000'::uuid and r.old_n is distinct from r.new_n;
  return changed;
end $$;
revoke all on function public.series_renumber_preview(uuid, date, time, uuid) from public, anon;
grant execute on function public.series_renumber_preview(uuid, date, time, uuid) to authenticated;
