-- Plan 4.1 🔒 (tramo de almacenamiento) · qué equipos participan en una reunión.
-- Hasta ahora la reunión no lo guardaba: lo más cercano eran los puestos
-- (meeting_required_positions) y los bloques. Esta migración es solo aditiva:
-- una tabla, un RPC y un relleno. No cambia create_editor_meeting, los puestos
-- ni ninguna función existente.
-- Reversa: drop function public.set_meeting_teams(uuid, integer, uuid[]);
-- drop table public.meeting_teams; (nada más depende de ellos).

create table public.meeting_teams (
  org_id uuid not null,
  meeting_id uuid not null,
  team_id uuid not null,
  primary key (meeting_id, team_id),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade,
  foreign key (org_id, team_id) references public.teams(org_id, id)
);
create index meeting_teams_team on public.meeting_teams(org_id, team_id);

alter table public.meeting_teams enable row level security;
revoke all on public.meeting_teams from public, anon, authenticated;
grant select on public.meeting_teams to authenticated;
-- Misma audiencia que la reunión, sin copiar su regla: la subconsulta pasa por
-- la política de lectura de public.meetings (borradores privados, ensayos y
-- reuniones en paralelo incluidos). Sin políticas de escritura ni permisos de
-- escritura: el único camino es set_meeting_teams.
create policy read_rows on public.meeting_teams for select to authenticated
using (exists (select 1 from public.meetings m where m.id = meeting_teams.meeting_id and m.org_id = meeting_teams.org_id));

-- Convención de las tablas que cuelgan de una reunión (E20 T8): política
-- restrictiva de audiencia de ensayos y reuniones en paralelo.
create policy rehearsal_audience on public.meeting_teams as restrictive for select to authenticated
  using (meeting_id is null or private.rehearsal_ok(meeting_id));

-- Guarda como create_editor_meeting (private.editor_allowed) y control de
-- versión como save_editor_snapshot: la versión debe coincidir. Guardar un
-- conjunto distinto sube la versión (como configure_meeting_position) y
-- devuelve la nueva; repetir el mismo conjunto no cambia nada y devuelve la
-- actual. Reunión inexistente, de otra iglesia o que quien llama no ve:
-- el mismo error 'Forbidden'.
create function public.set_meeting_teams(p_meeting uuid, p_version integer, p_teams uuid[])
returns integer language plpgsql security definer set search_path = '' as $$
declare
  m public.meetings;
  wanted uuid[];
  added integer;
  removed integer;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or auth.uid() is null or not private.editor_allowed(m.org_id)
     or not private.can_read_meeting(m.id) then
    raise exception 'Forbidden';
  end if;
  -- Autorizada: ahora sí se bloquea la fila y se vuelve a leer.
  select * into m from public.meetings where id = p_meeting for update;
  if p_version is null or m.version <> p_version then raise exception 'Version conflict'; end if;
  if m.status in ('finished', 'cancelled') then raise exception 'Meeting closed'; end if;
  if p_teams is null or cardinality(p_teams) > 200 or exists (select 1 from unnest(p_teams) t where t is null) then
    raise exception 'Invalid team';
  end if;
  select coalesce(array_agg(distinct t), '{}') into wanted from unnest(p_teams) t;
  if (select count(*) from public.teams x where x.id = any(wanted) and x.org_id = m.org_id and x.active)
     <> cardinality(wanted) then
    raise exception 'Invalid team';
  end if;
  delete from public.meeting_teams where meeting_id = m.id and team_id <> all(wanted);
  get diagnostics removed = row_count;
  insert into public.meeting_teams(org_id, meeting_id, team_id)
    select m.org_id, m.id, t from unnest(wanted) t on conflict do nothing;
  get diagnostics added = row_count;
  if removed + added > 0 then
    update public.meetings set version = version + 1 where id = m.id returning version into m.version;
  end if;
  return m.version;
end $$;
revoke all on function public.set_meeting_teams(uuid, integer, uuid[]) from public, anon, authenticated;
grant execute on function public.set_meeting_teams(uuid, integer, uuid[]) to authenticated;

-- Relleno: los equipos que ya tienen puestos en una reunión pasan a ser sus
-- equipos participantes (una fila por reunión y equipo). Tabla nueva y vacía,
-- una sola lectura de los puestos; repetirlo no cambia nada. No usa los
-- bloques ni las invitaciones de ensayo: esos orígenes siguen como están.
insert into public.meeting_teams(org_id, meeting_id, team_id)
  select distinct p.org_id, p.meeting_id, p.team_id from public.meeting_required_positions p
  on conflict do nothing;
