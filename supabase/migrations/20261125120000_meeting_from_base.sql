-- E19 T6 (S6): create a meeting from a habitual base.
-- * meetings.base_id remembers the base.
-- * Effective definition replaced: private.link_availability_to_meeting()
--   from 20261115090000 (no later migration redefines it). A new meeting now
--   links only the requests asked by date (base_id null); requests asked from
--   a base are linked explicitly by create_meeting_from_base, so a second
--   meeting from another base the same day never takes them.
-- * A second meeting from the same base and date is refused unless forced, and
--   never copies or moves the answers already linked to the first.
alter table public.meetings add column base_id uuid;
alter table public.meetings add foreign key (org_id, base_id) references public.meeting_bases(org_id, id);
create index meetings_base_date_idx on public.meetings(base_id, date) where base_id is not null;

create or replace function private.link_availability_to_meeting()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update private.availability_requests r
     set meeting_id = new.id
   where r.org_id = new.org_id and r.meeting_id is null and r.base_id is null
     and r.date = coalesce(private.meeting_day(new.id), new.date);
  return null;
end
$$;

-- Counts of the answers asked from a base for a date, only for people who can
-- create meetings and see the base; null when nothing was asked.
create function public.base_answer_summary(p_base uuid, p_date date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare b public.meeting_bases; r record;
begin
  select * into b from public.meeting_bases where id = p_base;
  if b.id is null or auth.uid() is null or not private.editor_allowed(b.org_id)
    or not private.can_see_base(b.org_id, b.team_id) then raise exception 'Forbidden'; end if;
  select count(*)::int total, count(*) filter (where response = 'can')::int can,
    count(*) filter (where response = 'cannot')::int cannot,
    count(*) filter (where response is null)::int pending into r
  from private.availability_requests where base_id = p_base and date = p_date;
  if r.total = 0 then return null; end if;
  return jsonb_build_object('total', r.total, 'can', r.can, 'cannot', r.cannot, 'pending', r.pending);
end $$;

create function public.create_meeting_from_base(
  p_org uuid, p_base uuid, p_metadata jsonb, p_template uuid default null, p_force boolean default false
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare b public.meeting_bases; day date; existing uuid; snapshot jsonb; mid uuid; n integer;
begin
  if auth.uid() is null or not private.editor_allowed(p_org) then raise exception 'Forbidden'; end if;
  select * into b from public.meeting_bases where id = p_base and org_id = p_org;
  if b.id is null or b.archived_at is not null then raise exception 'Invalid base'; end if;
  if not private.can_see_base(b.org_id, b.team_id) then raise exception 'Forbidden'; end if;
  day := (p_metadata ->> 'date')::date;
  -- Two simultaneous creations from the same base and date: one waits.
  perform pg_advisory_xact_lock(hashtextextended(p_base::text || day::text, 0));
  select m.id into existing from public.meetings m
  where m.base_id = p_base and m.date = day and m.status <> 'cancelled' order by exists(select 1 from private.availability_requests r where r.meeting_id = m.id and r.base_id = p_base) desc, m.id limit 1;
  if existing is not null and not p_force then
    return jsonb_build_object('duplicate', true, 'meetingId', existing);
  end if;
  snapshot := public.create_editor_meeting(p_org, p_metadata, p_template);
  mid := (snapshot ->> 'meetingId')::uuid;
  update public.meetings set base_id = p_base where id = mid;
  -- Answers asked from this base and date go to the first meeting only.
  if existing is null then
    update private.availability_requests set meeting_id = mid
    where base_id = p_base and date = day and meeting_id is null;
    get diagnostics n = row_count;
  else
    n := 0;
  end if;
  return snapshot || jsonb_build_object('duplicate', false, 'linked', n,
    'outsidePattern', extract(dow from day)::smallint <> all (b.weekdays));
end $$;
revoke all on function public.base_answer_summary(uuid, date),
  public.create_meeting_from_base(uuid, uuid, jsonb, uuid, boolean) from public, anon;
grant execute on function public.base_answer_summary(uuid, date),
  public.create_meeting_from_base(uuid, uuid, jsonb, uuid, boolean) to authenticated;
