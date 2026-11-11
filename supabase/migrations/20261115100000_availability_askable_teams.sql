-- V2 etapa 4: equipos sobre los que quien llama puede consultar disponibilidad.
create function public.list_askable_teams(p_org uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('teamId', t.id, 'name', t.name)
    order by t.name), '[]'::jsonb)
  from public.teams t
  where t.org_id = p_org and t.active and auth.uid() is not null
    and private.is_member(p_org) and private.can_ask_availability(p_org, t.id)
$$;
revoke all on function public.list_askable_teams(uuid) from public, anon;
grant execute on function public.list_askable_teams(uuid) to authenticated;
