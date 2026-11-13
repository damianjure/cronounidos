-- V2 E17 T2 · historial de facultades (acta L80): facultad, autor y fecha de cada
-- cambio en member_faculties. Aditiva: tabla privada sin FK (el historial
-- sobrevive a la salida de la persona o del equipo), un disparador sobre
-- member_faculties y una lectura para quien gestiona las facultades del equipo.
-- No cambia set_member_faculty ni los permisos derivados.

create table private.member_faculty_events (
  id bigint generated always as identity primary key,
  org_id uuid not null,
  team_id uuid not null,
  user_id uuid not null,
  faculty text not null,
  action text not null check (action in ('enabled', 'disabled')),
  actor_user_id uuid,
  at timestamptz not null default now()
);
create index member_faculty_events_team_idx on private.member_faculty_events(org_id, team_id, at desc);
alter table private.member_faculty_events enable row level security;
revoke all on private.member_faculty_events from public, anon, authenticated;

create function private.log_faculty_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into private.member_faculty_events(org_id, team_id, user_id, faculty, action, actor_user_id)
    values (new.org_id, new.team_id, new.user_id, new.faculty, 'enabled', coalesce(new.granted_by, auth.uid()));
  elsif tg_op = 'DELETE' then
    insert into private.member_faculty_events(org_id, team_id, user_id, faculty, action, actor_user_id)
    values (old.org_id, old.team_id, old.user_id, old.faculty, 'disabled', auth.uid());
  end if;
  return null;
end $$;
revoke all on function private.log_faculty_change() from public, anon, authenticated;
create trigger log_faculty_change after insert or delete on public.member_faculties
  for each row execute function private.log_faculty_change();

create function public.list_faculty_history(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare org uuid;
begin
  select org_id into org from public.teams where id = p_team;
  if auth.uid() is null or org is null or not private.can_manage_faculties(org, p_team) then
    raise exception 'Forbidden';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'userId', e.user_id, 'userName', pu.display_name, 'faculty', e.faculty, 'action', e.action,
        'actorId', e.actor_user_id, 'actorName', pa.display_name, 'at', e.at)
      order by e.at desc, e.id desc)
    from private.member_faculty_events e
    left join public.profiles pu on pu.user_id = e.user_id
    left join public.profiles pa on pa.user_id = e.actor_user_id
    where e.org_id = org and e.team_id = p_team), '[]'::jsonb);
end $$;
revoke all on function public.list_faculty_history(uuid) from public, anon;
grant execute on function public.list_faculty_history(uuid) to authenticated;
