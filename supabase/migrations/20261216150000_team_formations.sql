-- Reordenar 6.1 🔒 · Formaciones del Responsable (DECISIONS 25/11/2026,
-- «Formaciones del Responsable y «Equipo listo»»). PREPARACIÓN LOCAL: no se
-- aplica al Supabase real sin el OK puntual del propietario.
-- Aditiva: dos tablas privadas, sin permisos para anon/authenticated, y cuatro
-- RPC como único camino de lectura y escritura. La consulta de disponibilidad y
-- la asignación no cambian: una formación solo elige a quién se consulta y con
-- qué función (request_availability), y quien responde «puedo» se asigna por
-- respond_availability, como hoy. No hay un segundo camino para asignar.
-- Reversa: drop function public.request_availability_from_formation(uuid, uuid, date[]),
-- drop function public.save_team_formation(uuid, uuid, text, jsonb),
-- drop function public.delete_team_formation(uuid),
-- drop function public.list_team_formations(uuid);
-- drop table private.team_formation_members; drop table private.team_formations;

create table private.team_formations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  team_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  foreign key (org_id, team_id) references public.teams(org_id, id) on delete cascade,
  -- Sostiene la clave compuesta de las personas de la formación.
  unique (org_id, team_id, id)
);
-- Un nombre por equipo, sin distinguir mayúsculas: el Responsable ve una sola
-- «Banda completa».
create unique index team_formations_name on private.team_formations
  (org_id, team_id, lower(btrim(name)));

-- La función de cada persona es la que ya tiene en el equipo: si deja de
-- tenerla, sale de la formación (la clave foránea la borra). Así una formación
-- nunca guarda una función que la consulta de disponibilidad rechazaría.
create table private.team_formation_members (
  org_id uuid not null,
  team_id uuid not null,
  formation_id uuid not null,
  person_id uuid not null,
  role_id uuid not null,
  primary key (formation_id, person_id),
  foreign key (org_id, team_id, formation_id)
    references private.team_formations(org_id, team_id, id) on delete cascade,
  foreign key (org_id, team_id, person_id, role_id)
    references public.team_member_roles(org_id, team_id, person_id, role_id) on delete cascade
);
create index team_formation_members_person
  on private.team_formation_members(org_id, team_id, person_id);

alter table private.team_formations enable row level security;
alter table private.team_formation_members enable row level security;
-- Sin políticas ni permisos: las RPC con search_path vacío son el único camino.
revoke all on private.team_formations, private.team_formation_members from public, anon, authenticated;

-- Las formaciones son del Responsable del equipo, no de Administración: quien
-- solo administra lee que no puede guardar y la pantalla no le ofrece el
-- formulario. `canKeep` falso no es un error: es la respuesta.
create function public.list_team_formations(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare t public.teams; keep boolean;
begin
  select * into t from public.teams where id = p_team;
  if t.id is null or auth.uid() is null or not private.is_member(t.org_id) then
    raise exception 'Forbidden';
  end if;
  keep := private.is_responsible_of(t.org_id, t.id);
  if not keep and not private.can_manage_faculties(t.org_id, t.id) then
    raise exception 'Forbidden';
  end if;
  return jsonb_build_object(
    'canKeep', keep,
    'formations', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', f.id, 'name', f.name,
        'members', coalesce((
          select jsonb_agg(jsonb_build_object(
            'personId', m.person_id,
            'name', btrim(pe.first_name || ' ' || coalesce(pe.last_name, '')),
            'roleId', m.role_id, 'roleName', ro.name)
            order by pe.first_name, pe.last_name, ro.name)
          from private.team_formation_members m
          join public.people pe on pe.id = m.person_id and pe.org_id = m.org_id
          join public.roles ro on ro.id = m.role_id and ro.org_id = m.org_id
          where m.formation_id = f.id), '[]'::jsonb))
        order by f.name)
      from private.team_formations f
      where f.org_id = t.org_id and f.team_id = t.id and keep), '[]'::jsonb));
end $$;

-- Guardar crea o reemplaza una formación completa (nombre y personas con su
-- función). Cada par persona/función tiene que existir en el equipo: la misma
-- regla que después aplica la consulta de disponibilidad.
create function public.save_team_formation(
  p_team uuid, p_formation uuid, p_name text, p_members jsonb
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  t public.teams;
  fid uuid;
  clean text := btrim(coalesce(p_name, ''));
  item jsonb;
  person uuid;
  fn uuid;
  seen uuid[] := '{}';
begin
  select * into t from public.teams where id = p_team;
  if t.id is null or auth.uid() is null or not private.is_responsible_of(t.org_id, t.id) then
    raise exception 'Forbidden';
  end if;
  if char_length(clean) not between 1 and 60
    or p_members is null or jsonb_typeof(p_members) <> 'array'
    or jsonb_array_length(p_members) > 40 then
    raise exception 'Invalid formation';
  end if;
  for item in select value from jsonb_array_elements(p_members) loop
    if jsonb_typeof(item) <> 'object' then raise exception 'Invalid formation'; end if;
    begin
      person := (item ->> 'personId')::uuid;
      fn := (item ->> 'roleId')::uuid;
    exception when others then
      raise exception 'Invalid formation';
    end;
    if person = any (seen) then raise exception 'Invalid formation'; end if;
    if not exists (
      select 1 from public.team_member_roles r
      join public.people pe on pe.id = r.person_id and pe.org_id = r.org_id and pe.active
      where r.org_id = t.org_id and r.team_id = t.id
        and r.person_id = person and r.role_id = fn) then
      raise exception 'Invalid formation';
    end if;
    seen := seen || person;
  end loop;
  if p_formation is null then
    insert into private.team_formations(org_id, team_id, name, created_by)
    values (t.org_id, t.id, clean, auth.uid()) returning id into fid;
  else
    update private.team_formations set name = clean, updated_at = clock_timestamp()
    where id = p_formation and org_id = t.org_id and team_id = t.id
    returning id into fid;
    if fid is null then raise exception 'Forbidden'; end if;
    delete from private.team_formation_members where formation_id = fid;
  end if;
  insert into private.team_formation_members(org_id, team_id, formation_id, person_id, role_id)
  select t.org_id, t.id, fid, (x ->> 'personId')::uuid, (x ->> 'roleId')::uuid
  from jsonb_array_elements(p_members) x;
  return fid;
exception when unique_violation then
  -- Mismo nombre en el equipo: la pantalla lo dice sin romper nada.
  raise exception 'Formation exists';
end $$;

create function public.delete_team_formation(p_formation uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare f private.team_formations;
begin
  select * into f from private.team_formations where id = p_formation;
  if f.id is null or auth.uid() is null
    or not private.is_responsible_of(f.org_id, f.team_id) then
    raise exception 'Forbidden';
  end if;
  delete from private.team_formations where id = f.id;
end $$;

-- «Consultar a esta formación»: a cada persona le llega la consulta de
-- disponibilidad de siempre, con su función de la formación marcada, y quien
-- dice «puedo» queda asignado por respond_availability. Nunca asigna directo.
create function public.request_availability_from_formation(
  p_team uuid, p_formation uuid, p_dates date[]
) returns integer language plpgsql security definer set search_path = '' as $$
declare t public.teams; f private.team_formations; people uuid[]; functions jsonb;
begin
  select * into t from public.teams where id = p_team;
  select * into f from private.team_formations where id = p_formation;
  if t.id is null or f.id is null or f.org_id <> t.org_id or f.team_id <> t.id
    or auth.uid() is null or not private.can_ask_availability(t.org_id, t.id) then
    raise exception 'Forbidden';
  end if;
  select coalesce(array_agg(m.person_id), '{}') into people
  from private.team_formation_members m
  join public.people pe on pe.id = m.person_id and pe.org_id = m.org_id and pe.active
  join public.team_memberships tm
    on tm.org_id = m.org_id and tm.team_id = m.team_id and tm.person_id = m.person_id
  where m.formation_id = f.id;
  if cardinality(people) = 0 then raise exception 'Empty formation'; end if;
  select jsonb_object_agg(m.person_id::text, m.role_id::text) into functions
  from private.team_formation_members m
  join public.people pe on pe.id = m.person_id and pe.org_id = m.org_id and pe.active
  where m.formation_id = f.id;
  return public.request_availability(t.id, p_dates, people, functions);
end $$;

revoke all on function public.list_team_formations(uuid),
  public.save_team_formation(uuid, uuid, text, jsonb),
  public.delete_team_formation(uuid),
  public.request_availability_from_formation(uuid, uuid, date[])
  from public, anon, authenticated;
grant execute on function public.list_team_formations(uuid),
  public.save_team_formation(uuid, uuid, text, jsonb),
  public.delete_team_formation(uuid),
  public.request_availability_from_formation(uuid, uuid, date[])
  to authenticated;
