-- Plan 5.3 🔒 · Calendario con suscripción (DECISIONS 25/11/2026).
-- «Mi calendario»: un enlace privado por persona que el calendario del teléfono
-- consulta solo, sin sesión. «Calendario de la iglesia»: un enlace de la
-- organización con las reuniones publicadas, para compartir con el equipo.
--
-- La credencial es el token. Aquí solo se guarda su sha256 (nunca el token), la
-- búsqueda del feed es por ese hash y la regeneración reemplaza el hash y sube
-- la versión, así que el enlace viejo deja de existir. Revocar borra la fila.
-- Una fila por persona (kind 'personal') y una por organización (kind 'church').
--
-- RLS activo y sin grants de tabla: ni authenticated ni anon leen los hashes.
-- Escriben solo las funciones de abajo (SECURITY DEFINER, search_path vacío).
-- `calendar_feed` no se otorga a anon ni a authenticated: la ejecuta únicamente
-- la ruta del servidor con la clave de servicio, y la posesión del token es la
-- única autorización (mismo criterio que un enlace de invitación).
--
-- Reversa: drop function public.calendar_feed(text);
-- drop function public.calendar_subscription_status(uuid);
-- drop function public.revoke_calendar_link(uuid, boolean);
-- drop function public.regenerate_calendar_link(uuid, boolean);
-- drop function public.can_manage_church_calendar(uuid);
-- drop function private.calendar_person_assignments(uuid, uuid);
-- drop function private.calendar_church_editor(uuid);
-- drop table private.calendar_feeds;

create table private.calendar_feeds (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  kind text not null check (kind in ('personal', 'church')),
  person_id uuid,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  version integer not null default 1 check (version > 0),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (org_id, person_id) references public.people(org_id, id) on delete cascade,
  check ((kind = 'personal') = (person_id is not null))
);
-- Un enlace personal por persona y uno de la iglesia por organización.
create unique index calendar_feeds_person on private.calendar_feeds (org_id, person_id)
  where kind = 'personal';
create unique index calendar_feeds_org on private.calendar_feeds (org_id)
  where kind = 'church';

alter table private.calendar_feeds enable row level security;
revoke all on private.calendar_feeds from public, anon, authenticated;

-- Quién regenera (y revoca) el calendario de la iglesia: Admin y Coordinador de
-- reunión. El Coordinador es el Responsable activo del área Programa, el mismo
-- predicado que DATABASE.md usa para «Coordinador»; `can_edit_meetings` no
-- sirve acá porque también lo satisface el Integrante de Coordinación.
create function private.calendar_church_editor(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can(p_org, 'administer') or private.is_program_responsible(p_org)
$$;
revoke all on function private.calendar_church_editor(uuid) from public, anon, authenticated;
grant execute on function private.calendar_church_editor(uuid) to authenticated;

create function public.can_manage_church_calendar(p_org uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select private.calendar_church_editor(p_org)
$$;
revoke all on function public.can_manage_church_calendar(uuid) from public, anon;
grant execute on function public.can_manage_church_calendar(uuid) to authenticated;

-- Las asignaciones de una persona, con la misma forma y reglas que
-- my_assignment_calendar (plan publicado, sin notas, sin «no disponible»),
-- pero resueltas por persona porque el feed no tiene sesión. Solo la llama
-- calendar_feed; no se otorga a nadie.
create function private.calendar_person_assignments(p_org uuid, p_person uuid)
returns table (
  assignment_id uuid, meeting_id uuid, title text, starts_at timestamptz,
  ends_at timestamptz, team text, role text, activity text,
  status public.confirmation_status
) language sql stable security definer set search_path = '' as $$
  -- La proyección es la de my_assignment_calendar, pero resuelta por persona
  -- (el feed no tiene sesión y no puede depender de auth.uid()). La persona
  -- recibe sus propias asignaciones publicadas, ensayo incluido.
  select a.id, m.id, coalesce(r.title, m.title), r.scheduled_start,
    r.scheduled_start + make_interval(secs => coalesce(nullif((
      select sum(b.duration_seconds) from public.meeting_blocks b
      where b.revision_id = r.id), 0), 7200)),
    t.name, ro.name, blk.name, a.status
  from public.meetings m
  join public.meeting_revisions r on r.id = m.published_revision_id
  join public.assignments a on a.meeting_id = m.id
  left join public.meeting_required_positions p on p.id = a.position_id
  left join public.meeting_blocks anchor on anchor.id = a.block_id
  left join public.teams t on t.id = coalesce(p.team_id, a.team_id, anchor.team_id)
  left join public.roles ro on ro.id = coalesce(p.role_id, a.role_id)
  left join lateral (
    select b.name from public.meeting_blocks b
    where b.revision_id = m.published_revision_id
      and (b.id = a.block_id or exists (
        select 1 from public.block_assignment_links l
        where l.block_id = b.id and l.assignment_id = a.id))
    order by b.sort_order limit 1) blk on a.position_id is null
  where m.org_id = p_org and m.status = 'published'
    and a.person_id = p_person
    and a.replaced_by_id is null
    and coalesce(r.local_date, m.date) >= current_date
    and a.status <> 'unavailable'
    and (a.position_id is not null or blk.name is not null)
  order by r.scheduled_start, a.id
$$;
revoke all on function private.calendar_person_assignments(uuid, uuid) from public, anon, authenticated;

-- Crea o rota el enlace. Devuelve el token una sola vez (la tabla guarda el
-- hash). Rotar sube la versión: el enlace anterior muere en el acto.
create function public.regenerate_calendar_link(p_org uuid, p_church boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_token text;
  v_person uuid;
  f private.calendar_feeds;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_church is null then raise exception 'Invalid feed'; end if;
  if not private.is_member(p_org) then raise exception 'Forbidden'; end if;
  if p_church then
    if not private.calendar_church_editor(p_org) then raise exception 'Forbidden'; end if;
    select * into f from private.calendar_feeds
      where org_id = p_org and kind = 'church' for update;
  else
    select pr.person_id into v_person from public.profiles pr
      where pr.user_id = auth.uid() and pr.org_id = p_org;
    if v_person is null then raise exception 'No person'; end if;
    select * into f from private.calendar_feeds
      where org_id = p_org and kind = 'personal' and person_id = v_person for update;
  end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  if f.id is null then
    insert into private.calendar_feeds(org_id, kind, person_id, token_hash, created_by)
    values (p_org, case when p_church then 'church' else 'personal' end,
      case when p_church then null else v_person end,
      encode(sha256(convert_to(v_token, 'utf8')), 'hex'), auth.uid())
    returning * into f;
  else
    update private.calendar_feeds
       set token_hash = encode(sha256(convert_to(v_token, 'utf8')), 'hex'),
           version = f.version + 1, created_by = auth.uid(), created_at = now()
     where id = f.id
    returning * into f;
  end if;
  return jsonb_build_object('token', v_token, 'version', f.version);
end
$$;
revoke all on function public.regenerate_calendar_link(uuid, boolean) from public, anon;
grant execute on function public.regenerate_calendar_link(uuid, boolean) to authenticated;

-- Revocar borra el enlace: el token deja de existir para siempre.
create function public.revoke_calendar_link(p_org uuid, p_church boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_person uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_church is null then raise exception 'Invalid feed'; end if;
  if not private.is_member(p_org) then raise exception 'Forbidden'; end if;
  if p_church then
    if not private.calendar_church_editor(p_org) then raise exception 'Forbidden'; end if;
    delete from private.calendar_feeds where org_id = p_org and kind = 'church';
  else
    select pr.person_id into v_person from public.profiles pr
      where pr.user_id = auth.uid() and pr.org_id = p_org;
    if v_person is null then raise exception 'No person'; end if;
    delete from private.calendar_feeds
      where org_id = p_org and kind = 'personal' and person_id = v_person;
  end if;
  return found;
end
$$;
revoke all on function public.revoke_calendar_link(uuid, boolean) from public, anon;
grant execute on function public.revoke_calendar_link(uuid, boolean) to authenticated;

-- Para la pantalla: si hay enlace (versión y fecha), nunca el hash ni el token.
-- La persona ve el suyo y el de la iglesia; el resto solo agregados.
create function public.calendar_subscription_status(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not private.is_member(p_org) then raise exception 'Forbidden'; end if;
  return jsonb_build_object(
    'canChurch', private.calendar_church_editor(p_org),
    'personal', (
      select jsonb_build_object('version', cf.version, 'createdAt', cf.created_at)
        from private.calendar_feeds cf
        join public.profiles pr on pr.org_id = cf.org_id and pr.person_id = cf.person_id
       where cf.org_id = p_org and cf.kind = 'personal' and pr.user_id = auth.uid()),
    'church', (
      select jsonb_build_object('version', cf.version, 'createdAt', cf.created_at)
        from private.calendar_feeds cf
       where cf.org_id = p_org and cf.kind = 'church'));
end
$$;
revoke all on function public.calendar_subscription_status(uuid) from public, anon;
grant execute on function public.calendar_subscription_status(uuid) to authenticated;

-- El feed de suscripción, por token, sin sesión. La búsqueda es por sha256:
-- nunca se compara el token en claro. Token desconocido, revocado o de una
-- cuenta que perdió la aprobación: {found:false}, sin excepción y sin rastro.
-- La iglesia lista solo reuniones publicadas, principales, sin ensayos y de
-- hoy en adelante; no devuelve nombres de personas.
create function public.calendar_feed(p_token text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  f private.calendar_feeds;
  v_org text;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('found', false);
  end if;
  select * into f from private.calendar_feeds
   where token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex');
  if not found then return jsonb_build_object('found', false); end if;
  select o.name into v_org from public.organizations o where o.id = f.org_id;
  if v_org is null then return jsonb_build_object('found', false); end if;
  if f.kind = 'personal' then
    if not exists (
      select 1 from public.profiles pr
        join public.memberships ms on ms.org_id = pr.org_id
          and ms.user_id = pr.user_id and ms.status = 'approved'
        join public.people pe on pe.org_id = pr.org_id and pe.id = pr.person_id
       where pr.org_id = f.org_id and pr.person_id = f.person_id and pe.active
    ) then return jsonb_build_object('found', false); end if;
    return jsonb_build_object(
      'found', true, 'kind', 'personal', 'org', v_org,
      'events', coalesce((
        select jsonb_agg(jsonb_build_object(
          'assignment_id', a.assignment_id, 'meeting_id', a.meeting_id,
          'title', a.title, 'starts_at', a.starts_at, 'ends_at', a.ends_at,
          'team', a.team, 'role', a.role, 'activity', a.activity,
          'status', a.status) order by a.starts_at, a.assignment_id)
          from private.calendar_person_assignments(f.org_id, f.person_id) a
      ), '[]'::jsonb));
  end if;
  return jsonb_build_object(
    'found', true, 'kind', 'church', 'org', v_org,
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'meeting_id', m.id, 'title', coalesce(r.title, m.title),
        'starts_at', r.scheduled_start,
        'ends_at', r.scheduled_start + make_interval(secs => coalesce(nullif((
          select sum(b.duration_seconds) from public.meeting_blocks b
          where b.revision_id = r.id), 0), 7200))) order by r.scheduled_start, m.id)
        from public.meetings m
        join public.meeting_revisions r on r.id = m.published_revision_id
       where m.org_id = f.org_id and m.status = 'published'
         and m.parent_meeting_id is null
         and m.owner_team_id is null
         and coalesce(r.local_date, m.date) >= current_date
    ), '[]'::jsonb));
end
$$;
revoke all on function public.calendar_feed(text) from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.calendar_feed(text) to service_role;
  end if;
end
$$;
