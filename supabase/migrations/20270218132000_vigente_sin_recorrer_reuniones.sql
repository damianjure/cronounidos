-- Speed only: the same answer, looking at one meeting instead of all of them
-- (26/12/2026).
--
-- `private.confirmation_current` says whether an assignment still asks for an
-- answer. It joined the assignment with `meetings` and asked `is_member` on that
-- table, so Postgres could ask it for every meeting before matching the one of
-- the assignment: 1,761 questions to list the 20 people of one meeting. The
-- assignment and its meeting are now found first, and the permissions are asked
-- once, about that row. Same conditions, owner, grants and volatility.
--
-- Used by get_meeting_confirmations, get_live_snapshot, confirmation_meetings,
-- respond_assignments and serves_in_live.
--
-- Reverse: recreate the function as it was before this file.

create or replace function private.confirmation_current(p_assignment uuid) returns boolean
language sql stable security definer set search_path = '' as $$
 with target as materialized (
   select a.id, a.position_id, a.block_id, m.org_id,
     m.published_revision_id, m.draft_revision_id,
     coalesce(p.team_id, a.team_id, anchor.team_id) as team_id
   from public.assignments a
   join public.meetings m on m.id = a.meeting_id
   left join public.meeting_required_positions p on p.id = a.position_id
   left join public.meeting_blocks anchor on anchor.id = a.block_id
   where a.id = p_assignment and a.replaced_by_id is null
     and m.status not in ('finished', 'cancelled')
 )
 select exists(
   select 1 from target t
   where private.is_member(t.org_id)
     and (t.published_revision_id is not null
       or private.can(t.org_id, 'plan', t.team_id))
     and (t.position_id is not null or exists(
       select 1 from public.meeting_blocks b
       where b.revision_id = coalesce(t.published_revision_id, t.draft_revision_id)
         and (b.id = t.block_id or exists(
           select 1 from public.block_assignment_links l
           where l.block_id = b.id and l.assignment_id = t.id))
     ))
 )
$$;
