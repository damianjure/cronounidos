-- V2 E17 T7 · suspensión de cuenta (acta L896, L963).
--
-- Cuando una membresía pasa a «suspended» (por public.set_member_status o por
-- cualquier otro camino: la regla vive en un disparador sobre memberships):
--  * sus asignaciones FUTURAS (reunión no finalizada ni cancelada, hoy o después)
--    que estaban «confirmed» pasan a «pending» y se marcan para revisión
--    (review_reason = 'account_suspended', review_prev_status = lo que eran). Como
--    toda la cobertura lee el estado de la asignación, dejan de contar como
--    confirmadas mientras dure la suspensión; la asignación se conserva.
--  * se avisa a los Responsables de los equipos afectados y a Programa; si la
--    persona conducía un equipo, a Administración (menos a quien suspendió).
--  * se registra suspensión y reactivación con autor y fecha (account_status_events).
-- Al reactivar (suspended → approved): lo que sigue siendo el puesto vigente vuelve
-- a su estado anterior; lo que otra persona ya cubrió (reemplazada) no se devuelve.

alter table public.assignments
  add column review_reason text check (review_reason is null or review_reason = 'account_suspended'),
  add column review_prev_status public.confirmation_status;

create table public.account_status_events (
  id bigint generated always as identity primary key,
  org_id uuid not null,
  user_id uuid not null,
  status text not null check (status in ('suspended', 'reactivated')),
  actor_user_id uuid,
  at timestamptz not null default now(),
  affected_assignments integer not null default 0
);
create index account_status_events_user_idx on public.account_status_events(org_id, user_id, at);
alter table public.account_status_events enable row level security;
revoke all on public.account_status_events from public, anon, authenticated;
grant select on public.account_status_events to authenticated;
create policy read_rows on public.account_status_events for select to authenticated
  using ((select private.can(org_id, 'administer')));

create function private.account_status_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_person uuid; v_name text; v_n int := 0; a record; v_teams uuid[] := '{}';
        v_today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
        v_now time := (now() at time zone 'America/Argentina/Buenos_Aires')::time;
        v_date text := to_char((now() at time zone 'America/Argentina/Buenos_Aires')::date, 'YYYY-MM-DD');
begin
  if new.status = old.status then return null; end if;
  select person_id into v_person from public.profiles where user_id = new.user_id and org_id = new.org_id;
  if v_person is not null then
    select btrim(first_name || ' ' || coalesce(last_name, '')) into v_name from public.people where id = v_person and org_id = new.org_id;
  end if;
  v_name := coalesce(v_name, 'Una cuenta');

  if new.status = 'suspended' then
    if v_person is not null then
      for a in
        select x.id, x.status, coalesce(x.team_id, p.team_id, b.team_id) as team_id
          from public.assignments x
          join public.meetings m on m.id = x.meeting_id and m.org_id = x.org_id
          left join public.meeting_required_positions p on p.id = x.position_id
          left join public.meeting_blocks b on b.id = x.block_id
         where x.org_id = new.org_id and x.person_id = v_person and x.replaced_by_id is null and x.status = 'confirmed'
           and m.status not in ('finished', 'cancelled')
           and (m.date > v_today or (m.date = v_today and m.start_local_time >= v_now))
         for update of x
      loop
        update public.assignments set status = 'pending', responded_at = null,
               review_reason = 'account_suspended', review_prev_status = a.status where id = a.id;
        if a.team_id is not null then v_teams := v_teams || a.team_id; end if;
        v_n := v_n + 1;
      end loop;
    end if;
    insert into public.account_status_events(org_id, user_id, status, actor_user_id, affected_assignments)
    values (new.org_id, new.user_id, 'suspended', auth.uid(), v_n);
    if v_n > 0 then
      insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
      select distinct new.org_id, r.user_id, null::uuid, 'suspension_review'::public.assignment_notice_kind,
             jsonb_build_object('title', 'Revisá las asignaciones de ' || v_name, 'date', v_date, 'person', v_name,
                                'message', 'Su cuenta fue suspendida: ' || v_n || ' asignaciones futuras quedan para revisión y no cuentan como confirmadas.')
        from public.area_roles r
        join public.teams t on t.org_id = r.org_id and t.id = r.team_id
       where r.org_id = new.org_id and r.level = 'responsible'
         and (r.team_id = any(v_teams) or t.area_key = 'program')
         and r.user_id <> new.user_id and r.user_id is distinct from auth.uid();
    end if;
    if exists(select 1 from public.area_roles r where r.org_id = new.org_id and r.user_id = new.user_id and r.level = 'responsible') then
      insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
      select distinct new.org_id, g.subject_user_id, null::uuid, 'team_lead_suspended'::public.assignment_notice_kind,
             jsonb_build_object('title', v_name || ' conducía un equipo y fue suspendido', 'date', v_date, 'person', v_name,
                                'message', 'Revisá quién gestiona sus equipos.')
        from public.permission_grants g
        join public.memberships ms on ms.org_id = g.org_id and ms.user_id = g.subject_user_id and ms.status = 'approved'
       where g.org_id = new.org_id and g.permission = 'administer' and g.team_id is null
         and g.subject_user_id <> new.user_id and g.subject_user_id is distinct from auth.uid();
    end if;
  elsif old.status = 'suspended' then
    if v_person is not null then
      for a in
        select x.id, x.status, x.replaced_by_id, x.review_prev_status,
               exists(select 1 from public.meetings m where m.id = x.meeting_id and m.status not in ('finished', 'cancelled')) as meeting_open
          from public.assignments x
         where x.org_id = new.org_id and x.person_id = v_person and x.review_reason = 'account_suspended' for update
      loop
        if new.status = 'approved' and a.meeting_open and a.replaced_by_id is null and a.status = 'pending' and a.review_prev_status is not null then
          update public.assignments set status = a.review_prev_status, review_reason = null, review_prev_status = null where id = a.id;
          v_n := v_n + 1;
        else
          update public.assignments set review_reason = null, review_prev_status = null where id = a.id;
        end if;
      end loop;
    end if;
    if new.status = 'approved' then
      insert into public.account_status_events(org_id, user_id, status, actor_user_id, affected_assignments)
      values (new.org_id, new.user_id, 'reactivated', auth.uid(), v_n);
    end if;
  end if;
  return null;
end $$;
revoke all on function private.account_status_changed() from public, anon, authenticated;
create trigger account_status_changed after update of status on public.memberships
  for each row execute function private.account_status_changed();

-- The review marks are the database's own: the API (authenticated/anon) cannot set
-- them, so reactivation can never restore a status nobody confirmed.
create function private.guard_assignment_review_marks() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon')
     and (new.review_reason is distinct from old.review_reason or new.review_prev_status is distinct from old.review_prev_status) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function private.guard_assignment_review_marks() from public, anon, authenticated;
create trigger guard_assignment_review_marks before update on public.assignments
  for each row execute function private.guard_assignment_review_marks();
create function private.guard_assignment_review_marks_insert() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') and (new.review_reason is not null or new.review_prev_status is not null) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function private.guard_assignment_review_marks_insert() from public, anon, authenticated;
create trigger guard_assignment_review_marks_insert before insert on public.assignments
  for each row execute function private.guard_assignment_review_marks_insert();
