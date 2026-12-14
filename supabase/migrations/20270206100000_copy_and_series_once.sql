-- Copying a meeting and repeating it every week get the guarantee that
-- create_meeting_whole (20270202100000) gave a single one: the same attempt,
-- after a lost answer or a second tap, never creates again. Additive.
-- Reverse: drop function public.copy_meeting_once(uuid, uuid, uuid, jsonb,
-- jsonb); drop function public.create_meeting_series_once(uuid, uuid, jsonb,
-- uuid, date[], boolean, uuid, uuid[], text); drop function
-- private.meeting_attempt(uuid, uuid, jsonb).

-- Claims the attempt. Null when it is new; otherwise the meeting it made.
create function private.meeting_attempt(p_org uuid, p_request uuid, p_input jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  receipt private.meeting_create_receipts;
  fresh boolean;
  print text := encode(sha256(convert_to(p_input::text, 'utf8')), 'hex');
begin
  -- A parallel call with the same attempt waits here for the first one.
  insert into private.meeting_create_receipts(org_id, actor_id, request_id, fingerprint)
    values (p_org, auth.uid(), p_request, print)
    on conflict do nothing returning true into fresh;
  if fresh then return null; end if;
  select * into receipt from private.meeting_create_receipts
    where org_id = p_org and actor_id = auth.uid() and request_id = p_request;
  if receipt.fingerprint is distinct from print then raise exception 'Retry input changed'; end if;
  if receipt.meeting_id is null then raise exception 'Receipt unavailable'; end if;
  return receipt.meeting_id;
end $$;
revoke all on function private.meeting_attempt(uuid, uuid, jsonb) from public, anon, authenticated;

create function public.copy_meeting_once(
  p_org uuid, p_request uuid, p_source uuid, p_metadata jsonb, p_options jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare mid uuid;
begin
  if auth.uid() is null or not private.editor_allowed(p_org)
    or not exists (select 1 from public.meetings where id = p_source and org_id = p_org) then
    raise exception 'Forbidden';
  end if;
  if p_request is null then raise exception 'Invalid input'; end if;
  mid := private.meeting_attempt(p_org, p_request, jsonb_build_object(
    'copy', p_source, 'metadata', p_metadata, 'options', p_options));
  if mid is null then
    mid := (public.duplicate_editor_meeting(p_source, p_metadata, p_options) ->> 'meetingId')::uuid;
    update private.meeting_create_receipts set meeting_id = mid
      where org_id = p_org and actor_id = auth.uid() and request_id = p_request;
  end if;
  return jsonb_build_object('meetingId', mid);
end $$;

-- Returns the first date's meeting; the new series name goes in or out with it.
create function public.create_meeting_series_once(
  p_org uuid, p_request uuid, p_metadata jsonb, p_template uuid, p_dates date[],
  p_copy_indications boolean default true, p_base uuid default null,
  p_teams uuid[] default '{}', p_series_name text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  mid uuid;
  metadata jsonb := p_metadata;
  series text := nullif(btrim(coalesce(p_series_name, '')), '');
begin
  if auth.uid() is null or not private.editor_allowed(p_org) then raise exception 'Forbidden'; end if;
  if p_request is null or p_teams is null or jsonb_typeof(p_metadata) is distinct from 'object' then
    raise exception 'Invalid input';
  end if;
  mid := private.meeting_attempt(p_org, p_request, jsonb_build_object(
    'metadata', p_metadata, 'template', p_template, 'dates', p_dates, 'base', p_base,
    'teams', (select coalesce(jsonb_agg(distinct t), '[]') from unnest(p_teams) t),
    'indications', p_copy_indications, 'series', series));
  if mid is null then
    if series is not null then
      metadata := jsonb_set(metadata, '{seriesId}', to_jsonb(public.find_or_create_series(p_org, series)));
    end if;
    mid := (public.create_usual_meeting_series(
      p_org, metadata, p_template, p_dates, p_copy_indications, p_base, p_teams))[1];
    update private.meeting_create_receipts set meeting_id = mid
      where org_id = p_org and actor_id = auth.uid() and request_id = p_request;
  end if;
  return jsonb_build_object('meetingId', mid);
end $$;

revoke all on function
  public.copy_meeting_once(uuid, uuid, uuid, jsonb, jsonb),
  public.create_meeting_series_once(uuid, uuid, jsonb, uuid, date[], boolean, uuid, uuid[], text)
  from public, anon, authenticated;
grant execute on function
  public.copy_meeting_once(uuid, uuid, uuid, jsonb, jsonb),
  public.create_meeting_series_once(uuid, uuid, jsonb, uuid, date[], boolean, uuid, uuid[], text)
  to authenticated;
