-- Removing a Responsible no longer takes the person out of the team: they stay
-- as Integrante. Only the permissions derived from the Responsible level go away.
-- Replaces public.set_team_responsible; same signature, grants are preserved.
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
      update public.area_roles set level = 'collaborator', granted_by = auth.uid(), updated_at = now()
        where org_id = t.org_id and user_id = p_user and team_id = p_team and level = 'responsible';
      perform private.sync_org_derived_grants(t.org_id, p_user);
      perform private.notify_team_manager_change(t.org_id, p_team, p_user);
    end if;
  end if;
end $$;
