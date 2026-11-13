-- E19 T7 (S7): series by name. A series is found by name ignoring case and
-- spaces (never merged or duplicated), renamed as a whole only by someone who
-- sees every one of its meetings, and archived instead of deleted. The name
-- lives only in public.series: published revisions are not rewritten and the
-- public agenda does not read it (P13).
alter table public.series add column archived_at timestamptz;

-- Same audience as the read policy of public.meetings (20261118150000), as a
-- function so security-definer code can ask «would this caller see it?».
create function private.can_read_meeting(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select case
      when m.parent_meeting_id is not null then private.program_ok(m.id)
      when m.owner_team_id is null then private.can(m.org_id, 'plan')
        or (m.published_revision_id is not null and private.can(m.org_id, 'read_agenda'))
      else private.rehearsal_ok(m.id) end
    from public.meetings m where m.id = p_meeting), false)
$$;
revoke all on function private.can_read_meeting(uuid) from public, anon, authenticated;

create function public.find_or_create_series(p_org uuid, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare clean text := btrim(coalesce(p_name, '')); found public.series;
begin
  if auth.uid() is null or not private.can(p_org, 'plan') then raise exception 'Forbidden'; end if;
  if length(clean) not between 1 and 120 then raise exception 'Invalid series name'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text || lower(clean), 1));
  select * into found from public.series where org_id = p_org and lower(btrim(title)) = lower(clean) order by id limit 1;
  if found.id is not null then
    if found.archived_at is not null then raise exception 'Series archived'; end if;
    return found.id;
  end if;
  insert into public.series(org_id, title) values (p_org, clean) returning id into found.id;
  return found.id;
end $$;

-- What the caller may know: only the meetings they see are counted, and
-- canRename says whether that is all of them (never how many are hidden).
create function public.series_summary(p_series uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare s public.series; total integer; seen integer;
begin
  select * into s from public.series where id = p_series;
  if s.id is null or auth.uid() is null or not private.can(s.org_id, 'plan') then raise exception 'Forbidden'; end if;
  select count(*)::int, count(*) filter (where private.can_read_meeting(m.id))::int into total, seen
  from public.meetings m where m.series_id = s.id;
  return jsonb_build_object('count', seen, 'canRename', total = seen, 'archived', s.archived_at is not null);
end $$;

create function public.rename_series(p_series uuid, p_name text, p_expected_count integer) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.series; clean text := btrim(coalesce(p_name, '')); total integer; seen integer;
begin
  select * into s from public.series where id = p_series for update;
  if s.id is null or auth.uid() is null or not private.can(s.org_id, 'plan') then raise exception 'Forbidden'; end if;
  if length(clean) not between 1 and 120 then raise exception 'Invalid series name'; end if;
  select count(*)::int, count(*) filter (where private.can_read_meeting(m.id))::int into total, seen
  from public.meetings m where m.series_id = s.id;
  if total <> seen then raise exception 'Series has private meetings'; end if;
  if seen is distinct from p_expected_count then raise exception 'Series changed'; end if;
  if exists(select 1 from public.series o where o.org_id = s.org_id and o.id <> s.id and lower(btrim(o.title)) = lower(clean)) then
    raise exception 'Series name taken';
  end if;
  update public.series set title = clean where id = s.id;
end $$;

create function public.set_series_archived(p_series uuid, p_archived boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.series;
begin
  select * into s from public.series where id = p_series for update;
  if s.id is null or auth.uid() is null or not private.can(s.org_id, 'plan') then raise exception 'Forbidden'; end if;
  update public.series set archived_at = case when p_archived then coalesce(archived_at, now()) else null end where id = s.id;
end $$;
revoke all on function public.find_or_create_series(uuid, text), public.series_summary(uuid),
  public.rename_series(uuid, text, integer), public.set_series_archived(uuid, boolean) from public, anon;
grant execute on function public.find_or_create_series(uuid, text), public.series_summary(uuid),
  public.rename_series(uuid, text, integer), public.set_series_archived(uuid, boolean) to authenticated;
