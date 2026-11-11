-- V2 stage 2 · a Responsable de equipo can READ the whole draft of a meeting,
-- without editing or publishing it.
--
-- Drafts stay invisible to row-level security for everyone without `plan`
-- (private.revision_visible is unchanged): the new access is one read-only function
-- that returns the same snapshot the editor gets. Saving and publishing keep their
-- own gates (private.editor_allowed / plan). Pastor reading the draft is part of
-- the hidden-preacher stage, not of this one.

create or replace function private.is_team_responsible(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_member(p_org) and exists(
    select 1 from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id
    where a.org_id = p_org and a.user_id = auth.uid() and a.level = 'responsible' and t.active)
$$;
revoke all on function private.is_team_responsible(uuid) from public, anon;
grant execute on function private.is_team_responsible(uuid) to authenticated;

create function public.get_draft_snapshot(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare org uuid;
begin
  select org_id into org from public.meetings where id = p_meeting;
  if org is null or auth.uid() is null
     or not (private.editor_allowed(org) or private.is_team_responsible(org)) then
    raise exception 'Forbidden';
  end if;
  return private.editor_snapshot(p_meeting);
end $$;
revoke all on function public.get_draft_snapshot(uuid) from public, anon;
grant execute on function public.get_draft_snapshot(uuid) to authenticated;
