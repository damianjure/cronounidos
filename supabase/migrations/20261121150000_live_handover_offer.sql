-- E15 T9 · cesión del control con aceptación de un toque (P15, acta L179-183,
-- L215, L1437-1439, L1820).
--  * hand_over_live_control no cambia el control: hace una OFERTA. El control
--    sigue en quien lo tiene hasta que quien recibe acepta. Una oferta vence
--    sola a los 2 minutos (decidido el 13/11/2026) y deja el control donde
--    estaba; en ningún momento se quita a nadie la posibilidad de tomar el
--    control como siempre (take_live_control no se toca).
--  * Una oferta solo vale mientras siga el mismo control (mismo controlador y
--    mismo instante de toma): si alguien lo toma o se libera, la oferta muere.
--  * Pueden recibir: Administración y Responsable de Programa; el Colabora de
--    Programa habilitado (delegado) y el Responsable de otro equipo que tenga la
--    facultad de vivo activa; estos dos últimos solo si están CONFIRMADOS en esa
--    reunión (acta L1439, L215).
--  * live_control_candidates agrega un dato para distinguir nombres iguales
--    (equipos y correo enmascarado; acta L2305).
--  * get_live_relay suma 'handover' con el estado de la oferta para la consola.
-- Aditiva: funciones nuevas o reemplazadas completas, sin tocar migraciones
-- anteriores. Recuperar el control sin esperar sigue siendo take_live_control
-- de Administración y Responsable de Programa (acta L183): ya existe.

alter table private.live_control_events drop constraint live_control_events_action_check;
alter table private.live_control_events add constraint live_control_events_action_check
  check (action in ('start', 'take', 'release', 'handover', 'revoke', 'handover_offer', 'handover_decline'));

create table private.live_handover_offers(
  meeting_id uuid primary key references public.meetings(id),
  from_user uuid references auth.users(id), -- null: the control was free
  to_user uuid not null references auth.users(id),
  control_taken_at timestamptz,
  offered_at timestamptz not null default clock_timestamp()
);
create index live_handover_offers_to_idx on private.live_handover_offers(to_user);
alter table private.live_handover_offers enable row level security;
revoke all on private.live_handover_offers from public, anon, authenticated;

-- Can the person receive control of this meeting? See the header.
create or replace function private.live_handover_eligible(p_meeting uuid, p_org uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships ms where ms.org_id = p_org and ms.user_id = p_user and ms.status = 'approved')
    and exists (select 1 from public.permission_grants g where g.org_id = p_org and g.subject_user_id = p_user and g.team_id is null and g.permission in ('operate_live', 'administer'))
    and (
      exists (select 1 from public.permission_grants g where g.org_id = p_org and g.subject_user_id = p_user and g.permission = 'administer' and g.team_id is null)
      or exists (select 1 from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id
        where a.org_id = p_org and a.user_id = p_user and a.level = 'responsible' and t.area_key = 'program' and t.active)
      or (
        (private.user_is_live_delegate(p_org, p_user)
          or exists (select 1 from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id
            where a.org_id = p_org and a.user_id = p_user and a.level = 'responsible' and t.active))
        and private.live_confirmed(p_meeting, p_user)
      )
    )
$$;
revoke all on function private.live_handover_eligible(uuid, uuid, uuid) from public, anon, authenticated;

-- The pending offer, if it is still in force: not expired and the control has
-- not changed hands since it was made.
create or replace function private.live_handover_pending(p_meeting uuid) returns private.live_handover_offers
language sql stable security definer set search_path = '' as $$
  select o.* from private.live_handover_offers o
    join private.live_control c on c.meeting_id = o.meeting_id
   where o.meeting_id = p_meeting
     and clock_timestamp() < o.offered_at + interval '120 seconds'
     and c.controller_user_id is not distinct from o.from_user
     and c.taken_at is not distinct from o.control_taken_at
$$;
revoke all on function private.live_handover_pending(uuid) from public, anon, authenticated;

create or replace function public.hand_over_live_control(p_meeting uuid, p_to uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; live public.meeting_live_state; c private.live_control; instant timestamptz = clock_timestamp();
begin
  select * into m from public.meetings where id = p_meeting for update;
  if not found or not private.can(m.org_id, 'operate_live') then raise exception 'Forbidden'; end if;
  if private.live_needs_confirmation(m.org_id, auth.uid()) then raise exception 'Forbidden'; end if;
  select * into live from public.meeting_live_state where meeting_id = m.id for update;
  if live.meeting_id is null or live.status <> 'running' then raise exception 'Meeting not running'; end if;
  select * into c from private.live_control where meeting_id = m.id for update;
  if c.controller_user_id is distinct from auth.uid() and not private.can(m.org_id, 'administer') then raise exception 'Not the controller'; end if;
  if p_to is null or not private.live_handover_eligible(m.id, m.org_id, p_to) then raise exception 'Invalid recipient'; end if;
  if c.controller_user_id is not distinct from p_to then return public.get_live_control(m.id); end if;
  insert into private.live_handover_offers(meeting_id, from_user, to_user, control_taken_at, offered_at)
  values (m.id, c.controller_user_id, p_to, c.taken_at, instant)
  on conflict (meeting_id) do update set from_user = excluded.from_user, to_user = excluded.to_user,
    control_taken_at = excluded.control_taken_at, offered_at = excluded.offered_at;
  insert into private.live_control_events(meeting_id, user_id, previous_user_id, action, at)
  values (m.id, p_to, auth.uid(), 'handover_offer', instant);
  return public.get_live_control(m.id);
end $$;

-- «Aceptar»: only the recipient, only while the offer is in force.
create or replace function public.accept_live_handover(p_meeting uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; live public.meeting_live_state; c private.live_control; o private.live_handover_offers; instant timestamptz = clock_timestamp();
begin
  select * into m from public.meetings where id = p_meeting;
  if not found or not private.can(m.org_id, 'operate_live') then raise exception 'Forbidden'; end if;
  select * into m from public.meetings where id = p_meeting for update;
  select * into live from public.meeting_live_state where meeting_id = m.id for update;
  if live.meeting_id is null or live.status <> 'running' then raise exception 'Meeting not running'; end if;
  select * into c from private.live_control where meeting_id = m.id for update;
  select * into o from private.live_handover_pending(m.id);
  if o.meeting_id is null or o.to_user is distinct from auth.uid() then
    return jsonb_build_object('ok', false, 'reason', 'no_offer', 'control', public.get_live_relay(m.id));
  end if;
  if not private.live_handover_eligible(m.id, m.org_id, auth.uid()) then raise exception 'Invalid recipient'; end if;
  update private.live_control set controller_user_id = auth.uid(), taken_at = instant where meeting_id = m.id;
  insert into private.live_control_events(meeting_id, user_id, previous_user_id, action, at)
  values (m.id, auth.uid(), c.controller_user_id, 'handover', instant);
  delete from private.live_handover_offers where meeting_id = m.id;
  return jsonb_build_object('ok', true, 'control', public.get_live_relay(m.id));
end $$;

-- «Ahora no» (recipient) or «Cancelar» (who offered, or Administración):
-- the control stays where it was.
create or replace function public.decline_live_handover(p_meeting uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; o private.live_handover_offers; instant timestamptz = clock_timestamp(); live_offer boolean;
begin
  select * into m from public.meetings where id = p_meeting;
  if not found or not private.can(m.org_id, 'operate_live') then raise exception 'Forbidden'; end if;
  select * into m from public.meetings where id = p_meeting for update;
  select * into o from private.live_handover_offers where meeting_id = m.id;
  if o.meeting_id is null then return jsonb_build_object('ok', false, 'reason', 'no_offer', 'control', public.get_live_relay(m.id)); end if;
  if auth.uid() is distinct from o.to_user and auth.uid() is distinct from o.from_user
     and not private.can(m.org_id, 'administer') then raise exception 'Forbidden'; end if;
  live_offer = exists (select 1 from private.live_handover_pending(m.id) x where x.meeting_id is not null);
  delete from private.live_handover_offers where meeting_id = m.id;
  if live_offer then
    insert into private.live_control_events(meeting_id, user_id, previous_user_id, action, at)
    values (m.id, o.to_user, auth.uid(), 'handover_decline', instant);
  end if;
  return jsonb_build_object('ok', true, 'control', public.get_live_relay(m.id));
end $$;

-- The state for the console, from the point of view of whoever asks.
create or replace function private.live_handover_state(p_meeting uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_build_object(
      'pending', true,
      'toMe', o.to_user = auth.uid(),
      'byMe', o.from_user = auth.uid(),
      'toName', case when o.to_user = auth.uid() or o.from_user = auth.uid() or private.can(m.org_id, 'operate_live') then coalesce(nullif(pt.display_name, ''), 'Cuenta') else null end,
      'secondsLeft', greatest(0, ceil(extract(epoch from (o.offered_at + interval '120 seconds' - clock_timestamp()))))::int)
    from private.live_handover_pending(p_meeting) o
    join public.meetings m on m.id = o.meeting_id
    left join public.profiles pt on pt.user_id = o.to_user
    where o.meeting_id is not null
  ), jsonb_build_object('pending', false, 'toMe', false, 'byMe', false, 'toName', null, 'secondsLeft', 0))
$$;
revoke all on function private.live_handover_state(uuid) from public, anon, authenticated;

-- Candidates: who can receive it, with something to tell equal names apart.
create or replace function public.live_control_candidates(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if not found or not private.can(m.org_id, 'operate_live') or private.live_needs_confirmation(m.org_id, auth.uid()) then raise exception 'Forbidden'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'userId', ms.user_id,
      'name', coalesce(nullif(pr.display_name, ''), 'Cuenta'),
      'detail', concat_ws(' · ',
        (select string_agg(t.name, ', ' order by t.name) from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id
          where a.org_id = m.org_id and a.user_id = ms.user_id and a.level in ('responsible', 'collaborator') and t.active),
        case when u.email is null or position('@' in u.email) < 2 then null
          else left(u.email, 1) || '***' || substring(u.email from position('@' in u.email)) end))
    order by pr.display_name, ms.user_id)
    from public.memberships ms
    join public.profiles pr on pr.user_id = ms.user_id
    left join auth.users u on u.id = ms.user_id
    where ms.org_id = m.org_id and private.live_handover_eligible(m.id, m.org_id, ms.user_id)), '[]'::jsonb);
end $$;

do $$
declare definition text; old_text text;
begin
  definition = pg_catalog.pg_get_functiondef('public.get_live_relay(uuid)'::regprocedure);
  old_text = '''offerActive'',offer,';
  if position(old_text in definition) = 0 then raise exception 'Expected offerActive not found in get_live_relay'; end if;
  execute replace(definition, old_text, '''handover'',private.live_handover_state(m.id),' || old_text);
end $$;

revoke all on function public.hand_over_live_control(uuid, uuid), public.accept_live_handover(uuid), public.decline_live_handover(uuid), public.live_control_candidates(uuid) from public, anon;
grant execute on function public.hand_over_live_control(uuid, uuid), public.accept_live_handover(uuid), public.decline_live_handover(uuid), public.live_control_candidates(uuid) to authenticated;
