-- V2 E16 T8: an optional note (up to 500 characters) on a team request.
--
--  * team_join_requests.note: nullable, at most 500 characters. The table read
--    policy is unchanged (requester and Administración): nobody else reads the
--    column directly.
--  * public.team_join_request_notes(org, team): the notes of the PENDING
--    requests the caller may read: the Responsable of the destination team,
--    Administración, and Responsable de Programa for a team that has no
--    Responsable. Returns only id and note.
--  * submit_my_team_requests gets an optional p_note (the old two-argument call
--    still works): trimmed, empty means none, over 500 characters is refused.
--    One note applies to the requests of that submission.
--  * resolve_team_request: approving also gives Integrante access when the
--    account is already approved (no second acceptance: the person asked for it,
--    owner/acta L655); a pending account only gets the roster, as before.
-- Additive: one column, one new function, two redefinitions that keep their
-- effective behavior (20261105030000) for every existing call.
alter table public.team_join_requests
  add column note text check (note is null or char_length(note) <= 500);

create function private.can_read_request_note(p_org uuid, p_team uuid) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare prog uuid;
begin
  if private.can(p_org, 'administer') or private.leads_team(p_org, p_team) then return true; end if;
  if exists(select 1 from public.area_roles where org_id = p_org and team_id = p_team and level = 'responsible') then return false; end if;
  select id into prog from public.teams where org_id = p_org and area_key = 'program';
  return prog is not null and private.leads_team(p_org, prog);
end $$;
revoke all on function private.can_read_request_note(uuid, uuid) from public, anon, authenticated;

create function public.team_join_request_notes(p_org uuid, p_team uuid default null)
returns table (id uuid, note text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  return query
  select r.id, r.note
    from public.team_join_requests r
   where r.org_id = p_org and r.status = 'pending' and r.note is not null
     and (p_team is null or r.team_id = p_team)
     and private.can_read_request_note(r.org_id, r.team_id)
   order by r.requested_at, r.id;
end $$;
revoke all on function public.team_join_request_notes(uuid, uuid) from public, anon;
grant execute on function public.team_join_request_notes(uuid, uuid) to authenticated;

drop function public.submit_my_team_requests(uuid, uuid[]);
create function public.submit_my_team_requests(p_org uuid, p_teams uuid[], p_note text default null)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_person uuid;
  v_team uuid;
  v_count integer := 0;
  v_n integer;
  v_note text := nullif(btrim(p_note), '');
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if v_note is not null and char_length(v_note) > 500 then raise exception 'Note too long'; end if;
  select r.person_id into v_person
  from public.directory_access_requests r
  where r.org_id = p_org and r.user_id = auth.uid()
    and r.status in ('pending', 'approved')
    and (r.expires_at is null or r.expires_at > now())
  order by r.invited_at desc nulls last limit 1;
  if v_person is null then raise exception 'No invitation'; end if;
  if exists (select 1 from public.memberships m where m.org_id = p_org and m.user_id = auth.uid() and m.status = 'suspended') then
    raise exception 'Suspended account';
  end if;

  update public.team_join_requests
     set status = 'cancelled', decided_at = now()
   where org_id = p_org and user_id = auth.uid() and status = 'pending'
     and team_id <> all (coalesce(p_teams, '{}'));

  for v_team in select distinct unnest(coalesce(p_teams, '{}')) loop
    if not exists (select 1 from public.teams t where t.id = v_team and t.org_id = p_org and t.active) then
      raise exception 'Unknown team';
    end if;
    if exists (select 1 from public.team_memberships m where m.team_id = v_team and m.person_id = v_person) then
      continue;
    end if;
    insert into public.team_join_requests(org_id, team_id, person_id, user_id, note)
    values (p_org, v_team, v_person, auth.uid(), v_note)
    on conflict (org_id, user_id, team_id) do update
      set status = 'pending', requested_at = now(), decided_by = null, decided_at = null, note = v_note
      where public.team_join_requests.status = 'cancelled';
    get diagnostics v_n = row_count;
    -- A request that is still pending keeps being pending: only its note follows the latest submission.
    update public.team_join_requests set note = v_note
     where org_id = p_org and user_id = auth.uid() and team_id = v_team and status = 'pending';
    v_count := v_count + v_n;
  end loop;
  return v_count;
end $$;
revoke all on function public.submit_my_team_requests(uuid, uuid[], text) from public, anon;
grant execute on function public.submit_my_team_requests(uuid, uuid[], text) to authenticated;

create or replace function public.resolve_team_request(p_request uuid, p_approve boolean)
returns void
language plpgsql security definer set search_path = '' as $$
declare r public.team_join_requests; mem public.member_status;
begin
  select * into r from public.team_join_requests where id = p_request for update;
  if not found then raise exception 'Request not found'; end if;
  if not (private.can(r.org_id, 'administer')
          or private.leads_team(r.org_id, r.team_id)) then
    raise exception 'Not allowed';
  end if;
  if r.status <> 'pending' then raise exception 'Request already decided'; end if;
  if p_approve then
    insert into public.team_memberships(org_id, team_id, person_id)
    values (r.org_id, r.team_id, r.person_id)
    on conflict (team_id, person_id) do nothing;
    -- E16: the person asked for it, so no second acceptance: an approved account
    -- gets Integrante of the team (additive, nothing it has is removed).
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
