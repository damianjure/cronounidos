-- V2 etapa 1 (S3): a draft that changed after it was sent to review cannot be
-- published while that review is still pending; the sender has to send it again.
--
-- Effective definitions, read with pg_get_functiondef after replaying every
-- migration: publish_revision is 20261014042412_meeting_editor.sql plus the
-- text patches of 20261016024704_repair_sprint2_contracts.sql (null-safe
-- version guard) and 20261103090200_publish_permission_enforced.sql
-- (`publish` guard). publish_editor_snapshot is the one from
-- 20261014042412_meeting_editor.sql, unchanged since. Both are redefined here
-- in full, keeping every earlier guard, and add only the review check.
-- Grants are kept by CREATE OR REPLACE.
--
-- Stale = the pending review covers another version than the one the
-- publisher is publishing. publish_revision is called with the current version
-- by direct callers. publish_editor_snapshot saves first (version + 1) and then
-- publishes, so it compares the review with the version the publisher loaded
-- (p_expected_version), and moves the review to the version it just saved
-- before publishing (the publisher's own save in the same call is theirs).
-- No pending review (none, or returned) => nothing changes.

create or replace function public.publish_revision(p_meeting uuid,p_revision uuid,p_expected_version integer) returns void language plpgsql security definer set search_path='' as $$
declare m public.meetings; r public.meeting_revisions;begin
 select * into m from public.meetings where id=p_meeting for update;
 if m.id is null or not private.can(m.org_id,'plan') then raise exception 'Forbidden';end if;
 if not private.can(m.org_id,'publish') then raise exception 'Publish permission required';end if;
 if (p_expected_version is null or m.version<>p_expected_version) then raise exception 'Version conflict';end if;
 if m.status in ('finished','cancelled') then raise exception 'Meeting closed';end if;
 select * into r from public.meeting_revisions where id=p_revision and meeting_id=m.id and published_at is null;
 if r.id is null then raise exception 'Draft revision required';end if;
 if m.draft_revision_id is not null and m.draft_revision_id<>r.id then raise exception 'Draft revision required';end if;
 if exists(select 1 from private.meeting_reviews w where w.meeting_id=m.id and w.status='pending' and w.submitted_version<>m.version) then raise exception 'Review out of date';end if;
 insert into public.assignment_events(org_id,assignment_id,event,actor_user_id,details_json)
 select m.org_id,a.id,'removed_from_published_plan',auth.uid(),jsonb_build_object('previous_revision',m.published_revision_id,'revision',r.id)
 from public.assignments a where a.meeting_id=m.id
 and exists(select 1 from public.meeting_blocks b where b.revision_id=m.published_revision_id and (a.block_id=b.id or exists(select 1 from public.block_assignment_links l where l.assignment_id=a.id and l.block_id=b.id)))
 and not exists(select 1 from public.meeting_blocks b where b.revision_id=r.id and (a.block_id=b.id or exists(select 1 from public.block_assignment_links l where l.assignment_id=a.id and l.block_id=b.id)));
 update public.meeting_revisions set published_at=now() where id=r.id;
 update public.meetings set published_revision_id=r.id,draft_revision_id=null,status='published',version=version+1,
 title=coalesce(r.title,m.title),date=coalesce(r.local_date,m.date),start_local_time=coalesce(r.start_local_time,m.start_local_time),timezone=r.timezone,
 meeting_type_id=case when r.title is null then m.meeting_type_id else r.meeting_type_id end,series_id=case when r.title is null then m.series_id else r.series_id end where id=m.id;
 end
$$;

create or replace function public.publish_editor_snapshot(p_meeting uuid,p_expected_version integer,p_metadata jsonb,p_blocks jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare snapshot jsonb;begin
 snapshot=public.save_editor_snapshot(p_meeting,p_expected_version,p_metadata,p_blocks);
 -- Permission first: a drafter without `publish` must not learn about a pending review.
 if not private.can((select org_id from public.meetings where id=p_meeting),'publish') then raise exception 'Publish permission required';end if;
 if exists(select 1 from private.meeting_reviews w where w.meeting_id=p_meeting and w.status='pending' and w.submitted_version is distinct from p_expected_version) then raise exception 'Review out of date';end if;
 update private.meeting_reviews set submitted_version=(snapshot->>'version')::integer where meeting_id=p_meeting and status='pending';
 perform public.publish_revision(p_meeting,(snapshot->>'revisionId')::uuid,(snapshot->>'version')::integer);
 return private.editor_snapshot(p_meeting);end
$$;
