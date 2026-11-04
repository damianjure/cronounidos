-- roles-programa slice 12 (S6) · «Enviar a revisión».
-- A Colabora who prepares the draft (no `publish`) sends it to review; whoever
-- holds `publish` (Responsable de Programa, Admin) publishes or returns it.
-- Review is all-or-nothing on the draft revision: participants and assignments
-- already live outside revisions (they hang off the meeting), so they are not
-- versioned or published apart.
-- publish_revision is NOT redefined: a trigger on meetings clears the review
-- whenever the published revision changes.

create table if not exists private.meeting_reviews (
  meeting_id uuid primary key references public.meetings(id) on delete cascade,
  org_id uuid not null references public.organizations(id),
  status text not null check (status in ('pending', 'returned')),
  revision_id uuid references public.meeting_revisions(id),
  submitted_version integer not null,
  submitted_by uuid not null references auth.users(id),
  submitted_at timestamptz not null default clock_timestamp(),
  returned_by uuid references auth.users(id),
  returned_at timestamptz,
  return_reason text check (return_reason is null or length(return_reason) between 1 and 500)
);
create index if not exists meeting_reviews_org on private.meeting_reviews(org_id, status);
alter table private.meeting_reviews enable row level security;
revoke all on private.meeting_reviews from public, anon, authenticated;

create or replace function private.clear_meeting_review() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.meeting_reviews where meeting_id = new.id;
  return null;
end $$;
revoke all on function private.clear_meeting_review() from public, anon, authenticated;
drop trigger if exists meetings_clear_review on public.meetings;
create trigger meetings_clear_review
  after update of published_revision_id on public.meetings
  for each row when (new.published_revision_id is distinct from old.published_revision_id)
  execute function private.clear_meeting_review();

-- Re-runnable on purpose (if not exists / or replace): older slice tests replay
-- every later migration.

-- Publishers of an org: Admin, or org-wide plan + publish. Approved accounts only.
create or replace function private.review_recipients(p_org uuid, p_actor uuid)
returns table (user_id uuid)
language sql stable security definer set search_path = '' as $$
  select distinct g.subject_user_id
  from public.permission_grants g
  join public.memberships ms
    on ms.org_id = g.org_id and ms.user_id = g.subject_user_id and ms.status = 'approved'
  join public.profiles pr
    on pr.user_id = g.subject_user_id and pr.approved_at is not null
  where g.org_id = p_org and g.team_id is null
    and (g.permission = 'administer'
      or (g.permission = 'publish' and exists (
        select 1 from public.permission_grants p
        where p.org_id = g.org_id and p.subject_user_id = g.subject_user_id
          and p.permission = 'plan' and p.team_id is null)))
    and g.subject_user_id is distinct from p_actor
$$;
revoke all on function private.review_recipients(uuid, uuid) from public, anon, authenticated;

create or replace function public.submit_meeting_for_review(p_meeting uuid, p_expected_version integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare m public.meetings; existing private.meeting_reviews;
begin
  select * into m from public.meetings where id = p_meeting for update;
  if m.id is null or not private.editor_allowed(m.org_id) then raise exception 'Forbidden'; end if;
  if m.version <> p_expected_version then raise exception 'Version conflict'; end if;
  if m.status in ('finished', 'cancelled') then raise exception 'Meeting closed'; end if;
  if m.draft_revision_id is null then raise exception 'Draft revision required'; end if;
  select * into existing from private.meeting_reviews where meeting_id = m.id;
  if existing.status = 'pending' then
    -- Idempotent: keep who sent it and when, refresh which version it covers.
    update private.meeting_reviews set revision_id = m.draft_revision_id, submitted_version = m.version
    where meeting_id = m.id;
  else
    insert into private.meeting_reviews(meeting_id, org_id, status, revision_id, submitted_version, submitted_by)
    values (m.id, m.org_id, 'pending', m.draft_revision_id, m.version, auth.uid())
    on conflict (meeting_id) do update set status = 'pending', revision_id = excluded.revision_id,
      submitted_version = excluded.submitted_version, submitted_by = excluded.submitted_by,
      submitted_at = clock_timestamp(), returned_by = null, returned_at = null, return_reason = null;
    -- One grouped notice per publisher and meeting while the earlier one is unread.
    -- Title and date only: never notes or draft content.
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    select m.org_id, r.user_id, m.id, 'review_pending',
      jsonb_build_object('title', m.title, 'date', m.date::text)
    from private.review_recipients(m.org_id, auth.uid()) r
    where not exists (
      select 1 from public.assignment_notifications n
      where n.user_id = r.user_id and n.meeting_id = m.id
        and n.kind = 'review_pending' and n.read_at is null);
  end if;
  return jsonb_build_object('status', 'pending');
end $$;

create or replace function public.return_meeting_review(p_meeting uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.meetings; reason text = nullif(btrim(coalesce(p_reason, '')), '');
begin
  select * into m from public.meetings where id = p_meeting for update;
  if m.id is null or not (private.can(m.org_id, 'plan') and private.can(m.org_id, 'publish')) then
    raise exception 'Forbidden';
  end if;
  if not exists (select 1 from private.meeting_reviews where meeting_id = m.id and status = 'pending') then
    raise exception 'No pending review';
  end if;
  if reason is null or length(reason) > 500 then raise exception 'Invalid reason'; end if;
  update private.meeting_reviews set status = 'returned', returned_by = auth.uid(),
    returned_at = clock_timestamp(), return_reason = reason
  where meeting_id = m.id;
end $$;

create or replace function public.get_meeting_review(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; r private.meeting_reviews;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.editor_allowed(m.org_id) then raise exception 'Forbidden'; end if;
  select * into r from private.meeting_reviews where meeting_id = m.id;
  if r.meeting_id is null then return null; end if;
  return jsonb_build_object(
    'status', r.status,
    'submittedAt', r.submitted_at,
    'submittedBy', (select p.display_name from public.profiles p where p.user_id = r.submitted_by),
    'stale', m.version <> r.submitted_version,
    'returnReason', r.return_reason,
    'returnedAt', r.returned_at);
end $$;

revoke all on function public.submit_meeting_for_review(uuid, integer),
  public.return_meeting_review(uuid, text), public.get_meeting_review(uuid) from public, anon;
grant execute on function public.submit_meeting_for_review(uuid, integer),
  public.return_meeting_review(uuid, text), public.get_meeting_review(uuid) to authenticated;
