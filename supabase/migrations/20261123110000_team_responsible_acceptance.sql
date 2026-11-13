-- V2 E17 T3 · sucesión y aceptación del Responsable (acta L82, L84, L965).
--
-- * Nombrar a un Responsable (public.set_team_responsible, enabled = true) ya no
--   le da el cargo: crea una propuesta (team_responsible_proposals) que la persona
--   acepta o rechaza con public.respond_team_responsible. Mientras está pendiente,
--   no hay fila `responsible` en area_roles, así que private.can_manage_faculties
--   sigue dejando la gestión a Programa; al aceptar el equipo es autónomo y las
--   facultades individuales de los Integrantes se conservan.
-- * Una sola propuesta pendiente por equipo: un nombramiento nuevo cancela la
--   anterior (la persona anterior ya no puede aceptar).
-- * Quitar al Responsable (enabled = false) devuelve la gestión a Programa.
-- * Avisos internos: a quien se propone, a quien propuso (acepta o rechaza), a los
--   Integrantes (quién gestiona el equipo, en cada cambio) y al nuevo Responsable
--   (resumen de las facultades para revisar). Quien pasa a ser Responsable de
--   Programa recibe el aviso de los equipos que gestiona.
-- * save_member_access (editor de Administración) conserva firma, grants y efecto;
--   solo suma los avisos de cambio de gestión comparando antes y después.
-- Efectiva hasta acá: set_team_responsible 20261112180000, save_member_access
-- 20261122130000.

create table public.team_responsible_proposals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  team_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  proposed_by uuid references auth.users(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  foreign key (org_id, team_id) references public.teams(org_id, id) on delete cascade
);
create unique index team_responsible_proposals_one_pending on public.team_responsible_proposals(team_id) where status = 'pending';
create index team_responsible_proposals_user on public.team_responsible_proposals(user_id);
alter table public.team_responsible_proposals enable row level security;
revoke all on public.team_responsible_proposals from public, anon, authenticated;
grant select on public.team_responsible_proposals to authenticated;
create policy read_rows on public.team_responsible_proposals for select to authenticated
  using (user_id = (select auth.uid()) or proposed_by = (select auth.uid())
         or (select private.can_name_team_responsible(org_id, team_id)));

-- Who runs the team now, as a label: its Responsable, else Programa, else Administración.
create function private.team_manager_label(p_org uuid, p_team uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select private.person_label(p_org, a.user_id) from public.area_roles a
      where a.org_id = p_org and a.team_id = p_team and a.level = 'responsible'
      order by a.updated_at, a.user_id limit 1),
    case when exists(select 1 from public.area_roles a where a.org_id = p_org and a.team_id = p_team and a.level = 'responsible')
      then 'Responsable del equipo'
      when exists(select 1 from public.teams t where t.id = p_team and t.org_id = p_org and t.program_managed and t.area_key is null)
      then 'Programa' else 'Administración' end)
$$;
revoke all on function private.team_manager_label(uuid, uuid) from public, anon, authenticated;

-- «Ahora gestiona X»: one notice per Integrante (not the person whose role changed).
create function private.notify_team_manager_change(p_org uuid, p_team uuid, p_except uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_team text; v_who text;
begin
  select name into v_team from public.teams where id = p_team and org_id = p_org;
  if v_team is null then return; end if;
  v_who := private.team_manager_label(p_org, p_team);
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select p_org, a.user_id, null, 'team_manager_changed',
         jsonb_build_object('title', v_who || ' gestiona ahora ' || v_team, 'date', to_char(current_date, 'YYYY-MM-DD'),
                            'team', v_team, 'person', v_who)
    from public.area_roles a
   where a.org_id = p_org and a.team_id = p_team and a.level <> 'responsible' and a.user_id is distinct from p_except;
end $$;
revoke all on function private.notify_team_manager_change(uuid, uuid, uuid) from public, anon, authenticated;

-- Programa succession: the new Responsable de Programa learns which teams it runs.
create function private.notify_program_teams_managed(p_org uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_names text;
begin
  select string_agg(t.name, ', ' order by t.name) into v_names
    from public.teams t
   where t.org_id = p_org and t.active and t.program_managed and t.area_key is null
     and not exists(select 1 from public.area_roles a where a.org_id = p_org and a.team_id = t.id and a.level = 'responsible');
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  values (p_org, p_user, null, 'program_teams_managed',
          jsonb_build_object('title', 'Gestionás equipos sin Responsable', 'date', to_char(current_date, 'YYYY-MM-DD'),
                             'message', coalesce(v_names, 'Ninguno por ahora'), 'team', coalesce(v_names, '')));
end $$;
revoke all on function private.notify_program_teams_managed(uuid, uuid) from public, anon, authenticated;

create or replace function public.set_team_responsible(p_team uuid, p_user uuid, p_enabled boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.teams; v_who text; v_id uuid;
begin
  select * into t from public.teams where id = p_team;
  if auth.uid() is null or t.id is null or p_enabled is null then raise exception 'Forbidden'; end if;
  if not (private.can(t.org_id, 'administer')
          or (t.area_key is null and private.program_runs_team(t.org_id, p_team))) then
    raise exception 'Forbidden';
  end if;
  if t.area_key = 'program' then raise exception 'Forbidden'; end if;
  if not exists(select 1 from public.memberships m join public.profiles pr on pr.user_id = m.user_id
      where m.org_id = t.org_id and m.user_id = p_user and m.status = 'approved' and pr.approved_at is not null) then
    raise exception 'Invalid account';
  end if;
  perform 1 from public.memberships where org_id = t.org_id and user_id = p_user for update;
  if p_enabled then
    -- Already the Responsable: nothing to propose.
    if exists(select 1 from public.area_roles a where a.org_id = t.org_id and a.team_id = p_team and a.user_id = p_user and a.level = 'responsible') then
      return;
    end if;
    update public.team_responsible_proposals set status = 'cancelled', responded_at = now()
      where team_id = p_team and status = 'pending';
    insert into public.team_responsible_proposals(org_id, team_id, user_id, proposed_by)
      values (t.org_id, p_team, p_user, auth.uid()) returning id into v_id;
    v_who := coalesce(private.person_label(t.org_id, auth.uid()), 'Administración');
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    values (t.org_id, p_user, null, 'responsible_proposed',
            jsonb_build_object('title', 'Te propusieron como Responsable de ' || t.name, 'date', to_char(current_date, 'YYYY-MM-DD'),
                               'team', t.name, 'person', v_who));
  else
    update public.team_responsible_proposals set status = 'cancelled', responded_at = now()
      where team_id = p_team and user_id = p_user and status = 'pending';
    if exists(select 1 from public.area_roles a where a.org_id = t.org_id and a.team_id = p_team and a.user_id = p_user and a.level = 'responsible') then
      delete from public.permission_grants where org_id = t.org_id and subject_user_id = p_user and team_id = p_team and source = 'area_role';
      delete from public.area_roles where org_id = t.org_id and user_id = p_user and team_id = p_team and level = 'responsible';
      perform private.sync_org_derived_grants(t.org_id, p_user);
      perform private.notify_team_manager_change(t.org_id, p_team, p_user);
    end if;
  end if;
end $$;

create function public.respond_team_responsible(p_proposal uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare pr public.team_responsible_proposals; t public.teams; action public.permission_action;
        v_name text; n int;
begin
  if auth.uid() is null or p_accept is null then raise exception 'Forbidden'; end if;
  -- Same lock order as set_team_responsible: the account row first, then the proposal.
  select * into pr from public.team_responsible_proposals where id = p_proposal;
  if pr.id is null or pr.user_id <> auth.uid() then raise exception 'Forbidden'; end if;
  perform 1 from public.memberships where org_id = pr.org_id and user_id = pr.user_id for update;
  select * into pr from public.team_responsible_proposals where id = p_proposal for update;
  if pr.status <> 'pending' then raise exception 'Invalid proposal'; end if;
  select * into t from public.teams where id = pr.team_id;
  v_name := coalesce(private.person_label(pr.org_id, pr.user_id), 'Una persona');
  if not p_accept then
    update public.team_responsible_proposals set status = 'declined', responded_at = now() where id = pr.id;
    if pr.proposed_by is not null then
      insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
      values (pr.org_id, pr.proposed_by, null, 'responsible_declined',
              jsonb_build_object('title', v_name || ' no aceptó ser Responsable de ' || t.name, 'date', to_char(current_date, 'YYYY-MM-DD'),
                                 'team', t.name, 'person', v_name));
    end if;
    return;
  end if;
  -- Whoever proposed must still be able to name a Responsable of this team.
  if pr.proposed_by is null or not (private.user_is_admin(pr.org_id, pr.proposed_by)
      or (t.area_key is null and t.program_managed and private.user_is_program_responsible(pr.org_id, pr.proposed_by))) then
    update public.team_responsible_proposals set status = 'cancelled', responded_at = now() where id = pr.id;
    return;
  end if;
  if not t.active or not exists(select 1 from public.memberships m join public.profiles p on p.user_id = m.user_id
      where m.org_id = pr.org_id and m.user_id = pr.user_id and m.status = 'approved' and p.approved_at is not null) then
    raise exception 'Invalid proposal';
  end if;
  delete from public.member_faculties where org_id = pr.org_id and team_id = pr.team_id and user_id = pr.user_id;
  insert into public.area_roles(org_id, user_id, team_id, level, granted_by)
  values (pr.org_id, pr.user_id, pr.team_id, 'responsible', pr.proposed_by)
  on conflict (org_id, user_id, team_id) do update set level = 'responsible', granted_by = excluded.granted_by, updated_at = now();
  foreach action in array array['assign','edit_roles','confirm','read_people','read_content']::public.permission_action[] loop
    insert into public.permission_grants(org_id, subject_user_id, team_id, permission, granted_by, source)
    values (pr.org_id, pr.user_id, pr.team_id, action, pr.proposed_by, 'area_role') on conflict do nothing;
  end loop;
  perform private.sync_org_derived_grants(pr.org_id, pr.user_id);
  update public.team_responsible_proposals set status = 'accepted', responded_at = now() where id = pr.id;
  if pr.proposed_by is not null then
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    values (pr.org_id, pr.proposed_by, null, 'responsible_accepted',
            jsonb_build_object('title', v_name || ' aceptó ser Responsable de ' || t.name, 'date', to_char(current_date, 'YYYY-MM-DD'),
                               'team', t.name, 'person', v_name));
  end if;
  perform private.notify_team_manager_change(pr.org_id, pr.team_id, pr.user_id);
  select count(*) into n from public.member_faculties f where f.org_id = pr.org_id and f.team_id = pr.team_id;
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  values (pr.org_id, pr.user_id, null, 'faculties_summary',
          jsonb_build_object('title', 'Revisá las facultades de ' || t.name, 'date', to_char(current_date, 'YYYY-MM-DD'), 'team', t.name,
                             'message', case when n = 0 then 'Ningún Integrante tiene facultades individuales activas.'
                                             else n || ' facultades individuales activas para revisar.' end));
end $$;
revoke all on function public.respond_team_responsible(uuid, boolean) from public, anon;
grant execute on function public.respond_team_responsible(uuid, boolean) to authenticated;

-- Administración's access editor: same effect, plus the manager-change notices.
create or replace function public.save_member_access(p_org uuid, p_user uuid, p_person uuid, p_special text, p_areas jsonb, p_pastor boolean default null)
returns void language plpgsql security definer set search_path = '' as $$
declare before_roles jsonb; r record; v_who text;
begin
  if not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
  select coalesce(jsonb_object_agg(team_id::text, level), '{}'::jsonb) into before_roles
    from public.area_roles where org_id = p_org and user_id = p_user;
  perform private.save_member_access_core(p_org, p_user, p_person, p_special, p_areas, auth.uid(), p_pastor);
  if p_user is distinct from auth.uid() then
    v_who := coalesce(private.person_label(p_org, auth.uid()), 'Administración');
    for r in
      select b.key as team_id, t.name
        from jsonb_each_text(before_roles) b
        join public.teams t on t.id = b.key::uuid and t.org_id = p_org
        left join public.area_roles a on a.org_id = p_org and a.user_id = p_user and a.team_id = b.key::uuid
       where a.team_id is null or (b.value = 'responsible' and a.level = 'collaborator')
    loop
      insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
      values (p_org, p_user, null, 'access_reduced',
              jsonb_build_object('title', 'Acceso a ' || r.name, 'date', to_char(current_date, 'YYYY-MM-DD'), 'team', r.name, 'person', v_who));
    end loop;
  end if;
  -- Who runs a team changed: Responsable gained or lost (any team).
  for r in
    select coalesce(a.team_id, b.key::uuid) as team_id,
           (a.level = 'responsible') as gained
      from public.area_roles a
      full join jsonb_each_text(before_roles) b on b.key::uuid = a.team_id and a.user_id = p_user
     where (a.org_id = p_org and a.user_id = p_user and a.level = 'responsible' and coalesce(b.value, '') <> 'responsible')
        or (b.value = 'responsible' and (a.team_id is null or a.level <> 'responsible'))
  loop
    perform private.notify_team_manager_change(p_org, r.team_id, p_user);
    -- Administración named a Responsable directly: a pending proposal for that team is obsolete.
    if r.gained then
      update public.team_responsible_proposals set status = 'cancelled', responded_at = now()
        where team_id = r.team_id and status = 'pending';
    end if;
    if r.gained and exists(select 1 from public.teams t where t.id = r.team_id and t.org_id = p_org and t.area_key = 'program') then
      perform private.notify_program_teams_managed(p_org, p_user);
    end if;
  end loop;
end $$;
revoke all on function public.save_member_access(uuid, uuid, uuid, text, jsonb, boolean) from public, anon;
grant execute on function public.save_member_access(uuid, uuid, uuid, text, jsonb, boolean) to authenticated;
