-- E18 T9 (S6): al crear una reunión, avisar de las que ya ocupan ese horario.
-- «Idéntica»: misma fecha e inicio (y mismo fin cuando ambos se conocen); la
-- persona elige una. «Parcial»: el inicio cae dentro de otra reunión; se
-- permite con advertencia. Las canceladas no cuentan.
create function public.meeting_time_overlaps(p_org uuid, p_date date, p_start time)
returns table (id uuid, title text, starts_at time, ends_at time, kind text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_member(p_org) or not private.can(p_org, 'plan') then
    raise exception 'Forbidden';
  end if;
  return query
  select m.id, m.title, m.start_local_time, m.start_local_time + make_interval(secs => d.secs),
    case when m.start_local_time = p_start then 'identical' else 'partial' end
  from public.meetings m
  cross join lateral (
    select coalesce(sum(b.duration_seconds), 0)::int secs
    from public.meeting_blocks b
    where b.revision_id = coalesce(m.draft_revision_id, m.published_revision_id)) d
  where m.org_id = p_org and m.date = p_date and m.status <> 'cancelled'
    and (m.start_local_time = p_start
      or (d.secs > 0 and p_start > m.start_local_time
          and p_start < m.start_local_time + make_interval(secs => d.secs)))
  order by m.start_local_time, m.id;
end $$;
revoke all on function public.meeting_time_overlaps(uuid, date, time) from public, anon;
grant execute on function public.meeting_time_overlaps(uuid, date, time) to authenticated;
