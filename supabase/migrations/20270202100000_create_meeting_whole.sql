-- UX por rol 1b (design approved 13/12/2026): a single meeting is created whole
-- or not at all, and one attempt never creates two.
-- The app used to create the meeting, copy the template tasks and save the
-- teams in separate calls, so a failure or a lost answer left half a meeting.
-- Additive: no existing function changes.
-- Reverse: drop function public.create_meeting_whole(uuid, uuid, jsonb, uuid,
-- uuid, boolean, uuid[], boolean, jsonb, text); drop function
-- public.meeting_create_done(uuid, uuid); drop table
-- private.meeting_create_receipts;

-- One row per attempt, private to whoever made it. No contact data: only a
-- fingerprint of what was asked and the meeting it produced.
create table private.meeting_create_receipts (
  org_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  fingerprint text not null,
  meeting_id uuid,
  created_at timestamptz not null default now(),
  primary key (org_id, actor_id, request_id),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id)
    on delete set null (meeting_id)
);
create index meeting_create_receipts_meeting
  on private.meeting_create_receipts(org_id, meeting_id);
alter table private.meeting_create_receipts enable row level security;
revoke all on private.meeting_create_receipts from public, anon, authenticated;

-- Every step is the function that already does it, so permissions and rules are
-- theirs. The order matters: copy_template_area_prep only accepts version 1 and
-- set_meeting_teams raises it.
create function public.create_meeting_whole(
  p_org uuid, p_request uuid, p_metadata jsonb, p_template uuid default null,
  p_base uuid default null, p_force boolean default false, p_teams uuid[] default '{}',
  p_copy_indications boolean default true, p_past_due jsonb default null,
  p_series_name text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  receipt private.meeting_create_receipts;
  fresh boolean;
  print text;
  metadata jsonb := p_metadata;
  series text := nullif(btrim(coalesce(p_series_name, '')), '');
  snapshot jsonb;
  mid uuid;
  existing text;
begin
  if auth.uid() is null or not private.editor_allowed(p_org) then raise exception 'Forbidden'; end if;
  if p_request is null or p_teams is null or jsonb_typeof(p_metadata) is distinct from 'object' then
    raise exception 'Invalid input';
  end if;
  -- p_force is a confirmation, not part of what was chosen: the same attempt
  -- may answer «Crear otra reunión».
  print := encode(sha256(convert_to(jsonb_build_object(
    'metadata', p_metadata, 'template', p_template, 'base', p_base,
    'teams', (select coalesce(jsonb_agg(distinct t), '[]') from unnest(p_teams) t),
    'indications', p_copy_indications, 'pastDue', p_past_due, 'series', series
  )::text, 'utf8')), 'hex');

  -- This block is one savepoint: a possible duplicate leaves through it and
  -- takes the receipt and the new series with it.
  begin
    -- A parallel call with the same attempt waits here for the first one.
    insert into private.meeting_create_receipts(org_id, actor_id, request_id, fingerprint)
      values (p_org, auth.uid(), p_request, print)
      on conflict do nothing returning true into fresh;
    select * into receipt from private.meeting_create_receipts
      where org_id = p_org and actor_id = auth.uid() and request_id = p_request for update;
    if receipt.fingerprint is distinct from print then raise exception 'Retry input changed'; end if;
    if fresh is null then
      if receipt.meeting_id is null then raise exception 'Receipt unavailable'; end if;
      return jsonb_build_object('duplicate', false, 'meetingId', receipt.meeting_id);
    end if;

    if series is not null then
      metadata := jsonb_set(metadata, '{seriesId}',
        to_jsonb(public.find_or_create_series(p_org, series)));
    end if;
    if p_base is null then
      snapshot := public.create_editor_meeting(p_org, metadata, p_template);
    else
      snapshot := public.create_meeting_from_base(p_org, p_base, metadata, p_template, p_force);
      if (snapshot ->> 'duplicate')::boolean then
        raise exception using errcode = 'CR001', message = 'Possible duplicate',
          detail = snapshot ->> 'meetingId';
      end if;
    end if;
    mid := (snapshot ->> 'meetingId')::uuid;
    if p_template is not null then
      perform public.copy_template_area_prep(mid, p_template, p_copy_indications, p_past_due);
    end if;
    if cardinality(p_teams) > 0 then
      perform public.set_meeting_teams(
        mid, (select m.version from public.meetings m where m.id = mid), p_teams);
    end if;
    update private.meeting_create_receipts set meeting_id = mid
      where org_id = p_org and actor_id = auth.uid() and request_id = p_request;
  exception when sqlstate 'CR001' then
    get stacked diagnostics existing = pg_exception_detail;
    return jsonb_build_object('duplicate', true, 'meetingId', existing);
  end;
  return jsonb_build_object('duplicate', false, 'meetingId', mid);
end $$;

-- After a lost answer the new meeting itself shows up as a time clash. The app
-- asks this before warning, only about the caller's own attempt.
create function public.meeting_create_done(p_org uuid, p_request uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and private.editor_allowed(p_org) and exists (
    select 1 from private.meeting_create_receipts r
    where r.org_id = p_org and r.actor_id = auth.uid() and r.request_id = p_request
      and r.meeting_id is not null)
$$;

revoke all on function
  public.create_meeting_whole(uuid, uuid, jsonb, uuid, uuid, boolean, uuid[], boolean, jsonb, text),
  public.meeting_create_done(uuid, uuid)
  from public, anon, authenticated;
grant execute on function
  public.create_meeting_whole(uuid, uuid, jsonb, uuid, uuid, boolean, uuid[], boolean, jsonb, text),
  public.meeting_create_done(uuid, uuid)
  to authenticated;
