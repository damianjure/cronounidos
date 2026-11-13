-- V2 E17 T11 · Responsable de participación por reunión y equipo (acta L921, L802-L808).
--
-- El Responsable del equipo elige, durante la preparación, a la persona responsable o
-- prioritaria entre quienes dijeron «puedo» para la fecha de la reunión; Programa
-- (planificación) y Administración también pueden. Sin elegir, la pantalla muestra
-- «Falta elegir responsable»; es un pendiente y no bloquea publicar (nada de aquí toca
-- la publicación). Tabla sin acceso directo; todo por RPC.

create table public.meeting_participation_leads (
  org_id uuid not null,
  meeting_id uuid not null,
  team_id uuid not null,
  person_id uuid not null,
  set_by uuid references auth.users(id) on delete set null,
  set_at timestamptz not null default now(),
  primary key (meeting_id, team_id),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade,
  foreign key (org_id, team_id) references public.teams(org_id, id) on delete cascade,
  foreign key (org_id, person_id) references public.people(org_id, id) on delete cascade
);
alter table public.meeting_participation_leads enable row level security;
revoke all on public.meeting_participation_leads from public, anon, authenticated;
-- misma guarda de audiencia que toda tabla con meeting_id (ensayos y reuniones privadas)
create policy rehearsal_audience on public.meeting_participation_leads as restrictive for select to authenticated
  using (private.rehearsal_ok(meeting_id));

-- El equipo tiene puestos o bloques en la reunión.
create function private.meeting_has_team(p_meeting uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.meeting_required_positions p where p.meeting_id = p_meeting and p.team_id = p_team)
    or exists(select 1 from public.meetings m
                join public.meeting_blocks b on b.revision_id = coalesce(m.draft_revision_id, m.published_revision_id)
               where m.id = p_meeting and b.team_id = p_team)
$$;
revoke all on function private.meeting_has_team(uuid, uuid) from public, anon, authenticated;

-- Dijo «puedo» para la fecha de la reunión y no tiene una ausencia que la cubra.
create function private.participation_candidate(p_org uuid, p_meeting uuid, p_team uuid, p_person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from private.availability_requests r
                 where r.org_id = p_org and r.team_id = p_team and r.person_id = p_person
                   and r.response = 'can' and r.date = private.meeting_day(p_meeting))
    and not exists(select 1 from public.person_unavailability u
                    where u.org_id = p_org and u.person_id = p_person
                      and private.meeting_day(p_meeting) between u.starts_on and u.ends_on)
    -- sigue siendo una persona activa de la nómina del equipo (request_availability lo exige al preguntar)
    and exists(select 1 from public.people pe join public.team_memberships tm on tm.person_id = pe.id and tm.org_id = pe.org_id
                where pe.id = p_person and pe.org_id = p_org and pe.active and tm.team_id = p_team)
$$;
revoke all on function private.participation_candidate(uuid, uuid, uuid, uuid) from public, anon, authenticated;

create function public.participation_leads(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; v_any boolean := false; t record; v_out jsonb := '[]'::jsonb; v_can boolean;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or auth.uid() is null or not private.is_member(m.org_id) or not private.rehearsal_ok(m.id) then
    raise exception 'Forbidden';
  end if;
  for t in
    select distinct tm.id, tm.name from public.teams tm
     where tm.org_id = m.org_id and tm.active and private.meeting_has_team(m.id, tm.id)
     order by tm.name
  loop
    v_can := private.can_ask_availability(m.org_id, t.id);
    v_any := v_any or v_can;
    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'teamId', t.id, 'teamName', t.name, 'canSet', v_can,
      'chosen', exists(select 1 from public.meeting_participation_leads l
                        where l.meeting_id = m.id and l.team_id = t.id
                          and private.participation_candidate(m.org_id, m.id, t.id, l.person_id)),
      'personId', case when v_can then (select l.person_id from public.meeting_participation_leads l
                    where l.meeting_id = m.id and l.team_id = t.id
                      and private.participation_candidate(m.org_id, m.id, t.id, l.person_id)) end,
      'personName', case when v_can then (select btrim(pe.first_name || ' ' || coalesce(pe.last_name, ''))
                       from public.meeting_participation_leads l join public.people pe on pe.id = l.person_id and pe.org_id = l.org_id
                      where l.meeting_id = m.id and l.team_id = t.id
                        and private.participation_candidate(m.org_id, m.id, t.id, l.person_id)) end,
      'candidates', case when v_can then coalesce((
          select jsonb_agg(jsonb_build_object('id', pe.id, 'name', btrim(pe.first_name || ' ' || coalesce(pe.last_name, ''))) order by pe.first_name, pe.last_name, pe.id)
            from public.people pe
           where pe.org_id = m.org_id and private.participation_candidate(m.org_id, m.id, t.id, pe.id)), '[]'::jsonb)
        else '[]'::jsonb end));
  end loop;
  if not v_any then raise exception 'Forbidden'; end if;
  return v_out;
end $$;

-- p_person null: deja el equipo sin responsable elegido.
create function public.set_participation_lead(p_meeting uuid, p_team uuid, p_person uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting for share;
  if m.id is null or auth.uid() is null or not private.is_member(m.org_id) or not private.rehearsal_ok(m.id)
     or not private.can_ask_availability(m.org_id, p_team) then
    raise exception 'Forbidden';
  end if;
  if m.status in ('finished', 'cancelled') then raise exception 'Meeting closed'; end if;
  if not private.meeting_has_team(m.id, p_team)
     or not exists(select 1 from public.teams tm where tm.id = p_team and tm.org_id = m.org_id and tm.active) then
    raise exception 'Invalid team';
  end if;
  if p_person is null then
    delete from public.meeting_participation_leads where meeting_id = m.id and team_id = p_team;
    return;
  end if;
  if not private.participation_candidate(m.org_id, m.id, p_team, p_person) then raise exception 'Invalid person'; end if;
  insert into public.meeting_participation_leads(org_id, meeting_id, team_id, person_id, set_by)
  values (m.org_id, m.id, p_team, p_person, auth.uid())
  on conflict (meeting_id, team_id) do update set person_id = excluded.person_id, set_by = excluded.set_by, set_at = now();
end $$;

revoke all on function public.participation_leads(uuid), public.set_participation_lead(uuid, uuid, uuid) from public, anon;
grant execute on function public.participation_leads(uuid), public.set_participation_lead(uuid, uuid, uuid) to authenticated;
