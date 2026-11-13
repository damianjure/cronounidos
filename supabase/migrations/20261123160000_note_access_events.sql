-- V2 E17 T9 · notas: quién pierde y quién recupera el acceso (acta L150-L152).
--
-- * Al dejar de pertenecer a todos los equipos destinatarios de una nota (se quita
--   el nivel o la nómina), la persona pierde esa nota y NO la recupera si vuelve:
--   recibe las nuevas. La regla vive en un evento «lost_team» por persona y nota,
--   que private.note_readers excluye. La autora y Administración (en notas sin
--   menciones) no dependen de él.
-- * La confirmación perdida y recuperada de una reunión vinculada sigue siendo
--   dinámica (la nota vuelve con la confirmación); solo se deja el registro.
-- * Tabla de eventos sin acceso directo (RLS activa, sin políticas, sin permisos).

create table public.team_note_access_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id),
  note_id uuid not null references public.team_notes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('lost_team', 'lost_confirmation', 'regained_confirmation')),
  reason text,
  created_at timestamptz not null default now()
);
create unique index team_note_access_lost_team_once on public.team_note_access_events(note_id, user_id) where kind = 'lost_team';
create index team_note_teams_team_idx on public.team_note_teams(team_id, note_id);
create index team_note_access_events_note_idx on public.team_note_access_events(note_id, user_id, created_at);
alter table public.team_note_access_events enable row level security;
revoke all on public.team_note_access_events from public, anon, authenticated;

-- Quién lee una nota: igual que antes, salvo quien perdió el acceso al salir del equipo.
create or replace function private.note_readers(p_note uuid) returns table(user_id uuid)
language sql stable security definer set search_path = '' as $$
  select u.user_id from public.team_notes n
  join public.memberships u on u.org_id = n.org_id and u.status = 'approved'
  where n.id = p_note
    and not exists(select 1 from public.team_note_access_events e
                   where e.note_id = n.id and e.user_id = u.user_id and e.kind = 'lost_team')
    and (
    case when exists(select 1 from public.team_note_mentions x where x.note_id = n.id)
      then exists(select 1 from public.team_note_mentions x where x.note_id = n.id and x.user_id = u.user_id)
        and exists(select 1 from public.team_note_teams t where t.note_id = n.id and private.note_user_in_team(n.org_id, u.user_id, t.team_id))
      else exists(select 1 from public.team_note_teams t where t.note_id = n.id and private.note_user_in_team(n.org_id, u.user_id, t.team_id)
        and (n.meeting_id is null or exists(
          select 1 from public.assignments a join public.profiles pr on pr.person_id = a.person_id and pr.org_id = a.org_id
          where a.meeting_id = n.meeting_id and a.team_id = t.team_id and a.status = 'confirmed' and a.replaced_by_id is null
            and pr.user_id = u.user_id)))
    end)
$$;

-- Salir del equipo (nivel o nómina): corta las notas dirigidas a ese equipo si la
-- persona ya no pertenece a ningún destinatario de la nota. Los disparadores son
-- DIFERIDOS (al confirmar la transacción): las funciones que guardan los accesos de
-- una cuenta borran todos sus niveles y los reinsertan, y evaluar entre el borrado y
-- el reinsertado marcaría como salida a quien sigue en el equipo.
create function private.note_access_lose(p_org uuid, p_user uuid, p_team uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.team_note_access_events(org_id, note_id, user_id, kind, reason)
  select n.org_id, n.id, p_user, 'lost_team', 'left_team'
    from public.team_notes n
    join public.team_note_teams nt on nt.note_id = n.id and nt.team_id = p_team
   where n.org_id = p_org
     and not exists(select 1 from public.team_note_teams t
                     where t.note_id = n.id and (
                       exists(select 1 from public.area_roles a where a.org_id = n.org_id and a.team_id = t.team_id and a.user_id = p_user)
                       or exists(select 1 from public.profiles pr join public.team_memberships tm on tm.person_id = pr.person_id and tm.org_id = pr.org_id
                                  where pr.user_id = p_user and pr.org_id = n.org_id and tm.team_id = t.team_id)))
  on conflict do nothing
$$;
-- (pertenencia sin mirar el estado de la cuenta: editar los accesos de una cuenta
-- suspendida no cuenta como salir del equipo; suspender y reactivar tampoco, decisión
-- registrada en odd/tasks/v2-e17-cuentas-equipos.md L11)
revoke all on function private.note_access_lose(uuid, uuid, uuid) from public, anon, authenticated;

create function private.note_access_on_leave() returns trigger
language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  if tg_table_name = 'area_roles' then
    perform private.note_access_lose(old.org_id, old.user_id, old.team_id);
  elsif tg_table_name = 'team_memberships' then
    for u in select pr.user_id from public.profiles pr where pr.person_id = old.person_id and pr.org_id = old.org_id loop
      perform private.note_access_lose(old.org_id, u, old.team_id);
    end loop;
  else -- profiles: se desvinculó (o cambió) la persona de la cuenta: pierde su nómina
    if old.person_id is distinct from new.person_id and old.person_id is not null then
      for u in select tm.team_id from public.team_memberships tm where tm.person_id = old.person_id and tm.org_id = old.org_id loop
        perform private.note_access_lose(old.org_id, old.user_id, u);
      end loop;
    end if;
  end if;
  return null;
end $$;
revoke all on function private.note_access_on_leave() from public, anon, authenticated;
create constraint trigger note_access_on_leave after delete on public.area_roles
  deferrable initially deferred for each row execute function private.note_access_on_leave();
create constraint trigger note_access_on_leave after delete on public.team_memberships
  deferrable initially deferred for each row execute function private.note_access_on_leave();
create constraint trigger note_access_on_leave after update of person_id on public.profiles
  deferrable initially deferred for each row execute function private.note_access_on_leave();

-- Confirmación perdida y recuperada (solo notas vinculadas a esa reunión y equipo).
create function private.note_access_on_confirmation() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_new boolean; v_old boolean; v_kind text;
begin
  v_new := new.status = 'confirmed' and new.replaced_by_id is null;
  v_old := tg_op = 'UPDATE' and old.status = 'confirmed' and old.replaced_by_id is null;
  if v_new = v_old or new.team_id is null then return null; end if;
  -- otra asignación confirmada de la persona en la misma reunión y equipo: sigue leyendo
  if not v_new and exists(select 1 from public.assignments a where a.id <> new.id and a.org_id = new.org_id
       and a.meeting_id = new.meeting_id and a.team_id = new.team_id and a.person_id = new.person_id
       and a.status = 'confirmed' and a.replaced_by_id is null) then return null; end if;
  v_kind := case when v_new then 'regained_confirmation' else 'lost_confirmation' end;
  insert into public.team_note_access_events(org_id, note_id, user_id, kind, reason)
  select n.org_id, n.id, pr.user_id, v_kind, 'confirmation'
    from public.team_notes n
    join public.team_note_teams nt on nt.note_id = n.id and nt.team_id = new.team_id
    join public.profiles pr on pr.person_id = new.person_id and pr.org_id = new.org_id
   where n.org_id = new.org_id and n.meeting_id = new.meeting_id
     and (not exists(select 1 from public.team_note_mentions x where x.note_id = n.id)
          or exists(select 1 from public.team_note_mentions x where x.note_id = n.id and x.user_id = pr.user_id))
     and not exists(select 1 from public.team_note_access_events e
                     where e.note_id = n.id and e.user_id = pr.user_id and e.kind = 'lost_team')
     and private.note_user_in_team(n.org_id, pr.user_id, nt.team_id)
     and (v_kind = 'lost_confirmation'
          or exists(select 1 from public.team_note_access_events e
                     where e.note_id = n.id and e.user_id = pr.user_id and e.kind = 'lost_confirmation'));
  return null;
end $$;
revoke all on function private.note_access_on_confirmation() from public, anon, authenticated;
create trigger note_access_on_confirmation after insert or update of status, replaced_by_id on public.assignments
  for each row execute function private.note_access_on_confirmation();
