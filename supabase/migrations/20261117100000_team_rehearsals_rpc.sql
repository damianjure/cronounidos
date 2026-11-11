-- V2 stage 5 · team rehearsals (T2): create, edit, publish, invite, respond.
-- The Responsable of the owner team (or Administración) runs the rehearsal; the
-- Responsable of an invited team accepts or rejects. Everything is definer-side
-- and re-checks the caller; clients cannot write meetings or invitations.

create function private.rehearsal_owner_manager(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select m.owner_team_id is not null and (private.can(m.org_id, 'administer') or private.is_responsible_of(m.org_id, m.owner_team_id))
    from public.meetings m where m.id = p_meeting), false)
$$;
revoke all on function private.rehearsal_owner_manager(uuid) from public, anon;
grant execute on function private.rehearsal_owner_manager(uuid) to authenticated;

create function public.create_team_rehearsal(p_team uuid, p_metadata jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare org uuid; meeting uuid; revision uuid;
begin
  select t.org_id into org from public.teams t where t.id = p_team and t.active;
  if org is null or auth.uid() is null or not (private.can(org, 'administer') or private.is_responsible_of(org, p_team)) then raise exception 'Forbidden'; end if;
  if coalesce(trim(p_metadata->>'title'), '') = '' then raise exception 'Title required'; end if;
  insert into public.meetings(org_id, title, date, start_local_time, timezone, owner_team_id)
  values (org, left(trim(p_metadata->>'title'), 200), (p_metadata->>'date')::date, (p_metadata->>'startLocalTime')::time,
          coalesce(p_metadata->>'timezone', 'America/Argentina/Buenos_Aires'), p_team) returning id into meeting;
  revision := private.write_editor_revision(meeting, p_metadata, '[]'::jsonb, true);
  update public.meetings set draft_revision_id = revision where id = meeting;
  return jsonb_build_object('id', meeting);
end $$;

create function public.get_rehearsal_snapshot(p_meeting uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.rehearsal_owner_manager(p_meeting) then raise exception 'Forbidden'; end if;
  return private.editor_snapshot(p_meeting);
end $$;

create function public.save_rehearsal_snapshot(p_meeting uuid, p_expected_version integer, p_metadata jsonb, p_blocks jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; revision uuid;
begin
  if auth.uid() is null or not private.rehearsal_owner_manager(p_meeting) then raise exception 'Forbidden'; end if;
  select * into m from public.meetings where id = p_meeting for update;
  if m.version <> p_expected_version then raise exception 'Version conflict'; end if;
  if m.status in ('finished', 'cancelled') then raise exception 'Meeting closed'; end if;
  revision := private.write_editor_revision(m.id, p_metadata, p_blocks);
  update public.meetings set draft_revision_id = revision, version = version + 1 where id = m.id;
  return private.editor_snapshot(m.id);
end $$;

-- Publishing a rehearsal needs no review and no `plan`: the owner Responsable
-- publishes it. It stays private (owner_team_id is never cleared).
create function public.publish_rehearsal_snapshot(p_meeting uuid, p_expected_version integer, p_metadata jsonb, p_blocks jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare snapshot jsonb; m public.meetings; r public.meeting_revisions;
begin
  snapshot := public.save_rehearsal_snapshot(p_meeting, p_expected_version, p_metadata, p_blocks);
  select * into m from public.meetings where id = p_meeting for update;
  select * into r from public.meeting_revisions where id = (snapshot->>'revisionId')::uuid and meeting_id = m.id and published_at is null;
  if r.id is null then raise exception 'Draft revision required'; end if;
  update public.meeting_revisions set published_at = now() where id = r.id;
  update public.meetings set published_revision_id = r.id, draft_revision_id = null, status = 'published', version = version + 1,
    title = coalesce(r.title, m.title), date = coalesce(r.local_date, m.date), start_local_time = coalesce(r.start_local_time, m.start_local_time), timezone = r.timezone
  where id = m.id;
  return private.editor_snapshot(p_meeting);
end $$;

create function public.invite_team_to_rehearsal(p_meeting uuid, p_team uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; inv public.rehearsal_invitations; result uuid;
begin
  if auth.uid() is null or not private.rehearsal_owner_manager(p_meeting) then raise exception 'Forbidden'; end if;
  select * into m from public.meetings where id = p_meeting for update;
  if m.status in ('finished', 'cancelled') then raise exception 'Meeting closed'; end if;
  if p_team = m.owner_team_id or not exists(select 1 from public.teams t where t.id = p_team and t.org_id = m.org_id and t.active) then raise exception 'Invalid team'; end if;
  select * into inv from public.rehearsal_invitations where meeting_id = p_meeting and team_id = p_team for update;
  if inv.id is not null and inv.status in ('pending', 'accepted') then raise exception 'Already invited'; end if;
  if inv.id is null then
    insert into public.rehearsal_invitations(org_id, meeting_id, team_id, invited_by) values (m.org_id, p_meeting, p_team, auth.uid()) returning id into result;
  else
    update public.rehearsal_invitations set status = 'pending', invited_by = auth.uid(), invited_at = now(), responded_by = null, responded_at = null where id = inv.id returning id into result;
  end if;
  return result;
end $$;

create function public.cancel_rehearsal_invitation(p_invitation uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare inv public.rehearsal_invitations;
begin
  select * into inv from public.rehearsal_invitations where id = p_invitation for update;
  if inv.id is null or auth.uid() is null or not private.rehearsal_owner_manager(inv.meeting_id) then raise exception 'Forbidden'; end if;
  -- Withdrawing a team that already accepted is for later (live rehearsal).
  if inv.status <> 'pending' then raise exception 'Only pending'; end if;
  update public.rehearsal_invitations set status = 'cancelled' where id = inv.id;
end $$;

create function public.respond_rehearsal_invitation(p_invitation uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare inv public.rehearsal_invitations; m public.meetings;
begin
  select * into inv from public.rehearsal_invitations where id = p_invitation for update;
  if inv.id is null or auth.uid() is null or not private.is_responsible_of(inv.org_id, inv.team_id) then raise exception 'Forbidden'; end if;
  if inv.status <> 'pending' then raise exception 'Not pending'; end if;
  select * into m from public.meetings where id = inv.meeting_id;
  if m.status in ('finished', 'cancelled') then raise exception 'Meeting closed'; end if;
  update public.rehearsal_invitations set status = case when p_accept then 'accepted' else 'rejected' end, responded_by = auth.uid(), responded_at = now() where id = inv.id;
end $$;

-- Panel «Equipos invitados» (owner side) and «Para atender» (invited side).
create function public.rehearsal_invitations_for(p_meeting uuid) returns table(invitation_id uuid, team_id uuid, team_name text, status text, invited_at timestamptz, responded_at timestamptz, responded_by_name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not (private.rehearsal_owner_manager(p_meeting) or exists(select 1 from public.meetings m where m.id = p_meeting and private.in_team(m.org_id, m.owner_team_id))) then raise exception 'Forbidden'; end if;
  return query select i.id, i.team_id, t.name, i.status, i.invited_at, i.responded_at, (select pr.display_name from public.profiles pr where pr.user_id = i.responded_by)
    from public.rehearsal_invitations i join public.teams t on t.id = i.team_id where i.meeting_id = p_meeting order by i.invited_at;
end $$;

create function public.my_rehearsal_invitations() returns table(invitation_id uuid, meeting_id uuid, title text, date date, start_local_time time, owner_team_name text, team_name text)
language sql stable security definer set search_path = '' as $$
  select i.id, m.id, m.title, m.date, m.start_local_time, ot.name, t.name
  from public.rehearsal_invitations i join public.meetings m on m.id = i.meeting_id
  join public.teams t on t.id = i.team_id join public.teams ot on ot.id = m.owner_team_id
  where auth.uid() is not null and i.status = 'pending' and m.status not in ('finished', 'cancelled') and m.date >= current_date
    and private.is_responsible_of(i.org_id, i.team_id)
  order by m.date, m.start_local_time
$$;

do $$
declare f text;
begin
  foreach f in array array['create_team_rehearsal(uuid,jsonb)','get_rehearsal_snapshot(uuid)','save_rehearsal_snapshot(uuid,integer,jsonb,jsonb)','publish_rehearsal_snapshot(uuid,integer,jsonb,jsonb)','invite_team_to_rehearsal(uuid,uuid)','cancel_rehearsal_invitation(uuid)','respond_rehearsal_invitation(uuid,boolean)','rehearsal_invitations_for(uuid)','my_rehearsal_invitations()']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
