-- «Agregar persona», one sheet (owner decision, 29/12/2026): the Coordinador
-- asks and the Responsable of the team confirms; a team without a Responsable
-- with an account is confirmed by Admin. Replaces, for the Coordinador, «nombrar
-- Integrantes en cualquier equipo» (25/11/2026). Built on «Pedir alta».
--
--  * private.adds_to_team_directly is the one rule of who needs nobody's
--    confirmation: Admin, the Responsable in the own team, and the Coordinador
--    in Coordinación and in the teams Coordinación runs while they have no
--    Responsable (F2.3, 12/12/2026, still in force).
--  * public.ask_team_person asks for a new person or for one of the directory,
--    with an optional email. request_team_person keeps its signature and calls it.
--  * Confirming someone without an account puts them on the team; the app then
--    sends the invitation in the name of who confirmed. Someone with an account
--    gets an offer to accept (invitation_team_offers), as in resolve_team_request.
--  * A pending request whose team loses its Responsable goes to Admin, instead
--    of being void; it is void only when who asked may now add directly and
--    nobody else would confirm it (also when who asked now leads the team alone).
--  * Creating an invitation, a link or a QR as Integrante asks for the same rule.
--    Only creating: private.user_may_invite, which is checked again when an
--    invitation, a link or a QR is used, resent or cancelled, does not change,
--    so everything already sent keeps working.
--  * public.list_addable_teams and public.team_add_people tell the sheet what
--    this account can do in each team and with each person.
--  * The older way in, a request made from the profile or with «Pedir para otro
--    equipo», follows the same rule: in a team nobody leads and Coordinación
--    does not run, Admin answers (private.can_read_request_note).
--  * Whoever becomes Responsable with requests waiting is told, once each.
--
-- Data: three nullable columns; no existing row is changed or deleted.
--
-- Deploy: this first, then the app. The previous app keeps working on it: only
-- its «Invitar con acceso» is refused for a team that now asks for confirmation.
--
-- Rollback. BEFORE applying this file, save the current definitions; the last
-- migration that names a function is not always its last definition:
--   select pg_get_functiondef(p.oid) || ';' from pg_proc p
--     join pg_namespace n on n.oid = p.pronamespace
--    where n.nspname || '.' || p.proname in (
--      'public.request_team_person', 'public.resolve_team_person_request',
--      'private.settle_team_person_requests', 'public.list_team_person_requests',
--      'public.invite_person_access', 'public.create_member_link',
--      'private.may_make_qr', 'public.resolve_team_request',
--      'private.can_read_request_note');
-- Then, after going back to the previous app:
--   drop trigger tell_new_lead_of_person_requests on public.area_roles;
--   drop function private.tell_new_lead_of_person_requests();
--   drop function public.team_add_people(uuid, uuid);
--   drop function public.list_addable_teams(uuid);
--   drop function public.list_team_person_requests(uuid, uuid);  -- its columns change
--   Run the saved definitions. The dropped one comes back open to everybody:
--   revoke all on function public.list_team_person_requests(uuid, uuid) from public, anon;
--   grant execute on function public.list_team_person_requests(uuid, uuid) to authenticated;
--   drop function private.tell_person_request_leads(uuid, uuid);
--   drop function public.ask_team_person(uuid, uuid, text, text, text, uuid, uuid, text);
--   drop function private.asks_to_add(uuid, uuid);
--   drop function private.adds_to_team_directly(uuid, uuid, uuid);
--   alter table public.team_person_requests
--     drop column person_ref, drop column email, drop column admin_notified_at;
--   Pending requests for someone of the directory have to be answered or
--   withdrawn before: the previous version would create a second person.
--   Dropping `email` deletes the emails kept in the requests: copy them first
--   if they are still needed.

alter table public.team_person_requests
  add column if not exists person_ref uuid references public.people(id) on delete cascade,
  add column if not exists email text check (email is null or char_length(email) <= 254),
  add column if not exists admin_notified_at timestamptz;
comment on column public.team_person_requests.person_ref is
  'The person of the directory asked for; null when the request is for a new person.';
comment on column public.team_person_requests.email is
  'Where the invitation goes once the request is confirmed.';
create index if not exists team_person_requests_person_ref on public.team_person_requests(person_ref)
  where person_ref is not null;

create or replace function private.adds_to_team_directly(p_org uuid, p_user uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    private.user_is_admin(p_org, p_user)
    or exists(
      select 1 from public.area_roles a
        join public.memberships m on m.org_id = a.org_id and m.user_id = a.user_id and m.status = 'approved'
       where a.org_id = p_org and a.team_id = p_team and a.user_id = p_user and a.level = 'responsible')
    or (private.user_is_program_responsible(p_org, p_user)
        and exists(select 1 from public.teams t
                    where t.id = p_team and t.org_id = p_org and t.active and t.program_managed
                      and t.area_key is distinct from 'program')
        and not exists(select 1 from public.area_roles a
                        where a.org_id = p_org and a.team_id = p_team and a.level = 'responsible')),
    false)
$$;
revoke all on function private.adds_to_team_directly(uuid, uuid, uuid) from public, anon, authenticated;

-- The Coordinador, in a team where somebody else confirms.
create or replace function private.asks_to_add(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    private.is_member(p_org)
    and private.user_is_program_responsible(p_org, auth.uid())
    and exists(select 1 from public.teams t
                where t.id = p_team and t.org_id = p_org and t.active and t.area_key is distinct from 'program')
    and not private.adds_to_team_directly(p_org, auth.uid(), p_team),
    false)
$$;
revoke all on function private.asks_to_add(uuid, uuid) from public, anon, authenticated;

-- Tells each Responsable of the pending requests of their team, once per
-- request: also whoever was named after it was made. A request older than this
-- file has no id in its notice, so it is known by its title.
create or replace function private.tell_person_request_leads(p_org uuid, p_team uuid default null) returns void
language sql security definer set search_path = '' as $$
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select q.org_id, x.user_id, null, 'team_person_requested',
         jsonb_build_object('title', v.title, 'date', to_char(current_date, 'YYYY-MM-DD'), 'team', t.name, 'teamId', t.id,
                            'requestId', q.id, 'message', coalesce(private.person_label(q.org_id, q.requested_by), 'Coordinación'))
    from public.team_person_requests q
    join public.teams t on t.org_id = q.org_id and t.id = q.team_id
    cross join lateral (select 'Coordinación pide sumar a ' || q.first_name || ' ' || q.last_name || ' a ' || t.name as title) v
    cross join lateral private.team_responsibles(q.org_id, q.team_id, q.requested_by) x
   where q.org_id = p_org and q.status = 'pending' and q.expires_at >= now() and (p_team is null or q.team_id = p_team)
     and not exists(
       select 1 from public.assignment_notifications n
        where n.user_id = x.user_id and n.org_id = q.org_id and n.kind = 'team_person_requested'
          and (n.payload_json ->> 'requestId' = q.id::text
            or (n.payload_json ->> 'requestId' is null and n.payload_json ->> 'title' = v.title and n.created_at >= q.requested_at)))
$$;
revoke all on function private.tell_person_request_leads(uuid, uuid) from public, anon, authenticated;

-- Waits for the end of the transaction: a save rewrites every role of the account.
create or replace function private.tell_new_lead_of_person_requests() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.tell_person_request_leads(new.org_id, new.team_id);
  return null;
end $$;
revoke all on function private.tell_new_lead_of_person_requests() from public, anon, authenticated;
drop trigger if exists tell_new_lead_of_person_requests on public.area_roles;
create constraint trigger tell_new_lead_of_person_requests after insert or update of level on public.area_roles
  deferrable initially deferred for each row when (new.level = 'responsible')
  execute function private.tell_new_lead_of_person_requests();

create or replace function private.settle_team_person_requests(p_org uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r record; v_team text;
begin
  for r in
    update public.team_person_requests q
       set status = 'expired', decided_at = now()
     where q.org_id = p_org and q.status = 'pending' and q.expires_at < now()
    returning q.requested_by, q.first_name, q.last_name, q.team_id
  loop
    select name into v_team from public.teams where id = r.team_id;
    perform private.notify_team_person(p_org, r.requested_by, 'team_person_expired',
      'Nadie respondió el pedido de ' || r.first_name || ' ' || r.last_name || ' para ' || v_team, v_team);
    perform private.notify_team_person(p_org, g.subject_user_id, 'team_person_expired',
      'Nadie respondió el pedido de ' || r.first_name || ' ' || r.last_name || ' para ' || v_team, v_team)
      from (select distinct g0.subject_user_id from public.permission_grants g0
             where g0.org_id = p_org and g0.permission = 'administer' and g0.team_id is null) g
     where g.subject_user_id is distinct from r.requested_by;
  end loop;
  -- Who asked may now add the person and nobody else is left to confirm it: the
  -- team lost its Responsable, or who asked became the only one.
  for r in
    update public.team_person_requests q
       set status = 'cancelled', void = true, decided_at = now()
     where q.org_id = p_org and q.status = 'pending'
       and not exists(select 1 from private.team_responsibles(q.org_id, q.team_id, q.requested_by))
       and private.adds_to_team_directly(q.org_id, q.requested_by, q.team_id)
    returning q.requested_by, q.first_name, q.last_name, q.team_id,
              exists(select 1 from private.team_responsibles(q.org_id, q.team_id, null)) as leads
  loop
    select name into v_team from public.teams where id = r.team_id;
    perform private.notify_team_person(p_org, r.requested_by, 'team_person_void',
      case when r.leads then 'Sos Responsable de ' || v_team else v_team || ' ya no tiene Responsable' end
        || ': podés agregar a ' || r.first_name || ' ' || r.last_name || ' directo', v_team);
  end loop;
  perform private.tell_person_request_leads(p_org);
  -- Nobody leads the team with an account in use: Admin confirms. Told once.
  for r in
    update public.team_person_requests q
       set admin_notified_at = now()
     where q.org_id = p_org and q.status = 'pending' and q.admin_notified_at is null
       and not exists(select 1 from private.team_responsibles(q.org_id, q.team_id, null))
    returning q.id, q.requested_by, q.first_name, q.last_name, q.team_id
  loop
    select name into v_team from public.teams where id = r.team_id;
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    select p_org, g.subject_user_id, null, 'team_person_requested',
           jsonb_build_object('title', 'Coordinación pide sumar a ' || r.first_name || ' ' || r.last_name || ' a ' || v_team,
                              'date', to_char(current_date, 'YYYY-MM-DD'), 'team', v_team, 'teamId', r.team_id, 'requestId', r.id,
                              'message', coalesce(private.person_label(p_org, r.requested_by), 'Coordinación'))
      from (select distinct g0.subject_user_id from public.permission_grants g0
             where g0.org_id = p_org and g0.permission = 'administer' and g0.team_id is null) g
     where private.user_is_admin(p_org, g.subject_user_id)
       and g.subject_user_id is distinct from r.requested_by;
  end loop;
  delete from public.team_person_requests q
   where q.org_id = p_org and q.status <> 'pending' and q.decided_at < now() - interval '90 days';
end $$;

create or replace function public.ask_team_person(
  p_org uuid, p_team uuid, p_first text, p_last text, p_note text, p_request uuid,
  p_person uuid, p_email text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  f text := btrim(coalesce(p_first, '')); l text := btrim(coalesce(p_last, ''));
  n text := nullif(btrim(coalesce(p_note, '')), '');
  e text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  t public.teams; v_key text; v_id uuid; v_user uuid; v_led boolean;
begin
  if auth.uid() is null or p_request is null then raise exception 'Forbidden' using errcode = '42501'; end if;
  if not (private.can(p_org, 'administer')
          or (private.is_member(p_org) and private.user_is_program_responsible(p_org, auth.uid()))) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  select * into t from public.teams where id = p_team and org_id = p_org and active;
  if t.id is null or t.area_key = 'program' then raise exception 'Invalid team' using errcode = 'CU517'; end if;
  v_led := exists(select 1 from private.team_responsibles(p_org, p_team, auth.uid()));
  -- Whoever adds directly has nothing to ask. Admin still may, to let the
  -- Responsable decide.
  if private.adds_to_team_directly(p_org, auth.uid(), p_team)
     and not (v_led and private.can(p_org, 'administer')) then
    raise exception 'Team has no Responsable' using errcode = 'CU526';
  end if;
  if n is not null and char_length(n) > 500 then raise exception 'Note too long'; end if;
  if e is not null and (char_length(e) > 254 or e !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') then
    raise exception 'Invalid email';
  end if;
  -- Same request id again (a double tap or a retry): answer the same request.
  select id into v_id from public.team_person_requests
   where id = p_request and requested_by = auth.uid() and team_id = p_team;
  if v_id is not null then return v_id; end if;
  if exists(select 1 from public.team_person_requests where id = p_request) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if p_person is null then
    if length(f) not between 1 and 100 or length(l) not between 1 and 100 then raise exception 'Invalid person'; end if;
    v_key := private.person_name_key(f, l);
  else
    -- One answer for a record that does not exist, is inactive or is not visible.
    select left(btrim(p.first_name), 100), left(coalesce(nullif(btrim(p.last_name), ''), '-'), 100) into f, l
      from public.people p
     where p.id = p_person and p.org_id = p_org and p.active and private.can_view_directory_person(p_org, p.id);
    if not found then raise exception 'Invalid person'; end if;
    v_key := 'person:' || p_person::text;
    select user_id into v_user from public.profiles where person_id = p_person and org_id = p_org;
    if v_user is not null then
      if v_user = auth.uid() then raise exception 'Not allowed' using errcode = '42501'; end if;
      if exists(select 1 from public.memberships m
                 where m.org_id = p_org and m.user_id = v_user and m.status in ('suspended', 'deleted')) then
        raise exception 'Invalid person';
      end if;
      if exists(select 1 from public.area_roles a where a.org_id = p_org and a.team_id = p_team and a.user_id = v_user) then
        raise exception 'Already in the team';
      end if;
      -- An account is offered the team in the app: no email.
      e := null;
    else
      if e is null and exists(select 1 from public.team_memberships m where m.team_id = p_team and m.person_id = p_person) then
        raise exception 'Already in the team';
      end if;
      if e is not null and exists(select 1 from public.directory_access_requests d
                                   where d.org_id = p_org and d.person_id = p_person
                                     and d.status in ('pending', 'sending', 'needs_review')) then
        raise exception 'Invitation in progress' using errcode = 'CU512';
      end if;
    end if;
  end if;
  perform private.settle_team_person_requests(p_org);
  perform pg_advisory_xact_lock(hashtextextended(p_org::text || ':person-request:' || p_team::text || ':' || v_key, 0));
  -- A concurrent double tap with the same id: answer the request the first call made.
  select id into v_id from public.team_person_requests
   where id = p_request and requested_by = auth.uid() and team_id = p_team;
  if v_id is not null then return v_id; end if;
  if exists(select 1 from public.team_person_requests q where q.team_id = p_team and q.name_key = v_key and q.status = 'pending') then
    raise exception 'Request already exists' using errcode = 'CU005';
  end if;
  if (select count(*) from public.team_person_requests q where q.requested_by = auth.uid() and q.status = 'pending') >= 20 then
    raise exception 'Too many pending requests' using errcode = 'CU525';
  end if;
  insert into public.team_person_requests(id, org_id, team_id, requested_by, first_name, last_name, note, name_key, person_ref, email)
  values (p_request, p_org, p_team, auth.uid(), f, l, n, v_key, p_person, e) returning id into v_id;
  -- Tells the Responsable or, without one, Admin.
  perform private.settle_team_person_requests(p_org);
  return v_id;
end $$;
revoke all on function public.ask_team_person(uuid, uuid, text, text, text, uuid, uuid, text) from public, anon;
grant execute on function public.ask_team_person(uuid, uuid, text, text, text, uuid, uuid, text) to authenticated;

create or replace function public.request_team_person(
  p_org uuid, p_team uuid, p_first text, p_last text, p_note text, p_request uuid
) returns uuid language sql security definer set search_path = '' as $$
  select public.ask_team_person(p_org, p_team, p_first, p_last, p_note, p_request, null, null)
$$;

-- Answers as before, plus 'offered': the person has an account and still has to
-- accept the team in the app.
create or replace function public.resolve_team_person_request(
  p_request uuid, p_accept boolean, p_note text default null, p_allow_duplicate boolean default false
) returns text language plpgsql security definer set search_path = '' as $$
declare
  r public.team_person_requests; t public.teams; v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_person uuid; v_user uuid; v_join uuid;
begin
  if auth.uid() is null or p_accept is null then raise exception 'Forbidden' using errcode = '42501'; end if;
  select * into r from public.team_person_requests where id = p_request;
  -- One answer for «does not exist» and «not yours», so an id cannot be probed.
  if r.id is null or r.requested_by = auth.uid() then raise exception 'Not allowed' using errcode = '42501'; end if;
  if not (private.can(r.org_id, 'administer') or private.leads_team(r.org_id, r.team_id)) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_note is not null and char_length(v_note) > 200 then raise exception 'Note too long'; end if;
  perform private.settle_team_person_requests(r.org_id);
  select * into r from public.team_person_requests where id = p_request for update;
  if r.status = 'expired' then return 'expired'; end if;
  if r.status = 'cancelled' and r.void then return 'void'; end if;
  -- Confirmed, but the invitation never went out (the connection dropped in
  -- between): the same answer again lets the app send it. Not when one was
  -- already sent, is being sent, or the person is no longer waiting for it.
  if r.status = 'accepted' and p_accept and r.email is not null
     and exists(select 1 from public.team_memberships m where m.team_id = r.team_id and m.person_id = r.person_id)
     and not exists(select 1 from public.profiles pr where pr.org_id = r.org_id and pr.person_id = r.person_id)
     and not exists(select 1 from public.directory_access_requests d
                     where d.org_id = r.org_id and d.person_id = r.person_id and d.status <> 'draft'
                       and (d.status in ('pending', 'sending', 'needs_review') or d.attempted_at is null
                            or d.attempted_at >= r.decided_at)) then
    return 'accepted';
  end if;
  if r.status <> 'pending' then raise exception 'Request already decided'; end if;
  select * into t from public.teams where id = r.team_id and org_id = r.org_id;
  if not p_accept then
    update public.team_person_requests set status = 'rejected', decided_by = auth.uid(), decided_at = now(), decision_note = v_note
     where id = r.id;
    perform private.notify_team_person(r.org_id, r.requested_by, 'team_person_rejected',
      t.name || ' no sumó a ' || r.first_name || ' ' || r.last_name, t.name, v_note);
    return 'rejected';
  end if;
  if not t.active then raise exception 'Invalid team' using errcode = 'CU517'; end if;
  if r.person_ref is null then
    -- Same lock and duplicate rule as create_team_person.
    perform pg_advisory_xact_lock(hashtextextended(r.org_id::text || ':person:' || r.name_key, 0));
    if not coalesce(p_allow_duplicate, false) and exists(
      select 1 from public.people p
       where p.org_id = r.org_id and private.person_name_key(p.first_name, p.last_name) = r.name_key) then
      raise exception 'Duplicate' using errcode = 'CU501';
    end if;
    insert into public.people(org_id, first_name, last_name) values (r.org_id, r.first_name, r.last_name) returning id into v_person;
  else
    select id into v_person from public.people where id = r.person_ref and org_id = r.org_id and active for update;
    if v_person is null then raise exception 'Invalid person'; end if;
    select user_id into v_user from public.profiles where person_id = v_person and org_id = r.org_id;
  end if;
  if v_user is not null
     and not exists(select 1 from public.area_roles a where a.org_id = r.org_id and a.team_id = r.team_id and a.user_id = v_user) then
    if exists(select 1 from public.memberships m
               where m.org_id = r.org_id and m.user_id = v_user and m.status in ('suspended', 'deleted')) then
      raise exception 'Invalid person';
    end if;
    insert into public.team_join_requests(org_id, team_id, person_id, user_id, status, requested_by, note, decided_by, decided_at)
    values (r.org_id, r.team_id, v_person, v_user, 'approved', r.requested_by, r.note, auth.uid(), now())
    on conflict (org_id, user_id, team_id) do update
      set status = 'approved', person_id = excluded.person_id, requested_at = now(), requested_by = excluded.requested_by,
          note = excluded.note, decided_by = excluded.decided_by, decided_at = excluded.decided_at
    returning id into v_join;
    -- An offer nobody answered in time would keep the new one from being made.
    update public.invitation_team_offers set status = 'expired'
     where join_request_id = v_join and status = 'pending' and expires_at < now();
    insert into public.invitation_team_offers(org_id, join_request_id, person_id, user_id, team_id, level, expires_at, created_by)
    values (r.org_id, v_join, v_person, v_user, r.team_id, 'collaborator', now() + interval '30 days', auth.uid())
    on conflict do nothing;
    update public.team_person_requests
       set status = 'accepted', decided_by = auth.uid(), decided_at = now(), decision_note = v_note, person_id = v_person
     where id = r.id;
    perform private.notify_team_person(r.org_id, r.requested_by, 'team_person_accepted',
      t.name || ' confirmó a ' || r.first_name || ' ' || r.last_name || ': falta que acepte', t.name);
    return 'offered';
  end if;
  insert into public.team_memberships(org_id, team_id, person_id) values (r.org_id, r.team_id, v_person)
  on conflict (team_id, person_id) do nothing;
  update public.team_person_requests
     set status = 'accepted', decided_by = auth.uid(), decided_at = now(), decision_note = v_note, person_id = v_person
   where id = r.id;
  perform private.notify_team_person(r.org_id, r.requested_by, 'team_person_accepted',
    r.first_name || ' ' || r.last_name || ' ya está en ' || t.name, t.name);
  return 'accepted';
end $$;

-- New columns at the end: the email, whether the person is already in the
-- directory and who confirms (null: Admin).
drop function if exists public.list_team_person_requests(uuid, uuid);
create or replace function public.list_team_person_requests(p_org uuid, p_team uuid default null)
returns table (id uuid, "teamId" uuid, "teamName" text, "personName" text, note text, status text,
               void boolean, "requestedByName" text, "mine" boolean, "requestedAt" timestamptz,
               "expiresAt" timestamptz, "decisionNote" text, "decidedAt" timestamptz,
               email text, existing boolean, confirmer text)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_member(p_org) then return; end if;
  perform private.settle_team_person_requests(p_org);
  return query
  select q.id, q.team_id, t.name, q.first_name || ' ' || q.last_name, q.note, q.status, q.void,
         coalesce(private.person_label(q.org_id, q.requested_by), 'Coordinación'), q.requested_by = auth.uid(),
         q.requested_at, q.expires_at, q.decision_note, q.decided_at,
         q.email, q.person_ref is not null,
         (select string_agg(coalesce(private.person_label(q.org_id, x.user_id), 'Responsable'), ' o ' order by x.user_id)
            from private.team_responsibles(q.org_id, q.team_id, null) x)
    from public.team_person_requests q
    join public.teams t on t.org_id = q.org_id and t.id = q.team_id
   where q.org_id = p_org and (p_team is null or q.team_id = p_team)
     and (q.status = 'pending' or q.decided_at > now() - interval '30 days')
     and (q.requested_by = auth.uid() or private.can(q.org_id, 'administer') or private.leads_team(q.org_id, q.team_id))
   order by (q.status = 'pending') desc, q.requested_at desc, q.id;
end $$;
revoke all on function public.list_team_person_requests(uuid, uuid) from public, anon;
grant execute on function public.list_team_person_requests(uuid, uuid) to authenticated;

create or replace function public.invite_person_access(p_org uuid, p_person uuid, p_email text, p_special text, p_levels jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare r public.directory_access_requests; v_email text := nullif(btrim(p_email), ''); v_levels jsonb := coalesce(p_levels, '[]'::jsonb); v_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not private.user_may_invite(p_org, auth.uid(), p_special, v_levels, p_person) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if exists(select 1 from jsonb_array_elements(v_levels) e
             where e ->> 'level' = 'collaborator'
               and not private.adds_to_team_directly(p_org, auth.uid(), (e ->> 'team')::uuid)) then
    raise exception 'Team confirmation required' using errcode = 'CU531';
  end if;
  if p_special is not null and p_special not in ('admin', 'consulta') then raise exception 'Invalid special role'; end if;
  if not exists(select 1 from public.people where id = p_person and org_id = p_org) then raise exception 'Invalid person'; end if;
  select * into r from public.directory_access_requests where org_id = p_org and person_id = p_person for update;
  if found then
    if r.status in ('pending', 'sending', 'needs_review') then raise exception 'Invitation in progress' using errcode = 'CU512'; end if;
    if r.status = 'draft' and not private.can_manage_invitation(p_org, r.id) then raise exception 'Forbidden' using errcode = '42501'; end if;
    update public.directory_access_requests
       set email = v_email, special_role = p_special, area_levels = v_levels, requested_role = null, team_id = null,
           status = 'draft', user_id = null, attempt_id = null, attempted_at = null, invited_at = null, expires_at = null,
           approved_via = null, approved_at = null, created_by = auth.uid()
     where id = r.id returning id into v_id;
    return v_id;
  end if;
  insert into public.directory_access_requests(org_id, person_id, email, special_role, area_levels, created_by)
  values (p_org, p_person, v_email, p_special, v_levels, auth.uid()) returning id into v_id;
  return v_id;
end $$;

create or replace function public.create_member_link(p_org uuid, p_team uuid, p_reference text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_token text; v_id uuid; v_exp timestamptz; v_ref text := nullif(btrim(p_reference), '');
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not private.may_manage_link(p_org, p_team) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if not private.adds_to_team_directly(p_org, auth.uid(), p_team) then
    raise exception 'Team confirmation required' using errcode = 'CU531';
  end if;
  if v_ref is not null and char_length(v_ref) > 80 then raise exception 'Reference too long'; end if;
  if not exists(select 1 from public.teams where id = p_team and org_id = p_org and active) then
    raise exception 'Invalid team' using errcode = 'CU517';
  end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.member_invite_links(org_id, team_id, token_hash, created_by, reference)
  values (p_org, p_team, encode(sha256(convert_to(v_token, 'utf8')), 'hex'), auth.uid(), v_ref)
  returning id, expires_at into v_id, v_exp;
  return jsonb_build_object('id', v_id, 'token', v_token, 'expiresAt', v_exp);
end $$;

-- Only asked when a QR is made or offered, never when it is used.
create or replace function private.may_make_qr(p_org uuid, p_team uuid, p_level text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_level = 'collaborator' then private.may_manage_link(p_org, p_team)
      and private.adds_to_team_directly(p_org, auth.uid(), p_team)
    when p_level = 'responsible' then private.user_is_admin(p_org, auth.uid())
    else false
  end
$$;

-- The teams this account may add people to: «direct» or «ask», who confirms
-- (null: Admin), and what the sheet may offer in each one.
create or replace function public.list_addable_teams(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_member(p_org) then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', x.id, 'name', x.name, 'areaKey', x.area_key,
             'mode', case when x.lists then 'direct' else 'ask' end,
             'confirmer', case when x.lists then null else
               (select string_agg(coalesce(private.person_label(p_org, r.user_id), 'Responsable'), ' o ' order by r.user_id)
                  from private.team_responsibles(p_org, x.id, null) r) end,
             'create', case
               when not x.lists then null
               when private.can_manage_area(p_org, x.id) and private.can(p_org, 'assign', x.id)
                    and (x.area_key is distinct from 'program' or private.can(p_org, 'administer')) then 'team'
               when private.can(p_org, 'assign') then 'directory' end,
             'invite', x.lists and private.may_manage_link(p_org, x.id)
                       and private.adds_to_team_directly(p_org, auth.uid(), x.id))
           order by x.name)
      from (select t.id, t.name, t.area_key, private.can_edit_team_list(p_org, t.id) as lists
              from public.teams t where t.org_id = p_org and t.active) x
     where x.lists or private.asks_to_add(p_org, x.id)), '[]'::jsonb);
end $$;
revoke all on function public.list_addable_teams(uuid) from public, anon;
grant execute on function public.list_addable_teams(uuid) to authenticated;

-- Whom the sheet may offer for one team. Names follow the directory rule; who
-- leads the team also gets the accounts of the church, as in list_area_team.
-- `user` goes only to them: it is what save_area_member needs.
create or replace function public.team_add_people(p_org uuid, p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_all boolean; v_manage boolean; v_sees boolean;
begin
  if auth.uid() is null
     or not exists(select 1 from public.teams t where t.id = p_team and t.org_id = p_org and t.active)
     or not (private.can_edit_team_list(p_org, p_team) or private.asks_to_add(p_org, p_team)) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  -- Invitations and requests are for whoever adds or asks here, not for an
  -- Integrante who only edits the list («Manejar integrantes»).
  v_sees := private.adds_to_team_directly(p_org, auth.uid(), p_team) or private.asks_to_add(p_org, p_team);
  v_all := private.can(p_org, 'read_people');
  v_manage := private.can_manage_area(p_org, p_team);
  return coalesce((
    with known as (
      select pe.id as person, btrim(pe.first_name || ' ' || pe.last_name) as name, pr.user_id,
             (pr.approved_at is not null and ms.status = 'approved') is true as account,
             exists(select 1 from public.team_memberships m where m.team_id = p_team and m.person_id = pe.id) as in_team
        from public.people pe
        left join public.profiles pr on pr.org_id = pe.org_id and pr.person_id = pe.id
        left join public.memberships ms on ms.org_id = pe.org_id and ms.user_id = pr.user_id
       where pe.org_id = p_org and pe.active
      union all
      select null, pr.display_name, pr.user_id, true, false
        from public.memberships ms
        join public.profiles pr on pr.user_id = ms.user_id
       where v_manage and ms.org_id = p_org and ms.status = 'approved' and pr.approved_at is not null and pr.person_id is null
    ), seen as (
      select k.*, exists(select 1 from public.area_roles a
                          where a.org_id = p_org and a.team_id = p_team and a.user_id = k.user_id) as has_role
        from known k
       where v_all or k.in_team or (v_manage and k.account)
          or (k.person is not null and private.can_view_directory_person(p_org, k.person))
    )
    select jsonb_agg(jsonb_build_object(
             'person', s.person, 'user', case when v_manage and s.account then s.user_id end, 'name', s.name,
             'inTeam', s.in_team or s.has_role, 'account', s.account, 'role', s.has_role,
             'self', coalesce(s.user_id = auth.uid(), false),
             'invited', v_sees and exists(select 1 from public.directory_access_requests d
                                where d.org_id = p_org and d.person_id = s.person
                                  and d.status in ('pending', 'sending', 'needs_review')),
             'asked', v_sees and exists(select 1 from public.team_person_requests q
                              where q.team_id = p_team and q.person_ref = s.person and q.status = 'pending'))
           order by s.name)
      from seen s), '[]'::jsonb);
end $$;
revoke all on function public.team_add_people(uuid, uuid) from public, anon;
grant execute on function public.team_add_people(uuid, uuid) to authenticated;

-- The older way in: a request made with «Pedir para otro equipo». Who reads its
-- note is who answers it. Coordinación does only in the teams it runs, while
-- nobody leads them; in any other team without a Responsable, Admin does.
create or replace function private.can_read_request_note(p_org uuid, p_team uuid) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare prog uuid;
begin
  if private.can(p_org, 'administer') or private.leads_team(p_org, p_team) then return true; end if;
  if exists(select 1 from public.area_roles where org_id = p_org and team_id = p_team and level = 'responsible') then return false; end if;
  if not exists(select 1 from public.teams where org_id = p_org and id = p_team and program_managed) then return false; end if;
  select id into prog from public.teams where org_id = p_org and area_key = 'program';
  return prog is not null and private.leads_team(p_org, prog);
end $$;

create or replace function public.resolve_team_request(p_request uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.team_join_requests; mem public.member_status;
begin
  select * into r from public.team_join_requests where id = p_request for update;
  if not found then raise exception 'Not allowed' using errcode = '42501'; end if;
  if r.requested_by is not null and r.requested_by = auth.uid() then raise exception 'Not allowed' using errcode = '42501'; end if;
  if not (private.can(r.org_id, 'administer')
          or private.leads_team(r.org_id, r.team_id)
          or (r.requested_by is not null and private.can_read_request_note(r.org_id, r.team_id))) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if r.status <> 'pending' then raise exception 'Request already decided'; end if;
  if p_approve and r.requested_by is not null then
    -- Asked by a Responsable: approving makes the person an offer to accept.
    if not exists(select 1 from public.teams where id = r.team_id and org_id = r.org_id and active) then
      raise exception 'Unknown team';
    end if;
    if exists (select 1 from public.memberships m where m.org_id = r.org_id and m.user_id = r.user_id and m.status = 'suspended') then
      raise exception 'Suspended account';
    end if;
    -- An offer nobody answered in time would keep the new one from being made.
    update public.invitation_team_offers set status = 'expired'
     where join_request_id = r.id and status = 'pending' and expires_at < now();
    insert into public.invitation_team_offers(org_id, join_request_id, person_id, user_id, team_id, level, expires_at, created_by)
    values (r.org_id, r.id, r.person_id, r.user_id, r.team_id, 'collaborator', now() + interval '30 days', auth.uid())
    on conflict do nothing;
  elsif p_approve then
    insert into public.team_memberships(org_id, team_id, person_id)
    values (r.org_id, r.team_id, r.person_id)
    on conflict (team_id, person_id) do nothing;
    select status into mem from public.memberships where org_id = r.org_id and user_id = r.user_id;
    if mem = 'approved'
       and exists(select 1 from public.teams where id = r.team_id and org_id = r.org_id and active)
       and not exists(
         select 1 from public.area_roles where org_id = r.org_id and user_id = r.user_id and team_id = r.team_id) then
      perform private.apply_access_additive(r.org_id, r.user_id, r.person_id, null,
        jsonb_build_array(jsonb_build_object('team', r.team_id, 'level', 'collaborator')), auth.uid());
    end if;
  end if;
  update public.team_join_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         decided_by = auth.uid(), decided_at = now()
   where id = p_request;
end $$;
