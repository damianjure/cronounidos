-- Audit H2: preserve every response/removal and serialize changes with closing
-- the meeting. New mutation signatures require the version the caller saw.
alter table public.block_participants add column version integer not null default 1 check (version > 0);

-- No FK to the participant: removing the operational row must keep its audit.
create table private.participant_events (
  sequence bigint generated always as identity primary key,
  org_id uuid not null references public.organizations(id),
  meeting_id uuid not null references public.meetings(id),
  participant_id uuid not null,
  event text not null check (event in ('baseline','created','responded','removed')),
  actor_user_id uuid references auth.users(id),
  at timestamptz not null default clock_timestamp(),
  previous jsonb,
  next jsonb
);
create index participant_events_participant on private.participant_events(participant_id, sequence);
alter table private.participant_events enable row level security;
revoke all on private.participant_events from public, anon, authenticated;

-- Existing rows get a baseline, not a fictitious reconstruction of old events.
insert into private.participant_events(org_id,meeting_id,participant_id,event,next)
select org_id,meeting_id,id,'baseline',to_jsonb(p) from public.block_participants p;

create function private.record_participant_event() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.participant_events(org_id,meeting_id,participant_id,event,actor_user_id,previous,next)
  values (coalesce(new.org_id,old.org_id),coalesce(new.meeting_id,old.meeting_id),coalesce(new.id,old.id),
    case tg_op when 'INSERT' then 'created' when 'DELETE' then 'removed' else 'responded' end,
    auth.uid(),case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return null;
end $$;
revoke all on function private.record_participant_event() from public, anon, authenticated;
create trigger record_participant_event after insert or update or delete on public.block_participants
for each row execute function private.record_participant_event();

-- Always lock meeting first, then participant: same order as live close and
-- participant creation. Re-read the participant after waiting for the lock.
create function private.lock_participant_meeting(p_participant uuid) returns public.meetings
language plpgsql security definer set search_path = '' as $$
declare mid uuid; m public.meetings;
begin
  select meeting_id into mid from public.block_participants where id=p_participant;
  select * into m from public.meetings where id=mid;
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden'; end if;
  select * into m from public.meetings where id=mid for update;
  if m.status in ('finished','cancelled') then raise exception 'Meeting closed'; end if;
  return m;
end $$;
revoke all on function private.lock_participant_meeting(uuid) from public, anon, authenticated;

drop function public.confirm_participant(uuid, public.confirmation_status, text);
create function public.confirm_participant(p_participant uuid, p_status public.confirmation_status, p_note text, p_expected_version integer) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.block_participants; m public.meetings; kind text; ref uuid; instant timestamptz;
begin
  m := private.lock_participant_meeting(p_participant);
  select * into r from public.block_participants where id=p_participant for update;
  if not found then raise exception 'Forbidden'; end if;
  if r.group_id is not null then select referent_person_id into ref from public.meeting_groups where id=r.group_id; end if;
  kind := case
    when r.person_id is not null and private.my_person(r.org_id,r.person_id) then 'self'
    when ref is not null and private.my_person(r.org_id,ref) then 'referent'
    when private.is_production(r.org_id) then 'production' end;
  if kind is null or (p_status='pending' and kind<>'production') then raise exception 'Forbidden'; end if;
  if p_expected_version is null or p_expected_version <> r.version then raise exception 'Participant version conflict' using errcode='40001'; end if;
  if p_status is null then raise exception 'Invalid status'; end if;
  if p_note is not null and length(p_note)>200 then raise exception 'Note too long'; end if;
  instant := clock_timestamp();
  update public.block_participants set status=p_status, responded_at=case when p_status='pending' then null else instant end,
    confirmed_by=case when p_status='pending' then null else auth.uid() end,
    confirmed_by_kind=case when p_status='pending' then null else kind end,
    note=nullif(btrim(coalesce(p_note,'')),''), version=version+1 where id=r.id;
end $$;

drop function public.remove_block_participant(uuid);
create function public.remove_block_participant(p_participant uuid, p_expected_version integer) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.block_participants; m public.meetings;
begin
  m := private.lock_participant_meeting(p_participant);
  select * into r from public.block_participants where id=p_participant for update;
  if not found or not private.is_production(m.org_id) then raise exception 'Forbidden'; end if;
  if p_expected_version is null or p_expected_version <> r.version then raise exception 'Participant version conflict' using errcode='40001'; end if;
  delete from public.block_participants where id=r.id;
end $$;
revoke all on function public.confirm_participant(uuid,public.confirmation_status,text,integer), public.remove_block_participant(uuid,integer) from public, anon;
grant execute on function public.confirm_participant(uuid,public.confirmation_status,text,integer), public.remove_block_participant(uuid,integer) to authenticated;

-- Keep the existing creation rules; only add the meeting lock. All other
-- clauses come from the previously released definition, asserted before use.
do $migration$
declare definition text; patched text;
begin
  definition := pg_get_functiondef('public.add_block_participant(uuid,uuid,uuid,uuid,text)'::regprocedure);
  patched := replace(definition,'select * into m from public.meetings where id = p_meeting;',
    'select * into m from public.meetings where id = p_meeting for update;');
  if patched=definition then raise exception 'Expected participant creation lock point not found'; end if;
  execute patched;

  -- Reuse the original row audience (Producción, read_people, own person or
  -- group referent). Never expose the raw snapshots, account IDs or other rows.
  definition := pg_get_functiondef('public.list_meeting_participants(uuid)'::regprocedure);
  patched := replace(definition,'''status'', x.status, ''note'', x.note,',
    $fields$'version', x.version,
    'canRemove', private.is_production(m.org_id) and m.status not in ('finished','cancelled'),
    'history', coalesce((select jsonb_agg(jsonb_build_object('event',e.event,'at',e.at,
      'status',e.next->>'status','previousStatus',e.previous->>'status','note',e.next->>'note') order by e.sequence)
      from private.participant_events e where e.participant_id=x.id),'[]'::jsonb),
    'status', x.status, 'note', x.note,$fields$);
  if patched=definition then raise exception 'Expected participant list fields not found'; end if;
  definition := patched;
  patched := replace(definition,'''canConfirm'', private.is_production(m.org_id) or mine or referent)',
    '''canConfirm'', m.status not in (''finished'',''cancelled'') and (private.is_production(m.org_id) or mine or referent))');
  if patched=definition then raise exception 'Expected participant confirmation capability not found'; end if;
  execute patched;
end $migration$;
