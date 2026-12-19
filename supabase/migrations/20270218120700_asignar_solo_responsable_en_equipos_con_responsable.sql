-- Asignar por rol, S3 (owner decision 18/12/2026): a team that has a Responsable
-- picks who serves in it. Coordinación (an org-wide `assign`, e.g. the
-- Responsable de Programa) no longer assigns people to the positions of such a
-- team; it keeps assigning where the team has no Responsable and in Programa.
-- Admin (a global `administer`) keeps the exception, and so does anyone who is
-- in the team.
--
-- «In the team» is private.in_team's meaning (20261117090000): an account with a
-- level in the team (area_roles, any level) or whose person is on the team
-- roster. «Has a Responsable» is an area_roles row with level 'responsible' on an
-- active team whose account is an approved member of the church.
--
-- What changes:
--   * private.team_has_responsible, private.user_in_team and
--     private.can_assign_in_team (new).
--   * The assignment checks of positions now ask private.can_assign_in_team:
--     staff_meeting_position, the insert/update policies of assignments for
--     position rows, decide_swap, and the
--     recipients of the «planner_swap_request» notice (nobody is told about a
--     decision they cannot take).
--   * get_meeting_staffing returns `canAssign` per team, so the screen hides
--     «Asignar» / «Reemplazar» from who the database would refuse.
--   Not touched on purpose: private.load_position, private.copy_meeting_staffing
--   and respond_availability (automatic load on «puedo», copying a meeting), and
--   private.can_staff_team: live replacements, the undo of the automatic load and
--   the recovery list stay open to Coordinación (owner decision 19/12/2026,
--   «Que los conserve»).
--   Reading (can_staff_meeting, read policies, swap_requests_read) is unchanged.
--
-- Nobody is backfilled and no data changes; existing assignments stay as they are.
--
-- Reversion: patch the same function texts back (`private.can(<org>,'assign',
-- <team>)`), restore the two policies, and drop
-- the three helpers.

-- A team "has a Responsable" only when that Responsable has an approved account: a
-- Responsable without account (a guest or a person Coordinación loaded) cannot pick
-- anyone, so Coordinación keeps assigning and keeps telling them what to do.
create or replace function private.team_has_responsible(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(
    select 1 from public.area_roles a
    join public.teams t on t.org_id = a.org_id and t.id = a.team_id
    join public.memberships m on m.org_id = a.org_id and m.user_id = a.user_id and m.status = 'approved'
    where a.org_id = p_org and a.team_id = p_team and a.level = 'responsible' and t.active)
$$;

-- private.in_team for any account, not only the caller.
create or replace function private.user_in_team(p_user uuid, p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.area_roles a where a.org_id = p_org and a.team_id = p_team and a.user_id = p_user)
    or exists(select 1 from public.profiles pr join public.team_memberships tm on tm.person_id = pr.person_id and tm.org_id = pr.org_id
              where pr.user_id = p_user and pr.org_id = p_org and tm.team_id = p_team)
$$;

-- The «only the team picks» rule for one account: Admin, a team without a
-- Responsable, or someone in the team.
create or replace function private.user_exempt_from_team_rule(p_user uuid, p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.permission_grants g
                where g.org_id = p_org and g.subject_user_id = p_user and g.permission = 'administer' and g.team_id is null)
    or not private.team_has_responsible(p_org, p_team)
    or private.user_in_team(p_user, p_org, p_team)
$$;

create or replace function private.can_assign_in_team(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.can(p_org, 'assign', p_team) and private.user_exempt_from_team_rule(auth.uid(), p_org, p_team), false)
$$;

revoke all on function private.team_has_responsible(uuid, uuid), private.user_in_team(uuid, uuid, uuid),
  private.user_exempt_from_team_rule(uuid, uuid, uuid), private.can_assign_in_team(uuid, uuid)
  from public, anon, authenticated;
-- The policies run as `authenticated` and call this one, like private.can.
grant execute on function private.can_assign_in_team(uuid, uuid) to authenticated;

-- staff_meeting_position: same body, the assign check now asks the team rule.
do $$
declare
  def text;
  needle constant text := $q$private.can(m.org_id,'assign',p.team_id)$q$;
begin
  def := pg_catalog.pg_get_functiondef('public.staff_meeting_position(uuid,integer,uuid,uuid,public.confirmation_status,timestamptz)'::regprocedure);
  if position($q$private.can_assign_in_team(m.org_id,p.team_id)$q$ in def) > 0 then
    return; -- already patched (the migration can run twice)
  end if;
  if (length(def) - length(replace(def, needle, ''))) <> length(needle) then
    raise exception 'staff_meeting_position: the assign check must appear exactly once';
  end if;
  execute replace(def, needle, $q$private.can_assign_in_team(m.org_id,p.team_id)$q$);
end $$;

-- decide_swap: the approval is a position assignment.
do $$
declare
  def text;
  needle constant text := $q$private.can(r.org_id, 'assign', r.team_id)$q$;
begin
  def := pg_catalog.pg_get_functiondef('public.decide_swap(uuid,boolean)'::regprocedure);
  if position($q$private.can_assign_in_team(r.org_id, r.team_id)$q$ in def) > 0 then
    return; -- already patched (the migration can run twice)
  end if;
  if (length(def) - length(replace(def, needle, ''))) <> length(needle) then
    raise exception 'decide_swap: the assign check must appear exactly once';
  end if;
  execute replace(def, needle, $q$private.can_assign_in_team(r.org_id, r.team_id)$q$);
end $$;

-- request_swap: tell only the planners who may decide (same rule as decide_swap).
do $$
declare
  def text;
  needle constant text := $q$or (g.permission = 'assign' and (g.team_id is null or g.team_id = p.team_id))))$q$;
begin
  def := pg_catalog.pg_get_functiondef('public.request_swap(uuid,uuid,text)'::regprocedure);
  if position($q$and private.user_exempt_from_team_rule(rcpt.user_id, m.org_id, p.team_id)$q$ in def) > 0 then
    return; -- already patched (the migration can run twice)
  end if;
  if (length(def) - length(replace(def, needle, ''))) <> length(needle) then
    raise exception 'request_swap: the recipients filter must appear exactly once';
  end if;
  execute replace(def, needle, needle || $q$
    and private.user_exempt_from_team_rule(rcpt.user_id, m.org_id, p.team_id)$q$);
end $$;

-- get_meeting_staffing: `canAssign` per team.
do $$
declare
  def text;
  needle constant text := $q$'name',t.name,'configure',$q$;
begin
  def := pg_catalog.pg_get_functiondef('public.get_meeting_staffing(uuid)'::regprocedure);
  if position($q$'canAssign',private.can_assign_in_team(m.org_id,t.id)$q$ in def) > 0 then
    return; -- already patched (the migration can run twice)
  end if;
  if (length(def) - length(replace(def, needle, ''))) <> length(needle) then
    raise exception 'get_meeting_staffing: the team header must appear exactly once';
  end if;
  execute replace(def, needle, $q$'name',t.name,'canAssign',private.can_assign_in_team(m.org_id,t.id),'configure',$q$);
end $$;

-- Row policies of assignments for position rows (second wall: direct writes are
-- already revoked from `authenticated`).
drop policy if exists insert_rows on public.assignments;
drop policy if exists update_rows on public.assignments;
create policy insert_rows on public.assignments for insert to authenticated
  with check ((position_id is null or exists(select 1 from public.meeting_required_positions p where p.id = assignments.position_id and private.can_assign_in_team(p.org_id, p.team_id)))
    and (block_id is null or private.block_can(block_id, 'assign')));
create policy update_rows on public.assignments for update to authenticated
  using ((position_id is null or exists(select 1 from public.meeting_required_positions p where p.id = assignments.position_id and private.can_assign_in_team(p.org_id, p.team_id)))
    and (block_id is null or private.block_can(block_id, 'assign')))
  with check ((position_id is null or exists(select 1 from public.meeting_required_positions p where p.id = assignments.position_id and private.can_assign_in_team(p.org_id, p.team_id)))
    and (block_id is null or private.block_can(block_id, 'assign')));
