-- E15 T6 · changes to the program while the live meeting runs (acta L1087-1116).
--   * «Enviar cambios al vivo» (Administración / Responsable de Programa, i.e.
--     private.can_lead_live) stores the newest saved draft as the PENDING
--     revision of the live. It changes neither meetings.published_revision_id
--     nor meeting_live_state.revision_id: teams and the public agenda keep
--     seeing the previous program. Sending again replaces the pending revision
--     (one grouped view); a draft equal to the live revision withdraws it.
--   * «Aplicar cambios» is done by whoever CONTROLS the live now. It publishes
--     the pending revision and moves the live to it in one transaction, keeping
--     what already ran: block/part executions are re-pointed to the new
--     revision's blocks by client_key (block ids change on every save). Changes
--     to the current activity are applied only if asked for separately; without
--     that, its name, duration and kind stay as it is running (its other
--     content — notes, parts, songs — still comes from the new revision).
--     An activity removed by the changes that is the current one needs that
--     confirmation too; with it, the live is left with no current activity.
--   * private.live_change_events is the history (sent / withdrawn / applied).
-- Known limits (T6 review): a draft that only changes the meeting's own title /
-- date / time is not counted as a difference (it is still copied to the
-- meeting when other changes are applied); executions of blocks removed by the
-- changes stay tied to the old revision; the activity names in the summary are
-- visible to anyone with operate_live.
-- guard_started_meeting is NOT redefined: apply moves the live first, then the
-- meeting, so the guard sees both equal. Publishing the old way stays refused.

create table private.live_pending_changes(
  meeting_id uuid primary key references public.meetings(id),
  revision_id uuid not null references public.meeting_revisions(id),
  sent_by uuid not null references auth.users(id),
  sent_at timestamptz not null default clock_timestamp()
);
create table private.live_change_events(
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id),
  kind text not null check (kind in ('sent', 'withdrawn', 'applied')),
  revision_id uuid references public.meeting_revisions(id),
  actor_user_id uuid not null references auth.users(id),
  include_current boolean,
  summary jsonb,
  at timestamptz not null default clock_timestamp()
);
create index live_change_events_meeting_idx on private.live_change_events(meeting_id, at);
create index live_change_events_actor_idx on private.live_change_events(actor_user_id);
create index live_change_events_revision_idx on private.live_change_events(revision_id);
create index live_pending_changes_revision_idx on private.live_pending_changes(revision_id);
create index live_pending_changes_sent_by_idx on private.live_pending_changes(sent_by);
alter table private.live_pending_changes enable row level security;
alter table private.live_change_events enable row level security;
revoke all on private.live_pending_changes, private.live_change_events from public, anon, authenticated;

-- What differs between two revisions of one meeting, matched by client_key.
-- A block counts as changed when its whole editor representation differs (its
-- row id is excluded: it is new on every save).
create or replace function private.live_revision_diff(p_meeting uuid, p_live uuid, p_new uuid, p_active_key uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with a as (
    select b.value - 'id' as blk, b.value ->> 'clientKey' as k, b.ordinality as o
    from jsonb_array_elements(private.editor_snapshot(p_meeting, p_live) -> 'blocks') with ordinality as b(value, ordinality)),
  n as (
    select b.value - 'id' as blk, b.value ->> 'clientKey' as k, b.ordinality as o
    from jsonb_array_elements(private.editor_snapshot(p_meeting, p_new) -> 'blocks') with ordinality as b(value, ordinality))
  select jsonb_build_object(
    'added', coalesce((select jsonb_agg(n.blk ->> 'name' order by n.o) from n where not exists (select 1 from a where a.k = n.k)), '[]'::jsonb),
    'removed', coalesce((select jsonb_agg(a.blk ->> 'name' order by a.o) from a where not exists (select 1 from n where n.k = a.k)), '[]'::jsonb),
    'changed', coalesce((select jsonb_agg(n.blk ->> 'name' order by n.o) from n join a on a.k = n.k where n.blk is distinct from a.blk), '[]'::jsonb),
    'reordered', coalesce((select jsonb_agg(a.k order by a.o) from a where a.k in (select k from n)), '[]'::jsonb)
      is distinct from coalesce((select jsonb_agg(n.k order by n.o) from n where n.k in (select k from a)), '[]'::jsonb),
    'currentChanged', p_active_key is not null and exists (select 1 from n join a on a.k = n.k where n.k = p_active_key::text and n.blk is distinct from a.blk),
    'currentRemoved', p_active_key is not null and exists (select 1 from a where a.k = p_active_key::text)
      and not exists (select 1 from n where n.k = p_active_key::text));
$$;
revoke all on function private.live_revision_diff(uuid, uuid, uuid, uuid) from public, anon, authenticated;

create or replace function private.live_diff_is_empty(d jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select d -> 'added' = '[]'::jsonb and d -> 'removed' = '[]'::jsonb and d -> 'changed' = '[]'::jsonb and (d ->> 'reordered')::boolean is not true;
$$;
revoke all on function private.live_diff_is_empty(jsonb) from public, anon, authenticated;

create or replace function public.get_live_pending_changes(p_meeting uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare m public.meetings; live public.meeting_live_state; p private.live_pending_changes; key uuid; d jsonb; holder uuid; who text;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);
  if not found or not private.can(m.org_id, 'operate_live') then raise exception 'Forbidden'; end if;
  select * into live from public.meeting_live_state where meeting_id = m.id;
  select * into p from private.live_pending_changes where meeting_id = m.id;
  if live.meeting_id is null or live.status = 'finished' or p.meeting_id is null then return jsonb_build_object('pending', false); end if;
  select client_key into key from public.meeting_blocks where id = live.active_block_id;
  d = private.live_revision_diff(m.id, live.revision_id, p.revision_id, key);
  if private.live_diff_is_empty(d) then return jsonb_build_object('pending', false); end if;
  select controller_user_id into holder from private.live_control where meeting_id = m.id;
  select coalesce(private.person_label(m.org_id, p.sent_by), (select nullif(btrim(display_name), '') from public.profiles where user_id = p.sent_by)) into who;
  return jsonb_build_object('pending', true, 'revisionId', p.revision_id, 'sentAt', p.sent_at, 'sentByName', who,
    'isController', holder is not null and holder = auth.uid(), 'summary', d);
end $$;

create or replace function public.send_live_changes(p_meeting uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; live public.meeting_live_state; key uuid; d jsonb; had boolean;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting) for update;
  if not found or not private.can_lead_live(m.org_id) then raise exception 'Forbidden'; end if;
  -- Sending is the act that publishes to the teams, so it needs the same power.
  if not private.can(m.org_id, 'publish') then raise exception 'Publish permission required'; end if;
  select * into live from public.meeting_live_state where meeting_id = m.id for update;
  if live.meeting_id is null or live.status not in ('running', 'interrupted') then raise exception 'Meeting not live'; end if;
  select exists (select 1 from private.live_pending_changes where meeting_id = m.id) into had;
  select client_key into key from public.meeting_blocks where id = live.active_block_id;
  d = case when m.draft_revision_id is null then null
    else private.live_revision_diff(m.id, live.revision_id, m.draft_revision_id, key) end;
  if d is null or private.live_diff_is_empty(d) then
    delete from private.live_pending_changes where meeting_id = m.id;
    if had then
      insert into private.live_change_events(meeting_id, kind, actor_user_id) values (m.id, 'withdrawn', auth.uid());
    end if;
    return public.get_live_pending_changes(m.id);
  end if;
  insert into private.live_pending_changes(meeting_id, revision_id, sent_by) values (m.id, m.draft_revision_id, auth.uid())
  on conflict (meeting_id) do update set revision_id = excluded.revision_id, sent_by = excluded.sent_by, sent_at = clock_timestamp();
  insert into private.live_change_events(meeting_id, kind, revision_id, actor_user_id, summary)
  values (m.id, 'sent', m.draft_revision_id, auth.uid(), d);
  return public.get_live_pending_changes(m.id);
end $$;

create or replace function public.apply_live_changes(p_meeting uuid, p_revision uuid, p_include_current boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; live public.meeting_live_state; p private.live_pending_changes; r public.meeting_revisions;
  holder uuid; key uuid; d jsonb; instant timestamptz; old_active uuid; new_active uuid; new_part uuid;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting) for update;
  if not found or not private.can(m.org_id, 'operate_live') then raise exception 'Forbidden'; end if;
  select * into live from public.meeting_live_state where meeting_id = m.id for update;
  if live.meeting_id is null or live.status is distinct from 'running' then raise exception 'Meeting not running'; end if;
  -- Only whoever controls now applies (L1116): a stale screen cannot.
  select controller_user_id into holder from private.live_control where meeting_id = m.id for share;
  if holder is null or holder is distinct from auth.uid() then raise exception 'Another operator has control'; end if;
  select * into p from private.live_pending_changes where meeting_id = m.id for update;
  if p.meeting_id is null or p_revision is null or p.revision_id is distinct from p_revision then raise exception 'Pending changes changed'; end if;
  select * into r from public.meeting_revisions where id = p.revision_id and meeting_id = m.id and published_at is null;
  if r.id is null then raise exception 'Pending changes changed'; end if;
  old_active = live.active_block_id;
  select client_key into key from public.meeting_blocks where id = old_active;
  d = private.live_revision_diff(m.id, live.revision_id, r.id, key);
  if private.live_diff_is_empty(d) then raise exception 'Pending changes changed'; end if;
  if (d ->> 'currentRemoved')::boolean and not coalesce(p_include_current, false) then raise exception 'Current activity removed: confirmation required'; end if;
  instant = clock_timestamp();
  -- The current activity stays as it is running unless the changes to it were confirmed.
  if key is not null and (d ->> 'currentChanged')::boolean and not coalesce(p_include_current, false) then
    update public.meeting_blocks nb set name = ob.name, duration_seconds = ob.duration_seconds, kind = ob.kind
      from public.meeting_blocks ob
     where ob.id = old_active and nb.revision_id = r.id and nb.client_key = ob.client_key;
  end if;
  -- Re-point what already ran to the new revision's blocks and parts.
  update private.part_executions pe set part_id = np.id, block_id = nb.id
    from public.block_parts op
    join public.meeting_blocks ob on ob.id = op.block_id
    join public.meeting_blocks nb on nb.revision_id = r.id and nb.client_key = ob.client_key
    join public.block_parts np on np.block_id = nb.id and np.client_key = op.client_key
   where pe.part_id = op.id and pe.meeting_id = m.id and ob.revision_id = live.revision_id;
  update private.block_executions e set block_id = nb.id
    from public.meeting_blocks ob
    join public.meeting_blocks nb on nb.revision_id = r.id and nb.client_key = ob.client_key
   where e.block_id = ob.id and e.meeting_id = m.id and ob.revision_id = live.revision_id;
  -- Parts that have no counterpart in the new revision cannot stay running.
  update private.part_executions pe set actual_ended_at = instant
   where pe.meeting_id = m.id and pe.actual_ended_at is null
     and not exists (select 1 from public.meeting_blocks nb where nb.id = pe.block_id and nb.revision_id = r.id);
  select id into new_active from public.meeting_blocks where revision_id = r.id and client_key = key;
  if old_active is not null and new_active is null then
    -- The current activity was removed (confirmed): it ends now and nothing is current.
    update private.block_executions set actual_ended_at = instant where meeting_id = m.id and block_id = old_active and actual_ended_at is null;
    update private.part_executions set actual_ended_at = instant where meeting_id = m.id and block_id = old_active and actual_ended_at is null;
  elsif new_active is not null then
    select part_id into new_part from private.part_executions
     where meeting_id = m.id and block_id = new_active and actual_ended_at is null order by actual_started_at desc limit 1;
  end if;
  -- Publish like publish_revision, but without its draft/permission checks (the
  -- draft was already checked when it was sent) and moving the live first.
  insert into public.assignment_events(org_id, assignment_id, event, actor_user_id, details_json)
  select m.org_id, a.id, 'removed_from_published_plan', auth.uid(), jsonb_build_object('previous_revision', m.published_revision_id, 'revision', r.id)
  from public.assignments a where a.meeting_id = m.id
   and exists (select 1 from public.meeting_blocks b where b.revision_id = m.published_revision_id and (a.block_id = b.id or exists (select 1 from public.block_assignment_links l where l.assignment_id = a.id and l.block_id = b.id)))
   and not exists (select 1 from public.meeting_blocks b where b.revision_id = r.id and (a.block_id = b.id or exists (select 1 from public.block_assignment_links l where l.assignment_id = a.id and l.block_id = b.id)));
  update public.meeting_revisions set published_at = now() where id = r.id;
  update public.meeting_live_state set revision_id = r.id, active_block_id = new_active,
    active_part_id = case when new_active is null then null else new_part end, version = version + 1 where meeting_id = m.id;
  update public.meetings set published_revision_id = r.id,
    draft_revision_id = case when draft_revision_id = r.id then null else draft_revision_id end,
    status = 'published', version = version + 1,
    title = coalesce(r.title, m.title), date = coalesce(r.local_date, m.date),
    start_local_time = coalesce(r.start_local_time, m.start_local_time), timezone = r.timezone,
    meeting_type_id = case when r.title is null then m.meeting_type_id else r.meeting_type_id end,
    series_id = case when r.title is null then m.series_id else r.series_id end where id = m.id;
  delete from private.live_pending_changes where meeting_id = m.id;
  insert into private.live_change_events(meeting_id, kind, revision_id, actor_user_id, include_current, summary)
  values (m.id, 'applied', r.id, auth.uid(), coalesce(p_include_current, false), d);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.get_live_change_history(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);
  if not found or not private.can_lead_live(m.org_id) then raise exception 'Forbidden'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('kind', e.kind, 'at', e.at, 'includeCurrent', e.include_current,
      'summary', e.summary,
      'byName', coalesce(private.person_label(m.org_id, e.actor_user_id), (select nullif(btrim(display_name), '') from public.profiles where user_id = e.actor_user_id)))
    order by e.at, e.id) from private.live_change_events e where e.meeting_id = m.id), '[]'::jsonb);
end $$;

revoke all on function public.get_live_pending_changes(uuid), public.send_live_changes(uuid),
  public.apply_live_changes(uuid, uuid, boolean), public.get_live_change_history(uuid) from public, anon;
grant execute on function public.get_live_pending_changes(uuid), public.send_live_changes(uuid),
  public.apply_live_changes(uuid, uuid, boolean), public.get_live_change_history(uuid) to authenticated;
