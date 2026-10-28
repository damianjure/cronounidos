-- Pilot diagnostics (28/10/2026). Client events are persisted so Admin sees a
-- grouped backlog of failures and live metrics instead of copying them by hand.
-- No user id and no free text: kind, area, error name/digest, optional meeting,
-- a duration in milliseconds and a coarse device class derived on the server.
create table private.diagnostic_events(
 id bigint generated always as identity primary key,
 org_id uuid not null references public.organizations(id),
 created_at timestamptz not null default now(),
 event text not null check(event in ('client_error','realtime_fallback','realtime_recovered',
  'live_advance','live_update','live_reconnect','live_resume','clock_drift','live_action_error','offline_copy_opened')),
 area text check(char_length(area)<=40),
 name text check(char_length(name)<=60),
 digest text check(char_length(digest)<=60),
 meeting_id uuid references public.meetings(id),
 value_ms integer check(value_ms between -86400000 and 604800000),
 device text not null check(device in ('android','ios','desktop','other')));
alter table private.diagnostic_events enable row level security;
revoke all on private.diagnostic_events from public,anon,authenticated;
create index diagnostic_events_org_created_idx on private.diagnostic_events(org_id,created_at);
create index diagnostic_events_meeting_idx on private.diagnostic_events(meeting_id);

create function public.record_diagnostic_event(p_org uuid,p_event text,p_area text,p_name text,p_digest text,
 p_meeting uuid,p_value_ms integer,p_device text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not private.is_member(p_org) then raise exception 'Forbidden';end if;
 if p_meeting is not null and not exists(select 1 from public.meetings where id=p_meeting and org_id=p_org) then
  raise exception 'Invalid meeting';end if;
 insert into private.diagnostic_events(org_id,event,area,name,digest,meeting_id,value_ms,device)
  values(p_org,p_event,p_area,p_name,p_digest,p_meeting,p_value_ms,p_device);
end $$;
revoke all on function public.record_diagnostic_event(uuid,text,text,text,text,uuid,integer,text) from public,anon;
grant execute on function public.record_diagnostic_event(uuid,text,text,text,text,uuid,integer,text) to authenticated;

-- Events without a value are grouped as the backlog; events with a value are
-- summarized per meeting (offline copy age has no meeting).
create function public.diagnostic_backlog(p_org uuid,p_days integer) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare since timestamptz;
begin
 if not private.can(p_org,'administer') then raise exception 'Forbidden';end if;
 if p_days is null or p_days<1 or p_days>90 then raise exception 'Invalid period';end if;
 since=now()-make_interval(days=>p_days);
 return jsonb_build_object(
  'errors',coalesce((select jsonb_agg(jsonb_build_object('event',g.event,'area',g.area,'name',g.name,'digest',g.digest,
    'count',g.n,'firstAt',g.first_at,'lastAt',g.last_at,'devices',g.devices) order by g.n desc,g.last_at desc)
   from(select e.event,e.area,e.name,e.digest,count(*)::int n,min(e.created_at) first_at,max(e.created_at) last_at,
     to_jsonb(array_agg(distinct e.device order by e.device)) devices
    from private.diagnostic_events e where e.org_id=p_org and e.created_at>=since and e.value_ms is null
    group by e.event,e.area,e.name,e.digest) g),'[]'::jsonb),
  'metrics',coalesce((select jsonb_agg(jsonb_build_object('meetingId',s.meeting_id,'meetingTitle',m.title,'event',s.event,
    'n',s.n,'p50',s.p50,'p95',s.p95,'max',s.max) order by m.date desc nulls last,s.event)
   from(select e.meeting_id,e.event,count(*)::int n,
     round(percentile_cont(0.5) within group(order by e.value_ms))::int p50,
     round(percentile_cont(0.95) within group(order by e.value_ms))::int p95,max(e.value_ms) max
    from private.diagnostic_events e where e.org_id=p_org and e.created_at>=since and e.value_ms is not null
    group by e.meeting_id,e.event) s left join public.meetings m on m.id=s.meeting_id),'[]'::jsonb));
end $$;
revoke all on function public.diagnostic_backlog(uuid,integer) from public,anon;
grant execute on function public.diagnostic_backlog(uuid,integer) to authenticated;
