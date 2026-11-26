-- Plan 3.6 · asistencia de participantes e invitados existentes, separada del
-- programa y de las confirmaciones. No se migra ni se reescribe ningún origen.
-- Reversa: retirar los dos RPC nuevos; restaurar el helper de equipos de
-- 20261216100000 y la exclusión y el bloque de feedback de 20261126110000 en
-- set_participation, conservando sus guardas posteriores. Retirar los helpers
-- nuevos cuando ya no se usen. Conservar la tabla cerrada para no perder la
-- auditoría; la reversa de código no deshace solicitudes ya emitidas/retiradas.

create table private.non_team_participation_events (
  sequence bigint generated always as identity primary key,
  org_id uuid not null references public.organizations(id),
  meeting_id uuid not null,
  target_kind text not null check (target_kind in ('participant', 'guest')),
  target_id uuid not null,
  person_id uuid check (person_id is null or target_kind = 'participant'),
  state text not null check (state in ('worked', 'partial', 'not_worked')),
  note text check (note is null or char_length(note) <= 200),
  actor_user_id uuid not null references auth.users(id),
  at timestamptz not null default clock_timestamp(),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade
);
-- No FK al origen: se conserva la asistencia aunque se quite la inscripción.
create index non_team_participation_target on private.non_team_participation_events(meeting_id, target_kind, target_id, sequence desc);
create index non_team_participation_person on private.non_team_participation_events(meeting_id, person_id) where person_id is not null;
alter table private.non_team_participation_events enable row level security;
revoke all on private.non_team_participation_events from public, anon, authenticated;

-- Puerta de reunión compartida con el tramo por equipos. El permiso específico
-- sobre el equipo sigue comprobándose allí con program_runs_team.
create function private.coordinated_participation_revision(p_meeting uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(live.revision_id, m.published_revision_id)
  from public.meetings m
  left join public.meeting_live_state live on live.meeting_id = m.id and live.org_id = m.org_id
  where m.id = p_meeting and m.status in ('published', 'finished')
    and private.is_member(m.org_id) and private.rehearsal_ok(m.id)
    and (private.can(m.org_id, 'administer') or private.user_is_program_responsible(m.org_id, auth.uid()))
$$;
revoke all on function private.coordinated_participation_revision(uuid) from public, anon, authenticated;

create or replace function private.can_coordinate_team_participation(p_meeting uuid, p_team uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  with scope as (select private.coordinated_participation_revision(p_meeting) as revision_id)
  select exists (
    select 1 from public.meetings m cross join scope s
    where m.id = p_meeting and s.revision_id is not null
      and private.program_runs_team(m.org_id, p_team)
      and (exists (select 1 from public.meeting_required_positions p
                   where p.meeting_id = m.id and p.org_id = m.org_id and p.team_id = p_team)
        or exists (select 1 from public.meeting_blocks b
                   where b.revision_id = s.revision_id and b.org_id = m.org_id and b.team_id = p_team))
      and not exists (
        select 1 from public.area_roles a
        join public.memberships ms on ms.org_id = a.org_id and ms.user_id = a.user_id and ms.status = 'approved'
        join public.profiles pr on pr.user_id = a.user_id and pr.approved_at is not null
        left join public.people pe on pe.id = pr.person_id and pe.org_id = a.org_id
        where a.org_id = m.org_id and a.team_id = p_team and a.level = 'responsible'
          and (pe.id is null or pe.active))
  )
$$;
revoke all on function private.can_coordinate_team_participation(uuid, uuid) from public, anon, authenticated;

-- Inscripciones ancladas a client_key; invitados anclados al bloque físico.
-- El filtro de revisión se comparte entre lectura y escritura.
create function private.non_team_participation_targets(p_meeting uuid, p_revision uuid)
returns table (org_id uuid, target_kind text, id uuid, block_key uuid, kind text,
               name text, person_id uuid, effective text, block_order integer, target_order integer)
language sql stable security definer set search_path = '' as $$
  with blocks as (
    select b.id, b.org_id, b.client_key, b.sort_order
    from public.meeting_revisions r
    join public.meeting_blocks b on b.revision_id = r.id and b.org_id = r.org_id
    where r.meeting_id = p_meeting and r.id = p_revision
  )
  select b.org_id, 'participant', x.id, b.client_key,
    case when x.person_id is not null then 'person' else 'group' end,
    coalesce(btrim(pe.first_name || ' ' || coalesce(pe.last_name, '')), g.name), x.person_id,
    case when x.status = 'confirmed' then 'worked' else 'unconfirmed' end, b.sort_order, 0
  from blocks b
  join public.block_participants x on x.org_id = b.org_id and x.meeting_id = p_meeting and x.block_key = b.client_key
  left join public.people pe on pe.id = x.person_id and pe.org_id = x.org_id
  left join public.meeting_groups g on g.id = x.group_id and g.org_id = x.org_id
  union all
  select b.org_id, 'guest', g.id, b.client_key, 'guest', g.name, null::uuid,
    'unconfirmed', b.sort_order, g.sort_order
  from blocks b
  join public.block_guests g on g.block_id = b.id and g.org_id = b.org_id
$$;
revoke all on function private.non_team_participation_targets(uuid, uuid) from public, anon, authenticated;

-- La corrección negativa solo retira la solicitud si no hay ninguna corrección
-- positiva vigente, sea de equipo o de un participante individual. Un evento
-- reemplazado sigue en el historial, pero no se usa para decidir el feedback.
create or replace function private.participation_excluded(p_meeting uuid, p_person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(bool_or(s.state = 'not_worked'), false)
     and not coalesce(bool_or(s.state in ('worked', 'partial')), false)
  from (
    select r.state from private.participation_records r
    where r.meeting_id = p_meeting and r.person_id = p_person
    union all
    select e.state from private.non_team_participation_events e
    where e.meeting_id = p_meeting and e.person_id = p_person
      and not exists (
        select 1 from private.non_team_participation_events newer
        where newer.meeting_id = e.meeting_id and newer.target_kind = e.target_kind
          and newer.target_id = e.target_id and newer.sequence > e.sequence)
  ) s
$$;
revoke all on function private.participation_excluded(uuid, uuid) from public, anon, authenticated;

-- Misma escritura que hacía set_participation: ambos RPC pasan por aquí.
create function private.apply_participation_feedback(p_meeting uuid, p_person uuid, p_state text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.participation_excluded(p_meeting, p_person) then
    update private.feedback_email_outbox q set status = 'cancelled', last_error = 'request_answered'
    from private.feedback_requests r where q.request_id = r.id and r.meeting_id = p_meeting and r.person_id = p_person
      and r.submitted_at is null and q.status in ('pending', 'retry');
    delete from public.personal_notifications n using private.feedback_requests r
      where n.feedback_request_id = r.id and r.meeting_id = p_meeting and r.person_id = p_person and r.submitted_at is null;
    update private.feedback_requests set withdrawn_at = coalesce(withdrawn_at, clock_timestamp())
      where meeting_id = p_meeting and person_id = p_person and submitted_at is null;
  elsif p_state in ('worked', 'partial') then
    perform private.capture_live_participant(p_meeting, p_person);
    update private.feedback_requests set withdrawn_at = null where meeting_id = p_meeting and person_id = p_person and withdrawn_at is not null;
    perform private.dispatch_due_feedback();
  end if;
end $$;
revoke all on function private.apply_participation_feedback(uuid, uuid, text) from public, anon, authenticated;

do $migration$
declare definition text; start_at integer; end_at integer;
begin
  definition := pg_catalog.pg_get_functiondef('public.set_participation(uuid, uuid, uuid, text, text)'::regprocedure);
  start_at := strpos(definition, '  -- Efectos sobre la solicitud de feedback.');
  end_at := strpos(substr(definition, start_at), E'\nend ');
  if start_at = 0 or end_at = 0 then
    raise exception 'Expected participation feedback block not found';
  end if;
  definition := left(definition, start_at - 1) ||
    '  perform private.apply_participation_feedback(m.id, p_person, p_state);' ||
    substr(definition, start_at + end_at - 1);
  execute replace(definition, '; excluded boolean;', ';');
end
$migration$;

create function public.list_non_team_participation(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare revision uuid := private.coordinated_participation_revision(p_meeting);
begin
  if revision is null then raise exception 'Forbidden'; end if;
  return (
    with rows as (
      select a.*, jsonb_build_object(
        'id', a.id, 'blockKey', a.block_key, 'kind', a.kind, 'name', a.name,
        'state', last.state, 'effective', coalesce(last.state, a.effective),
        'note', last.note, 'setBy', pr.display_name, 'setAt', last.at,
        'history', coalesce((
          select jsonb_agg(jsonb_build_object('at', h.at, 'from', h.prior, 'to', h.state,
            'note', h.note, 'by', who.display_name) order by h.sequence)
          from (select e.*, lag(e.state) over (order by e.sequence) as prior
                from private.non_team_participation_events e
                where e.meeting_id = p_meeting and e.org_id = a.org_id
                  and e.target_kind = a.target_kind and e.target_id = a.id) h
          left join public.profiles who on who.user_id = h.actor_user_id
        ), '[]'::jsonb)
      ) as entry
      from private.non_team_participation_targets(p_meeting, revision) a
      left join lateral (
        select e.state, e.note, e.actor_user_id, e.at from private.non_team_participation_events e
        where e.meeting_id = p_meeting and e.org_id = a.org_id
          and e.target_kind = a.target_kind and e.target_id = a.id
        order by e.sequence desc limit 1
      ) last on true
      left join public.profiles pr on pr.user_id = last.actor_user_id
    )
    select jsonb_build_object(
      'participants', coalesce(jsonb_agg(entry order by block_order, target_order, id)
        filter (where target_kind = 'participant'), '[]'::jsonb),
      'guests', coalesce(jsonb_agg(entry order by block_order, target_order, id)
        filter (where target_kind = 'guest'), '[]'::jsonb)
    ) from rows
  );
end $$;

create function public.set_non_team_participation(
  p_meeting uuid, p_kind text, p_attendee uuid, p_state text, p_note text default null
) returns void language plpgsql security definer set search_path = '' as $$
declare revision uuid; attendee record; latest record; note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  -- Mismo bloqueo que la edición del programa y de las inscripciones. La
  -- revisión y el acceso se vuelven a resolver si hubo que esperar el lock.
  perform 1 from public.meetings where id = p_meeting
    and private.coordinated_participation_revision(p_meeting) is not null for update;
  if not found then raise exception 'Forbidden'; end if;
  revision := private.coordinated_participation_revision(p_meeting);
  if revision is null then raise exception 'Forbidden'; end if;
  select a.org_id, a.person_id into attendee
  from private.non_team_participation_targets(p_meeting, revision) a
  where a.target_kind = p_kind and a.id = p_attendee;
  if not found then raise exception 'Forbidden'; end if;
  if p_state is null or p_state not in ('worked', 'partial', 'not_worked') or char_length(note) > 200 then
    raise exception 'Invalid participation';
  end if;
  select e.state, e.note into latest from private.non_team_participation_events e
  where e.meeting_id = p_meeting and e.org_id = attendee.org_id
    and e.target_kind = p_kind and e.target_id = p_attendee
  order by e.sequence desc limit 1;
  if latest.state is not distinct from p_state and latest.note is not distinct from note then return; end if;
  insert into private.non_team_participation_events(org_id, meeting_id, target_kind, target_id, person_id, state, note, actor_user_id)
  values (attendee.org_id, p_meeting, p_kind, p_attendee, attendee.person_id, p_state, note, auth.uid());
  if attendee.person_id is not null then
    perform private.apply_participation_feedback(p_meeting, attendee.person_id, p_state);
  end if;
end $$;
revoke all on function public.list_non_team_participation(uuid), public.set_non_team_participation(uuid, text, uuid, text, text) from public, anon;
grant execute on function public.list_non_team_participation(uuid), public.set_non_team_participation(uuid, text, uuid, text, text) to authenticated;
