-- V2 E20 T3 y T4 (S3) · registro y corrección de participación.
-- Quien trabajó parte de la reunión también recibe feedback. El Responsable del
-- equipo (o Administración) registra «trabajó», «participación parcial» (con nota)
-- o «no trabajó»; sin corrección, una persona confirmada o capturada en el vivo
-- cuenta como participante. Se puede corregir después del cierre: «no trabajó»
-- retira la solicitud pendiente (sin borrarla: el correo y el historial la
-- referencian) y reconocer después de los diez minutos la crea o reabre una sola vez.
create table private.participation_records (
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  team_id uuid not null references public.teams(id),
  person_id uuid not null references public.people(id),
  org_id uuid not null references public.organizations(id),
  state text not null check (state in ('worked', 'partial', 'not_worked')),
  note text check (note is null or char_length(note) <= 200),
  set_by uuid not null references auth.users(id),
  set_at timestamptz not null default clock_timestamp(),
  primary key (meeting_id, team_id, person_id)
);
create index participation_records_person on private.participation_records(person_id);
create index participation_records_team on private.participation_records(team_id);
create index participation_records_org on private.participation_records(org_id);
create index participation_records_author on private.participation_records(set_by);
create table private.participation_events (
  sequence bigint generated always as identity primary key,
  org_id uuid not null references public.organizations(id),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  team_id uuid not null references public.teams(id),
  person_id uuid not null references public.people(id),
  previous_state text,
  state text not null,
  note text,
  actor_user_id uuid not null references auth.users(id),
  at timestamptz not null default clock_timestamp()
);
create index participation_events_key on private.participation_events(meeting_id, team_id, person_id, sequence);
create index participation_events_org on private.participation_events(org_id);
create index participation_events_person on private.participation_events(person_id);
create index participation_events_team on private.participation_events(team_id);
create index participation_events_actor on private.participation_events(actor_user_id);
alter table private.participation_records enable row level security;
alter table private.participation_events enable row level security;
revoke all on private.participation_records, private.participation_events from public, anon, authenticated;

alter table private.feedback_requests add column withdrawn_at timestamptz;

create function private.can_record_participation(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_member(p_org) and (private.can(p_org, 'administer') or exists (
    select 1 from public.area_roles ar where ar.org_id = p_org and ar.team_id = p_team
      and ar.user_id = auth.uid() and ar.level = 'responsible'))
$$;
revoke all on function private.can_record_participation(uuid, uuid) from public, anon, authenticated;

-- Efectivo por equipo: lo corregido manda; si no, confirmada o capturada cuenta.
create function private.participation_effective(p_meeting uuid, p_team uuid, p_person uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select r.state from private.participation_records r where r.meeting_id = p_meeting and r.team_id = p_team and r.person_id = p_person),
    case when exists (select 1 from public.assignments a join public.meeting_required_positions mp on mp.id = a.position_id
        where a.meeting_id = p_meeting and mp.team_id = p_team and a.person_id = p_person and a.replaced_by_id is null and a.status = 'confirmed')
      or (exists (select 1 from private.live_participants lp where lp.meeting_id = p_meeting and lp.person_id = p_person)
        and exists (select 1 from public.team_memberships tm where tm.team_id = p_team and tm.person_id = p_person))
      then 'worked' end,
    'unconfirmed')
$$;
revoke all on function private.participation_effective(uuid, uuid, uuid) from public, anon, authenticated;

-- Excluida de la solicitud: alguna corrección «no trabajó» y ninguna positiva.
create function private.participation_excluded(p_meeting uuid, p_person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.participation_records r where r.meeting_id = p_meeting and r.person_id = p_person and r.state = 'not_worked')
    and not exists (select 1 from private.participation_records r where r.meeting_id = p_meeting and r.person_id = p_person and r.state in ('worked', 'partial'))
$$;
revoke all on function private.participation_excluded(uuid, uuid) from public, anon, authenticated;

-- @Equipo (T2) pasa a leer el registro.
create or replace function private.team_worked_in_meeting(p_meeting uuid, p_team uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select c.person_id from (
    select tm.person_id from public.team_memberships tm where tm.team_id = p_team
    union select r.person_id from private.participation_records r where r.meeting_id = p_meeting and r.team_id = p_team) c
  where private.participation_effective(p_meeting, p_team, c.person_id) in ('worked', 'partial')
$$;

-- Las solicitudes retiradas no se muestran, no se envían y no se pueden responder.
create function private.reject_withdrawn_feedback() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from private.feedback_requests where id = new.request_id and withdrawn_at is not null) then
    raise exception 'Feedback withdrawn';
  end if;
  return new;
end $$;
revoke all on function private.reject_withdrawn_feedback() from public, anon, authenticated;
create trigger reject_withdrawn_feedback before insert on private.meeting_feedback
for each row execute function private.reject_withdrawn_feedback();

create or replace function public.my_feedback_requests(p_org uuid) returns jsonb language sql stable security definer set search_path = '' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'meetingId',r.meeting_id,'title',m.title,'dueAt',r.due_at,'submittedAt',r.submitted_at) order by r.due_at desc),'[]'::jsonb)
 from private.feedback_requests r join public.meetings m on m.id=r.meeting_id
 where r.org_id=p_org and r.user_id=auth.uid() and r.withdrawn_at is null and private.is_member(p_org)
$$;

create or replace function private.dispatch_due_feedback() returns integer language plpgsql security definer set search_path = '' as $$
declare inserted integer;
begin
 perform pg_catalog.pg_advisory_xact_lock(193485,5);
 insert into private.feedback_requests(participant_id,meeting_id,org_id,person_id,user_id,due_at)
 select p.id,p.meeting_id,s.org_id,p.person_id,p.user_id,s.closed_at+interval '10 minutes'
 from private.live_participants p join public.meeting_live_state s on s.meeting_id=p.meeting_id
 where s.status='finished' and s.closed_at+interval '10 minutes'<=clock_timestamp()
 and not (p.person_id is not null and private.participation_excluded(p.meeting_id,p.person_id))
 on conflict do nothing;
 get diagnostics inserted=row_count;
 update private.feedback_requests r set user_id=p.user_id
 from public.profiles p join public.memberships m on m.user_id=p.user_id and m.org_id=p.org_id
 where r.user_id is null and r.person_id=p.person_id and r.org_id=p.org_id
 and p.approved_at is not null and m.status='approved'
 and not exists(select 1 from private.feedback_requests x where x.meeting_id=r.meeting_id and x.user_id=p.user_id);
 insert into public.personal_notifications(org_id,user_id,feedback_request_id)
 select r.org_id,r.user_id,r.id from private.feedback_requests r
 join public.profiles p on p.user_id=r.user_id and p.approved_at is not null
 join public.memberships m on m.user_id=r.user_id and m.org_id=r.org_id and m.status='approved'
 where r.user_id is not null and r.submitted_at is null and r.withdrawn_at is null
 on conflict(feedback_request_id) do nothing;
 return inserted;
end $$;

create function public.set_participation(p_meeting uuid, p_team uuid, p_person uuid, p_state text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.meetings; prior text; note text := nullif(btrim(coalesce(p_note, '')), ''); excluded boolean;
begin
  select * into m from public.meetings where id = p_meeting for update;
  if m.id is null or not exists (select 1 from public.teams where id = p_team and org_id = m.org_id)
    or not private.can_record_participation(m.org_id, p_team) then raise exception 'Forbidden'; end if;
  if p_state is null or p_state not in ('worked', 'partial', 'not_worked') or (note is not null and char_length(note) > 200) then
    raise exception 'Invalid participation';
  end if;
  if m.status = 'cancelled' then raise exception 'Meeting closed'; end if;
  if not exists (select 1 from public.people where id = p_person and org_id = m.org_id)
    or not (exists (select 1 from public.team_memberships where team_id = p_team and person_id = p_person)
      or exists (select 1 from private.participation_records where meeting_id = m.id and team_id = p_team and person_id = p_person)
      or exists (select 1 from public.assignments a join public.meeting_required_positions mp on mp.id = a.position_id
        where a.meeting_id = m.id and mp.team_id = p_team and a.person_id = p_person)) then
    raise exception 'Invalid person';
  end if;
  select state into prior from private.participation_records where meeting_id = m.id and team_id = p_team and person_id = p_person;
  if prior is not distinct from p_state and (select r.note from private.participation_records r where r.meeting_id = m.id and r.team_id = p_team and r.person_id = p_person) is not distinct from note then
    return;
  end if;
  insert into private.participation_records(meeting_id, team_id, person_id, org_id, state, note, set_by)
  values (m.id, p_team, p_person, m.org_id, p_state, note, auth.uid())
  on conflict (meeting_id, team_id, person_id) do update set state = excluded.state, note = excluded.note,
    set_by = excluded.set_by, set_at = clock_timestamp();
  insert into private.participation_events(org_id, meeting_id, team_id, person_id, previous_state, state, note, actor_user_id)
  values (m.org_id, m.id, p_team, p_person, prior, p_state, note, auth.uid());
  -- Efectos sobre la solicitud de feedback.
  excluded := private.participation_excluded(m.id, p_person);
  if excluded then
    update private.feedback_email_outbox q set status = 'cancelled', last_error = 'request_answered'
    from private.feedback_requests r where q.request_id = r.id and r.meeting_id = m.id and r.person_id = p_person
      and r.submitted_at is null and q.status in ('pending', 'retry');
    delete from public.personal_notifications n using private.feedback_requests r
      where n.feedback_request_id = r.id and r.meeting_id = m.id and r.person_id = p_person and r.submitted_at is null;
    update private.feedback_requests set withdrawn_at = coalesce(withdrawn_at, clock_timestamp())
      where meeting_id = m.id and person_id = p_person and submitted_at is null;
  elsif p_state in ('worked', 'partial') then
    perform private.capture_live_participant(m.id, p_person);
    update private.feedback_requests set withdrawn_at = null where meeting_id = m.id and person_id = p_person and withdrawn_at is not null;
    perform private.dispatch_due_feedback();
  end if;
end $$;

create function public.list_participation(p_meeting uuid, p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.can_record_participation(m.org_id, p_team) then raise exception 'Forbidden'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'personId', c.person_id, 'name', btrim(p.first_name || ' ' || coalesce(p.last_name, '')),
      'state', r.state, 'effective', private.participation_effective(m.id, p_team, c.person_id),
      'note', r.note, 'setBy', (select pr.display_name from public.profiles pr where pr.user_id = r.set_by), 'setAt', r.set_at,
      'history', coalesce((select jsonb_agg(jsonb_build_object('at', e.at, 'from', e.previous_state, 'to', e.state, 'note', e.note,
          'by', (select pr.display_name from public.profiles pr where pr.user_id = e.actor_user_id)) order by e.sequence)
        from private.participation_events e where e.meeting_id = m.id and e.team_id = p_team and e.person_id = c.person_id), '[]'::jsonb))
      order by p.first_name, c.person_id)
    from (select a.person_id from public.assignments a join public.meeting_required_positions mp on mp.id = a.position_id
        where a.meeting_id = m.id and mp.team_id = p_team and a.replaced_by_id is null and a.status <> 'unavailable'
      union select lp.person_id from private.live_participants lp join public.team_memberships tm on tm.person_id = lp.person_id and tm.team_id = p_team
        where lp.meeting_id = m.id and lp.person_id is not null
      union select r2.person_id from private.participation_records r2 where r2.meeting_id = m.id and r2.team_id = p_team) c
    join public.people p on p.id = c.person_id
    left join private.participation_records r on r.meeting_id = m.id and r.team_id = p_team and r.person_id = c.person_id), '[]'::jsonb);
end $$;
revoke all on function public.set_participation(uuid, uuid, uuid, text, text), public.list_participation(uuid, uuid) from public, anon;
grant execute on function public.set_participation(uuid, uuid, uuid, text, text), public.list_participation(uuid, uuid) to authenticated;
