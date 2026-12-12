-- Alta con aprobación, review fixes: a requester who lost access (suspended or
-- removed) neither reads nor withdraws old requests, and the «void» notice only
-- offers to add the person directly to who can actually do it.
drop policy read_rows on public.team_person_requests;
create policy read_rows on public.team_person_requests for select to authenticated
  using ((requested_by = (select auth.uid()) and private.is_member(org_id))
         or (select private.can(org_id, 'administer'))
         or (select private.leads_team(org_id, team_id)));

create or replace function private.settle_team_person_requests(p_org uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r record; v_team text; v_managed boolean;
begin
  for r in
    update public.team_person_requests q
       set status = 'expired', decided_at = now()
     where q.org_id = p_org and q.status = 'pending' and q.expires_at < now()
    returning q.requested_by, q.first_name, q.last_name, q.team_id
  loop
    select name into v_team from public.teams where id = r.team_id;
    perform private.notify_team_person(p_org, r.requested_by, 'team_person_expired',
      'Nadie respondió el pedido de ' || r.first_name || ' ' || r.last_name || ' para ' || v_team, v_team);
    perform private.notify_team_person(p_org, g.subject_user_id, 'team_person_expired',
      'Nadie respondió el pedido de ' || r.first_name || ' ' || r.last_name || ' para ' || v_team, v_team)
      from (select distinct g0.subject_user_id from public.permission_grants g0
             where g0.org_id = p_org and g0.permission = 'administer' and g0.team_id is null) g
     where g.subject_user_id is distinct from r.requested_by;
  end loop;
  for r in
    update public.team_person_requests q
       set status = 'cancelled', void = true, decided_at = now()
     where q.org_id = p_org and q.status = 'pending'
       and not exists(select 1 from public.area_roles a
                       where a.org_id = q.org_id and a.team_id = q.team_id and a.level = 'responsible')
    returning q.requested_by, q.first_name, q.last_name, q.team_id
  loop
    select name, program_managed into v_team, v_managed from public.teams where id = r.team_id;
    -- Offer to add the person directly only to who can: Coordinación runs a
    -- program_managed team without a Responsable; Administración runs any.
    perform private.notify_team_person(p_org, r.requested_by, 'team_person_void',
      v_team || ' ya no tiene Responsable: ' ||
      case when v_managed or exists(select 1 from public.permission_grants g
                                      where g.org_id = p_org and g.subject_user_id = r.requested_by
                                        and g.permission = 'administer' and g.team_id is null)
        then 'podés agregar a ' || r.first_name || ' ' || r.last_name || ' directo'
        else 'el pedido de ' || r.first_name || ' ' || r.last_name || ' quedó sin efecto'
      end, v_team);
  end loop;
  delete from public.team_person_requests q
   where q.org_id = p_org and q.status <> 'pending' and q.decided_at < now() - interval '90 days';
end $$;

create or replace function public.cancel_team_person_request(p_request uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.team_person_requests;
begin
  if auth.uid() is null then raise exception 'Forbidden'; end if;
  select * into r from public.team_person_requests where id = p_request for update;
  if r.id is null or r.requested_by <> auth.uid() or not private.is_member(r.org_id) then
    raise exception 'Forbidden';
  end if;
  if r.status <> 'pending' then raise exception 'Request already decided'; end if;
  update public.team_person_requests set status = 'cancelled', decided_by = auth.uid(), decided_at = now() where id = r.id;
end $$;
