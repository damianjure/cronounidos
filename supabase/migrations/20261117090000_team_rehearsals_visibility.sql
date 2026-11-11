-- V2 stage 5 · team rehearsals (T1): ownership + visibility.
-- A meeting with owner_team_id is a private rehearsal: only the owner team,
-- Administración, the Responsable of an accepted invited team and the people
-- assigned to it can read it. Programa (`plan`) gets no special reading.
-- Additive: no existing migration is edited; live definer functions are patched
-- with replace() and the patch is asserted.

alter table public.meetings add column owner_team_id uuid;
alter table public.meetings add constraint meetings_owner_team_fk
  foreign key (org_id, owner_team_id) references public.teams(org_id, id);
create index meetings_owner_team_idx on public.meetings(owner_team_id) where owner_team_id is not null;

create table public.rehearsal_invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  meeting_id uuid not null,
  team_id uuid not null,
  status text not null default 'pending' check (status in ('pending','accepted','rejected','cancelled')),
  invited_by uuid not null references auth.users(id),
  invited_at timestamptz not null default now(),
  responded_by uuid references auth.users(id),
  responded_at timestamptz,
  unique (meeting_id, team_id),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade,
  foreign key (org_id, team_id) references public.teams(org_id, id)
);
alter table public.rehearsal_invitations enable row level security;
revoke all on public.rehearsal_invitations from anon, authenticated;

-- Membership of a team: an account with a level in it, or the person of the
-- account on the team roster.
create function private.in_team(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_member(p_org) and (
    exists(select 1 from public.area_roles a where a.org_id = p_org and a.team_id = p_team and a.user_id = auth.uid())
    or exists(select 1 from public.profiles pr join public.team_memberships tm on tm.person_id = pr.person_id and tm.org_id = pr.org_id
             where pr.user_id = auth.uid() and pr.org_id = p_org and tm.team_id = p_team))
$$;
create function private.is_responsible_of(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_member(p_org) and exists(
    select 1 from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id
    where a.org_id = p_org and a.team_id = p_team and a.user_id = auth.uid() and a.level = 'responsible' and t.active)
$$;
-- May the caller read this meeting? True for ordinary meetings (their own
-- rules apply); for rehearsals only the audience described above.
create function private.rehearsal_ok(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select m.owner_team_id is null
      or private.can(m.org_id, 'administer')
      or private.in_team(m.org_id, m.owner_team_id)
      or private.in_meeting(m.id)
      or exists(select 1 from public.rehearsal_invitations i where i.meeting_id = m.id and i.status = 'accepted'
                and private.is_responsible_of(m.org_id, i.team_id))
    from public.meetings m where m.id = p_meeting), false)
$$;
revoke all on function private.in_team(uuid, uuid), private.is_responsible_of(uuid, uuid), private.rehearsal_ok(uuid) from public, anon;
grant execute on function private.in_team(uuid, uuid), private.is_responsible_of(uuid, uuid), private.rehearsal_ok(uuid) to authenticated;

create policy read_rows on public.rehearsal_invitations for select to authenticated using (
  private.can(org_id, 'administer') or private.in_team(org_id, team_id)
  or private.in_team(org_id, (select m.owner_team_id from public.meetings m where m.id = meeting_id)));
grant select on public.rehearsal_invitations to authenticated;

-- meetings: rehearsals are read by their audience only; ordinary rules unchanged.
drop policy read_rows on public.meetings;
create policy read_rows on public.meetings for select to authenticated using (
  case when owner_team_id is null
    then private.can(org_id, 'plan') or (published_revision_id is not null and private.can(org_id, 'read_agenda'))
    else private.rehearsal_ok(id) end);
drop policy insert_rows on public.meetings;
create policy insert_rows on public.meetings for insert to authenticated with check (private.can(org_id, 'plan') and owner_team_id is null);
drop policy update_rows on public.meetings;
create policy update_rows on public.meetings for update to authenticated using (private.can(org_id, 'plan') and owner_team_id is null) with check (private.can(org_id, 'plan') and owner_team_id is null);
drop policy delete_rows on public.meetings;
create policy delete_rows on public.meetings for delete to authenticated using (private.can(org_id, 'plan') and owner_team_id is null);

-- Revisions (and everything hanging from them: blocks, details, songs…).
-- Rehearsal: the owner team and Administración read drafts too; the rest of the
-- audience reads only the published revision.
create or replace function private.revision_visible(p_revision uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists(
    select 1 from public.meeting_revisions r join public.meetings m on m.id = r.meeting_id
    where r.id = p_revision and case when m.owner_team_id is null
      then private.can(r.org_id, 'plan') or (m.published_revision_id = r.id and r.published_at is not null and private.can(r.org_id, 'read_agenda'))
      else private.can(r.org_id, 'administer') or private.in_team(r.org_id, m.owner_team_id)
           or (m.published_revision_id = r.id and r.published_at is not null and private.rehearsal_ok(m.id)) end)
$$;

-- Every table that hangs from a meeting gets a restrictive read policy: it can
-- only narrow what the permissive policies already allow.
do $$
declare t text;
begin
  for t in select c.table_name from information_schema.columns c
           join pg_class k on k.relname = c.table_name and k.relnamespace = 'public'::regnamespace
           where c.table_schema = 'public' and c.column_name = 'meeting_id' and k.relkind = 'r' and k.relrowsecurity
             and c.table_name <> 'rehearsal_invitations'
  loop
    execute format('create policy rehearsal_audience on public.%I as restrictive for select to authenticated using (meeting_id is null or private.rehearsal_ok(meeting_id))', t);
  end loop;
end $$;

-- Anonymous surface: rehearsals never appear.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.public_agenda(uuid)'::regprocedure);
  d := replace(d, 'where m.status=''published'' and r.published_at', 'where m.owner_team_id is null and m.status=''published'' and r.published_at');
  if d = pg_get_functiondef('public.public_agenda(uuid)'::regprocedure) then raise exception 'public_agenda patch did not apply'; end if;
  execute d;
  d := pg_get_functiondef('public.public_now(uuid)'::regprocedure);
  d := replace(d, 'm.status = ''published''', 'm.owner_team_id is null and m.status = ''published''');
  if d = pg_get_functiondef('public.public_now(uuid)'::regprocedure) then raise exception 'public_now patch did not apply'; end if;
  execute d;
end $$;
