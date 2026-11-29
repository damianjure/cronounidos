-- Código estable para funciones que el sistema reconoce por significado.
-- «alabanza habilitada» (20261216250000_worship_shared_notice.sql) encontraba la
-- función «Letras» de Multimedia por nombre normalizado: renombrarla dejaba el
-- aviso sin esa persona, sin error. Acá la función se marca con un código
-- (public.roles.role_code) y la audiencia lee el código, no el nombre.
--
-- El código es opcional y no es un schema ni una tabla nueva. Único por
-- organización cuando existe. El relleno marca solo la función de Multimedia
-- que hoy se llama «Letras» (la regla que ya regía). Si una organización tuviera
-- dos con ese nombre, el código queda en una sola y la otra sigue como común.
--
-- Reversión: re-crear private.alabanza_notice_audience con el cuerpo de
-- 20261216250000_worship_shared_notice.sql, y
-- drop index public.roles_org_code_uniq; alter table public.roles drop column role_code;

alter table public.roles add column role_code text
  check (role_code is null or role_code ~ '^[a-z][a-z0-9_]{0,39}$');
create unique index roles_org_code_uniq on public.roles (org_id, role_code) where role_code is not null;

update public.roles r set role_code = 'letras'
from (
  select distinct on (ro.org_id) ro.id
  from public.roles ro
  join public.teams t on t.org_id = ro.org_id and t.id = ro.team_id and t.area_key = 'multimedia'
  where private.normalize_text(ro.name) = 'letras'
  order by ro.org_id, ro.id
) pick
where r.id = pick.id and r.role_code is null;

-- Misma firma, mismo retorno y mismos permisos (create or replace los conserva);
-- cambia solo el criterio de «Letras».
create or replace function private.alabanza_notice_audience(p_meeting uuid) returns table(user_id uuid)
language sql stable security definer set search_path = '' as $$
  with m as (select id, org_id from public.meetings where id = p_meeting)
  select distinct u.user_id from (
    select r.user_id from public.area_roles r, m
      where r.org_id = m.org_id
        and r.team_id = private.area_team(m.org_id, 'multimedia')
        and r.level = 'responsible'
    union
    select pr.user_id from public.assignments a
      join m on a.meeting_id = m.id
      join public.meeting_required_positions mp on mp.id = a.position_id
      join public.teams t on t.org_id = a.org_id and t.id = mp.team_id and t.area_key = 'multimedia'
      join public.roles ro on ro.org_id = a.org_id and ro.id = coalesce(mp.role_id, a.role_id)
      join public.profiles pr on pr.org_id = a.org_id and pr.person_id = a.person_id
      where a.status <> 'unavailable' and a.replaced_by_id is null
        and ro.role_code = 'letras'
  ) u
  join public.memberships ms on ms.org_id = (select org_id from m) and ms.user_id = u.user_id and ms.status = 'approved'
$$;
