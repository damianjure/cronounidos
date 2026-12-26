-- «Mi servicio» lists every current turn of the person (owner, 26/12/2026).
--
-- The screen read public.assignments and decided by itself whether a turn given
-- by activity was still in the published program, from two tables. Whoever sees
-- the previous versions but cannot assign (someone who plans, or an Integrante
-- in a rehearsal of their own team) reads the old activity and not the link to
-- the current one (public.block_assignment_links asks for `assign`), so after
-- publishing again their date disappeared, past or next.
--
-- public.my_service_dates(p_org) answers that in the database:
--   1. The person comes from auth.uid() (private.my_person_id), never from the
--      client: nobody can ask for someone else's dates. Only approved members;
--      anon has no grant.
--   2. A turn counts with the rule of private.notice_visible_assignments: not
--      replaced, and by position or by an activity of the published version.
--   3. Which meetings: the ones the policy read_rows of public.meetings already
--      lets them open. Published or finished; no drafts or cancelled ones.
-- One row per assignment, with the answer. What is past, what comes next and
-- how to join repeated meetings stays in src/lib/mi-servicio.ts.
--
-- The policy of block_assignment_links is not widened on purpose: the agenda
-- embeds it to say who is in charge, and would show a partial list.
--
-- Goes before the app, which calls it. Additive; no stored data changes.
-- Reversal: drop function public.my_service_dates(uuid);
create or replace function public.my_service_dates(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid; agenda boolean;
begin
  if not private.is_member(p_org) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  me := private.my_person_id(p_org);
  if me is null then return '[]'::jsonb; end if;
  agenda := private.can(p_org, 'plan') or private.can(p_org, 'read_agenda');
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', m.id,
      'title', coalesce(r.title, m.title),
      'date', coalesce(r.local_date, m.date),
      'startsAt', r.scheduled_start,
      'finished', m.status = 'finished',
      'status', a.status) order by a.id), '[]'::jsonb)
    from public.assignments a
    join public.meetings m on m.id = a.meeting_id and m.org_id = a.org_id
    join public.meeting_revisions r on r.id = m.published_revision_id
    where a.org_id = p_org and a.person_id = me and a.replaced_by_id is null
      and m.status in ('published', 'finished')
      and case
        when m.parent_meeting_id is not null then private.program_ok(m.id)
        when m.owner_team_id is null then agenda
        else private.rehearsal_ok(m.id) end
      and (a.position_id is not null or exists (
        select 1 from public.meeting_blocks b
        where b.revision_id = m.published_revision_id
          and (b.id = a.block_id or exists (
            select 1 from public.block_assignment_links l
            where l.block_id = b.id and l.assignment_id = a.id)))));
end $$;
revoke all on function public.my_service_dates(uuid) from public, anon;
grant execute on function public.my_service_dates(uuid) to authenticated;
