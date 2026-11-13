-- E18 T7 (S4): autorizar un cruce con motivo corresponde al Responsable de un
-- equipo involucrado (o, sin Responsable, a Responsable de Programa) y a
-- Administración; la facultad individual «Puede asignar» no alcanza.
create or replace function public.justify_staffing_conflict(p_meeting uuid, p_fingerprint text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.meetings; c record;
begin
  select * into m from public.meetings where id = p_meeting for update;
  if not found then raise exception 'Forbidden'; end if;
  if m.status in ('finished', 'cancelled') then raise exception 'Meeting closed'; end if;
  if p_reason is null or length(trim(p_reason)) not between 10 and 2000 then raise exception 'Invalid justification'; end if;
  select * into c from private.staffing_pairs(p_meeting) where fingerprint = p_fingerprint;
  if not found then raise exception 'Conflict changed'; end if;
  if not (private.can(c.org_id, 'administer') or private.is_production(c.org_id)
      or private.user_is_program_responsible(c.org_id, auth.uid())
      or coalesce(private.can_manage_faculties(c.org_id, c.first_team), false)
      or coalesce(private.can_manage_faculties(c.org_id, c.second_team), false)) then
    raise exception 'Forbidden';
  end if;
  insert into private.staffing_exceptions(org_id, fingerprint, justification, approved_by)
  values (c.org_id, c.fingerprint, trim(p_reason), auth.uid())
  on conflict (org_id, fingerprint) do nothing;
end
$$;
