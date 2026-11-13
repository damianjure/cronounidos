-- E18 T11 (S8): retirar a un equipo invitado que ya aceptó, en un ensayo futuro.
-- Pide confirmación en la pantalla; aquí: solo el dueño; quita las asignaciones
-- del equipo (quedan «no disponible», con historial), deja sin contar sus tareas
-- (canceladas con motivo), avisa a su Responsable y a las personas asignadas, y
-- conserva invitación, aceptación y retiro con fecha y autor. Durante el vivo no.
alter table public.rehearsal_invitations
  add column withdrawn_by uuid references auth.users(id),
  add column withdrawn_at timestamptz;
alter table public.rehearsal_invitations drop constraint rehearsal_invitations_status_check;
alter table public.rehearsal_invitations add constraint rehearsal_invitations_status_check
  check (status in ('pending', 'accepted', 'rejected', 'cancelled', 'withdrawn'));

create table public.rehearsal_invitation_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  meeting_id uuid not null,
  invitation_id uuid not null references public.rehearsal_invitations(id) on delete cascade,
  team_id uuid not null,
  event text not null check (event in ('withdrawn')),
  actor_user_id uuid references auth.users(id),
  details jsonb not null default '{}'::jsonb,
  at timestamptz not null default clock_timestamp(),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade
);
alter table public.rehearsal_invitation_events enable row level security;
revoke all on public.rehearsal_invitation_events from public, anon, authenticated;
grant select on public.rehearsal_invitation_events to authenticated;
create policy read_rows on public.rehearsal_invitation_events for select to authenticated
  using (private.can(org_id, 'administer') or private.in_team(org_id, team_id)
    or private.rehearsal_owner_manager(meeting_id));
create policy rehearsal_audience on public.rehearsal_invitation_events as restrictive for select to authenticated
  using ((select private.rehearsal_ok(meeting_id)));

create function public.withdraw_rehearsal_team(p_invitation uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  inv public.rehearsal_invitations; m public.meetings; t public.area_tasks; u uuid; a record;
begin
  select meeting_id into strict u from public.rehearsal_invitations where id = p_invitation;
  if auth.uid() is null or not private.rehearsal_owner_manager(u) then raise exception 'Forbidden'; end if;
  select * into m from public.meetings where id = u for update;
  select * into inv from public.rehearsal_invitations where id = p_invitation for update;
  if inv.status <> 'accepted' then raise exception 'Only accepted'; end if;
  if m.status in ('finished', 'cancelled') or m.date < current_date then raise exception 'Meeting closed'; end if;
  if exists (select 1 from public.meeting_live_state s where s.meeting_id = m.id and s.status = 'running') then
    raise exception 'Meeting is live';
  end if;
  update public.rehearsal_invitations set status = 'withdrawn', withdrawn_by = auth.uid(), withdrawn_at = clock_timestamp()
   where id = inv.id;
  insert into public.rehearsal_invitation_events(org_id, meeting_id, invitation_id, team_id, event, actor_user_id, details)
  values (inv.org_id, inv.meeting_id, inv.id, inv.team_id, 'withdrawn', auth.uid(),
    jsonb_build_object('invitedAt', inv.invited_at, 'acceptedAt', inv.responded_at, 'acceptedBy', inv.responded_by));
  -- Notices first, while the assignments still name their people.
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select distinct m.org_id, x.user_id, m.id, 'rehearsal_team_withdrawn'::public.assignment_notice_kind,
    jsonb_build_object('title', m.title, 'date', m.date::text, 'team', (select name from public.teams where id = inv.team_id))
  from (
    select ar.user_id from public.area_roles ar where ar.org_id = inv.org_id and ar.team_id = inv.team_id and ar.level = 'responsible'
    union
    select pr.user_id from public.assignments asg
      join public.profiles pr on pr.person_id = asg.person_id and pr.org_id = asg.org_id
      left join public.meeting_required_positions pos on pos.id = asg.position_id
      where asg.meeting_id = m.id and coalesce(asg.team_id, pos.team_id) = inv.team_id and asg.replaced_by_id is null and asg.status <> 'unavailable'
  ) x
  where exists (select 1 from public.memberships ms where ms.org_id = m.org_id and ms.user_id = x.user_id and ms.status = 'approved');
  for a in
    select asg.id from public.assignments asg
    left join public.meeting_required_positions pos on pos.id = asg.position_id
    where asg.meeting_id = m.id and asg.replaced_by_id is null and asg.status <> 'unavailable'
      and coalesce(asg.team_id, pos.team_id) = inv.team_id
  loop
    update public.assignments set status = 'unavailable', responded_at = clock_timestamp() where id = a.id;
  end loop;
  for t in
    select * from public.area_tasks k where k.meeting_id = m.id and k.team_id = inv.team_id
      and k.status in ('active', 'proposed') for update
  loop
    update public.area_tasks set status = 'cancelled', cancel_reason = 'Equipo retirado del ensayo',
      cancelled_at = clock_timestamp(), cancelled_by = auth.uid() where id = t.id;
    perform private.log_task_event(t, 'cancelled', 'Equipo retirado del ensayo');
  end loop;
  update public.meetings set version = version + 1 where id = m.id;
end $$;
revoke all on function public.withdraw_rehearsal_team(uuid) from public, anon;
grant execute on function public.withdraw_rehearsal_team(uuid) to authenticated;

-- Una persona asignada solo por un equipo retirado deja de ver el ensayo: sus
-- asignaciones quedan «no disponible» (historial), pero ya no la hacen parte.
create function private.only_withdrawn_team(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.assignments a where a.meeting_id = p_meeting and a.replaced_by_id is null
      and private.my_person(a.org_id, a.person_id))
    and not exists(select 1 from public.assignments a where a.meeting_id = p_meeting and a.replaced_by_id is null
      and private.my_person(a.org_id, a.person_id)
      and not exists(select 1 from public.rehearsal_invitations i
        where i.meeting_id = a.meeting_id and i.status = 'withdrawn'
          and i.team_id = coalesce(a.team_id, (select p.team_id from public.meeting_required_positions p where p.id = a.position_id))))
    and not exists(select 1 from public.block_participants x where x.meeting_id = p_meeting
      and ((x.person_id is not null and private.my_person(x.org_id, x.person_id))
        or (x.group_id is not null and private.my_person(x.org_id,
            (select g.referent_person_id from public.meeting_groups g where g.id = x.group_id)))))
$$;
revoke all on function private.only_withdrawn_team(uuid) from public, anon;
grant execute on function private.only_withdrawn_team(uuid) to authenticated;
create or replace function private.rehearsal_ok(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select case when m.parent_meeting_id is not null then private.program_ok(m.id) else
      m.owner_team_id is null
      or private.can(m.org_id, 'administer')
      or private.in_team(m.org_id, m.owner_team_id)
      or (private.in_meeting(m.id) and not private.only_withdrawn_team(m.id))
      or exists(select 1 from public.rehearsal_invitations i where i.meeting_id = m.id and i.status = 'accepted'
                and private.is_responsible_of(m.org_id, i.team_id)) end
    from public.meetings m where m.id = p_meeting), false)
$$;
