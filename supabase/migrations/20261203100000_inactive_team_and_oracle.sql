-- DB-3: un equipo desactivado ya no da gestión a su Responsable. area_level (que
-- usan can_manage_area y otras funciones) filtra teams.active, como otros predicados.
-- Cuerpos tomados de pg_get_functiondef sobre la base con todas las migraciones.
create or replace function private.area_level(p_org uuid, p_team uuid) returns text
language sql stable security definer set search_path = '' as $$
  select a.level from public.area_roles a
  join public.teams t on t.org_id = a.org_id and t.id = a.team_id and t.active
  where private.is_member(p_org) and a.org_id = p_org and a.user_id = auth.uid() and a.team_id = p_team
$$;

-- DB-5: una solicitud inexistente responde lo mismo que una ajena ('Not allowed'),
-- sin confirmar que el uuid no existe.
create or replace function public.resolve_team_request(p_request uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.team_join_requests; mem public.member_status;
begin
  select * into r from public.team_join_requests where id = p_request for update;
  if not found then raise exception 'Not allowed'; end if;
  if r.requested_by is not null and r.requested_by = auth.uid() then raise exception 'Not allowed'; end if;
  if not (private.can(r.org_id, 'administer')
          or private.leads_team(r.org_id, r.team_id)
          or (r.requested_by is not null and private.can_read_request_note(r.org_id, r.team_id))) then
    raise exception 'Not allowed';
  end if;
  if r.status <> 'pending' then raise exception 'Request already decided'; end if;
  if p_approve and r.requested_by is not null then
    -- Asked by a Responsable: approving makes the person an offer to accept.
    if not exists(select 1 from public.teams where id = r.team_id and org_id = r.org_id and active) then
      raise exception 'Unknown team';
    end if;
    if exists (select 1 from public.memberships m where m.org_id = r.org_id and m.user_id = r.user_id and m.status = 'suspended') then
      raise exception 'Suspended account';
    end if;
    insert into public.invitation_team_offers(org_id, join_request_id, person_id, user_id, team_id, level, expires_at, created_by)
    values (r.org_id, r.id, r.person_id, r.user_id, r.team_id, 'collaborator', now() + interval '30 days', auth.uid())
    on conflict do nothing;
  elsif p_approve then
    insert into public.team_memberships(org_id, team_id, person_id)
    values (r.org_id, r.team_id, r.person_id)
    on conflict (team_id, person_id) do nothing;
    select status into mem from public.memberships where org_id = r.org_id and user_id = r.user_id;
    if mem = 'approved'
       and exists(select 1 from public.teams where id = r.team_id and org_id = r.org_id and active)
       and not exists(
         select 1 from public.area_roles where org_id = r.org_id and user_id = r.user_id and team_id = r.team_id) then
      perform private.apply_access_additive(r.org_id, r.user_id, r.person_id, null,
        jsonb_build_array(jsonb_build_object('team', r.team_id, 'level', 'collaborator')), auth.uid());
    end if;
  end if;
  update public.team_join_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         decided_by = auth.uid(), decided_at = now()
   where id = p_request;
end $$;
