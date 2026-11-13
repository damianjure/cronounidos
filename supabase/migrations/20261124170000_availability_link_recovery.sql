-- E18 T10 (S7): recuperar las respuestas de disponibilidad que no quedaron
-- vinculadas a la reunión al crearla. Reintentar es idempotente: solo toma las
-- consultas de ese día sin reunión, nunca las vinculadas a otra.
create function private.can_recover_availability(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_member(p_org) and (
    coalesce(private.can(p_org, 'plan'), false)
    or exists (select 1 from public.teams t where t.org_id = p_org and t.active and private.can_staff_team(p_org, t.id)))
$$;
revoke all on function private.can_recover_availability(uuid) from public, anon, authenticated;

create function public.availability_link_status(p_meeting uuid)
returns table (pending integer)
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if auth.uid() is null or m.id is null or not private.can_recover_availability(m.org_id) then
    raise exception 'Forbidden';
  end if;
  return query
  select count(*)::int from private.availability_requests r
  where r.org_id = m.org_id and r.meeting_id is null
    and r.date = coalesce(private.meeting_day(m.id), m.date);
end $$;

create function public.retry_availability_link(p_meeting uuid)
returns table (linked integer, pending integer)
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; n integer; left_over integer;
begin
  select * into m from public.meetings where id = p_meeting for update;
  if auth.uid() is null or m.id is null or not private.can_recover_availability(m.org_id) then
    raise exception 'Forbidden';
  end if;
  if m.status in ('finished', 'cancelled') then raise exception 'Meeting closed'; end if;
  update private.availability_requests r set meeting_id = m.id
   where r.org_id = m.org_id and r.meeting_id is null
     and r.date = coalesce(private.meeting_day(m.id), m.date);
  get diagnostics n = row_count;
  select count(*)::int into left_over from private.availability_requests r
   where r.org_id = m.org_id and r.meeting_id is null
     and r.date = coalesce(private.meeting_day(m.id), m.date);
  return query select n, left_over;
end $$;
revoke all on function public.availability_link_status(uuid), public.retry_availability_link(uuid) from public, anon;
grant execute on function public.availability_link_status(uuid), public.retry_availability_link(uuid) to authenticated;
