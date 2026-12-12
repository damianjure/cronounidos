-- Alta con aprobación (alternativa A, docs/DISENO-alta-con-aprobacion.md).
-- Coordinación (the Responsable de Programa) or Administración asks to add a NEW
-- person to a team that has a Responsable. The request carries first name, last
-- name and a note; NO row in public.people exists until the Responsable of that
-- team (or Administración) accepts. A rejected, withdrawn, void or expired request
-- leaves no person behind (the request itself, with its name, is purged after 90 days).
--  * Writes only through the functions below; the table has no write policy.
--  * Read: the requester, Administración and the Responsable that leads the team.
--  * The requester never decides his own request.
--  * Expiry (14 days) and «void» (the team lost its Responsable) are applied
--    lazily by private.settle_team_person_requests, called when listing and
--    deciding; a pg_cron job also calls it when the extension exists.
-- create_directory_person and can_edit_team_roster are NOT changed.

create table public.team_person_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  team_id uuid not null,
  requested_by uuid not null references auth.users(id) on delete cascade,
  first_name text not null check (char_length(first_name) between 1 and 100),
  last_name text not null check (char_length(last_name) between 1 and 100),
  note text check (note is null or char_length(note) <= 500),
  name_key text not null,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'expired', 'cancelled')),
  requested_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  decision_note text check (decision_note is null or char_length(decision_note) <= 200),
  void boolean not null default false,
  person_id uuid references public.people(id) on delete set null,
  foreign key (org_id, team_id) references public.teams(org_id, id) on delete cascade
);
create unique index team_person_requests_one_pending
  on public.team_person_requests(team_id, name_key) where status = 'pending';
create index team_person_requests_requester on public.team_person_requests(requested_by, status);
create index team_person_requests_team on public.team_person_requests(org_id, team_id, status);
alter table public.team_person_requests enable row level security;
revoke all on public.team_person_requests from public, anon, authenticated;
grant select on public.team_person_requests to authenticated;
create policy read_rows on public.team_person_requests for select to authenticated
  using (requested_by = (select auth.uid())
         or (select private.can(org_id, 'administer'))
         or (select private.leads_team(org_id, team_id)));

-- Same normalization as create_team_person (20261203150000): lower case, no accents,
-- single spaces.
create function private.person_name_key(p_first text, p_last text) returns text
language sql immutable set search_path = '' as $$
  select pg_catalog.regexp_replace(
    pg_catalog.translate(pg_catalog.lower(pg_catalog.btrim(p_first) || ' ' || pg_catalog.btrim(p_last)),
                         'áéíóúüñ', 'aeiouun'), '\s+', ' ', 'g')
$$;
revoke all on function private.person_name_key(text, text) from public, anon, authenticated;

create function private.notify_team_person(p_org uuid, p_user uuid, p_kind public.assignment_notice_kind, p_title text, p_team text, p_message text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  values (p_org, p_user, null, p_kind,
          jsonb_strip_nulls(jsonb_build_object('title', p_title, 'date', to_char(current_date, 'YYYY-MM-DD'),
                            'team', p_team, 'message', p_message)));
end $$;
revoke all on function private.notify_team_person(uuid, uuid, public.assignment_notice_kind, text, text, text) from public, anon, authenticated;

-- Marks expired and void requests (once each) and tells who asked. Idempotent.
create function private.settle_team_person_requests(p_org uuid) returns void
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
  for r in
    update public.team_person_requests q
       set status = 'cancelled', void = true, decided_at = now()
     where q.org_id = p_org and q.status = 'pending'
       and not exists(select 1 from public.area_roles a
                       where a.org_id = q.org_id and a.team_id = q.team_id and a.level = 'responsible')
    returning q.requested_by, q.first_name, q.last_name, q.team_id
  loop
    select name into v_team from public.teams where id = r.team_id;
    perform private.notify_team_person(p_org, r.requested_by, 'team_person_void',
      v_team || ' ya no tiene Responsable: podés agregar a ' || r.first_name || ' ' || r.last_name || ' directo', v_team);
  end loop;
  delete from public.team_person_requests q
   where q.org_id = p_org and q.status <> 'pending' and q.decided_at < now() - interval '90 days';
end $$;
revoke all on function private.settle_team_person_requests(uuid) from public, anon, authenticated;

create function public.request_team_person(
  p_org uuid, p_team uuid, p_first text, p_last text, p_note text, p_request uuid
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  f text := btrim(coalesce(p_first, '')); l text := btrim(coalesce(p_last, ''));
  n text := nullif(btrim(coalesce(p_note, '')), '');
  t public.teams; v_key text; v_id uuid; v_who text; v_resp record;
begin
  if auth.uid() is null or p_request is null then raise exception 'Forbidden'; end if;
  if not (private.can(p_org, 'administer') or private.user_is_program_responsible(p_org, auth.uid())) then
    raise exception 'Forbidden';
  end if;
  select * into t from public.teams where id = p_team and org_id = p_org and active;
  if t.id is null or t.area_key = 'program' then raise exception 'Invalid team'; end if;
  if not exists(select 1 from public.area_roles a where a.org_id = p_org and a.team_id = p_team and a.level = 'responsible') then
    raise exception 'Team has no Responsable';
  end if;
  if length(f) not between 1 and 100 or length(l) not between 1 and 100 then raise exception 'Invalid person'; end if;
  if n is not null and char_length(n) > 500 then raise exception 'Note too long'; end if;
  -- Same request id again (a double tap or a retry): answer the same request.
  select id into v_id from public.team_person_requests
   where id = p_request and requested_by = auth.uid() and team_id = p_team;
  if v_id is not null then return v_id; end if;
  if exists(select 1 from public.team_person_requests where id = p_request) then raise exception 'Forbidden'; end if;
  perform private.settle_team_person_requests(p_org);
  v_key := private.person_name_key(f, l);
  perform pg_advisory_xact_lock(hashtextextended(p_org::text || ':person-request:' || p_team::text || ':' || v_key, 0));
  -- A concurrent double tap with the same id: answer the request the first call made.
  select id into v_id from public.team_person_requests
   where id = p_request and requested_by = auth.uid() and team_id = p_team;
  if v_id is not null then return v_id; end if;
  if exists(select 1 from public.team_person_requests q where q.team_id = p_team and q.name_key = v_key and q.status = 'pending') then
    raise exception 'Request already exists';
  end if;
  if (select count(*) from public.team_person_requests q where q.requested_by = auth.uid() and q.status = 'pending') >= 20 then
    raise exception 'Too many pending requests';
  end if;
  insert into public.team_person_requests(id, org_id, team_id, requested_by, first_name, last_name, note, name_key)
  values (p_request, p_org, p_team, auth.uid(), f, l, n, v_key) returning id into v_id;
  v_who := coalesce(private.person_label(p_org, auth.uid()), 'Coordinación');
  for v_resp in select distinct a.user_id from public.area_roles a
                 where a.org_id = p_org and a.team_id = p_team and a.level = 'responsible' loop
    perform private.notify_team_person(p_org, v_resp.user_id, 'team_person_requested',
      'Coordinación pide sumar a ' || f || ' ' || l || ' a ' || t.name, t.name, v_who);
  end loop;
  return v_id;
end $$;
revoke all on function public.request_team_person(uuid, uuid, text, text, text, uuid) from public, anon;
grant execute on function public.request_team_person(uuid, uuid, text, text, text, uuid) to authenticated;

-- Returns what happened: 'accepted', 'rejected', 'expired' or 'void' (the last two
-- change state, so they cannot be errors).
create function public.resolve_team_person_request(
  p_request uuid, p_accept boolean, p_note text default null, p_allow_duplicate boolean default false
) returns text language plpgsql security definer set search_path = '' as $$
declare
  r public.team_person_requests; t public.teams; v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_person uuid; v_who text;
begin
  if auth.uid() is null or p_accept is null then raise exception 'Forbidden'; end if;
  select * into r from public.team_person_requests where id = p_request;
  -- One answer for «does not exist» and «not yours», so an id cannot be probed.
  if r.id is null or r.requested_by = auth.uid() then raise exception 'Not allowed'; end if;
  if not (private.can(r.org_id, 'administer') or private.leads_team(r.org_id, r.team_id)) then
    raise exception 'Not allowed';
  end if;
  if v_note is not null and char_length(v_note) > 200 then raise exception 'Note too long'; end if;
  perform private.settle_team_person_requests(r.org_id);
  select * into r from public.team_person_requests where id = p_request for update;
  if r.status = 'expired' then return 'expired'; end if;
  if r.status = 'cancelled' and r.void then return 'void'; end if;
  if r.status <> 'pending' then raise exception 'Request already decided'; end if;
  select * into t from public.teams where id = r.team_id and org_id = r.org_id;
  v_who := coalesce(private.person_label(r.org_id, auth.uid()), 'El Responsable');
  if not p_accept then
    update public.team_person_requests set status = 'rejected', decided_by = auth.uid(), decided_at = now(), decision_note = v_note
     where id = r.id;
    perform private.notify_team_person(r.org_id, r.requested_by, 'team_person_rejected',
      t.name || ' no sumó a ' || r.first_name || ' ' || r.last_name, t.name, v_note);
    return 'rejected';
  end if;
  if not t.active then raise exception 'Invalid team'; end if;
  -- Same lock and duplicate rule as create_team_person.
  perform pg_advisory_xact_lock(hashtextextended(r.org_id::text || ':person:' || r.name_key, 0));
  if not coalesce(p_allow_duplicate, false) and exists(
    select 1 from public.people p
     where p.org_id = r.org_id and private.person_name_key(p.first_name, p.last_name) = r.name_key) then
    raise exception 'Duplicate';
  end if;
  insert into public.people(org_id, first_name, last_name) values (r.org_id, r.first_name, r.last_name) returning id into v_person;
  insert into public.team_memberships(org_id, team_id, person_id) values (r.org_id, r.team_id, v_person);
  update public.team_person_requests
     set status = 'accepted', decided_by = auth.uid(), decided_at = now(), decision_note = v_note, person_id = v_person
   where id = r.id;
  perform private.notify_team_person(r.org_id, r.requested_by, 'team_person_accepted',
    r.first_name || ' ' || r.last_name || ' ya está en ' || t.name, t.name);
  return 'accepted';
end $$;
revoke all on function public.resolve_team_person_request(uuid, boolean, text, boolean) from public, anon;
grant execute on function public.resolve_team_person_request(uuid, boolean, text, boolean) to authenticated;

create function public.cancel_team_person_request(p_request uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.team_person_requests;
begin
  if auth.uid() is null then raise exception 'Forbidden'; end if;
  select * into r from public.team_person_requests where id = p_request for update;
  if r.id is null or r.requested_by <> auth.uid() then raise exception 'Forbidden'; end if;
  if r.status <> 'pending' then raise exception 'Request already decided'; end if;
  update public.team_person_requests set status = 'cancelled', decided_by = auth.uid(), decided_at = now() where id = r.id;
end $$;
revoke all on function public.cancel_team_person_request(uuid) from public, anon;
grant execute on function public.cancel_team_person_request(uuid) to authenticated;

-- Each role gets only its own rows; decided ones stay 30 days as history.
create function public.list_team_person_requests(p_org uuid, p_team uuid default null)
returns table (id uuid, "teamId" uuid, "teamName" text, "personName" text, note text, status text,
               void boolean, "requestedByName" text, "mine" boolean, "requestedAt" timestamptz,
               "expiresAt" timestamptz, "decisionNote" text, "decidedAt" timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_member(p_org) then return; end if;
  perform private.settle_team_person_requests(p_org);
  return query
  select q.id, q.team_id, t.name, q.first_name || ' ' || q.last_name, q.note, q.status, q.void,
         coalesce(private.person_label(q.org_id, q.requested_by), 'Coordinación'), q.requested_by = auth.uid(),
         q.requested_at, q.expires_at, q.decision_note, q.decided_at
    from public.team_person_requests q
    join public.teams t on t.org_id = q.org_id and t.id = q.team_id
   where q.org_id = p_org and (p_team is null or q.team_id = p_team)
     and (q.status = 'pending' or q.decided_at > now() - interval '30 days')
     and (q.requested_by = auth.uid() or private.can(q.org_id, 'administer') or private.leads_team(q.org_id, q.team_id))
   order by (q.status = 'pending') desc, q.requested_at desc, q.id;
end $$;
revoke all on function public.list_team_person_requests(uuid, uuid) from public, anon;
grant execute on function public.list_team_person_requests(uuid, uuid) to authenticated;

-- Like the feedback scheduler (20261016192417): embedded engines ship no pg_cron.
do $$
begin
  if exists(select 1 from pg_catalog.pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('crono-unidos-team-person-requests', '0 * * * *',
      'select private.settle_team_person_requests(id) from public.organizations');
  else
    raise notice 'pg_cron unavailable: team person requests are settled when listed or decided.';
  end if;
end $$;
