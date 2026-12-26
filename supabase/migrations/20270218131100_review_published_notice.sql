-- Whoever sent a draft to review is told when somebody else publishes it
-- (owner decision 26/12/2026). Same trigger as before (meetings_clear_review):
-- the review row still goes away when its draft is published; if there was one,
-- its sender gets one in-app notice with title, date and time. No mail: no mail
-- trigger reacts to this kind. An account that is no longer approved gets none.
-- apply_live_changes can publish one draft and leave a later one. If the one under
-- review is the later one it is still waiting: its review stays, and moves with
-- the version so it does not read as edited after being sent.
-- Reverse: put back private.clear_meeting_review from 20261103091900.
-- Re-runnable.
create or replace function private.clear_meeting_review() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r private.meeting_reviews;
begin
  if new.draft_revision_id is not null and not exists (
    select 1 from private.meeting_reviews w
    where w.meeting_id = new.id and w.revision_id = new.published_revision_id) then
    update private.meeting_reviews set submitted_version = new.version
    where meeting_id = new.id and submitted_version = old.version;
    return null;
  end if;
  delete from private.meeting_reviews where meeting_id = new.id returning * into r;
  if r.meeting_id is null or new.published_revision_id is null
    or auth.uid() is null or r.submitted_by = auth.uid() then
    return null;
  end if;
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select new.org_id, r.submitted_by, new.id, 'review_published',
    jsonb_build_object('title', coalesce(v.title, new.title),
      'date', coalesce(v.local_date, new.date)::text,
      'time', to_char(coalesce(v.start_local_time, new.start_local_time), 'HH24:MI'))
  from public.memberships ms
  join public.profiles pr on pr.user_id = ms.user_id and pr.approved_at is not null
  left join public.meeting_revisions v on v.id = new.published_revision_id
  where ms.org_id = new.org_id and ms.user_id = r.submitted_by and ms.status = 'approved';
  return null;
end $$;
revoke all on function private.clear_meeting_review() from public, anon, authenticated;

-- It expires like «Te devolvieron el borrador», 48 h after the meeting closes.
do $do$
declare d text; n text;
begin
  d := pg_get_functiondef('private.expire_operational_notices(timestamptz)'::regprocedure);
  if position('''review_published''' in d) > 0 then return; end if;
  n := replace(d, '''review_returned''', '''review_returned'', ''review_published''');
  if n = d then raise exception 'expire_operational_notices patch did not apply'; end if;
  execute n;
end $do$;
revoke all on function private.expire_operational_notices(timestamptz) from public, anon, authenticated;
