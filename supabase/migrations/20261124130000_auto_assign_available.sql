-- E18 T6 (S3): al decir «puedo» la persona queda asignada, ya confirmada, al
-- puesto de su función principal si la reunión de ese día lo tiene libre y no
-- hay cruce. Sin puesto, o con cruce, queda «disponible sin puesto». Nunca pisa
-- una elección manual: respond_availability sigue rechazando a quien ya tiene
-- asignación ese día en el equipo, y solo se toman puestos sin persona vigente.

create or replace function public.respond_availability(p_team uuid, p_date date, p_response text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  req private.availability_requests;
  fn uuid;
  m record;
  pos uuid;
begin
  if auth.uid() is null then raise exception 'Forbidden'; end if;
  if p_response is null or p_response not in ('can', 'cannot') then
    raise exception 'Invalid response';
  end if;
  select r.* into req from private.availability_requests r
  where r.team_id = p_team and r.date = p_date
    and private.my_person(r.org_id, r.person_id)
  for update;
  if req.id is null then raise exception 'Not requested'; end if;
  if exists (
    select 1 from public.assignments a
    left join public.meeting_required_positions pos on pos.id = a.position_id
    left join public.meeting_blocks b on b.id = a.block_id
    where a.org_id = req.org_id and a.person_id = req.person_id
      and a.replaced_by_id is null and a.status <> 'unavailable'
      and coalesce(pos.team_id, b.team_id) = req.team_id
      and private.meeting_day(a.meeting_id) = req.date) then
    raise exception 'Already assigned';
  end if;
  update private.availability_requests
     set response = p_response, responded_at = clock_timestamp()
   where id = req.id;

  if p_response <> 'can' then return; end if;
  select f.role_id into fn from public.team_primary_functions f
  where f.org_id = req.org_id and f.team_id = req.team_id and f.person_id = req.person_id;
  if fn is null then return; end if;
  if not exists (
    select 1 from public.people pe
    join public.team_memberships tm on tm.person_id = pe.id and tm.org_id = pe.org_id
    where pe.id = req.person_id and pe.org_id = req.org_id and pe.active and tm.team_id = req.team_id) then
    return;
  end if;

  for m in
    select mt.id from public.meetings mt
    where mt.org_id = req.org_id and mt.status not in ('finished', 'cancelled')
      and private.meeting_day(mt.id) = req.date
    order by mt.id
  loop
    perform 1 from public.meetings where id = m.id for update;
    select p.id into pos from public.meeting_required_positions p
    where p.meeting_id = m.id and p.team_id = req.team_id and p.role_id = fn
      and not exists (
        select 1 from public.assignments a where a.position_id = p.id and a.replaced_by_id is null)
    order by p.quantity_index, p.id limit 1;
    if pos is null then continue; end if;
    begin
      insert into public.assignments(org_id, meeting_id, position_id, person_id, team_id, role_id)
      values (req.org_id, m.id, pos, req.person_id, req.team_id, fn);
      -- Un cruce sin excepción autorizada deshace esta asignación automática.
      if exists (
        select 1 from private.staffing_pairs(m.id) c
        where c.person_id = req.person_id
          and not exists (
            select 1 from private.staffing_exceptions e
            where e.org_id = c.org_id and e.fingerprint = c.fingerprint)) then
        raise exception 'auto-assign conflict' using errcode = 'P0900';
      end if;
      update public.meetings set version = version + 1 where id = m.id;
      exit; -- un solo puesto por día: la función principal es una
    exception when others then
      -- Cruce (P0900) o cualquier otro rechazo: el «puedo» queda sin puesto.
      null;
    end;
  end loop;
end
$$;
