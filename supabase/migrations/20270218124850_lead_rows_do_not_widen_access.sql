-- Goes before 20270218124900, which lists every Responsable in their own team.
-- Owner decision 23/12/2026: being listed must not change permissions. Several
-- rules read team_memberships as «who this team manages», so a row that exists
-- only because the person leads the team is marked and those rules skip it:
--
-- * Another Responsable of the team does not get the phone, birthday or notes
--   (private.can_read_person_private).
-- * Whoever may assign in the team does not get to load absences or days for
--   them (private.can_manage_person).
-- * When the role is taken away the row goes with it, so nobody keeps the
--   team's rehearsals and drafts (private.in_team). If the person becomes
--   Integrante the row stays as an ordinary one.
--
-- Rows that exist today are not marked: whoever added them by hand keeps
-- exactly what they had.
-- Reverse: put back both functions (20261103091500, 20261022110000) and drop
-- the triggers, their functions and the column.

alter table public.team_memberships
  add column if not exists by_lead_role boolean not null default false;
comment on column public.team_memberships.by_lead_role is
  'Listed only because the person leads the team; gives nobody rights over them.';

-- The value is the database's, whatever the caller sends.
create or replace function private.mark_lead_row() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.by_lead_role := exists (
    select 1 from public.profiles pr
      join public.area_roles ar on ar.org_id = pr.org_id and ar.user_id = pr.user_id
     where pr.org_id = new.org_id and pr.person_id = new.person_id
       and ar.team_id = new.team_id and ar.level = 'responsible');
  return new;
end $$;
revoke all on function private.mark_lead_row() from public, anon, authenticated;
drop trigger if exists mark_lead_row on public.team_memberships;
create trigger mark_lead_row before insert on public.team_memberships
  for each row execute function private.mark_lead_row();

-- Runs as the caller on purpose: an API update keeps the stored mark, and only
-- the functions of this schema can change it.
create or replace function private.keep_lead_mark() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') then
    new.by_lead_role := old.by_lead_role;
  end if;
  return new;
end $$;
revoke all on function private.keep_lead_mark() from public, anon;
drop trigger if exists keep_lead_mark on public.team_memberships;
create trigger keep_lead_mark before update on public.team_memberships
  for each row execute function private.keep_lead_mark();

-- At the end of the transaction, because a save rewrites every role: only the
-- final one counts.
create or replace function private.lead_row_follows_role() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  r public.area_roles := case when tg_op = 'DELETE' then old else new end;
  v_level text;
  v_person uuid;
begin
  select ar.level into v_level from public.area_roles ar
   where ar.org_id = r.org_id and ar.user_id = r.user_id and ar.team_id = r.team_id;
  if v_level = 'responsible' then return null; end if;
  select pr.person_id into v_person from public.profiles pr
   where pr.org_id = r.org_id and pr.user_id = r.user_id;
  if v_person is null then return null; end if;
  if v_level is null then
    delete from public.team_memberships tm
     where tm.org_id = r.org_id and tm.team_id = r.team_id and tm.person_id = v_person and tm.by_lead_role;
  else
    update public.team_memberships tm set by_lead_role = false
     where tm.org_id = r.org_id and tm.team_id = r.team_id and tm.person_id = v_person and tm.by_lead_role;
  end if;
  return null;
end $$;
revoke all on function private.lead_row_follows_role() from public, anon, authenticated;
drop trigger if exists lead_row_follows_role on public.area_roles;
create constraint trigger lead_row_follows_role after insert or update of level or delete on public.area_roles
  deferrable initially deferred
  for each row execute function private.lead_row_follows_role();

create or replace function private.can_read_person_private(p_org uuid, p_person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and coalesce(
    private.can(p_org, 'administer')
    or private.is_program_responsible(p_org)
    or exists(
      select 1 from public.team_memberships tm
      join public.teams t on t.org_id = tm.org_id and t.id = tm.team_id and t.active
      join public.area_roles a on a.org_id = tm.org_id and a.team_id = tm.team_id
      where tm.org_id = p_org and tm.person_id = p_person and not tm.by_lead_role
        and a.user_id = auth.uid() and a.level = 'responsible'
        and private.is_member(p_org)
    ), false)
$$;

create or replace function private.can_manage_person(p_org uuid, p_person uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.my_person(p_org, p_person)
    or private.can(p_org, 'plan')
    or exists (
      select 1 from public.team_memberships tm
      where tm.org_id = p_org and tm.person_id = p_person and not tm.by_lead_role
        and private.can(p_org, 'assign', tm.team_id))
$$;
