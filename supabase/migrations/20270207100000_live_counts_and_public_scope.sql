-- UX audit 14/12/2026, findings V02 and F14.
--
-- V02 · «Antes de empezar» in the live console counted every assignment of the
-- meeting, so a published meeting with a draft counted people twice (its copy
-- in the draft too). It now counts with private.confirmation_current, the same
-- revision rule as «Personas» (which also filters by what each person may
-- confirm): the published program, plus the meeting's posts.
-- Patches the live definition of get_live_snapshot; nothing else in it changes.
--
-- F14 · public_meeting_header and public_meeting_place answered for a published
-- team rehearsal or parallel program when called with its exact id. They now
-- follow public_agenda and public_now: only general, main meetings.
--
-- Additive: no data changes; create or replace keeps owners and grants.
-- Reversion: in get_live_snapshot put `a.replaced_by_id is null` back in place
-- of `private.confirmation_current(a.id)` (two counts); restore the two public
-- bodies from 20270101100000 and 20261219090000 with `create or replace`
-- (dropping them would lose their grants).
do $$
declare definition text; old_text text := 'from public.assignments a where a.meeting_id=m.id and a.replaced_by_id is null and a.status';
begin
  definition := pg_catalog.pg_get_functiondef('public.get_live_snapshot(uuid)'::regprocedure);
  if (length(definition) - length(replace(definition, old_text, ''))) / length(old_text) <> 2 then
    raise exception 'Expected the two confirmation counts in get_live_snapshot';
  end if;
  execute replace(definition, old_text, 'from public.assignments a where a.meeting_id=m.id and private.confirmation_current(a.id) and a.status');
end $$;

create or replace function public.public_meeting_header(p_meeting uuid)
returns table(church text, title text, series text)
language sql stable security definer set search_path = '' as $$
  select o.name, r.title, s.title
    from public.meetings m
    join public.meeting_revisions r on r.id = m.published_revision_id and r.meeting_id = m.id
    join public.organizations o on o.id = m.org_id
    left join public.series s on s.id = r.series_id and s.org_id = r.org_id
   where m.id = p_meeting and m.owner_team_id is null and m.parent_meeting_id is null
     and m.status = 'published' and r.published_at is not null
$$;

create or replace function public.public_meeting_place(p_meeting uuid) returns text
language sql stable security definer set search_path = '' as $$
  select o.address
    from public.meetings m
    join public.meeting_revisions r on r.id = m.published_revision_id and r.meeting_id = m.id
    join public.organizations o on o.id = m.org_id
   where m.id = p_meeting and m.owner_team_id is null and m.parent_meeting_id is null
     and m.status = 'published' and r.published_at is not null
$$;
