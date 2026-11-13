-- V2 E17 T5 · retirar a un Integrante de un equipo (acta L94).
--
-- public.remove_team_member(org, team, person): la persona conserva su cuenta y
-- sus accesos a otros equipos; se le quita este equipo (nómina y, si quien llama
-- gestiona el área, su nivel Integrante con sus facultades); sus asignaciones
-- FUTURAS de ese equipo, también las confirmadas, pasan a «no disponible» (así el
-- puesto queda por cubrir, como cuando la persona dice «No puedo») y cada una deja
-- un evento con autor; se avisa a la persona, al Responsable del equipo y a
-- Programa (solo si se quitaron asignaciones) y queda un registro con autor y
-- fecha en team_member_removals. Quitar a quien ya no está no hace nada.
-- Reemplaza el borrado directo de team_memberships que hacía la pantalla.

create table public.team_member_removals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  team_id uuid not null,
  person_id uuid not null,
  removed_by uuid references auth.users(id) on delete set null,
  at timestamptz not null default now(),
  removed_assignments integer not null default 0,
  foreign key (org_id, team_id) references public.teams(org_id, id) on delete cascade,
  foreign key (org_id, person_id) references public.people(org_id, id) on delete cascade
);
create index team_member_removals_team_idx on public.team_member_removals(org_id, team_id, at desc);
alter table public.team_member_removals enable row level security;
revoke all on public.team_member_removals from public, anon, authenticated;
grant select on public.team_member_removals to authenticated;
create policy read_rows on public.team_member_removals for select to authenticated
  using ((select private.can(org_id, 'read_people', team_id)));

create function public.remove_team_member(p_org uuid, p_team uuid, p_person uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t public.teams; v_user uuid; v_name text; v_n int := 0; a record; v_actor text;
        v_today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
        v_now time := (now() at time zone 'America/Argentina/Buenos_Aires')::time;
begin
  select * into t from public.teams where id = p_team and org_id = p_org;
  if auth.uid() is null or t.id is null or not private.can(p_org, 'assign', p_team) then raise exception 'Forbidden'; end if;
  perform 1 from public.team_memberships where org_id = p_org and team_id = p_team and person_id = p_person for update;
  if not found then return jsonb_build_object('removed', false, 'removed_assignments', 0); end if;
  select btrim(first_name || ' ' || coalesce(last_name, '')) into v_name from public.people where id = p_person and org_id = p_org;
  select user_id into v_user from public.profiles where person_id = p_person and org_id = p_org limit 1;

  for a in
    select x.id from public.assignments x
      join public.meetings m on m.id = x.meeting_id and m.org_id = x.org_id
      left join public.meeting_required_positions p on p.id = x.position_id
      left join public.meeting_blocks b on b.id = x.block_id
     where x.org_id = p_org and x.person_id = p_person and x.replaced_by_id is null and x.status <> 'unavailable'
       and coalesce(x.team_id, p.team_id, b.team_id) = p_team
       and m.status not in ('finished', 'cancelled')
       and (m.date > v_today or (m.date = v_today and m.start_local_time >= v_now))
     for update of x
  loop
    update public.assignments set status = 'unavailable', responded_at = now() where id = a.id;
    insert into public.assignment_events(org_id, assignment_id, event, actor_user_id, details_json)
    values (p_org, a.id, 'removed_from_team', auth.uid(), jsonb_build_object('team_id', p_team));
    v_n := v_n + 1;
  end loop;

  delete from public.team_memberships where org_id = p_org and team_id = p_team and person_id = p_person;

  -- The account loses this team's Integrante level (and its faculties) when the caller manages the area.
  if v_user is not null and private.can_manage_area(p_org, p_team) then
    delete from public.member_faculties where org_id = p_org and team_id = p_team and user_id = v_user;
    delete from public.area_roles where org_id = p_org and team_id = p_team and user_id = v_user and level = 'collaborator';
    perform private.sync_org_derived_grants(p_org, v_user);
  end if;

  insert into public.team_member_removals(org_id, team_id, person_id, removed_by, removed_assignments)
  values (p_org, p_team, p_person, auth.uid(), v_n);

  v_actor := coalesce(private.person_label(p_org, auth.uid()), 'Administración');
  if v_user is not null and v_user is distinct from auth.uid() then
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    values (p_org, v_user, null, 'member_removed',
            jsonb_build_object('title', 'Te quitaron del equipo ' || t.name, 'date', to_char(v_today, 'YYYY-MM-DD'),
                               'team', t.name, 'person', v_actor,
                               'message', 'Conservás tu cuenta y tus otros equipos.'));
  end if;
  if v_n > 0 then
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    select distinct p_org, r.user_id, null::uuid, 'replacement_needed'::public.assignment_notice_kind,
           jsonb_build_object('title', 'Buscá reemplazo en ' || t.name, 'date', to_char(v_today, 'YYYY-MM-DD'),
                              'team', t.name, 'person', v_name,
                              'message', v_name || ' dejó el equipo y quedaron ' || v_n || ' asignaciones futuras por cubrir.')
      from public.area_roles r
      join public.teams pt on pt.org_id = r.org_id and pt.id = r.team_id
     where r.org_id = p_org and r.level = 'responsible'
       and (r.team_id = p_team or pt.area_key = 'program')
       and r.user_id is distinct from auth.uid();
  end if;
  return jsonb_build_object('removed', true, 'removed_assignments', v_n);
end $$;
revoke all on function public.remove_team_member(uuid, uuid, uuid) from public, anon;
grant execute on function public.remove_team_member(uuid, uuid, uuid) to authenticated;

-- The only way to take someone out of a team through the API is now the function
-- above (its effects are not optional): the direct DELETE policy and grant go.
-- Functions that run as owner and the migrations are unaffected.
drop policy delete_rows on public.team_memberships;
revoke delete on public.team_memberships from authenticated;
