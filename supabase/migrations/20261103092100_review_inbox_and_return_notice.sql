-- roles-programa slice 13 (S6) · Inbox of drafts waiting for approval, and the
-- internal notice the sender gets when the draft is returned.
-- Re-runnable (or replace): older tests replay every later migration.

-- Same body as slice 12 plus one notice to whoever sent the draft. One return is
-- one pending -> returned transition under the meeting row lock, so it creates
-- exactly one notice; a repeated return fails with «No pending review». The
-- notice carries title, date and the reason the publisher wrote for the sender,
-- never draft content. An account that is no longer approved gets none.
create or replace function public.return_meeting_review(p_meeting uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.meetings; r private.meeting_reviews; reason text = nullif(btrim(coalesce(p_reason, '')), '');
begin
  select * into m from public.meetings where id = p_meeting for update;
  if m.id is null or not (private.can(m.org_id, 'plan') and private.can(m.org_id, 'publish')) then
    raise exception 'Forbidden';
  end if;
  select * into r from private.meeting_reviews where meeting_id = m.id and status = 'pending';
  if r.meeting_id is null then raise exception 'No pending review'; end if;
  if reason is null or length(reason) > 500 then raise exception 'Invalid reason'; end if;
  update private.meeting_reviews set status = 'returned', returned_by = auth.uid(),
    returned_at = clock_timestamp(), return_reason = reason
  where meeting_id = m.id;
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select m.org_id, r.submitted_by, m.id, 'review_returned',
    jsonb_build_object('title', m.title, 'date', m.date::text, 'reason', reason)
  where exists (
    select 1 from public.memberships ms
    join public.profiles pr on pr.user_id = ms.user_id and pr.approved_at is not null
    where ms.org_id = m.org_id and ms.user_id = r.submitted_by and ms.status = 'approved');
end $$;

-- Drafts waiting for approval in an org, for whoever can publish (Responsable
-- de Programa, Admin). Returned reviews are not listed; publishing clears the row.
create or replace function public.list_pending_reviews(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_org is null or not (private.can(p_org, 'plan') and private.can(p_org, 'publish')) then
    raise exception 'Forbidden';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'meetingId', m.id, 'title', m.title, 'date', m.date::text,
      'submittedAt', r.submitted_at,
      'submittedBy', (select p.display_name from public.profiles p where p.user_id = r.submitted_by),
      'stale', m.version <> r.submitted_version)
      order by m.date, r.submitted_at)
    from private.meeting_reviews r join public.meetings m on m.id = r.meeting_id
    where r.org_id = p_org and r.status = 'pending'
      and m.status not in ('finished', 'cancelled')), '[]'::jsonb);
end $$;

revoke all on function public.return_meeting_review(uuid, text), public.list_pending_reviews(uuid) from public, anon;
grant execute on function public.return_meeting_review(uuid, text), public.list_pending_reviews(uuid) to authenticated;
