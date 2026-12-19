-- Asignar por rol (S2/S4): the open posts a team's own people can fill in a
-- meeting that was never published.
--
-- Inicio reads the coverage matrix, which hides a draft from anyone who cannot
-- plan. So a Responsable de Música whom Coordinación asked for a post in a draft
-- never saw it. This function answers only for the caller: posts of required
-- priority with nobody holding them, in meetings still not published and not
-- closed, of teams where the caller belongs AND may assign (private.can_assign_in_team
-- and read_people). Coordinación and Admin outside the team get nothing from it:
-- they have their own screens.
--
-- Read only. No data changes, nobody is backfilled. «requestedBy» is the sender of
-- the latest pending request to that team for the meeting, or null.
--
-- get_meeting_staffing also says the day of the meeting (published revision, else the
-- draft one, else the meeting row). The staffing-only screen had no day, so the
-- sheet asked for a reason to assign someone who marked themselves unavailable.
-- Patched in place, keeping the rest of the function; a title and a date add nothing
-- the caller could not already read through the same guard.
--
-- Reversion: drop function public.list_my_open_posts(uuid); patch get_meeting_staffing
-- back by removing the `'date',...` pair after `'closed',...`.

create or replace function public.list_my_open_posts(p_org uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'meetingId', m.id,
    'title', m.title,
    'date', to_char(coalesce(rev.local_date, m.date), 'YYYY-MM-DD'),
    'teamId', t.id,
    'teamName', t.name,
    'positionId', p.id,
    'role', r.name,
    'priority', p.priority,
    'requestedBy', (
      select private.person_label(q.org_id, q.sender_user)
        from public.meeting_requests q
       where q.org_id = m.org_id and q.meeting_id = m.id and q.to_team = t.id and q.state = 'pending'
       order by q.created_at desc limit 1)
  ) order by coalesce(rev.local_date, m.date), m.id, r.name, p.quantity_index), '[]'::jsonb)
  from public.meeting_required_positions p
  join public.meetings m on m.id = p.meeting_id and m.org_id = p.org_id
  join public.teams t on t.id = p.team_id and t.org_id = p.org_id
  join public.roles r on r.id = p.role_id and r.org_id = p.org_id
  left join public.meeting_revisions rev on rev.id = m.draft_revision_id
  where p.org_id = p_org
    and private.is_member(p_org)
    and m.published_revision_id is null
    and m.status not in ('finished', 'cancelled')
    and t.active
    and p.priority <> 'optional'
    and not exists (select 1 from public.assignments a where a.position_id = p.id and a.replaced_by_id is null)
    and private.user_in_team(auth.uid(), p_org, t.id)
    and private.can_assign_in_team(p_org, t.id)
    and private.can(p_org, 'read_people', t.id)
$$;

revoke all on function public.list_my_open_posts(uuid) from public, anon;
grant execute on function public.list_my_open_posts(uuid) to authenticated;

do $$
declare
  def text;
  needle constant text := $q$'closed',m.status in ('finished','cancelled'),$q$;
begin
  def := pg_catalog.pg_get_functiondef('public.get_meeting_staffing(uuid)'::regprocedure);
  if position($q$'date',to_char(coalesce((select rv.local_date$q$ in def) > 0 then
    return; -- already patched
  end if;
  if (length(def) - length(replace(def, needle, ''))) <> length(needle) then
    raise exception 'get_meeting_staffing: the closed key must appear exactly once';
  end if;
  execute replace(def, needle, needle ||
    $q$'date',to_char(coalesce((select rv.local_date from public.meeting_revisions rv where rv.id=coalesce(m.published_revision_id,m.draft_revision_id)),m.date),'YYYY-MM-DD'),$q$);
end $$;
